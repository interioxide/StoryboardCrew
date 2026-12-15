import type { PlannedCharacter } from "../../src/script/carryOver.js";
import type { ActorAction, ActorExpression, CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { HAND_STEPS, handStep } from "./handPose.ts";
import { isStoryAction, STORY_ACTIONS, STORY_BLEND_SEC, storyFallen, storyHands, storyPose, type StoryPose } from "./storyActions.ts";

export type CharacterProfileView = "front" | "left" | "right" | "back";
export type CharacterProfileMode = "front" | "three-quarter" | "side" | "back";

export type CharacterProfileLayout = {
  view: CharacterProfileView;
  mode: CharacterProfileMode;
  /** Horizontal facing direction: -1 = left, 0 = front/back, +1 = right. */
  dir: -1 | 0 | 1;
  /** True when character faces away from the camera (hide face & front clothing, show back hair/nape). */
  isBack: boolean;
  /** True when character is in pure side profile (locomotion while facing left/right). */
  isSide: boolean;
  /** True when character is in 3/4 profile (standing/talking/acting while facing left/right). */
  isThreeQuarter: boolean;
  /** Torso horizontal width scale. */
  torsoScaleX: number;
  /** Horizontal shift of facial features in head local space. */
  faceShiftX: number;
  /** Left/right shoulder X multipliers relative to `shoulderX`. */
  leftShoulderXScale: number;
  rightShoulderXScale: number;
  /** Left/right arm Z depth relative to torso (0). Negative = behind torso. */
  leftArmZ: number;
  rightArmZ: number;
  /** Left/right hip X offsets and leg Z depths. */
  leftLegX: number;
  leftLegZ: number;
  rightLegX: number;
  rightLegZ: number;
  /** Foot toe direction: -1 left, 0 back (heel), +1 right. */
  footDir: -1 | 0 | 1;
  /** Visible ears. */
  showLeftEar: boolean;
  showRightEar: boolean;
  /** Visible eyes (both in front & 3/4; leading eye only in pure side; none in back). */
  showLeftEye: boolean;
  showRightEye: boolean;
  /** Whether front torso details (lapels, ties, plackets, pockets) should render. */
  showFrontTorsoDetails: boolean;
  /** Default dorsal back-of-hand override when facing away from camera. */
  forceBackHands: boolean;
  /** Whether held props sit behind the torso in back view. */
  heldPropBehindTorso: boolean;
  /** Hide the far leg in side-profile straddling mounts (e.g. motorcycle / horse riding) so the far leg sits behind the vehicle. */
  hideFarLeg?: boolean;
};

const SIDE_PROFILE_LOCOMOTION_ACTIONS = new Set<ActorAction>([
  "running", "run_panic", "charge", "sneak", "dive_cover", "tumble", "row", "pulling", "falling",
  "march", "swim_stroke", "climb_ladder", "dig_shovel", "steal_grab", "shove", "ride_moto",
  "crawl", "push_cart", "punch", "trip_fall", "dragged_away", "plant_rice",
  "work_tool", "pour_flask", "crouch_inspect", "hammer_forge", "lying", "sleeping",
]);

/** Actions whose silhouette and hand motion only read clearly in side profile (auto-turned to side view even when facing is "front"). */
export const SIDE_VIEW_REQUIRED_ACTIONS: ReadonlySet<ActorAction> = new Set<ActorAction>([
  "crawl", "work_tool", "dig_shovel", "pour_flask", "crouch_inspect",
  "push_cart", "pulling", "row", "plant_rice", "hammer_forge", "lying", "sleeping",
]);

export function isSideViewAction(action: ActorAction): boolean {
  return SIDE_VIEW_REQUIRED_ACTIONS.has(action);
}

/** Two-handed front-of-chest actions whose far arm must render in front of the torso in 3/4 and side profiles (never hidden behind the back). */
const FRONT_OF_CHEST_TWO_HAND_ACTIONS = new Set<ActorAction>([
  "clap", "pray", "beg_plead", "count_money", "arms_crossed", "sit_type", "sit_write", "ride_moto", "big_laugh",
  "weep", "sit_weep", "hug", "kneel_hug", "cradle_baby", "handcuffed", "shiver_cold", "shock_bill", "hide_under", "eat_kamayan", "sit_eat", "mano_po", "sign_of_cross", "ring_bell", "cough_sick", "karaoke_sing", "push_cart", "dragged_away",
  "work_tool", "dig_shovel", "pour_flask", "crouch_inspect", "pulling", "row", "hammer_forge", "lying", "sleeping",
]);

export type FaceFxProfile = {
  faceShiftX?: number;
  eyeSpacing?: number;
  isSide?: boolean;
  isBack?: boolean;
  showLeftEye?: boolean;
  showRightEye?: boolean;
};

/** Computes exact head-space eye X coordinates for facial FX (tears, rage glow, eye glints) matching Character2D3D's profile layout. */
export function tearEyePositions(profile: FaceFxProfile = {}): Array<{ x: number; driftDir: -1 | 1 }> {
  if (profile.isBack) return [];
  const shift = profile.faceShiftX ?? 0;
  const spacing = profile.eyeSpacing ?? 0.17;
  if (profile.isSide) {
    return [{ x: shift, driftDir: shift >= 0 ? 1 : -1 }];
  }
  const eyes: Array<{ x: number; driftDir: -1 | 1 }> = [];
  if (profile.showLeftEye !== false) eyes.push({ x: shift - spacing, driftDir: -1 });
  if (profile.showRightEye !== false) eyes.push({ x: shift + spacing, driftDir: 1 });
  return eyes;
}

/** Computes the exact head-space coordinates for a single-eye FX (`eye_glint`), aligned to the leading visible eye across front, 3/4, and side profiles (null in back view). */
export function eyeGlintPosition(profile: FaceFxProfile = {}): { x: number; y: number } | null {
  const eyes = tearEyePositions(profile);
  if (eyes.length === 0) return null;
  if (eyes.length === 1) return { x: eyes[0]!.x, y: 0.46 };
  const shift = profile.faceShiftX ?? 0;
  const picked = shift > 0 ? eyes[1]! : eyes[0]!;
  return { x: picked.x, y: 0.46 };
}

/**
 * Pure 4-direction profile layout solver (`front`, `left`, `right`, `back`).
 * - Standing/talking in `left`/`right` uses a 3/4-angled profile so both eyes remain expressive.
 * - Walking/sprinting/hopping/sneaking/charging in `left`/`right` uses a full side profile with stacked limbs and a single profile eye.
 * - `back` hides facial features and front torso trim, flips arms/props behind the back silhouette, and forces dorsal back-of-hand art.
 */
/** Actions posed on one knee. */
const isKneeling = (action: ActorAction): boolean => action === "kneel" || action === "kneel_hug";

/** Arm depth for the far arm of a kneeling hug: behind the other person, so it wraps around their back. */
const HUG_BEHIND_ARM_Z = -0.5;

function profileLayout(
  facing: CharacterProfileView,
  moveMode: Actor3dState["moveMode"] = "stand",
  action: ActorAction = "standing",
): CharacterProfileLayout {
  if (facing === "front") {
    return {
      view: "front",
      mode: "front",
      dir: 0,
      isBack: false,
      isSide: false,
      isThreeQuarter: false,
      torsoScaleX: 1,
      faceShiftX: 0,
      leftShoulderXScale: -1,
      rightShoulderXScale: 1,
      leftArmZ: 0.068,
      rightArmZ: 0.085,
      leftLegX: -0.2,
      leftLegZ: -0.02,
      rightLegX: 0.2,
      rightLegZ: -0.02,
      footDir: 1,
      showLeftEar: true,
      showRightEar: true,
      showLeftEye: true,
      showRightEye: true,
      showFrontTorsoDetails: true,
      forceBackHands: false,
      heldPropBehindTorso: false,
    };
  }

  if (facing === "back") {
    return {
      view: "back",
      mode: "back",
      dir: 0,
      isBack: true,
      isSide: false,
      isThreeQuarter: false,
      torsoScaleX: 1,
      faceShiftX: 0,
      leftShoulderXScale: -1,
      rightShoulderXScale: 1,
      leftArmZ: -0.048,
      rightArmZ: -0.048,
      leftLegX: -0.2,
      leftLegZ: -0.02,
      rightLegX: 0.2,
      rightLegZ: -0.02,
      footDir: 0,
      showLeftEar: true,
      showRightEar: true,
      showLeftEye: false,
      showRightEye: false,
      showFrontTorsoDetails: false,
      forceBackHands: true,
      heldPropBehindTorso: true,
    };
  }

  const dir: -1 | 1 = facing === "right" ? 1 : -1;
  const isSide =
    action !== "dance" &&
    (moveMode === "walk" ||
      moveMode === "sprint" ||
      moveMode === "hop" ||
      moveMode === "swim" ||
      moveMode === "climb" ||
      moveMode === "fall" ||
      SIDE_PROFILE_LOCOMOTION_ACTIONS.has(action));

  const bothArmsFront = FRONT_OF_CHEST_TWO_HAND_ACTIONS.has(action);

  if (isSide) {
    // Full side profile: narrow torso, stacked near/far limbs, single leading eye, trailing ear.
    const isRight = dir === 1;
    return {
      view: facing,
      mode: "side",
      dir,
      isBack: false,
      isSide: true,
      isThreeQuarter: false,
      torsoScaleX: 0.66,
      faceShiftX: dir * 0.19,
      leftShoulderXScale: isRight ? -0.18 : -0.16,
      rightShoulderXScale: isRight ? 0.16 : 0.18,
      leftArmZ: isRight ? 0.078 : bothArmsFront ? 0.062 : -0.055,
      rightArmZ: isRight ? (bothArmsFront ? 0.062 : -0.055) : 0.078,
      leftLegX: isRight ? -0.04 : 0.04,
      leftLegZ: isRight ? -0.018 : -0.044,
      rightLegX: isRight ? 0.04 : -0.04,
      rightLegZ: isRight ? -0.044 : -0.018,
      footDir: dir,
      showLeftEar: isRight,
      showRightEar: !isRight,
      showLeftEye: !isRight,
      showRightEye: isRight,
      showFrontTorsoDetails: true,
      forceBackHands: false,
      heldPropBehindTorso: false,
      hideFarLeg: action === "ride_moto" || action === "ride_mount",
    };
  }

  // 3/4-angled profile: standing/talking — both eyes stay expressive while silhouette clearly turns left or right.
  const isRight = dir === 1;
  return {
    view: facing,
    mode: "three-quarter",
    dir,
    isBack: false,
    isSide: false,
    isThreeQuarter: true,
    torsoScaleX: 0.84,
    faceShiftX: dir * 0.1,
    leftShoulderXScale: isRight ? -0.8 : -0.64,
    rightShoulderXScale: isRight ? 0.64 : 0.8,
    leftArmZ: isRight ? 0.076 : bothArmsFront ? 0.062 : -0.042,
    rightArmZ: isRight ? (bothArmsFront ? 0.062 : -0.042) : 0.076,
    leftLegX: isRight ? -0.16 : -0.13,
    leftLegZ: isRight ? -0.018 : -0.042,
    rightLegX: isRight ? 0.13 : 0.16,
    rightLegZ: isRight ? -0.042 : -0.018,
    footDir: dir,
    showLeftEar: isRight,
    showRightEar: !isRight,
    showLeftEye: true,
    showRightEye: true,
    showFrontTorsoDetails: true,
    forceBackHands: false,
    heldPropBehindTorso: false,
  };
}

/**
 * Forearm-local Z rotation for contextual handheld striking tools (`work_tool` mallet, `gavel_bang` gavel)
 * so the handle butt sits inside the fist and the head extends FORWARD & UPWARD in the facing direction
 * (never pointing backward into the character's chest or forearm).
 */
export function contextualToolGripRot(action: ActorAction, facingDir: -1 | 1): number {
  if (action === "work_tool") return -facingDir * 1.72;
  if (action === "gavel_bang") return -facingDir * 1.55;
  return 0;
}

/**
 * Pure 2D forward-kinematics helper returning the world-space tip direction `[dx, dy]` of a contextual tool
 * whose head sits at local `+Y` inside the rotated forearm group.
 */
export function contextualToolTipDir(armTotalRot: number, action: ActorAction, facingDir: -1 | 1): [number, number] {
  const total = armTotalRot + contextualToolGripRot(action, facingDir);
  // Local (0, +1) rotated by `total` around Z -> (-sin(total), cos(total))
  return [-Math.sin(total), Math.cos(total)];
}

export function resolveCharacterProfileLayout(
  facing: CharacterProfileView,
  moveMode: Actor3dState["moveMode"] = "stand",
  action: ActorAction = "standing",
): CharacterProfileLayout {
  const layout = profileLayout(facing, moveMode, action);
  if (action !== "kneel_hug" || layout.dir === 0) return layout;
  // Only the arm on the partner's side wraps behind them. The near arm stays in front of the body, so a hand always shows.
  return layout.dir === 1 ? { ...layout, rightArmZ: HUG_BEHIND_ARM_Z } : { ...layout, leftArmZ: HUG_BEHIND_ARM_Z };
}

export type Actor3dState = {
  x: number;
  y: number;
  z: number;
  moveMode: "stand" | "walk" | "sprint" | "hop" | "swim" | "sit" | "climb" | "fall";
  stridePhase: number;
  facing: CharacterProfileView;
  expression: ActorExpression;
  /** Expression before the latest expression reaction (eases into `expression`). */
  prevExpression: ActorExpression;
  /** 0..1 blend from prevExpression to expression. */
  expressionBlend: number;
  /** −1 profile left … 0 front … +1 profile right, eased over TURN_EASE_FRAMES. */
  turn: number;
  /** Raw 0..1 progress through the latest action change (drives the head nod). */
  actionT: number;
  /** Seconds elapsed since the current action began (0 at scene start or at the reaction beat). */
  actionElapsedSec: number;
  /** Seconds since the previous action began, so it keeps moving from where it was while it blends out. */
  prevActionElapsedSec?: number;
  /** Gaze target in effect (spec.lookAt, overridden by reactions); undefined = default rule. */
  lookAt?: string;
  action: ActorAction;
  /** Previous action before the most recent reaction beat (for smooth pose blending). */
  prevAction: ActorAction;
  /** 0..1 blend progress from prevAction -> action after a reaction trigger. */
  actionBlend: number;
  /** Staggered reaction blend for head (+2 frames behind eyes/brows). */
  headBlend?: number;
  /** Staggered reaction blend for torso/arms (+4 frames behind eyes/brows). */
  bodyBlend?: number;
  /** Which way the character acts while reacting to another one (reactToPartners). */
  partnerDir?: -1 | 1;
  /** Face effect active now (spec.fx, overridden by the latest reaction that sets one). */
  fx: CharacterSpec["fx"];
};

export type VisemeKind = "closed" | "parted" | "wide" | "round" | "dental" | "tongue";

export type ActorPose2D3D = {
  bodyOffsetY: number;
  /** Smooth lateral hip weight-shift offset (used by realistic dance step-sway). */
  hipShiftX: number;
  /** Whole-body turn around the feet and lift, for falls and crawling (storyActions.ts). */
  rootRotZ: number;
  rootY: number;
  /** Head moved from the neck: a bowed or turning head. */
  headDx: number;
  headDy: number;
  torsoTiltZ: number;
  armLRot: number;
  elbowLRot: number;
  armRRot: number;
  elbowRRot: number;
  headTiltZ: number;
  /** Subtle horizontal head-shake offset for calm refusal (`head_shake`). */
  headShakeX: number;
  legLRot: number;
  kneeLRot: number;
  legRRot: number;
  kneeRRot: number;
  breathScaleY: number;
  browTilt: number;
  browLiftY: number;
  /** Asymmetric left/right brow cock (-1..+1) for smug, curious, suspicious, thinking. */
  browAsym: number;
  eyeHeight: number;
  mouthWidth: number;
  mouthHeight: number;
  mouthOpen: boolean;
  mouthMood: "neutral" | "smile" | "frown" | "open" | "grit" | "grin";
  /** Phonetic mouth shape kind from Rhubarb (or fallback speech). */
  visemeKind: VisemeKind;
  /** Emotional mouth corner curve (-1 frown/scowl .. 0 neutral .. +1 smile), preserved while talking. */
  mouthCornerBias: number;
  /** Grounded shoe pitch rotation (heel-strike / toe-off) in radians. */
  shoeLRotZ: number;
  shoeRRotZ: number;
  /** Overlapping wrist drag follow-through (rad) behind forearm swing. */
  wristLagL: number;
  wristLagR: number;
  /** Subtle vertical dip when turning through three-quarter profile. */
  turnDipY: number;
  /** Subtle head scale pulse (1.0..1.08) on sudden expression changes. */
  headPopScale: number;
  /** −1 profile left … 0 front … +1 profile right. */
  turn: number;
  /** Right-hand shape for readable gestures. */
  handR: HandShape;
  /** Full anatomical left-hand state (shape, front/back facing, thumb orientation). */
  handL: HandState;
  /** Full anatomical right-hand state (shape, front/back facing, thumb orientation). */
  handRState: HandState;
  /** While the fingers change shape: the shapes they come from, and how far along they are (handPose.ts). */
  handsFrom?: { left: HandShape; right: HandShape; step: number };
  /** Whole-body bend (−0.25..0.25): the torso top shifts sideways by lineOfAction × 0.6. */
  lineOfAction: number;
  /** Shoulder rise (+) on shrug/shock or drop (−) on sad/collapse. */
  shoulderLift: number;
  /** Secondary follow-through sway (radians) on held prop lagging behind walk/gesture motion. */
  propLagRot: number;
  /** Volume-preserving cartoon squash & stretch horizontal scale (squashX * squashY ≈ 1). */
  squashX: number;
  /** Volume-preserving cartoon squash & stretch vertical scale (squashX * squashY ≈ 1). */
  squashY: number;
  /** Delayed follow-through rotation (radians) for hair, headwear, and capes. */
  headLagRot: number;
  /** Delayed vertical follow-through offset for hair, headwear, and capes. */
  bodyLagY: number;
};

export type ActorPersonality = {
  /** 0..12 s time offset so characters sharing a scene never move in lockstep. */
  phaseOffset: number;
  /** 0.85..1.18× breathing cadence multiplier. */
  breathRate: number;
  /** 2.1..3.6 s window between subtle deterministic micro-habits. */
  fidgetCadence: number;
  /** 0.85..1.2× micro-motion energy multiplier. */
  energyScale: number;
  /** 0..1 seed controlling occasional natural double-blinks. */
  blinkPattern: number;
};

export type ActorSocialContext = {
  /** World [x, y, z] of a nearby character triggering a high-energy beat, if any. */
  reactiveGaze?: [number, number, number];
  /** Reactive torso lean (radians) away from an aggressor or toward a presenter. */
  reactiveLean: number;
  /** 0..1 reactive flinch intensity on aggressive/shock neighbor actions. */
  reactiveFlinch: number;
  /** 0..1 sympathetic nod/lean-in intensity on presenting/hand-over neighbor actions. */
  reactiveNod: number;
};

export type ActorPoseContext = {
  /** Stable per-character key for seeded personality offsets. */
  actorId?: string;
  /** 0..1 emphasis beat pulse on stressed narration words (speaking/hero accent). */
  emphasisPulse?: number;
  /** 0..1 delayed (~4-frame) emphasis pulse for listening characters' reactive nod/brow raise. */
  listenerEmphasisPulse?: number;
  /** Neighbor/social reactivity computed by computeSocialContext. */
  social?: ActorSocialContext;
  /** Active right-hand held prop/weapon style for prop-aware natural arm posture and weight physics. */
  rightProp?: string;
  /** Active left-hand offhand style for defensive/torch arm posture. */
  leftProp?: string;
};

export const SLOT_X: Record<CharacterSpec["position"], number> = {
  left: -2.4,
  center: 0,
  right: 2.4,
};

/** Local Y offset from the wrist pivot (`limbEnd`) to the palm/fist grip center of `CartoonHand2D`. */
export const HAND_GRIP_OFFSET_Y = -0.05;

const FRONT_OF_HAND_ITEMS = new Set([
  "bandage",
  "kalasag",
  "round-shield",
  "buckler",
  "kite-shield",
  "holo-shield",
]);

/**
 * Local Z offset for a held object relative to the hand group:
 * - Gripped handles/shafts/documents sit at `-0.006` (behind the curled fist at `+0.004`, in front of the sleeve).
 * - Shields & hand wraps sit at `+0.012` (strapped to the outside/front of the hand).
 */
export function heldPropLocalZ(style: string | undefined): number {
  return style && FRONT_OF_HAND_ITEMS.has(style) ? 0.012 : -0.006;
}

const HANDLED_TOOL_ITEMS = new Set([
  "gavel", "baton", "katana", "kampilan", "kris", "rapier", "dagger",
  "magnifying-glass", "quill", "laser-tool", "megaphone",
]);

const CARRY_FLIP_ITEMS = new Set([
  "document", "chart", "book", "scroll", "money", "chip",
  "smartphone", "tablet", "laptop", "hologram-pad",
]);

const VERTICAL_STAFF_ITEMS = new Set([
  "spear", "pike", "halberd", "crozier", "scepter", "sign",
]);

const HEAVY_HANG_ITEMS = new Set([
  "briefcase", "lantern", "astrolabe",
]);

const TWO_HAND_ITEMS = new Set([
  "musket", "matchlock", "bow",
]);

const SHIELD_OFFHAND_ITEMS = new Set([
  "kalasag", "round-shield", "kite-shield", "buckler", "holo-shield",
]);

const LONG_BLADE_OR_STAFF_ITEMS = new Set([
  "katana", "kampilan", "kris", "rapier", "spear", "pike", "halberd", "crozier", "scepter",
]);

const HEAVY_WEIGHT_ITEMS = new Set([
  "briefcase", "kampilan", "halberd", "musket", "matchlock",
  "kalasag", "round-shield", "kite-shield", "holo-shield",
]);

const LIGHT_WEIGHT_ITEMS = new Set([
  "document", "chart", "scroll", "money", "chip", "quill", "smartphone",
]);

/** Weight-class follow-through multiplier: heavy = 0.65 (slower damped sway), medium = 1.0, light = 1.25 (snappy). */
export function propWeight(style: string | undefined): number {
  if (!style || style === "none") return 1;
  if (HEAVY_WEIGHT_ITEMS.has(style)) return 0.65;
  if (LIGHT_WEIGHT_ITEMS.has(style)) return 1.25;
  return 1;
}

/**
 * Tilts long blades/staffs gently away (+Z = left/inward) when a neighboring character stands
 * close on the weapon side (`gapR < 1.85`), preventing swords and spears from slicing across a neighbor's face.
 */
export function propClearanceAngle(style: string | undefined, gapR: number | undefined): number {
  if (!style || !LONG_BLADE_OR_STAFF_ITEMS.has(style)) return 0;
  if (gapR === undefined || gapR >= 1.85) return 0;
  const t = clamp01((1.85 - gapR) / 0.85);
  return 0.30 * t;
}

/** Clamps wrist flexion rotation toward a held handle axis so curled fingers align without breaking the wrist. */
export function handWristAlignRot(propLocalRot: number): number {
  return Math.max(-0.85, Math.min(0.85, propLocalRot));
}

const PROP_POSTURE_ACTIONS = new Set<ActorAction>([
  "standing", "presenting", "present",
  "nod", "head_shake", "thinking", "read", "inspect", "running",
]);

const ACTIVE_READ_ACTIONS = new Set<ActorAction>([
  "presenting", "present", "read", "inspect", "read_map", "scroll_phone",
]);

const AIM_GUN_ACTIONS = new Set<ActorAction>(["aim_weapon", "quick_draw"]);
const AIM_GUN_STYLES = new Set(["musket", "matchlock", "laser-tool"]);

/**
 * Levels firearms (`musket`, `matchlock`, `laser-tool`) horizontally toward the target
 * during `aim_weapon` / `quick_draw` so characters never aim upward into their own face.
 */
export function aimGunPropTransform(
  style: string | undefined,
  action: ActorAction,
  armRTotal: number,
  reachDir: number,
): { active: boolean; rotZ: number; scaleX: number; dx: number; dy: number } {
  if (!style || !AIM_GUN_ACTIONS.has(action) || !AIM_GUN_STYLES.has(style)) {
    return { active: false, rotZ: 0, scaleX: 1, dx: 0, dy: 0 };
  }
  const dir = reachDir < 0 ? -1 : 1;
  // musket/matchlock mesh has -0.55 rad baked in from +Y; laser-tool has 0.
  const bakedTilt = style === "laser-tool" ? 0 : 0.55;
  const worldTargetRot = dir > 0 ? -(Math.PI / 2 - bakedTilt) : (Math.PI / 2 - bakedTilt);
  // Shift rifle purely horizontally backward in world space so:
  // - Buttstock (-0.40) tucks solidly into the shooter's chest/shoulder (x ≈ +0.08)
  // - Trigger/receiver (-0.08) sits dead-center in the back hand across the chest (x ≈ +0.40)
  // - Wooden forend (+0.36) sits dead-center in the front hand (x ≈ +0.88)
  // - Steel barrel (+0.36..+1.00) extends cleanly forward past the front hand
  const worldShiftX = -0.44 * dir;
  const worldShiftY = 0.02;
  const c = Math.cos(worldTargetRot);
  const s = Math.sin(worldTargetRot);
  const dx = worldShiftX * c + worldShiftY * s;
  const dy = -worldShiftX * s + worldShiftY * c;
  return {
    active: true,
    rotZ: -armRTotal + worldTargetRot,
    scaleX: dir,
    dx,
    dy,
  };
}

export type HandShape = "fist" | "point" | "open" | "thumbs_up" | "thumbs_down";
export type HandFacing = "front" | "back" | "side";
export type HandState = { shape: HandShape; facing: HandFacing; flipThumb: boolean };

/** Resolves the hand render facing from the active body profile (front/back/side/three-quarter) and action hand state. */
export function resolveHandFacing(
  profile: Pick<CharacterProfileLayout, "mode" | "isSide" | "forceBackHands">,
  stateFacing: HandFacing,
  useClapHands = false,
): HandFacing {
  if (profile.forceBackHands) return "back";
  if ((profile.isSide || profile.mode === "three-quarter") && !useClapHands) return "side";
  return stateFacing;
}
export type PropGripKind = "power" | "pinch" | "top-carry" | "none";

const BACK_HAND_ACTIONS = new Set<ActorAction>([
  "sit_type", "sit_write", "sit_idle", "slam_desk", "hands_on_hips", "arms_crossed",
  "write", "work_tool", "carry", "pulling", "sneak", "dive_cover", "row", "crouch_inspect",
  "steer_wheel", "ride_mount", "ride_moto", "dig_shovel", "climb_ladder", "swim_stroke", "podium_speech",
  "gavel_bang", "pour_flask", "steal_grab", "cover_ears", "cover_eyes", "wipe_sweat", "sleep_desk",
]);

const FIST_HAND_ACTIONS = new Set<ActorAction>([
  "arrest", "sword_swing", "aim_weapon", "block_shield", "row", "carry", "slam_desk", "pulling", "work_tool",
  "gavel_bang", "megaphone_shout", "steer_wheel", "ride_mount", "ride_moto", "dig_shovel", "climb_ladder",
  "sit_cheer", "pour_flask", "toast_drink", "binoculars", "telescope_look", "phone_call", "mic_drop",
]);

/**
 * Evaluates anatomical hand shape, front (palm) vs. back (dorsum) facing, and medial thumb orientation
 * for either arm based on the active action and total forearm angle.
 */
export function evaluateHandState(
  action: ActorAction,
  side: "left" | "right",
  armTotalRot: number,
  handShapeOverride?: HandShape,
): HandState {
  const shape: HandShape = handShapeOverride
    ?? (side === "right" && action === "thumbs_up"
      ? "thumbs_up"
      : side === "right" && action === "thumbs_down"
        ? "thumbs_down"
        : side === "right" && HAND_POINT.has(action)
          ? "point"
          : FIST_HAND_ACTIONS.has(action)
            ? "fist"
            : HAND_OPEN.has(action)
              ? "open"
              : "open");
  const facing: HandFacing = BACK_HAND_ACTIONS.has(action) ? "back" : "front";
  // When a forearm bends inward across the torso/desk, flip the thumb to stay on the anatomical top/inner side.
  const inward = side === "left" ? armTotalRot > 0.55 : armTotalRot < -0.55;
  return { shape, facing, flipThumb: inward };
}

/**
 * Ergonomic grip transform for a held item based on forearm angle (`armTotalRot`, where 0 = hanging straight down)
 * and arm side (`"left"` | `"right"`):
 * - Handled tools/weapons (`gavel`, `katana`, `baton`, etc.) angle outward (`±1.15 rad` mirrored per side) so they
 *   extend naturally out from the fist instead of pointing backward up the character's own sleeve.
 * - Handheld upright items (`document`, `scroll`, `book`, `tablet`, etc.) hang downward by their top edge when
 *   the arm hangs down at the side (`cos(armTotalRot) ≥ 0.75`), and flip upright above the fist when raised/presented.
 * - Heavy hanging items (`briefcase`, `lantern`, `astrolabe`) use a `"top-carry"` back-of-hand knuckle grip.
 */
export function heldPropGripTransform(
  style: string | undefined,
  armTotalRot: number,
  side: "left" | "right" = "right",
): { dx: number; dy: number; rotZ: number; pinch: boolean; grip: PropGripKind } {
  if (!style || style === "none") return { dx: 0, dy: 0, rotZ: 0, pinch: false, grip: "none" };
  const sideSign = side === "left" ? -1 : 1;
  if (HANDLED_TOOL_ITEMS.has(style)) {
    return { dx: 0, dy: 0, rotZ: -1.15 * sideSign, pinch: false, grip: "power" };
  }
  if (HEAVY_HANG_ITEMS.has(style)) {
    return { dx: 0, dy: 0, rotZ: 0, pinch: false, grip: "top-carry" };
  }
  if (CARRY_FLIP_ITEMS.has(style)) {
    // Shift flat items outward so the hand pinches the inner margin instead of poking through the center of the page/screen.
    const edgeDx = (style === "smartphone" ? 0.05 : style === "chip" ? 0.08 : 0.11) * sideSign;
    // 0 when arm hangs down (cos ≥ 0.75, |angle| ≤ 41°) -> hold by upper-inner margin;
    // 1 when arm is raised/extended (cos ≤ 0.25, |angle| ≥ 75°) -> hold upright by lower-inner margin.
    const armUp = clamp01((0.75 - Math.cos(armTotalRot)) / 0.5);
    return { dx: edgeDx, dy: (armUp - 1) * 0.22, rotZ: 0, pinch: true, grip: "pinch" };
  }
  return { dx: 0, dy: 0, rotZ: 0, pinch: false, grip: "power" };
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Character lip-sync is disabled project-wide: story characters act silently via expressions,
 * poses, and reactions instead of lip-syncing to narrator voiceover.
 */
export function shouldCharacterLipSync(_spec: Pick<CharacterSpec, "role" | "speaking">): boolean {
  return false;
}

/** Pure Y-axis cylindrical billboard yaw so 2D characters face the camera horizontally without tilting backward on crane shots. */
export function billboardYaw(
  camPos: [number, number, number],
  charPos: [number, number, number],
): number {
  const dx = camPos[0] - charPos[0];
  const dz = camPos[2] - charPos[2];
  if (Math.hypot(dx, dz) < 1e-6) return 0;
  return Math.atan2(dx, dz);
}

/**
 * Eased 0..1 travel along one waypoint leg. `from` and `to` are the speeds at its ends, as multiples of the leg's
 * average (0 and 0 = start and stop, like smoothstep); past 3 the curve would overshoot.
 */
const legEase = (t: number, from: number, to: number) => {
  const a = Math.max(0, Math.min(3, from)), b = Math.max(0, Math.min(3, to));
  return a * (t * t * t - 2 * t * t + t) + t * t * (3 - 2 * t) + b * (t * t * t - t * t);
};

/** Ways of moving that run through a scene change. */
export const TRAVEL_MODES = new Set<Actor3dState["moveMode"]>(["walk", "sprint", "hop", "swim"]);
/** A last waypoint this late in the scene is still being walked to as it ends. */
const FLOW_AT_PCT = 0.97;
/** Seconds to pick up or lose speed after a scene change. */
const SPEED_CHANGE_SEC = 0.5;
/** Where a character with no directions stops: x, farthest and nearest z. */
export const STAGE_EDGE = { x: 11, back: -9, front: 4.5 };
const RUN_SPEED: Partial<Record<ActorAction, number>> = { running: 2.5, run_panic: 3.2 };

/** A character still walking from the last scene with no waypoints: on the same way until told otherwise or at the edge of the stage. */
function keepGoing(spec: PlannedCharacter, startX: number, startZ: number, tSec: number, endSec: number) {
  const { vx, vz, mode } = spec.carry!.move!;
  const speed = Math.hypot(vx, vz) || 1;
  const dx = vx / speed, dz = vz / speed;
  const was = spec.carry!.action;
  // A new action that isn't running stops them when it begins.
  const stops = (a: ActorAction | undefined) => a !== undefined && !RUN_SPEED[a] && (a !== was || a === "standing");
  const stopSec = spec.action !== "standing" && stops(spec.action) ? 0
    : Math.min(Infinity, ...(spec.reactions ?? []).filter(b => stops(b.action)).map(b => (b.atPct ?? 0) * endSec));
  const goal = spec.action !== was ? RUN_SPEED[spec.action] ?? speed : speed;
  const run = (t: number) => {
    const u = Math.max(0, Math.min(SPEED_CHANGE_SEC, t));
    return speed * t + (goal - speed) * ((u * u) / (2 * SPEED_CHANGE_SEC) + Math.max(0, t - SPEED_CHANGE_SEC));
  };
  let d = run(Math.min(tSec, stopSec));
  let moving = true;
  if (tSec > stopSec) {
    const u = Math.min(tSec - stopSec, SPEED_CHANGE_SEC);
    const at = speed + (goal - speed) * Math.min(1, stopSec / SPEED_CHANGE_SEC);
    d += at * (u - (u * u) / (2 * SPEED_CHANGE_SEC));
    moving = u < SPEED_CHANGE_SEC;
  }
  const room = Math.min(
    dx > 1e-6 ? (STAGE_EDGE.x - startX) / dx : dx < -1e-6 ? (-STAGE_EDGE.x - startX) / dx : Infinity,
    dz > 1e-6 ? (STAGE_EDGE.front - startZ) / dz : dz < -1e-6 ? (STAGE_EDGE.back - startZ) / dz : Infinity,
  );
  const slow = Math.min(speed * 0.5, Math.max(0, room) / 2);
  if (d > room - slow) {
    d = slow > 0 ? room - slow * Math.exp(-(d - room + slow) / slow) : Math.min(d, 0);
    if (room - d < 0.05 * Math.max(slow, 1)) moving = false;
  }
  const facing: Actor3dState["facing"] = Math.abs(dz) > Math.abs(dx) * 1.3 ? (dz < 0 ? "back" : "front") : dx > 0 ? "right" : "left";
  return { x: startX + dx * d, z: startZ + dz * d, facing, moveMode: !moving ? "stand" as const : RUN_SPEED[spec.action] ? "sprint" as const : mode };
}

/** Pure deterministic evaluation of a 2D character's 3D world position, natural stride cycle, and timed reactions. */
function evaluateActor3dCore(
  spec: PlannedCharacter,
  frame: number,
  durationFrames: number,
  fps: number,
): Omit<Actor3dState, "turn"> {
  const startX = spec.x ?? SLOT_X[spec.position];
  const startZ = spec.z ?? 2.2;
  const pct = durationFrames <= 1 ? 0 : clamp01(frame / (durationFrames - 1));
  const tSec = frame / Math.max(1, fps);
  const endSec = Math.max(1, durationFrames - 1) / Math.max(1, fps);
  const move = spec.carry?.move;

  let x = startX;
  let y = 0;
  let z = startZ;
  let moveMode: Actor3dState["moveMode"] = "stand";
  let facing: Actor3dState["facing"] = spec.facing ?? (spec.flipX ? "left" : "front");

  let fallLocalT = pct;
  const waypoints = spec.choreography;
  if (waypoints && waypoints.length > 0) {
    const sorted = [...waypoints].sort((a, b) => a.atPct - b.atPct);
    const chain = sorted[0]!.atPct > 0
      ? [{ atPct: 0, x: startX, z: startZ, mode: "stand" as const, facing }, ...sorted]
      : sorted;

    const last = chain[chain.length - 1]!;
    const flows = Boolean(spec.flowsOut) && chain.length > 1 && last.atPct >= FLOW_AT_PCT && TRAVEL_MODES.has(last.mode ?? "walk");
    if (pct <= chain[0]!.atPct && !(move && chain.length > 1)) {
      x = chain[0]!.x;
      z = chain[0]!.z;
      moveMode = chain[0]!.mode ?? "stand";
      if (chain[0]!.facing) facing = chain[0]!.facing;
    } else if (pct >= last.atPct && !flows) {
      x = last.x;
      z = last.z;
      moveMode = "stand";
      if (last.facing) facing = last.facing;
    } else {
      for (let i = 0; i < chain.length - 1; i++) {
        const a = chain[i]!;
        const b = chain[i + 1]!;
        const isLast = i === chain.length - 2;
        if (pct >= a.atPct && (pct <= b.atPct || isLast)) {
          const span = Math.max(1e-5, b.atPct - a.atPct);
          const rawT = clamp01((pct - a.atPct) / span);
          fallLocalT = rawT;
          const mode = b.mode ?? "walk";
          // Speed at each end of the leg: carried in from the last scene, or carried out into the next.
          const along = (from: number, to: number, v: number | undefined) => {
            if (mode === "stand") return to;
            const d = to - from;
            return from + d * legEase(rawT, v !== undefined && Math.abs(d) > 0.05 ? (v * span * endSec) / d : 0, flows && isLast ? 1 : 0);
          };
          x = along(a.x, b.x, i === 0 ? move?.vx : undefined);
          z = along(a.z, b.z, i === 0 ? move?.vz : undefined);
          if (flows && pct >= b.atPct) {
            const past = (tSec - b.atPct * endSec) / (span * endSec);
            x = b.x + (b.x - a.x) * past;
            z = b.z + (b.z - a.z) * past;
          }
          const moving = Math.hypot(b.x - a.x, b.z - a.z) > 0.05;
          moveMode = (mode === "sit" || mode === "swim" || mode === "climb" || mode === "fall") ? mode : (moving ? mode : "stand");
          if (b.facing) facing = b.facing;
          else if (mode === "climb" && !spec.facing) {
            facing = "back";
          } else if (Math.abs(b.z - a.z) > Math.abs(b.x - a.x) * 1.3 && Math.abs(b.z - a.z) > 0.25) {
            facing = b.z < a.z ? "back" : "front";
          } else if (Math.abs(b.x - a.x) > 0.08) {
            facing = b.x > a.x ? "right" : "left";
          }
          break;
        }
      }
    }
  }

  if (move && tSec < 0) {
    x += move.vx * tSec;
    z += move.vz * tSec;
  }

  // A character continuing from the previous scene starts in that state; the scene's own state eases in from it.
  const carry = spec.carry;
  let expression: ActorExpression = carry?.expression ?? spec.expression;
  let prevExpression: ActorExpression = expression;
  let expressionBlend = 1;
  let action: ActorAction = carry?.action ?? spec.action;
  let prevAction: ActorAction = action;
  let actionBlend = 1;
  let headBlend = 1;
  let bodyBlend = 1;
  let actionT = 1;
  let actionStartPct = 0;
  let prevStartPct = 0;
  let fx: CharacterSpec["fx"] = spec.fx ?? carry?.fx;
  let lookAt: string | undefined = spec.lookAt;
  let runStartPct = action === "running" || action === "run_panic" ? 0 : -1;
  const sceneDurSec = Math.max(0.5, durationFrames / Math.max(1, fps));

  if (carry) {
    actionStartPct = -carry.elapsedSec / sceneDurSec;
    prevStartPct = actionStartPct;
  }
  const opening = carry && (spec.action !== "standing" || spec.expression !== "neutral")
    ? [{
        atPct: 0,
        ...(spec.action !== "standing" ? { action: spec.action } : {}),
        ...(spec.expression !== "neutral" ? { expression: spec.expression } : {}),
      }]
    : [];
  const reactions: NonNullable<CharacterSpec["reactions"]> = [...opening, ...(spec.reactions ?? [])];
  if (reactions.length > 0) {
    // atWord beats are resolved to atPct by the render plan; an unresolved one starts at 0.
    const sortedReactions = reactions.map(r => ({ ...r, atPct: r.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct);
    const defaultSpanPct = Math.min(0.15, 0.28 / sceneDurSec);
    const snappySpanPct = Math.min(0.1, 0.14 / sceneDurSec);
    const headLagPct = 2 / Math.max(1, durationFrames);
    const bodyLagPct = 4 / Math.max(1, durationFrames);

    for (const r of sortedReactions) {
      if (pct >= r.atPct) {
        if (r.expression && r.expression !== expression) {
          prevExpression = expression;
          expression = r.expression;
          const exprSpan = SNAPPY_EXPRESSIONS.has(r.expression) ? snappySpanPct : defaultSpanPct;
          expressionBlend = smoothstep(clamp01((pct - r.atPct) / Math.max(1e-4, exprSpan)));
          headBlend = smoothstep(clamp01((pct - r.atPct - headLagPct) / Math.max(1e-4, exprSpan)));
        }
        if (r.fx) fx = r.fx;
        if (r.lookAt) lookAt = r.lookAt;
        if (r.facing) facing = r.facing;
        if (r.action && r.action !== action) {
          prevAction = action;
          action = r.action;
          prevStartPct = actionStartPct;
          actionStartPct = r.atPct;
          const isSnappy = SNAPPY_ACTIONS.has(r.action) || (r.expression ? SNAPPY_EXPRESSIONS.has(r.expression) : false);
          // Story actions, sitting down, standing up, and kneeling ease in and out, without the cartoon wind-up and overshoot.
          const isStory =
            isStoryAction(action) ||
            isStoryAction(prevAction) ||
            isChairSeated(action) !== isChairSeated(prevAction) ||
            isKneeling(action) !== isKneeling(prevAction);
          const actSpan = isStory ? Math.min(0.2, STORY_BLEND_SEC / sceneDurSec) : isSnappy ? snappySpanPct : defaultSpanPct;
          const blend = isStory ? smoothstep : isSnappy ? snappyActingBlend : actingBlend;
          actionT = clamp01((pct - r.atPct) / Math.max(1e-4, actSpan));
          actionBlend = blend(actionT);
          const headT = clamp01((pct - r.atPct - headLagPct) / Math.max(1e-4, actSpan));
          const bodyT = clamp01((pct - r.atPct - bodyLagPct) / Math.max(1e-4, actSpan));
          headBlend = blend(headT);
          bodyBlend = blend(bodyT);
          if (r.action === "running" || r.action === "run_panic" || r.action === "charge") {
            runStartPct = r.atPct;
          }
        }
      }
    }
  }
  const actionElapsedSec = Math.max(0, (pct - actionStartPct) * sceneDurSec);
  const prevActionElapsedSec = Math.max(0, (pct - prevStartPct) * sceneDurSec);

  // Global auto-flee / fast sprint when running or run_panic is active without explicit choreography waypoints:
  // move rapidly away from center/danger instead of running in place slowly.
  const hasWaypoints = Boolean(waypoints && waypoints.length > 0);
  if (!hasWaypoints && move) {
    ({ x, z, moveMode, facing } = keepGoing(spec, startX, startZ, spec.flowsOut ? tSec : Math.min(tSec, endSec), endSec));
  } else if (!hasWaypoints && (action === "running" || action === "run_panic")) {
    moveMode = "sprint";
    const runPct = spec.flowsOut && durationFrames > 1 ? frame / (durationFrames - 1) : pct;
    const elapsedSec = Math.max(0, (runPct - Math.max(0, runStartPct)) * sceneDurSec);
    const fleeDir: -1 | 1 =
      spec.facing === "left" ? -1
        : spec.facing === "right" ? 1
          : spec.flipX ? -1
            : startX < 0 ? -1 : 1;
    const speed = action === "run_panic" ? 3.2 : 2.5;
    x = startX + fleeDir * speed * elapsedSec;
    facing = fleeDir > 0 ? "right" : "left";
  }

  // Grounded locomotion cadence: walk, sprint, hop, swim, sit, climb, fall.
  // Steps keep count from scene to scene.
  const clock = tSec + (carry?.clockSec ?? 0);
  let stridePhase = 0;
  if (moveMode === "walk") {
    stridePhase = clock * 5.2;
    y = Math.abs(Math.sin(stridePhase)) * 0.06;
  } else if (moveMode === "sprint") {
    stridePhase = clock * 9.2;
    y = 0.5 * (1 - Math.cos(2 * stridePhase)) * 0.085;
  } else if (moveMode === "hop") {
    stridePhase = clock * 4.8;
    const u = (clock * 2.1) % 1;
    y = 4 * 0.3 * u * (1 - u); // parabolic gravity arc
  } else if (moveMode === "swim") {
    stridePhase = clock * 3.8;
    y = -0.3 + Math.sin(clock * 2.4) * 0.04;
  } else if (moveMode === "sit") {
    y = -0.24;
  } else if (moveMode === "climb") {
    stridePhase = clock * 3.6;
    y = Math.sin(stridePhase) * 0.04;
  } else if (moveMode === "fall") {
    // Use waypoint-local progress so mid-scene falls descend smoothly with gravity instead of snapping to y = 0.
    const u = clamp01(fallLocalT * 1.15);
    y = Math.max(0, 1.35 * (1 - u * u));
  }

  return { x, y, z, moveMode, stridePhase, facing, expression, prevExpression, expressionBlend, action, prevAction, actionBlend, headBlend, bodyBlend, actionT, actionElapsedSec, prevActionElapsedSec, fx, lookAt };
}

export const TURN_EASE_FRAMES = 6;

/** Grin mouth size (head units) and how far the jaw parts on open syllables. */
export const GRIN_MOUTH_W = 0.27;
export const GRIN_MOUTH_H = 0.118;
export const GRIN_MAX_PART = 0.034;

const SNAPPY_ACTIONS = new Set<ActorAction>([
  "slam_desk", "celebrate", "celebrating", "throw", "sword_swing",
  "block_shield", "charge", "shake_panic", "run_panic", "protest",
  "shove", "gavel_bang", "double_take", "mic_drop", "sit_cheer", "surrender", "steal_grab", "thumbs_up", "thumbs_down", "big_laugh",
  "shrug", "point_viewer",
]);
const SNAPPY_EXPRESSIONS = new Set<ActorExpression>([
  "shocked", "scared", "angry", "smug", "laughing", "grin",
]);

/** Target turn for a facing/move: profile-leaning while walking sideways, three-quarter when standing sideways, 0 for front/back. */
function turnTarget(st: Pick<Actor3dState, "facing" | "moveMode">): number {
  if (st.facing === "front" || st.facing === "back") return 0;
  const sign = st.facing === "right" ? 1 : -1;
  return sign * (st.moveMode === "walk" || st.moveMode === "sprint" || st.moveMode === "hop" ? 0.85 : 0.4);
}

/**
 * The view to draw a character from. Turning passes through the three-quarter view: the front for the first third of a
 * turn, three-quarter for the middle third, then the view the action calls for. Back views switch at once.
 */
export function viewWhileTurning(st: Pick<Actor3dState, "facing" | "moveMode" | "action"> & { turn?: number }): CharacterProfileLayout {
  const layout = resolveCharacterProfileLayout(st.facing, st.moveMode, st.action);
  const threeQuarter = (facing: "left" | "right") => {
    const standing = resolveCharacterProfileLayout(facing, "stand", st.action);
    return standing.isThreeQuarter ? standing : resolveCharacterProfileLayout(facing, "stand", "standing");
  };
  const turn = st.turn ?? turnTarget(st);
  if (layout.isBack) return layout;
  if (layout.dir !== 0) {
    const done = (turn * layout.dir) / Math.abs(turnTarget(st));
    if (done >= 2 / 3) return layout;
    if (done >= 1 / 3) return threeQuarter(layout.dir === 1 ? "right" : "left");
  }
  // Still leaving the direction faced before.
  if (Math.abs(turn) > 0.133 && Math.sign(turn) !== layout.dir) return threeQuarter(turn > 0 ? "right" : "left");
  return resolveCharacterProfileLayout("front", "stand", "standing");
}

/** Position, locomotion, facing, expression and action of one character at a scene frame. */
export function evaluateActor3d(
  spec: PlannedCharacter,
  frame: number,
  durationFrames: number,
  fps: number,
): Actor3dState {
  const st = evaluateActor3dCore(spec, frame, durationFrames, fps);
  // Box-filter the turn target over the last TURN_EASE_FRAMES frames: a linear ease, pure in frame.
  let sum = turnTarget(st);
  for (let k = 1; k < TURN_EASE_FRAMES; k++) {
    sum += turnTarget(evaluateActor3dCore(spec, Math.max(0, frame - k), durationFrames, fps));
  }
  return { ...st, turn: sum / TURN_EASE_FRAMES };
}

type ActionPosture = {
  bodyOffsetY: number;
  torsoTiltZ: number;
  armL: number;
  elbowL: number;
  armR: number;
  elbowR: number;
  headTilt: number;
  /** Set for a story action (storyActions.ts): its legs, fall, head shift, eyes and mouth. */
  story?: StoryPose;
};

const LINE_OF_ACTION: Partial<Record<ActorAction, number>> = {
  sneak: 0.22,
  lean: 0.18,
  charge: 0.2,
  bow_respect: 0.16,
  collapse: -0.2,
  celebrate: -0.12,
  celebrating: -0.12,
  shocked: -0.1,
  gasp: -0.1,
  argue: 0.14,
  shove: 0.24,
  eavesdrop: 0.18,
  steal_grab: 0.22,
  beg_plead: 0.18,
  dig_shovel: 0.16,
  march: 0.08,
  surrender: -0.1,
  double_take: -0.14,
  faint: -0.22,
  sit_cheer: -0.1,
  toast_drink: -0.06,
  thumbs_up: -0.06,
  thumbs_down: 0.1,
  megaphone_shout: -0.12,
};

function hashUnit(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const DEFAULT_PERSONALITY: ActorPersonality = {
  phaseOffset: 0,
  breathRate: 1,
  fidgetCadence: 2.8,
  energyScale: 1,
  blinkPattern: 0.5,
};

/**
 * Deterministic per-character personality parameters hashed from `actorId`.
 * Eliminates robotic lockstep when 2+ characters share a scene.
 */
export function actorPersonality(actorId?: string): ActorPersonality {
  if (!actorId) return DEFAULT_PERSONALITY;
  return {
    phaseOffset: hashUnit(`${actorId}:phase`) * 12,
    breathRate: 0.85 + hashUnit(`${actorId}:breath`) * 0.33,
    fidgetCadence: 2.1 + hashUnit(`${actorId}:fidget`) * 1.5,
    energyScale: 0.85 + hashUnit(`${actorId}:energy`) * 0.35,
    blinkPattern: hashUnit(`${actorId}:blink`),
  };
}

/**
 * Deterministic blink schedule with per-character phase offset and occasional natural double-blink.
 */
/** Returns continuous 0..1 eyelid closure for smooth natural blinks (fast close, gentle open). */
export function actorBlinkAmount(frame: number, actorId?: string): number {
  const key = actorId ?? "default";
  const offset = blinkOffset(key);
  const f = frame + offset;
  if (f < 40) return 0;
  const p = actorPersonality(actorId);
  const evalWindow = (t: number): number => {
    const dt = f - t;
    if (dt < 0 || dt > 4) return 0;
    // Fast 2-frame close (0 -> 0.7 -> 1.0), 1-frame hold, gentler 2-frame open (0.65 -> 0.25)
    if (dt === 0) return 0.55;
    if (dt === 1) return 1.0;
    if (dt === 2) return 0.92;
    if (dt === 3) return 0.52;
    return 0.18;
  };
  let start = 40;
  for (let k = 0; start <= f; k++) {
    const primary = evalWindow(start);
    if (primary > 0) return primary;
    const doubleRoll = hashUnit(`${key}:dbl:${k}`);
    if (doubleRoll < 0.18 + p.blinkPattern * 0.16) {
      const dbl = evalWindow(start + 7);
      if (dbl > 0) return dbl;
    }
    start += 75 + ((k * 37) % 46);
  }
  return 0;
}

export function isActorBlinking(frame: number, actorId?: string): boolean {
  return actorBlinkAmount(frame, actorId) > 0.5;
}

/** Prime-ratio layered wave in [-1, 1] — never repeats on a short robotic sine loop. */
function aperiodicWave(t: number): number {
  return 0.54 * Math.sin(t * 1.13) + 0.31 * Math.sin(t * 2.41 + 1.37) + 0.15 * Math.sin(t * 3.89 + 2.71);
}

type MicroHabitOffset = {
  weightShift: number;
  headCock: number;
  microNod: number;
  handAdjustL: number;
  handAdjustR: number;
};

/**
 * Timed deterministic micro-beat windows every 2.1–3.6 s:
 * natural weight-shift settle, curious head-cock (±0.05 rad), micro-nod, or small hand rest adjustment.
 */
function microHabit(tSec: number, personality: ActorPersonality, actorId?: string): MicroHabitOffset {
  const t = tSec + personality.phaseOffset;
  const cad = personality.fidgetCadence;
  const win = Math.floor(t / cad);
  const u = (t / cad) - win; // 0..1 within window
  // Active during middle 65% of window with smooth settle-in and settle-out
  const env = u < 0.12 || u > 0.82 ? 0 : Math.sin(Math.PI * smoothstep((u - 0.12) / 0.7));
  const key = `${actorId ?? "actor"}:habit:${win}`;
  const kind = Math.floor(hashUnit(key) * 5);
  const dir = hashUnit(`${key}:dir`) < 0.5 ? -1 : 1;
  const e = personality.energyScale * env;
  if (kind === 1) {
    // Natural weight-shift transfer to left/right hip and settle
    return { weightShift: dir * 0.026 * e, headCock: -dir * 0.012 * e, microNod: 0, handAdjustL: dir * 0.03 * e, handAdjustR: dir * 0.03 * e };
  }
  if (kind === 2) {
    // Subtle curious head-cock (±0.05 rad)
    return { weightShift: 0, headCock: dir * 0.05 * e, microNod: 0, handAdjustL: 0, handAdjustR: 0 };
  }
  if (kind === 3) {
    // Subtle listening/thinking micro-nod
    return { weightShift: 0, headCock: 0, microNod: -0.042 * e, handAdjustL: 0, handAdjustR: 0.025 * e };
  }
  if (kind === 4) {
    // Small hand/wrist rest adjustment
    return { weightShift: dir * 0.01 * e, headCock: 0, microNod: 0, handAdjustL: -dir * 0.055 * e, handAdjustR: dir * 0.065 * e };
  }
  // Calm hold/settle beat
  return { weightShift: 0, headCock: 0, microNod: 0, handAdjustL: 0, handAdjustR: 0 };
}

type EmotionPhysics = {
  bounceAmp: number;
  bounceFreq: number;
  torsoLean: number;
  headDroop: number;
  shoulderDelta: number;
  breathMult: number;
  gestureEnergy: number;
  tremorAmp: number;
  rageVibAmp: number;
};

const NEUTRAL_EMOTION_PHYSICS: EmotionPhysics = {
  bounceAmp: 0,
  bounceFreq: 4.5,
  torsoLean: 0,
  headDroop: 0,
  shoulderDelta: 0,
  breathMult: 1,
  gestureEnergy: 1,
  tremorAmp: 0,
  rageVibAmp: 0,
};

/** Emotion-driven full-body posture, tempo, and micro-motion profile. */
export function emotionPhysics(exp: ActorExpression): EmotionPhysics {
  switch (exp) {
    case "excited":
      return { bounceAmp: 0.026, bounceFreq: 5.2, torsoLean: -0.05, headDroop: 0.045, shoulderDelta: 0.026, breathMult: 1.18, gestureEnergy: 1.24, tremorAmp: 0, rageVibAmp: 0 };
    case "happy":
    case "grin":
    case "laughing":
      return { bounceAmp: 0.018, bounceFreq: 4.6, torsoLean: -0.032, headDroop: 0.032, shoulderDelta: 0.018, breathMult: 1.12, gestureEnergy: 1.2, tremorAmp: 0, rageVibAmp: 0 };
    case "angry":
    case "shouting":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: -0.12, headDroop: -0.04, shoulderDelta: 0.038, breathMult: 1.28, gestureEnergy: 1.28, tremorAmp: 0, rageVibAmp: 0.014 };
    case "terrified":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: 0.09, headDroop: -0.05, shoulderDelta: 0.042, breathMult: 1.45, gestureEnergy: 0.9, tremorAmp: 0.018, rageVibAmp: 0 };
    case "scared":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: 0.068, headDroop: -0.038, shoulderDelta: 0.032, breathMult: 1.32, gestureEnergy: 0.92, tremorAmp: 0.011, rageVibAmp: 0 };
    case "sad":
    case "crying":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: 0.075, headDroop: -0.105, shoulderDelta: -0.04, breathMult: 0.72, gestureEnergy: 0.76, tremorAmp: 0, rageVibAmp: 0 };
    case "worried":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: 0.048, headDroop: -0.068, shoulderDelta: -0.026, breathMult: 0.78, gestureEnergy: 0.84, tremorAmp: 0, rageVibAmp: 0 };
    case "smug":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: 0.1, headDroop: 0.068, shoulderDelta: 0.016, breathMult: 0.9, gestureEnergy: 0.88, tremorAmp: 0, rageVibAmp: 0 };
    case "determined":
      return { bounceAmp: 0, bounceFreq: 4.5, torsoLean: -0.07, headDroop: 0.045, shoulderDelta: 0.018, breathMult: 0.96, gestureEnergy: 0.96, tremorAmp: 0, rageVibAmp: 0 };
    default:
      return NEUTRAL_EMOTION_PHYSICS;
  }
}

function blendEmotionPhysics(a: EmotionPhysics, b: EmotionPhysics, t: number): EmotionPhysics {
  return {
    bounceAmp: lerp(a.bounceAmp, b.bounceAmp, t),
    bounceFreq: lerp(a.bounceFreq, b.bounceFreq, t),
    torsoLean: lerp(a.torsoLean, b.torsoLean, t),
    headDroop: lerp(a.headDroop, b.headDroop, t),
    shoulderDelta: lerp(a.shoulderDelta, b.shoulderDelta, t),
    breathMult: lerp(a.breathMult, b.breathMult, t),
    gestureEnergy: lerp(a.gestureEnergy, b.gestureEnergy, t),
    tremorAmp: lerp(a.tremorAmp, b.tremorAmp, t),
    rageVibAmp: lerp(a.rageVibAmp, b.rageVibAmp, t),
  };
}

/**
 * Realistic, smooth C1/C∞ dance kinematics solver:
 * - Lateral hip weight-shift (`hipShiftX`) + double-frequency plié bounce (`bodyOffsetY`)
 * - Alternating grounded step-touch legs & outward knee bends (never rigid vertical sticks)
 * - Phase-lagged opposing arms & flowing elbow follow-through (no windshield-wiper lockstep)
 * - Per-character phase & energy offset so group dancers groove together organically.
 */
function computeDanceKinematics(tSec: number, personality: ActorPersonality) {
  // ~1.48 s per full left-right groove cycle (~81 BPM) with per-character phase offset
  const phase = tSec * Math.PI * 1.35 + personality.phaseOffset * 0.55;
  const amp = 0.9 + (personality.energyScale - 0.85) * 0.36;
  // Smooth 4-bar musical phrase modulation so dancing evolves organically instead of a rigid 1-bar loop
  const phrase = 0.5 + 0.5 * Math.sin(phase * 0.25);

  const sway = Math.sin(phase);
  const plie = Math.pow(Math.cos(phase), 2);
  const hipShiftX = sway * (0.125 + phrase * 0.03) * amp;
  const bodyOffsetY = (-0.052 * plie + 0.012 * (1 - plie)) * amp;
  const torsoTiltZ = (-sway * 0.082 + Math.sin(phase - 0.52) * 0.024) * amp;
  // Subtle 3D body turn into each step so the dancer feels alive and three-dimensional
  const danceTurn = Math.sin(phase - 0.35) * 0.22 * amp;

  // Alternating grounded step-touch legs (C1 smooth unload on opposite foot, continuous soft knee readiness)
  const liftL = Math.pow(Math.max(0, sway), 1.45);
  const liftR = Math.pow(Math.max(0, -sway), 1.45);
  const baseBend = 0.1 + 0.11 * plie;

  const legLRot = -(baseBend + liftL * 0.24) * amp;
  const kneeLRot = (baseBend * 1.2 + liftL * 0.48) * amp;
  const legRRot = (baseBend + liftR * 0.24) * amp;
  const kneeRRot = -(baseBend * 1.2 + liftR * 0.48) * amp;

  // Graceful C∞ opposing arms with musical phrase elevation + silky elbow follow-through
  const armWave = Math.sin(phase - 0.48);
  const armSpan = (0.34 + phrase * 0.12) * amp;
  const armL = -0.64 - armWave * armSpan - Math.sin(phase * 2 - 0.9) * 0.04;
  const armR = 0.64 - armWave * armSpan + Math.sin(phase * 2 - 0.9) * 0.04;

  const elbowWave = Math.sin(phase - 1.08);
  const elbowL = (-0.56 - elbowWave * 0.32) * amp;
  const elbowR = (0.56 - elbowWave * 0.32) * amp;
  const headTilt = (sway * 0.052 + Math.sin(phase - 0.82) * 0.032) * amp;

  return {
    hipShiftX,
    bodyOffsetY,
    torsoTiltZ,
    danceTurn,
    armL,
    elbowL,
    armR,
    elbowR,
    headTilt,
    legLRot,
    kneeLRot,
    legRRot,
    kneeRRot,
    plie,
  };
}

function postureForAction(
  action: ActorAction,
  tSec: number,
  strideSwing: number,
  reachDir: -1 | 1 = 1,
  actionT = tSec,
  travelDir: -1 | 1 = 1,
  personality: ActorPersonality = DEFAULT_PERSONALITY,
  gestureEnergy = 1,
  habit: MicroHabitOffset = { weightShift: 0, headCock: 0, microNod: 0, handAdjustL: 0, handAdjustR: 0 },
  isDead = false,
): ActionPosture {
  const pTime = tSec + personality.phaseOffset;
  const gScale = personality.energyScale * gestureEnergy;
  const sway = aperiodicWave(pTime * 1.45) * 0.042 * gScale;
  const gentlePulse = aperiodicWave(pTime * 2.05 + 0.9) * 0.072 * gScale;
  const d = reachDir;
  const actionElapsedSec = actionT;

  const story = storyPose(action, actionElapsedSec, d);
  if (story) return { ...story, story };

  switch (action) {
    case "pointing":
    case "point_object":
    case "point_viewer":
      return d > 0
        ? { bodyOffsetY: 0, torsoTiltZ: -0.05, armL: -0.32 - strideSwing * 0.4, elbowL: 0.72, armR: 1.25 + sway, elbowR: 0.15, headTilt: -0.03 }
        : { bodyOffsetY: 0, torsoTiltZ: 0.05, armL: -1.25 - sway, elbowL: -0.15, armR: 0.32 + strideSwing * 0.4, elbowR: -0.72, headTilt: 0.03 };
    case "point_up":
      return { bodyOffsetY: 0.02, torsoTiltZ: -0.02, armL: -0.16, elbowL: 0.18, armR: 1.75 + sway, elbowR: 0.85, headTilt: 0.07 };
    case "presenting":
    case "present":
      return {
        bodyOffsetY: aperiodicWave(pTime * 1.3) * 0.007 * gScale,
        torsoTiltZ: -0.02 + habit.weightShift * 0.65,
        armL: -0.52 - sway + habit.handAdjustL * 0.7,
        elbowL: -0.45 + habit.handAdjustL * 0.4,
        armR: 0.62 + sway + habit.handAdjustR * 0.7,
        elbowR: 0.55 + habit.handAdjustR * 0.4,
        headTilt: 0.02 + habit.headCock * 0.75 + habit.microNod * 0.6,
      };
    case "celebrating":
    case "celebrate":
      return { bodyOffsetY: Math.abs(Math.sin(tSec * 2.8)) * 0.05, torsoTiltZ: sway * 0.6, armL: -2.05 - gentlePulse, elbowL: -0.35, armR: 2.05 + gentlePulse, elbowR: 0.35, headTilt: 0.06 };
    case "thinking":
    case "think_chin":
      return {
        bodyOffsetY: aperiodicWave(pTime * 0.95) * 0.005,
        torsoTiltZ: 0.03 + habit.weightShift * 0.7,
        armL: -0.22 + habit.handAdjustL * 0.5,
        elbowL: 0.55,
        armR: 0.72 + sway * 0.3 + habit.handAdjustR * 0.35,
        elbowR: 1.65,
        headTilt: 0.11 + habit.headCock * 0.85 + habit.microNod * 0.5,
      };
    case "holding":
    case "hold_prop":
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.14 - strideSwing * 0.4, elbowL: 0.15, armR: 0.35 + sway * 0.3, elbowR: 0.82, headTilt: 0 };
    case "running":
      return {
        bodyOffsetY: -0.04,
        torsoTiltZ: -0.18 * travelDir,
        armL: -strideSwing * 1.45,
        elbowL: 1.05 * travelDir,
        armR: strideSwing * 1.45,
        elbowR: 1.05 * travelDir,
        headTilt: -0.06 * travelDir,
      };
    case "run_panic": {
      const frantic = Math.sin(tSec * 13.5) * 0.24;
      return { bodyOffsetY: -0.05, torsoTiltZ: -0.24 * travelDir, armL: -1.55 - frantic, elbowL: -0.75, armR: 1.55 + frantic, elbowR: 0.75, headTilt: 0.09 * travelDir };
    }
    case "pulling":
      return { bodyOffsetY: -0.06, torsoTiltZ: 0.16, armL: -0.95 + sway, elbowL: -0.35, armR: 1.0 + sway, elbowR: 0.35, headTilt: -0.07 };
    case "falling":
      return { bodyOffsetY: -0.14, torsoTiltZ: 0.28, armL: -1.75 + gentlePulse, elbowL: -0.35, armR: 1.6 - gentlePulse, elbowR: 0.35, headTilt: 0.12 };
    case "collapse":
      return { bodyOffsetY: -0.24, torsoTiltZ: 0.34, armL: -0.55, elbowL: -0.45, armR: 0.45, elbowR: 0.45, headTilt: -0.16 };
    case "seated_slumped":
      return { bodyOffsetY: -0.22, torsoTiltZ: 0.16, armL: -0.35, elbowL: -0.3, armR: 0.35, elbowR: 0.3, headTilt: -0.24 };
    case "carried":
      return { bodyOffsetY: 0, torsoTiltZ: 0.04, armL: -0.16, elbowL: -0.1, armR: 0.16, elbowR: 0.1, headTilt: -0.15 };
    case "lying": {
      // Side-view supine reclined posture on bed/floor: arms rest on body (+X = up off mattress), gentle breathing when alive, still when dead.
      const breath = isDead ? 0 : Math.sin(pTime * 1.25);
      return {
        bodyOffsetY: breath * 0.01,
        torsoTiltZ: 0.02 + breath * 0.008,
        armL: 0.14 + breath * 0.012,
        elbowL: 0.36,
        armR: 0.24 - breath * 0.012,
        elbowR: 0.48,
        headTilt: -0.06 + breath * 0.012,
      };
    }
    case "sleeping": {
      // Side-view horizontal sleep: slow deep breathing, arms resting naturally over chest/body (+X = up off mattress).
      const breath = Math.sin(pTime * 1.15);
      return {
        bodyOffsetY: breath * 0.014,
        torsoTiltZ: 0.03 + breath * 0.012,
        armL: 0.26 + breath * 0.02,
        elbowL: 0.72,
        armR: 0.10 - breath * 0.012,
        elbowR: 0.22,
        headTilt: -0.10 + breath * 0.02,
      };
    }
    case "sleep_desk": {
      // Seated face/cheek down asleep on folded arms at a desk/table with slow rhythmic breathing.
      const snore = Math.sin(pTime * 1.25);
      return {
        bodyOffsetY: -0.26 - Math.max(0, snore) * 0.012,
        torsoTiltZ: (-0.34 + snore * 0.02) * d,
        armL: -0.52,
        elbowL: 1.72,
        armR: 0.52,
        elbowR: -1.72,
        headTilt: (-0.32 + snore * 0.04) * d,
      };
    }
    case "shocked":
    case "gasp":
      return { bodyOffsetY: 0.02, torsoTiltZ: 0.07, armL: -1.1 - sway, elbowL: -1.25, armR: 1.1 + sway, elbowR: 1.25, headTilt: 0.06 };
    case "shrug":
      return { bodyOffsetY: 0, torsoTiltZ: 0.02, armL: -0.65 - sway, elbowL: -0.95, armR: 0.65 + sway, elbowR: 0.95, headTilt: 0.11 };
    case "facepalm":
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.05, armL: -0.18, elbowL: 0.25, armR: 1.05, elbowR: 1.85, headTilt: -0.15 };
    case "arms_crossed":
      return { bodyOffsetY: 0, torsoTiltZ: 0.02, armL: 0.18, elbowL: 1.15, armR: -0.18, elbowR: -1.15, headTilt: 0.03 };
    case "whisper":
      return { bodyOffsetY: -0.03, torsoTiltZ: -0.1 * d, armL: -0.18, elbowL: 0.2, armR: 0.68, elbowR: 1.55, headTilt: -0.07 * d };
    case "lean":
      return { bodyOffsetY: -0.02, torsoTiltZ: -0.12 * d, armL: -0.22, elbowL: 0.25, armR: 0.28, elbowR: 0.35, headTilt: -0.04 * d };
    case "sneak":
      return { bodyOffsetY: -0.14, torsoTiltZ: -0.16 * travelDir, armL: -0.42 - strideSwing * 0.35, elbowL: 0.65, armR: 0.52 + strideSwing * 0.35, elbowR: 0.72, headTilt: -0.05 * travelDir };
    case "count_fingers":
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.35, elbowL: 0.65, armR: 0.75 + gentlePulse * 0.5, elbowR: 0.95, headTilt: 0.04 };
    case "peek_from_edge":
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.18 * d, armL: -0.28, elbowL: 0.45, armR: 0.38, elbowR: 0.55, headTilt: -0.08 * d };
    case "hand_over": {
      // Bribe / hand-off cycle synced to actionElapsedSec: anticipate -> reach out toward target -> settle
      const cyc = (actionT % 2.4) / 2.4;
      const reach = cyc < 0.2
        ? -0.25 * smoothstep(cyc / 0.2)
        : cyc < 0.55
          ? lerp(-0.25, 1.0, smoothstep((cyc - 0.2) / 0.35))
          : lerp(1.0, 0.15, smoothstep((cyc - 0.55) / 0.45));
      return d > 0
        ? { bodyOffsetY: -0.03 * reach, torsoTiltZ: -0.12 * reach, armL: -0.25 - 0.15 * reach, elbowL: 0.45, armR: 0.35 + 0.95 * reach, elbowR: 0.85 - 0.65 * reach, headTilt: -0.05 * reach }
        : { bodyOffsetY: -0.03 * reach, torsoTiltZ: 0.12 * reach, armL: -0.35 - 0.95 * reach, elbowL: -0.85 + 0.65 * reach, armR: 0.25 + 0.15 * reach, elbowR: -0.45, headTilt: 0.05 * reach };
    }
    case "slam_desk": {
      // Investigation / gavel slam synced to actionElapsedSec: wind-up high -> sharp slam down -> settle
      const cyc = (actionT % 2.2) / 2.2;
      const slam = cyc < 0.26
        ? lerp(0.5, 2.2, smoothstep(cyc / 0.26))
        : cyc < 0.44
          ? lerp(2.2, 0.55, smoothstep((cyc - 0.26) / 0.18))
          : lerp(0.55, 0.72, smoothstep((cyc - 0.44) / 0.56));
      const impact = cyc >= 0.38 && cyc < 0.54 ? -0.06 : 0;
      return {
        bodyOffsetY: impact,
        torsoTiltZ: cyc < 0.26 ? 0.08 : -0.14,
        armL: -0.28,
        elbowL: 0.35,
        armR: slam,
        elbowR: cyc < 0.26 ? 0.75 : 0.25,
        headTilt: cyc < 0.26 ? 0.06 : -0.09,
      };
    }
    case "arrest": {
      // Authoritative arrest / collar-or-neck reach forward toward target
      const thrust = 0.5 + 0.5 * Math.sin(actionT * 2.1);
      return d > 0
        ? { bodyOffsetY: -0.02, torsoTiltZ: -0.1, armL: -0.35, elbowL: 0.6, armR: 1.58 + thrust * 0.18, elbowR: 0.32 - thrust * 0.12, headTilt: -0.04 }
        : { bodyOffsetY: -0.02, torsoTiltZ: 0.1, armL: -1.58 - thrust * 0.18, elbowL: -0.32 + thrust * 0.12, armR: 0.35, elbowR: -0.6, headTilt: 0.04 };
    }
    case "sign_law": {
      // Signing official legislation synced to actionElapsedSec: writing stroke -> triumphant document lift
      const cyc = (actionT % 2.6) / 2.6;
      const lift = cyc > 0.55 ? smoothstep((cyc - 0.55) / 0.3) : 0;
      return {
        bodyOffsetY: 0,
        torsoTiltZ: lerp(-0.1, 0.03, lift),
        armL: lerp(-0.5, -0.35, lift),
        elbowL: 0.85,
        armR: lerp(0.55 + Math.sin(actionT * 9) * 0.08, 1.75, lift),
        elbowR: lerp(0.95, 0.45, lift),
        headTilt: lerp(-0.12, 0.06, lift),
      };
    }
    case "oath": {
      return { bodyOffsetY: 0.01, torsoTiltZ: 0, armL: 0.22, elbowL: 1.45, armR: 1.45 + sway * 0.5, elbowR: 1.25, headTilt: 0.03 };
    }
    case "inspect": {
      const sweep = Math.sin(actionT * 2.3) * 0.22;
      return {
        bodyOffsetY: -0.05,
        torsoTiltZ: -0.15 * d,
        armL: -0.32,
        elbowL: 0.55,
        armR: (0.95 + sweep) * d,
        elbowR: (0.65 - sweep * 0.5) * d,
        headTilt: (-0.08 + sweep * 0.2) * d,
      };
    }
    case "bribe_accept": {
      const cyc = (actionT % 2.4) / 2.4;
      const pocket = cyc < 0.45 ? smoothstep(cyc / 0.45) : 1 - smoothstep((cyc - 0.45) / 0.45);
      return {
        bodyOffsetY: -0.06,
        torsoTiltZ: 0.06 - 0.14 * pocket,
        armL: -0.45 * pocket,
        elbowL: 0.85,
        armR: lerp(0.25, 1.15, pocket),
        elbowR: lerp(1.1, 0.3, pocket),
        headTilt: Math.sin(actionT * 2.8) * 0.1,
      };
    }
    case "protest": {
      const pump = Math.abs(Math.sin(tSec * 3.1));
      return {
        bodyOffsetY: pump * 0.03,
        torsoTiltZ: -0.04,
        armL: -0.45 - pump * 0.35,
        elbowL: -0.55,
        armR: 1.35 + pump * 0.65,
        elbowR: 0.55,
        headTilt: 0.06,
      };
    }
    case "nod": {
      const n = Math.sin(tSec * 3.4);
      return { bodyOffsetY: -Math.max(0, n) * 0.015, torsoTiltZ: 0.015 * n, armL: -0.14, elbowL: 0.24, armR: 0.18, elbowR: -0.24, headTilt: 0.09 * n };
    }
    case "head_shake": {
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.35, elbowL: 0.65, armR: 0.42, elbowR: 0.45, headTilt: Math.sin(tSec * 4.2) * 0.04 };
    }
    case "write": {
      const scribble = Math.sin(tSec * 6.4) * 0.12;
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.06, armL: 0.32, elbowL: 0.55, armR: 0.68 + scribble, elbowR: 0.82 - scribble * 0.6, headTilt: -0.12 };
    }
    case "read": {
      return { bodyOffsetY: -0.01, torsoTiltZ: -0.02, armL: 0.46, elbowL: 0.72, armR: 0.54, elbowR: 0.76, headTilt: -0.11 + Math.sin(tSec * 1.4) * 0.025 };
    }
    case "salute": {
      return { bodyOffsetY: 0.02, torsoTiltZ: 0, armL: -0.08, elbowL: 0.1, armR: 1.42, elbowR: 1.55, headTilt: 0.02 };
    }
    case "carry": {
      const carrySway = Math.sin(tSec * 2.2) * 0.03;
      return {
        bodyOffsetY: -0.05,
        torsoTiltZ: (0.06 + carrySway) * d,
        armL: 0.52 * d,
        elbowL: 0.78 * d,
        armR: 0.52 * d,
        elbowR: 0.78 * d,
        headTilt: -0.03 * d,
      };
    }
    case "row": {
      const pull = Math.sin(tSec * 2.8);
      return { bodyOffsetY: -0.08, torsoTiltZ: 0.14 * pull, armL: 0.45 + 0.42 * pull, elbowL: 0.55 - 0.3 * pull, armR: 0.45 + 0.42 * pull, elbowR: 0.55 - 0.3 * pull, headTilt: -0.04 * pull };
    }
    case "pray": {
      return { bodyOffsetY: -0.02, torsoTiltZ: -0.03, armL: 0.55, elbowL: 0.95, armR: 0.55, elbowR: 0.95, headTilt: -0.14 };
    }
    case "sigh": {
      const ex = 0.5 - 0.5 * Math.cos(Math.min(Math.PI, (actionT % 3.2) * 1.4));
      return { bodyOffsetY: -0.04 * ex, torsoTiltZ: -0.04 * ex, armL: -0.12, elbowL: 0.12, armR: 0.12, elbowR: -0.12, headTilt: -0.12 * ex };
    }
    case "sword_swing": {
      // Dynamic melee slash synced to actionElapsedSec: wind-up overhead -> crisp downward/forward slash -> follow-through
      const cyc = (actionT % 1.4) / 1.4;
      const slash = cyc < 0.28
        ? lerp(0.7, 2.35, smoothstep(cyc / 0.28))
        : cyc < 0.5
          ? lerp(2.35, 0.22, smoothstep((cyc - 0.28) / 0.22))
          : lerp(0.22, 0.85, smoothstep((cyc - 0.5) / 0.5));
      const lunge = cyc >= 0.28 && cyc < 0.55 ? -0.07 : 0;
      return {
        bodyOffsetY: lunge,
        torsoTiltZ: (cyc < 0.28 ? 0.12 : -0.18) * d,
        armL: -0.58 * d,
        elbowL: 0.55 * d,
        armR: slash * d,
        elbowR: (cyc < 0.28 ? 0.65 : 0.15) * d,
        headTilt: -0.06 * d,
      };
    }
    case "aim_weapon": {
      // Shoulder-fired two-handed rifle aim:
      // - Back arm (armL) reaches level across chest to grip the trigger/stock (x ≈ +0.36, y ≈ 0.78)
      // - Front arm (armR) bends slightly at elbow to cradle the wooden forend (x ≈ +0.92, y ≈ 0.78)
      const firePhase = (actionT % 1.0) / 1.0;
      const recoil = firePhase < 0.14 ? Math.sin((firePhase / 0.14) * Math.PI) * -0.09 : Math.sin(actionT * 2.4) * 0.012;
      return {
        bodyOffsetY: -0.04,
        torsoTiltZ: (-0.05 + recoil * 0.3) * d,
        armL: (1.46 + recoil * 0.5) * d,
        elbowL: 0.08 * d,
        armR: (1.28 + recoil) * d,
        elbowR: 0.28 * d,
        headTilt: -0.08 * d,
      };
    }
    case "block_shield": {
      // Braced defensive guard: offhand shield raised high in front, sword arm poised behind
      return {
        bodyOffsetY: -0.08,
        torsoTiltZ: 0.08 * d,
        armL: 1.05 * d,
        elbowL: 0.85 * d,
        armR: -0.35 * d + sway,
        elbowR: 0.65 * d,
        headTilt: -0.05 * d,
      };
    }
    case "charge": {
      // Aggressive battle charge: low forward lunge, weapon raised high
      return {
        bodyOffsetY: -0.08,
        torsoTiltZ: -0.24 * travelDir,
        armL: -0.65 * travelDir - strideSwing * 0.6,
        elbowL: 0.75,
        armR: (1.85 + gentlePulse) * travelDir,
        elbowR: 0.42 * travelDir,
        headTilt: -0.1 * travelDir,
      };
    }
    case "throw": {
      // Overhead wind-up -> crisp forward throw release -> follow-through
      const cyc = (actionT % 1.6) / 1.6;
      const armThrow = cyc < 0.32
        ? lerp(0.5, 2.45, smoothstep(cyc / 0.32))
        : cyc < 0.55
          ? lerp(2.45, 0.35, smoothstep((cyc - 0.32) / 0.23))
          : lerp(0.35, 0.6, smoothstep((cyc - 0.55) / 0.45));
      return {
        bodyOffsetY: cyc >= 0.32 && cyc < 0.58 ? -0.05 : 0,
        torsoTiltZ: (cyc < 0.32 ? 0.16 : -0.18) * d,
        armL: -0.5 * d,
        elbowL: 0.35,
        armR: armThrow * d,
        elbowR: (cyc < 0.32 ? 0.85 : 0.1) * d,
        headTilt: (cyc < 0.32 ? 0.08 : -0.08) * d,
      };
    }
    case "kneel": {
      return {
        bodyOffsetY: -(HIP_Y - KNEEL_HIP_Y),
        torsoTiltZ: -0.06 * d,
        armL: d >= 0 ? -0.22 : -0.32,
        elbowL: d >= 0 ? 0.65 : -0.72,
        armR: d >= 0 ? 0.32 : 0.22,
        elbowR: d >= 0 ? 0.72 : -0.65,
        headTilt: -0.14,
      };
    }
    case "bow_respect": {
      const bow = smoothstep(Math.min(1, actionT / 0.55));
      return {
        bodyOffsetY: -0.12 * bow,
        torsoTiltZ: -0.32 * bow * d,
        armL: -0.12,
        elbowL: 0.22,
        armR: 0.12,
        elbowR: -0.22,
        headTilt: -0.22 * bow,
      };
    }
    case "wave": {
      const wv = Math.sin(tSec * 7.2) * 0.26;
      return {
        bodyOffsetY: 0.01,
        torsoTiltZ: 0.04,
        armL: -0.16,
        elbowL: 0.18,
        armR: 1.95 + wv * 0.4,
        elbowR: 0.65 + wv,
        headTilt: 0.06,
      };
    }
    case "clap": {
      const { strike } = clapPulse(tSec);
      const sway = Math.sin(tSec * 2.6 * Math.PI);
      const ck = clapArmKinematics({
        strike,
        leftShoulderX: -0.36,
        rightShoulderX: 0.36,
        shoulderY: 0.82,
        facingDir: d,
        isProfile: false,
      });
      return {
        bodyOffsetY: -0.012 * strike + 0.02 * (1 - Math.max(0, strike)),
        torsoTiltZ: sway * 0.038,
        armL: ck.armLRot,
        elbowL: ck.elbowLRot,
        armR: ck.armRRot,
        elbowR: ck.elbowRRot,
        headTilt: 0.045 * Math.max(0, strike) + sway * 0.025,
      };
    }
    case "crouch_inspect": {
      // Side-view grounded crouch examining an object/scroll/desk in front with forward-reaching hands.
      const scan = Math.sin(tSec * 2.4);
      return {
        bodyOffsetY: -0.14 + Math.sin(tSec * 2.0) * 0.012,
        torsoTiltZ: -0.14 * d,
        armL: 0.28 * d,
        elbowL: 0.55 * d,
        armR: (0.64 + scan * 0.08) * d,
        elbowR: (0.48 + scan * 0.06) * d,
        headTilt: (-0.10 + Math.sin(tSec * 1.8) * 0.025) * d,
      };
    }
    case "seated_perch": {
      // Perched casually on a beam/ledge/wall with relaxed hands and dangling legs.
      return {
        bodyOffsetY: -0.18,
        torsoTiltZ: sway * 0.04,
        armL: -0.24,
        elbowL: 0.25,
        armR: 0.24,
        elbowR: -0.25,
        headTilt: sway * 0.05,
      };
    }
    case "seated_lounge": {
      // Reclined armchair/parasol pose: torso leaned back, right hand raised casually.
      return {
        bodyOffsetY: -0.22,
        torsoTiltZ: 0.16 * d,
        armL: -0.35,
        elbowL: 0.55,
        armR: 0.78 + Math.sin(tSec * 1.8) * 0.08,
        elbowR: 1.15,
        headTilt: 0.06,
      };
    }
    case "work_tool": {
      // Side-view two-handed bench/tool work: stabilizing hand holds workpiece forward, dominant hand swings tool forward & down.
      const saw = Math.sin(tSec * 7.5);
      return {
        bodyOffsetY: -0.10 + Math.abs(saw) * 0.02,
        torsoTiltZ: (-0.20 - saw * 0.04) * d,
        armL: (0.48 + saw * 0.06) * d,
        elbowL: (0.60 - saw * 0.04) * d,
        armR: (0.72 + saw * 0.22) * d,
        elbowR: (0.68 + saw * 0.22) * d,
        headTilt: (-0.18 + saw * 0.03) * d,
      };
    }
    case "dance": {
      const dk = computeDanceKinematics(tSec, personality);
      return {
        bodyOffsetY: dk.bodyOffsetY,
        torsoTiltZ: dk.torsoTiltZ,
        armL: dk.armL,
        elbowL: dk.elbowL,
        armR: dk.armR,
        elbowR: dk.elbowR,
        headTilt: dk.headTilt,
      };
    }
    case "shake_panic": {
      // High-frequency whole-body rattle/vibration (rattling train car, tremor, or comic panic).
      const vib = Math.sin(tSec * 38);
      return {
        bodyOffsetY: vib * 0.035,
        torsoTiltZ: vib * 0.09,
        armL: -0.82 + vib * 0.08,
        elbowL: -1.1,
        armR: 0.82 - vib * 0.08,
        elbowR: 1.1,
        headTilt: -vib * 0.08,
      };
    }
    case "hold_sign_up": {
      // Both hands holding a readable newspaper/placard/scroll high toward the camera.
      return {
        bodyOffsetY: 0.02,
        torsoTiltZ: sway * 0.02,
        armL: -1.15,
        elbowL: -0.75,
        armR: 1.15,
        elbowR: 0.75,
        headTilt: 0.03,
      };
    }
    case "hands_on_hips": {
      // Classic authority / scoff triangular elbows-out silhouette with clear negative space.
      return {
        bodyOffsetY: -0.02 + aperiodicWave(pTime * 1.1) * 0.006 * gScale,
        torsoTiltZ: 0.06 * d + sway * 0.35,
        armL: -0.78,
        elbowL: -1.35,
        armR: 0.78,
        elbowR: 1.35,
        headTilt: -0.04 * d + habit.headCock,
      };
    }
    case "feet_on_desk": {
      // Boss pose: leaned far back, hands laced behind the head, heels up on the desk.
      return { bodyOffsetY: -0.2, torsoTiltZ: 0.3 * d, armL: -2.5, elbowL: -1.9, armR: 2.5, elbowR: 1.9, headTilt: 0.1 + sway * 0.05 };
    }
    case "tumble": {
      // Comic head-over-heels roll: the whole body cartwheels about once every 0.6 s.
      const spin = (tSec * 10.5) % (Math.PI * 2);
      return { bodyOffsetY: -0.35 + Math.abs(Math.sin(spin / 2)) * 0.25, torsoTiltZ: spin * d, armL: -1.6, elbowL: -1.2, armR: 1.6, elbowR: 1.2, headTilt: -0.2 };
    }
    case "spin_chair": {
      // Seated, arms out, spinning on an office chair (the turn itself is drawn by Character2D3D).
      return { bodyOffsetY: -0.22, torsoTiltZ: Math.sin(tSec * 7) * 0.06, armL: -1.25, elbowL: -0.2, armR: 1.25, elbowR: 0.2, headTilt: 0.12 };
    }
    case "sit_idle": {
      // Seated upright on a chair/bench/stool: relaxed hands resting inward on lap/thighs.
      return {
        bodyOffsetY: -0.18 + aperiodicWave(pTime * 1.0) * 0.006 * gScale,
        torsoTiltZ: sway * 0.03,
        armL: -0.24 + sway * 0.03,
        elbowL: 1.05,
        armR: 0.24 - sway * 0.03,
        elbowR: -1.05,
        headTilt: sway * 0.04 + habit.headCock,
      };
    }
    case "sit_talk": {
      // Seated conversational gesturing in front of chest (press conference, interview, courtroom).
      const g1 = Math.sin(tSec * 4.4);
      const g2 = Math.cos(tSec * 3.1);
      return {
        bodyOffsetY: -0.17 + Math.abs(g1) * 0.01,
        torsoTiltZ: (-0.04 + g2 * 0.035) * d,
        armL: -0.42 + g1 * 0.12,
        elbowL: 1.72 + g2 * 0.25,
        armR: 0.42 - g2 * 0.12,
        elbowR: -1.72 - g1 * 0.25,
        headTilt: g1 * 0.055 - 0.02 * d,
      };
    }
    case "sit_type": {
      // Seated at a desk/computer leaning slightly forward, rapid alternating hands typing inward.
      const tap = Math.sin(tSec * 14.5);
      const bob = Math.sin(tSec * 3.6);
      return {
        bodyOffsetY: -0.18 + bob * 0.008,
        torsoTiltZ: -0.08 * d + bob * 0.02,
        armL: -0.32 + tap * 0.06,
        elbowL: 1.42 + tap * 0.16,
        armR: 0.32 - tap * 0.06,
        elbowR: -1.42 + tap * 0.16,
        headTilt: -0.1 * d + bob * 0.03,
      };
    }
    case "sit_write": {
      // Seated at a desk writing/signing: left hand steadies paper inward, right hand scribes inward.
      const stroke = Math.sin(tSec * 8.2);
      return {
        bodyOffsetY: -0.18,
        torsoTiltZ: -0.1 * d + stroke * 0.015,
        armL: -0.30,
        elbowL: 1.35,
        armR: 0.34 + stroke * 0.10,
        elbowR: -1.45 + stroke * 0.22,
        headTilt: -0.13 * d + stroke * 0.025,
      };
    }
    case "sit_read": {
      // Seated holding/inspecting a book, document, or phone in front of the chest.
      const scan = Math.sin(tSec * 2.4);
      return {
        bodyOffsetY: -0.18,
        torsoTiltZ: -0.05 * d + sway * 0.02,
        armL: -0.38,
        elbowL: 1.85,
        armR: 0.38,
        elbowR: -1.85,
        headTilt: -0.12 * d + scan * 0.055,
      };
    }
    case "sit_shocked": {
      // Seated sudden recoil: torso jolts back, both hands fly up beside head in alarm.
      const jolt = Math.sin(tSec * 16) * 0.04;
      return {
        bodyOffsetY: -0.16 + Math.abs(jolt) * 0.35,
        torsoTiltZ: (0.14 + jolt) * d,
        armL: -1.1 + jolt,
        elbowL: -1.7,
        armR: 1.1 - jolt,
        elbowR: 1.7,
        headTilt: 0.1 * d - jolt,
      };
    }
    case "faceplant": {
      // Comic 90-degree prone splat flat on the ground with splayed limbs.
      return {
        bodyOffsetY: -0.72,
        torsoTiltZ: 1.48 * d,
        armL: -1.25,
        elbowL: -0.35,
        armR: 1.35,
        elbowR: 0.25,
        headTilt: 0.12 * d,
      };
    }
    case "dive_cover": {
      // Low tucked defensive crouch/dive behind cover.
      return {
        bodyOffsetY: -0.42,
        torsoTiltZ: 0.62 * d,
        armL: -1.35,
        elbowL: -1.45,
        armR: 1.25,
        elbowR: 1.4,
        headTilt: -0.22 * d,
      };
    }
    case "sip_cup": {
      // Relaxed deadpan-foil beverage sip: right arm lifts smoothly toward mouth, left rests at hip.
      const sip = Math.max(0, Math.sin(pTime * 1.8));
      return {
        bodyOffsetY: -0.01,
        torsoTiltZ: 0.04 * d,
        armL: -0.58,
        elbowL: -1.1,
        armR: 0.42 + sip * 0.34,
        elbowR: 1.15 + sip * 0.42,
        headTilt: -0.04 - sip * 0.08,
      };
    }
    case "quick_draw": {
      // Wide flexed standoff stance: dominant hand hovering low near hip, zero fidget stillness.
      const microTense = Math.sin(pTime * 12) * 0.015;
      return {
        bodyOffsetY: -0.06,
        torsoTiltZ: -0.05 * d,
        armL: -0.34 + microTense,
        elbowL: -0.32,
        armR: 0.32 - microTense,
        elbowR: 0.58,
        headTilt: 0.02 * d,
      };
    }
    case "finger_wag": {
      // Emphatic scolding point with off-hand anchored on hip and 4.5 Hz finger-wag oscillation.
      const wag = Math.sin(pTime * 14) * 0.18;
      return d > 0
        ? { bodyOffsetY: -0.02, torsoTiltZ: -0.1, armL: -0.75, elbowL: -1.3, armR: 1.05 + wag, elbowR: 0.68 - wag * 0.5, headTilt: -0.04 + wag * 0.12 }
        : { bodyOffsetY: -0.02, torsoTiltZ: 0.1, armL: -1.05 - wag, elbowL: -0.68 + wag * 0.5, armR: 0.75, elbowR: 1.3, headTilt: 0.04 - wag * 0.12 };
    }
    // ── Diplomacy, Conflict & Interpersonal ──────────────────────────────────
    case "handshake": {
      // Smooth reach-out followed by cordial 2.4 Hz handshake pump and polite nod.
      const reach = smoothstep(clamp01(actionElapsedSec / 0.28));
      const pump = Math.sin(actionElapsedSec * 9.5) * 0.13 * reach;
      return d > 0
        ? {
            bodyOffsetY: -0.01 + pump * 0.05,
            torsoTiltZ: -0.07 * reach,
            armL: -0.16 + sway * 0.2,
            elbowL: 0.24,
            armR: 0.78 * reach + pump,
            elbowR: 0.42 * reach - pump * 0.55,
            headTilt: -0.05 * reach + pump * 0.18,
          }
        : {
            bodyOffsetY: -0.01 + pump * 0.05,
            torsoTiltZ: 0.07 * reach,
            armL: -0.78 * reach - pump,
            elbowL: -0.42 * reach + pump * 0.55,
            armR: 0.16 - sway * 0.2,
            elbowR: -0.24,
            headTilt: 0.05 * reach - pump * 0.18,
          };
    }
    case "surrender": {
      // Both hands raised high above shoulders with subtle nervous sway.
      const tremor = Math.sin(pTime * 5.2) * 0.04;
      return {
        bodyOffsetY: 0.01 + Math.abs(tremor) * 0.12,
        torsoTiltZ: 0.04 * d + sway * 0.3,
        armL: -2.28 + tremor,
        elbowL: -0.52,
        armR: 2.28 - tremor,
        elbowR: 0.52,
        headTilt: 0.05 * d + tremor * 0.6,
      };
    }
    case "argue": {
      // Heated debate: forward lean with organic asymmetric alternating arm jabs.
      const j1 = Math.sin(pTime * 7.4) * 0.24 * gScale;
      const j2 = Math.cos(pTime * 5.1) * 0.2 * gScale;
      return {
        bodyOffsetY: -0.03 + Math.abs(j1) * 0.05,
        torsoTiltZ: (-0.12 + j1 * 0.14) * d,
        armL: -0.72 + j2,
        elbowL: 0.85 - j1 * 0.6,
        armR: 0.86 + j1,
        elbowR: -0.78 + j2 * 0.6,
        headTilt: (-0.06 + j1 * 0.18) * d,
      };
    }
    case "shove": {
      // Anticipation coil (0..0.28) -> explosive two-handed push (0.28..0.55) -> settle.
      const cyc = (actionElapsedSec % 1.45) / 1.45;
      const thrust = cyc < 0.26
        ? -smoothstep(cyc / 0.26) * 0.35
        : cyc < 0.5
          ? -0.35 + smoothstep((cyc - 0.26) / 0.24) * 1.35
          : 1 - smoothstep((cyc - 0.5) / 0.5) * 0.6;
      return d > 0
        ? {
            bodyOffsetY: -0.06 + thrust * 0.03,
            torsoTiltZ: (-0.16 * thrust) - 0.04,
            armL: 0.45 + thrust * 0.85,
            elbowL: 0.65 - thrust * 0.58,
            armR: 0.55 + thrust * 0.92,
            elbowR: 0.55 - thrust * 0.52,
            headTilt: -0.05 * thrust,
          }
        : {
            bodyOffsetY: -0.06 + thrust * 0.03,
            torsoTiltZ: (0.16 * thrust) + 0.04,
            armL: -0.55 - thrust * 0.92,
            elbowL: -0.55 + thrust * 0.52,
            armR: -0.45 - thrust * 0.85,
            elbowR: -0.65 + thrust * 0.58,
            headTilt: 0.05 * thrust,
          };
    }
    case "pat_shoulder": {
      // Friendly/ironic shoulder pat: arm reaches out with gentle rhythmic pat arc.
      const pat = Math.pow(Math.max(0, Math.sin(pTime * 6.2)), 1.6) * 0.22;
      return d > 0
        ? {
            bodyOffsetY: -0.01,
            torsoTiltZ: -0.06 + sway * 0.25,
            armL: -0.18,
            elbowL: 0.28,
            armR: 0.96 - pat,
            elbowR: 0.44 + pat * 0.6,
            headTilt: -0.06 + pat * 0.14,
          }
        : {
            bodyOffsetY: -0.01,
            torsoTiltZ: 0.06 + sway * 0.25,
            armL: -0.96 + pat,
            elbowL: -0.44 - pat * 0.6,
            armR: 0.18,
            elbowR: -0.28,
            headTilt: 0.06 - pat * 0.14,
          };
    }
    case "beckon": {
      // Conspiratorial lean-in with curling "come here" hand wave.
      const curl = Math.sin(pTime * 7.8) * 0.28;
      return d > 0
        ? {
            bodyOffsetY: -0.02,
            torsoTiltZ: -0.11 + sway * 0.2,
            armL: -0.24,
            elbowL: 0.45,
            armR: 0.88 + curl * 0.25,
            elbowR: 0.82 + curl,
            headTilt: -0.07 + curl * 0.1,
          }
        : {
            bodyOffsetY: -0.02,
            torsoTiltZ: 0.11 + sway * 0.2,
            armL: -0.88 - curl * 0.25,
            elbowL: -0.82 - curl,
            armR: 0.24,
            elbowR: -0.45,
            headTilt: 0.07 - curl * 0.1,
          };
    }
    case "cover_ears": {
      // Defensive hunch with both palms pressed firmly over ears.
      const flinch = Math.sin(pTime * 11) * 0.025;
      return {
        bodyOffsetY: -0.05 + flinch * 0.2,
        torsoTiltZ: 0.05 * d + flinch,
        armL: -1.45 + flinch,
        elbowL: -1.55,
        armR: 1.45 - flinch,
        elbowR: 1.55,
        headTilt: -0.08 * d + flinch,
      };
    }
    case "cover_eyes": {
      // Both hands shielding eyes/forehead in cringe or refusal to look.
      return {
        bodyOffsetY: -0.04,
        torsoTiltZ: 0.07 * d + sway * 0.3,
        armL: -1.18,
        elbowL: -1.68,
        armR: 1.18,
        elbowR: 1.68,
        headTilt: -0.12 * d + sway * 0.4,
      };
    }
    // ── Media, Courtroom & Modern Tech ───────────────────────────────────────
    case "phone_call": {
      // Right hand holds smartphone cleanly to ear; left hand gestures naturally while talking.
      const talkG = aperiodicWave(pTime * 2.4) * 0.16 * gScale;
      return {
        bodyOffsetY: aperiodicWave(pTime * 1.1) * 0.006,
        torsoTiltZ: 0.03 * d + sway * 0.3,
        armL: -0.34 + talkG,
        elbowL: 0.72 + talkG * 0.8,
        armR: 1.32,
        elbowR: 1.42,
        headTilt: 0.08 + aperiodicWave(pTime * 1.8) * 0.04,
      };
    }
    case "scroll_phone": {
      // Head tilted down, left hand cradles phone, right hand flicks smoothly.
      const flick = Math.pow(Math.max(0, Math.sin(pTime * 4.2)), 2) * 0.14;
      return {
        bodyOffsetY: -0.02,
        torsoTiltZ: -0.06 * d + sway * 0.2,
        armL: -0.38,
        elbowL: 1.48,
        armR: 0.42 + flick * 0.4,
        elbowR: -1.42 + flick,
        headTilt: -0.22 * d + sway * 0.25,
      };
    }
    case "podium_speech": {
      // Authoritative lectern stance: left hand anchors podium, right punctuates speech rhythm.
      const emp = Math.sin(pTime * 3.8) * 0.2 * gScale;
      const alt = Math.cos(pTime * 2.1) * 0.08;
      return {
        bodyOffsetY: 0.01 + Math.abs(emp) * 0.04,
        torsoTiltZ: (-0.05 + alt * 0.4) * d,
        armL: -0.44,
        elbowL: 0.92,
        armR: 0.62 + emp,
        elbowR: 0.88 - emp * 0.5,
        headTilt: -0.02 + emp * 0.14,
      };
    }
    case "gavel_bang": {
      // Crisp judicial strike cycle: wind-up -> fast strike -> hold -> elastic rebound.
      const cyc = (actionElapsedSec % 1.35) / 1.35;
      const swing = cyc < 0.28
        ? -smoothstep(cyc / 0.28) * 0.55 // wind up high
        : cyc < 0.42
          ? -0.55 + Math.pow((cyc - 0.28) / 0.14, 2.0) * 1.55 // fast slam down
          : cyc < 0.56
            ? 1.0 // firm contact hold
            : 1.0 - smoothstep((cyc - 0.56) / 0.44) * 1.0; // smooth rebound
      return {
        bodyOffsetY: -0.03 - Math.max(0, swing) * 0.035,
        torsoTiltZ: (-0.08 * Math.max(0, swing) + 0.04 * Math.max(0, -swing)) * d,
        armL: -0.36,
        elbowL: 0.82,
        armR: 1.48 - swing * 1.05,
        elbowR: 0.72 - swing * 0.52,
        headTilt: -0.06 * Math.max(0, swing) * d,
      };
    }
    case "megaphone_shout": {
      // Projecting voice through megaphone: slight heroic lean-back, right hand raised to mouth.
      const pulse = Math.sin(pTime * 8.2) * 0.06;
      return {
        bodyOffsetY: 0.015 + Math.abs(pulse) * 0.12,
        torsoTiltZ: (0.09 + pulse * 0.4) * d,
        armL: -0.68,
        elbowL: -1.18,
        armR: 1.18 + pulse,
        elbowR: 1.24 - pulse * 0.5,
        headTilt: (0.1 + pulse * 0.6) * d,
      };
    }
    case "take_photo": {
      // Both hands framing camera at eye level with brief shutter-click dip.
      const click = (actionElapsedSec % 1.8) < 0.14 ? 0.06 : 0;
      return {
        bodyOffsetY: -0.02 - click * 0.25,
        torsoTiltZ: -0.06 * d + sway * 0.15,
        armL: -1.08,
        elbowL: -1.48,
        armR: 1.08 + click,
        elbowR: 1.48 - click * 0.5,
        headTilt: -0.05 * d + click * 0.4,
      };
    }
    // ── Science, Espionage & Discovery ───────────────────────────────────────
    case "binoculars": {
      // Twin-handed binoculars held steadily to eyes with slow cinematic horizon sweep.
      const scan = Math.sin(pTime * 1.15);
      return {
        bodyOffsetY: -0.01,
        torsoTiltZ: (-0.05 + scan * 0.04) * d,
        armL: -1.16,
        elbowL: -1.62,
        armR: 1.16,
        elbowR: 1.62,
        headTilt: scan * 0.07 - 0.03 * d,
      };
    }
    case "telescope_look": {
      // Extending brass spyglass forward with both hands, scanning steadily.
      const scan = Math.sin(pTime * 1.05);
      return d > 0
        ? {
            bodyOffsetY: -0.02,
            torsoTiltZ: -0.07 + scan * 0.03,
            armL: 0.78,
            elbowL: 0.92,
            armR: 1.18,
            elbowR: 1.44,
            headTilt: 0.04 + scan * 0.06,
          }
        : {
            bodyOffsetY: -0.02,
            torsoTiltZ: 0.07 - scan * 0.03,
            armL: -1.18,
            elbowL: -1.44,
            armR: -0.78,
            elbowR: -0.92,
            headTilt: -0.04 - scan * 0.06,
          };
    }
    case "eavesdrop": {
      // Leaned sideways toward a wall/door with near hand cupped behind ear.
      const listen = aperiodicWave(pTime * 1.3) * 0.025;
      return d > 0
        ? {
            bodyOffsetY: -0.06,
            torsoTiltZ: -0.22 + listen,
            armL: -0.45,
            elbowL: 0.55,
            armR: 1.32,
            elbowR: 1.46,
            headTilt: -0.14 + listen,
          }
        : {
            bodyOffsetY: -0.06,
            torsoTiltZ: 0.22 - listen,
            armL: -1.32,
            elbowL: -1.46,
            armR: 0.45,
            elbowR: -0.55,
            headTilt: 0.14 - listen,
          };
    }
    case "pour_flask": {
      // Side-view chemistry/alchemy pour: forward lower hand holds receiving beaker, upper hand smoothly tilts flask.
      const pour = smoothstep(0.5 + 0.5 * Math.sin(pTime * 1.8));
      return {
        bodyOffsetY: -0.03,
        torsoTiltZ: -0.10 * d + sway * 0.15,
        armL: 0.44 * d,
        elbowL: 0.88 * d,
        armR: (0.86 + pour * 0.18) * d,
        elbowR: (0.52 + pour * 0.24) * d,
        headTilt: (-0.14 + pour * 0.04) * d,
      };
    }
    case "read_map": {
      // Wide two-handed unfolded map held out at chest height with slow head scanning.
      const scan = Math.sin(pTime * 1.7);
      return {
        bodyOffsetY: -0.01,
        torsoTiltZ: -0.05 * d + sway * 0.2,
        armL: -0.62,
        elbowL: 1.35,
        armR: 0.62,
        elbowR: -1.35,
        headTilt: -0.12 * d + scan * 0.08,
      };
    }
    case "steal_grab": {
      // Low crouched heist reach: cautious pause -> darting grab -> tuck back.
      const cyc = (actionElapsedSec % 1.6) / 1.6;
      const snatch = cyc < 0.35
        ? smoothstep(cyc / 0.35)
        : cyc < 0.55
          ? 1
          : 1 - smoothstep((cyc - 0.55) / 0.45);
      return d > 0
        ? {
            bodyOffsetY: -0.16,
            torsoTiltZ: -0.24 - snatch * 0.08,
            armL: -0.32,
            elbowL: 0.85,
            armR: 0.42 + snatch * 0.78,
            elbowR: 0.92 - snatch * 0.68,
            headTilt: 0.12 - snatch * 0.08,
          }
        : {
            bodyOffsetY: -0.16,
            torsoTiltZ: 0.24 + snatch * 0.08,
            armL: -0.42 - snatch * 0.78,
            elbowL: -0.92 + snatch * 0.68,
            armR: 0.32,
            elbowR: -0.85,
            headTilt: -0.12 + snatch * 0.08,
          };
    }
    // ── Travel, Labor & Exploration ──────────────────────────────────────────
    case "steer_wheel": {
      // Hands gripping car steering wheel / ship helm with smooth counter-steering turns.
      const turn = Math.sin(pTime * 2.2) * 0.22;
      return {
        bodyOffsetY: -0.06 + Math.abs(Math.sin(pTime * 5.2)) * 0.008,
        torsoTiltZ: (-0.06 + turn * 0.28) * d,
        armL: -0.58 + turn,
        elbowL: 1.18 - turn * 0.35,
        armR: 0.58 + turn,
        elbowR: -1.18 - turn * 0.35,
        headTilt: turn * 0.15,
      };
    }
    case "ride_mount": {
      // Seated astride holding reins with rhythmic saddle trot/gallop bounce.
      const bounce = Math.abs(Math.sin(pTime * 7.2));
      return {
        bodyOffsetY: -0.12 + bounce * 0.055,
        torsoTiltZ: (-0.08 + bounce * 0.04) * d,
        armL: -0.48,
        elbowL: 1.15 - bounce * 0.12,
        armR: 0.48,
        elbowR: -1.15 + bounce * 0.12,
        headTilt: 0.03 - bounce * 0.04,
      };
    }
    case "ride_moto": {
      // Realistic side-profile motorcycle riding posture: torso leaned forward into wind, BOTH arms extended forward in facing direction gripping handlebars, subtle engine vibration.
      const vib = Math.sin(pTime * 18) * 0.01;
      const steer = Math.sin(pTime * 3.1) * 0.04;
      const reach = d < 0 ? -1 : 1;
      return {
        bodyOffsetY: -0.08 + vib,
        torsoTiltZ: -0.22 * reach,
        armL: 1.24 * reach + steer,
        elbowL: 0.16 * reach,
        armR: 1.14 * reach + steer,
        elbowR: 0.12 * reach,
        headTilt: 0.14 * reach,
      };
    }
    case "march": {
      // Crisp, disciplined military parade march with synchronized high arm swing.
      const ph = tSec * 6.8;
      const sw = Math.sin(ph) * 0.62;
      return {
        bodyOffsetY: Math.abs(Math.sin(ph)) * 0.035,
        torsoTiltZ: -0.03 * d,
        armL: -sw - 0.08,
        elbowL: Math.max(0, -sw) * 0.55 + 0.18,
        armR: sw + 0.08,
        elbowR: -Math.max(0, sw) * 0.55 - 0.18,
        headTilt: 0.02,
      };
    }
    case "dig_shovel": {
      // Side-view two-handed digging cycle: both hands grip shovel shaft forward for plunge -> scoop & toss arc.
      const cyc = (actionElapsedSec % 1.8) / 1.8;
      const plunge = cyc < 0.32
        ? smoothstep(cyc / 0.32)
        : cyc < 0.58
          ? 1
          : 1 - smoothstep((cyc - 0.58) / 0.42);
      const lift = cyc >= 0.58 ? Math.sin(((cyc - 0.58) / 0.42) * Math.PI) * 0.45 : 0;
      return {
        bodyOffsetY: -0.14 - plunge * 0.06 + lift * 0.05,
        torsoTiltZ: (-0.24 * plunge + 0.12 * lift) * d,
        armL: (0.42 + plunge * 0.26 - lift * 0.32) * d,
        elbowL: (0.58 + plunge * 0.16) * d,
        armR: (0.72 + plunge * 0.22 - lift * 0.42) * d,
        elbowR: (0.48 - plunge * 0.18) * d,
        headTilt: -0.18 * plunge * d,
      };
    }
    case "climb_ladder": {
      // Alternating hand-over-hand upward reach with subtle body pull-up cadence.
      const cl = Math.sin(tSec * 5.2);
      return {
        bodyOffsetY: Math.abs(cl) * 0.04,
        torsoTiltZ: cl * 0.05,
        armL: -1.65 - cl * 0.52,
        elbowL: -0.45 + Math.max(0, cl) * 0.4,
        armR: 1.65 - cl * 0.52,
        elbowR: 0.45 - Math.max(0, -cl) * 0.4,
        headTilt: 0.12 + cl * 0.04,
      };
    }
    case "swim_stroke": {
      // Smooth front-crawl stroke with hydrodynamic lean and head breath turn.
      const st = Math.sin(tSec * 5.6);
      return {
        bodyOffsetY: -0.18 + Math.sin(tSec * 2.8) * 0.03,
        torsoTiltZ: (-0.34 + st * 0.06) * d,
        armL: -1.15 - st * 0.72,
        elbowL: -0.35 - Math.max(0, st) * 0.42,
        armR: 1.15 - st * 0.72,
        elbowR: 0.35 + Math.max(0, -st) * 0.42,
        headTilt: 0.16 * d + st * 0.08,
      };
    }
    // ── Seated Variations & Social Toast ─────────────────────────────────────
    case "sit_raise_hand": {
      // Seated classroom/Q&A/voting pose: right arm raised high with eager gentle wave.
      const wave = Math.sin(pTime * 4.5) * 0.12;
      return {
        bodyOffsetY: -0.17 + Math.abs(wave) * 0.06,
        torsoTiltZ: -0.04 * d,
        armL: -0.26,
        elbowL: 1.05,
        armR: 2.38 + wave,
        elbowR: 0.22 - wave * 0.35,
        headTilt: 0.04 + wave * 0.15,
      };
    }
    case "sit_cheer": {
      // Seated audience/stadium/parliament cheer: enthusiastic alternating high fist pumps.
      const pump = Math.sin(pTime * 7.6);
      return {
        bodyOffsetY: -0.15 + Math.abs(pump) * 0.035,
        torsoTiltZ: pump * 0.05,
        armL: -2.18 + pump * 0.26,
        elbowL: -0.42,
        armR: 2.18 + pump * 0.26,
        elbowR: 0.42,
        headTilt: 0.07 + pump * 0.05,
      };
    }
    case "sit_sleep": {
      // Seated dozing off: slow drowsy head-bob droop, relaxed arms resting inward.
      const snore = Math.sin(pTime * 1.45);
      return {
        bodyOffsetY: -0.22 - Math.max(0, snore) * 0.015,
        torsoTiltZ: 0.09 * d + snore * 0.025,
        armL: -0.22,
        elbowL: 1.18,
        armR: 0.22,
        elbowR: -1.18,
        headTilt: -0.26 * d + snore * 0.075,
      };
    }
    case "toast_drink": {
      // Raising a glass high in a celebratory toast with smooth lift -> clink hold -> gentle lower.
      const cyc = (actionElapsedSec % 2.4) / 2.4;
      const lift = cyc < 0.28
        ? smoothstep(cyc / 0.28)
        : cyc < 0.62
          ? 1
          : 1 - smoothstep((cyc - 0.62) / 0.38) * 0.35;
      return {
        bodyOffsetY: lift * 0.015,
        torsoTiltZ: 0.04 * d * lift,
        armL: -0.52,
        elbowL: -0.95,
        armR: 0.45 + lift * 1.25,
        elbowR: 0.85 - lift * 0.38,
        headTilt: 0.05 * lift,
      };
    }
    case "thumbs_up": {
      // Confident approval: smooth lift to chest-level horizontal extension so the upward thumb silhouette pops, plus a friendly nod.
      const pop = smoothstep(clamp01(actionElapsedSec / 0.24));
      const nod = Math.sin(pTime * 3.2) * 0.045;
      return {
        bodyOffsetY: 0.015 * pop + Math.abs(nod) * 0.12,
        torsoTiltZ: 0.04 * d * pop + sway * 0.25,
        armL: -0.58,
        elbowL: -1.12,
        armR: 0.28 + pop * 0.44,
        elbowR: 0.25 + pop * 0.60,
        headTilt: -0.04 * pop + nod,
      };
    }
    case "thumbs_down": {
      // Roman-emperor / verdict gesture: brief dramatic poise (0..0.24s) -> decisive downward arm extension + stern head tilt.
      const verdict = smoothstep(clamp01((actionElapsedSec - 0.2) / 0.22));
      const settle = actionElapsedSec > 0.42 ? Math.sin((actionElapsedSec - 0.42) * 10) * Math.exp(-(actionElapsedSec - 0.42) * 5) * 0.04 : 0;
      return {
        bodyOffsetY: -0.025 * verdict,
        torsoTiltZ: (-0.06 * verdict + settle) * d,
        armL: -0.52,
        elbowL: -1.05,
        armR: 0.52 + verdict * 0.42 + settle,
        elbowR: 0.58 + verdict * 0.05 - settle * 0.5,
        headTilt: (0.06 * verdict - settle) * d,
      };
    }
    // ── Edutainment Comedy & Retention Beats ─────────────────────────────────
    case "double_take": {
      // Classic twist beat: calm glance (0..0.32s) -> sharp snap-back jolt (0.32..0.52s) -> wide-eyed hold.
      const snap = actionElapsedSec < 0.32
        ? 0
        : smoothstep(clamp01((actionElapsedSec - 0.32) / 0.16));
      const settle = actionElapsedSec > 0.48 ? Math.sin((actionElapsedSec - 0.48) * 14) * Math.exp(-(actionElapsedSec - 0.48) * 4.5) * 0.06 : 0;
      return {
        bodyOffsetY: snap * 0.03 + Math.abs(settle) * 0.2,
        torsoTiltZ: (0.14 * snap + settle) * d,
        armL: -0.24 - snap * 0.68,
        elbowL: 0.35 - snap * 1.25,
        armR: 0.24 + snap * 0.68,
        elbowR: -0.35 + snap * 1.25,
        headTilt: (0.12 * snap + settle * 1.4) * d,
      };
    }
    case "count_money": {
      // Left hand holds stack of bills while right hand rhythmically flips notes.
      const flip = Math.pow(Math.max(0, Math.sin(pTime * 7.8)), 1.5) * 0.24;
      return {
        bodyOffsetY: -0.01,
        torsoTiltZ: -0.04 * d + sway * 0.2,
        armL: -0.44,
        elbowL: 1.42,
        armR: 0.46 + flip * 0.45,
        elbowR: -1.36 + flip,
        headTilt: -0.15 * d + flip * 0.12,
      };
    }
    case "wipe_sweat": {
      // Smooth relief: right forearm lifts to brow -> sweeps across -> drops with a relieved exhale.
      const cyc = (actionElapsedSec % 2.1) / 2.1;
      const lift = cyc < 0.25
        ? smoothstep(cyc / 0.25)
        : cyc < 0.68
          ? 1
          : 1 - smoothstep((cyc - 0.68) / 0.32);
      const sweep = cyc >= 0.25 && cyc < 0.68 ? Math.sin(((cyc - 0.25) / 0.43) * Math.PI) * 0.34 : 0;
      return {
        bodyOffsetY: -0.02 * (1 - lift),
        torsoTiltZ: 0.06 * d * lift,
        armL: -0.24,
        elbowL: 0.42,
        armR: 0.28 + lift * 1.22 - sweep * 0.4,
        elbowR: 0.25 + lift * 1.38 - sweep,
        headTilt: 0.06 * lift - sweep * 0.18,
      };
    }
    case "beg_plead": {
      // Kneeling/crouched earnest plea: clasped hands bobbing upward in appeal.
      const plea = Math.sin(pTime * 6.4) * 0.14;
      return {
        bodyOffsetY: -0.38 + Math.abs(plea) * 0.08,
        torsoTiltZ: -0.16 * d,
        armL: -0.58 + plea * 0.35,
        elbowL: 1.52 + plea * 0.5,
        armR: 0.58 - plea * 0.35,
        elbowR: -1.52 - plea * 0.5,
        headTilt: 0.14 * d + plea * 0.25,
      };
    }
    case "mic_drop": {
      // Confident arm extension (0..0.38s) -> crisp open-hand release flick -> smug lean-back hold.
      const release = smoothstep(clamp01((actionElapsedSec - 0.38) / 0.18));
      return d > 0
        ? {
            bodyOffsetY: release * 0.015,
            torsoTiltZ: 0.1 * release + 0.03,
            armL: -0.68,
            elbowL: -1.15,
            armR: 1.15 + release * 0.14,
            elbowR: 0.24 - release * 0.18,
            headTilt: 0.08 * release,
          }
        : {
            bodyOffsetY: release * 0.015,
            torsoTiltZ: -0.1 * release - 0.03,
            armL: -1.15 - release * 0.14,
            elbowL: -0.24 + release * 0.18,
            armR: 0.68,
            elbowR: 1.15,
            headTilt: -0.08 * release,
          };
    }
    case "faint": {
      // Dramatic two-stage swoon: hand-to-forehead sway (0..0.6s) -> smooth knees-buckling drop (0.6..1.25s).
      const swayP = clamp01(actionElapsedSec / 0.6);
      const drop = smoothstep(clamp01((actionElapsedSec - 0.55) / 0.65));
      return {
        bodyOffsetY: -0.04 * swayP - 0.58 * drop,
        torsoTiltZ: (0.24 * Math.sin(swayP * Math.PI * 0.8) + 1.12 * drop) * d,
        armL: -0.35 - 0.72 * drop,
        elbowL: 0.45 - 0.75 * drop,
        armR: 1.38 * (1 - drop * 0.45),
        elbowR: 1.48 * (1 - drop * 0.85),
        headTilt: (0.18 + 0.22 * drop) * d,
      };
    }
    case "big_laugh": {
      // Head back, both hands on the belly -> doubled over, slapping a knee -> back up.
      const { fold, slap, shake } = bigLaughPulse(actionElapsedSec);
      return {
        bodyOffsetY: -0.02 + shake * 0.035 - fold * 0.1,
        torsoTiltZ: (lerp(0.15, -0.34, fold) + shake * 0.03) * d,
        armL: lerp(-0.52, -0.46, fold) - shake * 0.05,
        elbowL: 1.62 + shake * 0.08,
        armR: lerp(0.52 + shake * 0.05, 0.95 - slap * 0.72, fold),
        elbowR: lerp(-1.62 - shake * 0.08, -0.5 + slap * 0.25, fold),
        headTilt: (lerp(0.2, -0.16, fold) + (shake - 0.5) * 0.09) * d,
      };
    }
    case "standing":
    default: {
      // Aperiodic organic weight shift + timed micro-habits (weight transfer, curious head-cock, hand rest)
      // so standing/listening characters feel alive and never loop robotically.
      const weightShift = aperiodicWave(pTime * 0.85) * 0.015 * personality.energyScale + habit.weightShift;
      return {
        bodyOffsetY: aperiodicWave(pTime * 1.25 + 0.5) * 0.006 * personality.energyScale,
        torsoTiltZ: weightShift,
        armL: -strideSwing * 0.65 - 0.11 + weightShift * 0.5 + habit.handAdjustL,
        elbowL: 0.16 + habit.handAdjustL * 0.6,
        armR: strideSwing * 0.65 + 0.11 + weightShift * 0.5 + habit.handAdjustR,
        elbowR: -0.16 + habit.handAdjustR * 0.6,
        headTilt: aperiodicWave(pTime * 0.72 + 1.1) * 0.018 * personality.energyScale + habit.headCock + habit.microNod,
      };
    }
  }
}

const RHUBARB_MOUTH: Record<string, { w: number; h: number; open: boolean; kind: VisemeKind }> = {
  X: { w: 0.2, h: 0.024, open: false, kind: "closed" },
  A: { w: 0.2, h: 0.028, open: false, kind: "closed" },
  B: { w: 0.21, h: 0.055, open: true, kind: "parted" },
  C: { w: 0.19, h: 0.082, open: true, kind: "parted" },
  D: { w: 0.18, h: 0.105, open: true, kind: "wide" },
  E: { w: 0.15, h: 0.075, open: true, kind: "round" },
  F: { w: 0.13, h: 0.068, open: true, kind: "round" },
  G: { w: 0.2, h: 0.05, open: true, kind: "dental" },
  H: { w: 0.19, h: 0.065, open: true, kind: "tongue" },
};

function expressionCornerBias(exp: ActorExpression): number {
  switch (exp) {
    case "happy":
    case "laughing":
    case "grin":
    case "excited":
      return 0.9;
    case "smug":
      return 0.5;
    case "angry":
    case "shouting":
    case "disgusted":
    case "sad":
    case "crying":
      return -0.85;
    case "worried":
    case "scared":
    case "terrified":
      return -0.6;
    default:
      return 0;
  }
}

const HAND_POINT = new Set<ActorAction>(["pointing", "point_object", "point_viewer", "point_up", "count_fingers"]);
const HAND_OPEN = new Set<ActorAction>([
  "present", "presenting", "shrug", "celebrate", "clap",
  "handshake", "surrender", "shove", "pat_shoulder", "beckon", "cover_ears", "cover_eyes",
  "sit_raise_hand", "wipe_sweat", "beg_plead", "swim_stroke", "faint", "podium_speech", "big_laugh",
]);

/**
 * Rhythmic clapping envelope (~2.6 claps/sec):
 * - fast accelerating snap inward (0..0.18)
 * - brief palm-contact hold (0.18..0.28)
 * - elastic rebound apart (0.28..0.72)
 * - subtle wide wind-up anticipation (0.72..1.0)
 * Returns `strike` (~ -0.08..1.0, where 1 = palms meeting) and `impact` (0..1 comic burst pulse).
 */
export function clapPulse(tSec: number): { strike: number; impact: number } {
  const phase = (((tSec * 2.6) % 1) + 1) % 1;
  let strike: number;
  if (phase < 0.18) {
    strike = Math.pow(phase / 0.18, 2.2);
  } else if (phase < 0.28) {
    strike = 1;
  } else if (phase < 0.72) {
    const u = (phase - 0.28) / 0.44;
    strike = Math.pow(1 - u, 1.6);
  } else {
    const u = (phase - 0.72) / 0.28;
    strike = -0.08 * Math.sin(u * Math.PI);
  }
  const impact = phase >= 0.17 && phase <= 0.34
    ? Math.sin(((phase - 0.17) / 0.17) * Math.PI)
    : 0;
  return { strike, impact };
}

/**
 * Big-laugh cycle (2.8 s): `fold` 0 = head thrown back holding the belly, 1 = doubled over;
 * `slap` 0..1 = the free hand meeting the knee (while folded); `shake` = the "ha-ha-ha" body jolt.
 */
export function bigLaughPulse(elapsedSec: number): { fold: number; slap: number; shake: number } {
  const t = ((elapsedSec % 2.8) + 2.8) % 2.8;
  const fold = smoothstep(clamp01((t - 1.1) / 0.3)) * (1 - smoothstep(clamp01((t - 2.4) / 0.4)));
  const slap = fold * Math.pow(Math.abs(Math.sin((t - 1.25) * 7.2)), 3);
  return { fold, slap, shake: Math.abs(Math.sin(elapsedSec * 15)) };
}

/**
 * Acting curve for action changes: dips to −0.12 by t = 0.2 (anticipation), peaks at 1.08 at t = 0.7
 * (overshoot), settles to exactly 1 at t = 1. Positions keep smoothstep; only poses use this.
 */
export function actingBlend(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.2) return -0.12 * smoothstep(t / 0.2);
  if (t < 0.7) return lerp(-0.12, 1.08, smoothstep((t - 0.2) / 0.5));
  return lerp(1.08, 1, smoothstep((t - 0.7) / 0.3));
}

/** Snappy 4-frame pop-and-settle curve with crisp anticipation (-0.16) and punchy overshoot (1.14). */
export function snappyActingBlend(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.16) return -0.16 * smoothstep(t / 0.16);
  if (t < 0.64) return lerp(-0.16, 1.14, smoothstep((t - 0.16) / 0.48));
  return lerp(1.14, 1, smoothstep((t - 0.64) / 0.36));
}

type Face = {
  browTilt: number;
  browLiftY: number;
  browAsym: number;
  eyeHeight: number;
  mouthWidth: number;
  mouthHeight: number;
  mouthOpen: boolean;
  mouthMood: ActorPose2D3D["mouthMood"];
};

/** Resting (non-speaking) face values for one expression. */
function faceFor(e: ActorExpression): Face {
  const f: Face = { browTilt: 0, browLiftY: 0, browAsym: 0, eyeHeight: 0.115, mouthWidth: 0.2, mouthHeight: 0.024, mouthOpen: false, mouthMood: "neutral" };
  switch (e) {
    case "angry":
    case "determined":
    case "shouting":
      f.browTilt = 0.26;
      f.browLiftY = -0.02;
      break;
    case "suspicious":
    case "disgusted":
      f.browTilt = 0.18;
      f.browAsym = e === "suspicious" ? -0.75 : -0.35;
      f.eyeHeight = 0.08;
      break;
    case "curious":
      f.browLiftY = 0.022;
      f.browAsym = 0.65;
      break;
    case "thinking":
      f.browAsym = 0.45;
      break;
    case "worried":
    case "sad":
    case "scared":
      f.browTilt = -0.22;
      f.browLiftY = 0.015;
      break;
    case "crying":
      f.browTilt = -0.32;
      f.browLiftY = 0.025;
      f.eyeHeight = 0.095;
      break;
    case "terrified":
      f.browTilt = -0.3;
      f.browLiftY = 0.055;
      f.eyeHeight = 0.148;
      break;
    case "surprised":
    case "shocked":
    case "mind_blown":
      f.browLiftY = 0.045;
      f.eyeHeight = 0.135;
      break;
    case "happy":
    case "laughing":
    case "excited":
    case "smug":
    case "grin":
      f.browLiftY = e === "grin" ? 0.03 : 0.02;
      if (e === "smug") f.browAsym = 0.85;
      break;
    case "sleepy":
    case "deadpan":
      f.eyeHeight = 0.055;
      f.browLiftY = -0.015;
      break;
    case "eyes_closed":
    case "dead":
      f.eyeHeight = 0;
      f.browLiftY = -0.02;
      break;
    default:
      break;
  }
  if (e === "shouting") {
    // Resting value only; the yelling mouth is animated in evaluateActorPose.
    Object.assign(f, { mouthWidth: 0.21, mouthHeight: 0.14, mouthOpen: true, mouthMood: "open" });
  } else if (e === "terrified") {
    Object.assign(f, { mouthWidth: 0.17, mouthHeight: 0.115, mouthOpen: true, mouthMood: "open" });
  } else if (e === "crying") {
    Object.assign(f, { mouthWidth: 0.21, mouthHeight: 0.095, mouthOpen: true, mouthMood: "frown" });
  } else if (e === "surprised" || e === "shocked" || e === "mind_blown") {
    Object.assign(f, { mouthWidth: 0.13, mouthHeight: 0.085, mouthOpen: true, mouthMood: "open" });
  } else if (e === "grin") {
    // Closed-jaw toothy grin: both rows of teeth behind a wide smile (teeth part only while talking).
    Object.assign(f, { mouthWidth: GRIN_MOUTH_W, mouthHeight: GRIN_MOUTH_H, mouthOpen: false, mouthMood: "grin" });
  } else if (e === "laughing" || e === "excited" || e === "happy" || e === "smug") {
    const big = e === "laughing" || e === "excited";
    Object.assign(f, { mouthWidth: 0.22, mouthHeight: big ? 0.065 : 0.036, mouthOpen: big, mouthMood: "smile" });
  } else if (e === "angry" || e === "scared") {
    // High-intensity grit-teeth grid mouth (somber worried/sad stay soft frown).
    Object.assign(f, { mouthWidth: 0.21, mouthHeight: 0.072, mouthOpen: true, mouthMood: "grit" });
  } else if (e === "sad" || e === "worried" || e === "disgusted") {
    Object.assign(f, { mouthWidth: 0.19, mouthHeight: 0.03, mouthOpen: false, mouthMood: "frown" });
  }
  return f;
}

/** Stable key per character: its id, else role-position-index. */
export function actorKey(spec: Pick<CharacterSpec, "id" | "role" | "position">, index: number): string {
  return spec.id ?? `${spec.role}-${spec.position ?? "center"}-${index}`;
}

/** Deterministic blink phase (0..89 frames) so characters don't blink in unison. */
export function blinkOffset(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 90;
}

export type NeighborClearance = {
  /** Camera-space horizontal distance to the nearest overlapping neighbor on the character's left (Infinity if clear). */
  gapL: number;
  /** Camera-space horizontal distance to the nearest overlapping neighbor on the character's right (Infinity if clear). */
  gapR: number;
  /** Smooth world [dx, dz] depth offset along the camera forward axis so adjacent 2D billboards never slice through each other. */
  depthNudge: [number, number];
};

/**
 * Computes per-character camera-space horizontal neighbor gaps and smooth depth separation nudges
 * so billboarded 2D characters never slice through each other or poke outstretched arms into a
 * neighbor's torso during orbit camera moves.
 */
export function computeNeighborClearance(
  actors: ReadonlyArray<Pick<Actor3dState, "x" | "z" | "action">>,
  cameraPos: [number, number, number],
  cameraLookAt: [number, number, number],
): NeighborClearance[] {
  const n = actors.length;
  const out: NeighborClearance[] = Array.from({ length: n }, () => ({
    gapL: Infinity,
    gapR: Infinity,
    depthNudge: [0, 0] as [number, number],
  }));
  if (n < 2) return out;

  const rawFx = cameraLookAt[0] - cameraPos[0];
  const rawFz = cameraLookAt[2] - cameraPos[2];
  const fLen = Math.hypot(rawFx, rawFz);
  const fwdX = fLen > 1e-4 ? rawFx / fLen : 0;
  const fwdZ = fLen > 1e-4 ? rawFz / fLen : -1;
  // Right-handed camera-right in XZ (forward × [0,1,0]): when fwd=[0,-1], right=[+1,0].
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const proj = actors.map(a => ({
    r: a.x * rightX + a.z * rightZ,
    d: (a.x - cameraPos[0]) * fwdX + (a.z - cameraPos[2]) * fwdZ,
    skip: a.action === "carried" || a.action === "lying" || a.action === "sleeping",
  }));

  const depthShift = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (proj[i]!.skip) continue;
    for (let j = i + 1; j < n; j++) {
      if (proj[j]!.skip) continue;
      const dr = proj[j]!.r - proj[i]!.r;
      const absDr = Math.abs(dr);
      const dd = proj[j]!.d - proj[i]!.d;
      const absDd = Math.abs(dd);

      // Track camera-horizontal proximity for arm-reach damping whenever depth is close enough to overlap visually.
      if (absDr < 1.85 && absDd < 2.2) {
        if (dr >= 0) {
          out[i]!.gapR = Math.min(out[i]!.gapR, absDr);
          out[j]!.gapL = Math.min(out[j]!.gapL, absDr);
        } else {
          out[i]!.gapL = Math.min(out[i]!.gapL, absDr);
          out[j]!.gapR = Math.min(out[j]!.gapR, absDr);
        }
      }

      // Smooth depth separation when two 2D billboard planes sit nearly co-planar and overlap horizontally.
      if (absDr < 1.65 && absDd < 0.34) {
        const w = clamp01((1.65 - absDr) / 0.45) * clamp01((0.34 - absDd) / 0.34);
        const sign = absDd > 0.01 ? (dd >= 0 ? -1 : 1) : -1;
        const mag = 0.24 * w;
        depthShift[i] += sign * mag;
        depthShift[j] -= sign * mag;
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const s = Math.max(-0.32, Math.min(0.32, depthShift[i]!));
    out[i]!.depthNudge = [s * fwdX, s * fwdZ];
  }
  return out;
}

/** High-energy aggressive/shock actions that cause nearby characters to glance & flinch/lean back. */
const HIGH_ENERGY_AGGRESSIVE = new Set<ActorAction>([
  "slam_desk", "sword_swing", "arrest", "protest", "charge", "throw", "collapse", "run_panic", "shocked", "gasp",
  "argue", "shove", "gavel_bang", "megaphone_shout", "faint", "thumbs_down",
]);
/** High-energy social/presenting actions that draw nearby characters' gaze & sympathetic lean-in/nod. */
const HIGH_ENERGY_SOCIAL = new Set<ActorAction>([
  "hand_over", "presenting", "present", "celebrate", "celebrating", "sign_law", "oath",
  "handshake", "toast_drink", "thumbs_up", "podium_speech", "sit_cheer", "mic_drop", "pat_shoulder", "big_laugh",
]);

/**
 * Detects when another character in the scene triggers a high-energy beat (aggressive/shock action,
 * shouting, presenting/hand-over, or a recent reaction within ~0.5–0.85 s) and returns per-character
 * reactive gaze, flinch/lean-back, or sympathetic nod context.
 */
export function computeSocialContext(
  states: ReadonlyArray<Actor3dState>,
  _fps = 30,
): ActorSocialContext[] {
  const n = states.length;
  const out: ActorSocialContext[] = Array.from({ length: n }, () => ({
    reactiveLean: 0,
    reactiveFlinch: 0,
    reactiveNod: 0,
  }));
  if (n < 2) return out;

  // Score each actor's current "social broadcast" intensity
  const broadcasts = states.map(st => {
    if (st.expression === "dead" || st.action === "carried" || st.action === "lying" || st.action === "sleeping") {
      return { kind: "none" as const, intensity: 0 };
    }
    const recentReaction =
      (st.prevAction !== st.action && st.actionElapsedSec <= 0.8) ||
      (st.prevExpression !== st.expression && st.expressionBlend < 1);
    const isAggressive =
      HIGH_ENERGY_AGGRESSIVE.has(st.action) ||
      st.expression === "shouting" ||
      st.expression === "terrified";
    if (isAggressive) {
      // Strongest right on the beat (<= 0.85 s), gently sustained for active shouting/slamming/protesting
      const burst = st.actionElapsedSec <= 0.85 ? 1 - st.actionElapsedSec * 0.45 : 0.48;
      return { kind: "aggressive" as const, intensity: clamp01(burst) };
    }
    if (HIGH_ENERGY_SOCIAL.has(st.action) && st.actionElapsedSec <= 0.85) {
      return { kind: "social" as const, intensity: clamp01(1 - st.actionElapsedSec * 0.65) };
    }
    if (recentReaction) {
      const decay = st.actionElapsedSec <= 0.8 ? clamp01(1 - st.actionElapsedSec / 0.8) : 0.6;
      return { kind: "glance" as const, intensity: decay * 0.75 };
    }
    return { kind: "none" as const, intensity: 0 };
  });

  for (let i = 0; i < n; i++) {
    const self = states[i]!;
    if (self.expression === "dead" || self.action === "carried" || self.action === "lying" || self.action === "sleeping") continue;
    let bestJ = -1;
    let bestScore = 0;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const bc = broadcasts[j]!;
      if (bc.intensity <= 0.05) continue;
      const other = states[j]!;
      const dist = Math.hypot(other.x - self.x, other.z - self.z);
      if (dist > 7.5) continue;
      const prox = clamp01(1 - dist / 8.5);
      const score = bc.intensity * (0.45 + 0.55 * prox);
      if (score > bestScore) {
        bestScore = score;
        bestJ = j;
      }
    }
    if (bestJ < 0) continue;
    const other = states[bestJ]!;
    const bc = broadcasts[bestJ]!;
    const awaySign = self.x >= other.x ? 1 : -1;
    out[i]!.reactiveGaze = [other.x, EYE_HEIGHT_2D, other.z];
    if (bc.kind === "aggressive") {
      out[i]!.reactiveFlinch = clamp01(bestScore);
      // Lean back away from the active aggressor
      out[i]!.reactiveLean = -awaySign * 0.085 * bestScore;
    } else if (bc.kind === "social") {
      out[i]!.reactiveNod = clamp01(bestScore);
      // Subtle sympathetic lean-in toward the presenter/giver
      out[i]!.reactiveLean = awaySign * 0.042 * bestScore;
    }
  }
  return out;
}

/** All seated actions (used by Character2D3D and pose math as a single source of truth). */
export const SEATED_ACTIONS: ReadonlySet<ActorAction> = new Set<ActorAction>([
  "seated_slumped", "seated_perch", "seated_lounge", "feet_on_desk", "spin_chair",
  "sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked",
  "sit_raise_hand", "sit_cheer", "sit_sleep", "sleep_desk", "wake_startled", "sit_laugh", "sit_eat", "sit_weep",
]);

export function isSeatedAction(action: ActorAction): boolean {
  return SEATED_ACTIONS.has(action);
}

/** Precision hand-contact actions whose joint angles should not receive extra emphasis arm offsets. */
const PRECISION_ARM_ACTIONS = new Set<ActorAction>([
  "clap", "arms_crossed", "facepalm", "salute", "pray", "oath", "carry", "carried", "lying", "sleeping", "seated_slumped", "collapse",
  "crouch_inspect", "seated_perch", "seated_lounge", "work_tool", "hold_sign_up", "dance", "feet_on_desk", "tumble", "spin_chair",
  "sit_type", "sit_write", "sit_read", "sit_shocked",
  "handshake", "cover_ears", "cover_eyes", "phone_call", "scroll_phone", "podium_speech", "gavel_bang", "take_photo",
  "binoculars", "telescope_look", "eavesdrop", "pour_flask", "read_map", "steer_wheel", "ride_mount",
  "climb_ladder", "swim_stroke", "sit_raise_hand", "sit_sleep", "sleep_desk", "toast_drink", "thumbs_up", "thumbs_down", "count_money", "wipe_sweat",
  "beg_plead", "mic_drop", "faint", "big_laugh",
  ...(Object.keys(STORY_ACTIONS) as ActorAction[]),
]);

/** Evaluates grounded, story-driven body language and facial expression for Character2D3D. */
export function evaluateActorPose(
  state: Actor3dState,
  tSec: number,
  talking: boolean,
  mouthShape?: string,
  reachDir: -1 | 1 = 1,
  clearance?: Pick<NeighborClearance, "gapL" | "gapR">,
  context?: ActorPoseContext,
): ActorPose2D3D {
  const personality = actorPersonality(context?.actorId);
  const pTime = tSec + personality.phaseOffset;
  const eb = state.expressionBlend;
  const em = blendEmotionPhysics(emotionPhysics(state.prevExpression), emotionPhysics(state.expression), eb);
  const habit = microHabit(tSec, personality, context?.actorId);

  const strideAmp = state.moveMode === "sprint" ? 0.62 : state.moveMode === "walk" ? 0.24 : state.moveMode === "hop" ? 0.2 : 0;
  const strideSwing = state.moveMode === "stand" ? 0 : Math.sin(state.stridePhase) * strideAmp;
  const travelDir: -1 | 1 = state.facing === "left" ? -1 : 1;

  const prevElapsed = state.prevActionElapsedSec ?? tSec;
  const facingDir: -1 | 1 = state.facing === "left" ? -1 : state.facing === "right" ? 1 : reachDir;
  const pPrev = postureForAction(state.prevAction, tSec, strideSwing, isKneeling(state.prevAction) || isSideViewAction(state.prevAction) ? facingDir : reachDir, prevElapsed, travelDir, personality, em.gestureEnergy, habit, state.prevExpression === "dead");
  const pCurr = postureForAction(state.action, tSec, strideSwing, isKneeling(state.action) || isSideViewAction(state.action) ? facingDir : reachDir, state.actionElapsedSec, travelDir, personality, em.gestureEnergy, habit, state.expression === "dead");
  const b = state.bodyBlend ?? state.actionBlend;
  const hb = state.headBlend ?? state.actionBlend;

  const isDancing = state.action === "dance";
  const isUpright = state.action !== "carried" && state.action !== "lying" && state.action !== "sleeping" && state.action !== "collapse" && state.action !== "faceplant" && state.expression !== "dead";
  const emotionBounce = isUpright && !isDancing && em.bounceAmp > 0 ? Math.abs(Math.sin(pTime * em.bounceFreq)) * em.bounceAmp : 0;
  const emphasisPulse = clamp01(context?.emphasisPulse ?? 0);
  const listenerPulse = clamp01(context?.listenerEmphasisPulse ?? 0);
  const social = context?.social;
  const emphasisBodyPop = isUpright && talking ? emphasisPulse * 0.018 : 0;

  const strideBobY = isUpright && !isDancing && (state.moveMode === "walk" || state.moveMode === "sprint")
    ? 0.5 * (1 + Math.cos(2 * state.stridePhase)) * (state.moveMode === "sprint" ? 0.022 : 0.016)
    : 0;
  const absTurn = Math.abs(state.turn);
  const turnDipY = isUpright && absTurn > 0.15 && absTurn < 0.8
    ? -0.022 * Math.sin(((absTurn - 0.15) / 0.65) * Math.PI)
    : 0;
  const bodyOffsetY = lerp(pPrev.bodyOffsetY, pCurr.bodyOffsetY, b) + emotionBounce + emphasisBodyPop + strideBobY + turnDipY;
  // Natural grounded weight-shift & forward lean matching travel direction (left or right).
  const sprintLean = state.moveMode === "sprint" ? -0.09 * travelDir : 0;
  const swimLean = state.moveMode === "swim" ? (-0.36 + Math.sin(state.stridePhase) * 0.05) * travelDir : 0;
  const walkRock = isDancing ? 0 : state.moveMode === "walk" ? Math.cos(state.stridePhase) * 0.032 : state.moveMode === "sprint" ? Math.cos(state.stridePhase) * 0.05 : 0;
  const rageFxAmp = state.fx === "rage_glow" ? 0.042 : 0;
  const rageVib = isUpright && !isDancing && (em.rageVibAmp > 0 || rageFxAmp > 0) ? Math.sin(tSec * 32) * Math.max(em.rageVibAmp, rageFxAmp) : 0;
  const scareTremor = isUpright && !isDancing && em.tremorAmp > 0 ? Math.sin(tSec * 25.5) * em.tremorAmp : 0;
  const emotionTorsoLean = isUpright && state.moveMode !== "sprint" && state.moveMode !== "swim" ? em.torsoLean * reachDir : 0;
  const socialLean = isUpright && social ? social.reactiveLean : 0;
  const torsoTiltZ = lerp(pPrev.torsoTiltZ, pCurr.torsoTiltZ, b) + walkRock + sprintLean + swimLean + emotionTorsoLean + socialLean + rageVib;

  const transitionArc = b > 0.02 && b < 0.98 ? Math.sin(clamp01(b) * Math.PI) : 0;
  let armLRot = lerp(pPrev.armL, pCurr.armL, b);
  let elbowLRot = lerp(pPrev.elbowL, pCurr.elbowL, b) + Math.max(-0.14, Math.min(0.14, (pCurr.armL - pPrev.armL) * 0.22 * transitionArc));
  let armRRot = lerp(pPrev.armR, pCurr.armR, b);
  let elbowRRot = lerp(pPrev.elbowR, pCurr.elbowR, b) + Math.max(-0.14, Math.min(0.14, (pCurr.armR - pPrev.armR) * 0.22 * transitionArc));

  // Prop-aware natural arm & elbow posture on neutral/relaxed/presenting/walking actions
  // (never overrides explicit combat/gesture actions like sword_swing, slam_desk, clap, shrug, or hand_over).
  const rightProp = context?.rightProp && context.rightProp !== "none" ? context.rightProp : undefined;
  const leftProp = context?.leftProp && context.leftProp !== "none" ? context.leftProp : undefined;
  let propShoulderDrop = 0;
  if (
    isUpright &&
    PROP_POSTURE_ACTIONS.has(state.action) &&
    state.moveMode !== "swim" &&
    state.moveMode !== "climb" &&
    state.moveMode !== "fall"
  ) {
    const micro = aperiodicWave(pTime * 1.15 + 0.4) * 0.045 * personality.energyScale;
    if (rightProp) {
      if (HANDLED_TOOL_ITEMS.has(rightProp)) {
        // Relaxed upper arm + natural bent elbow holding sword/gavel/baton comfortably at waist/chest height
        armRRot = 0.24 + strideSwing * 0.25 + micro;
        elbowRRot = 0.82 + micro * 0.5;
      } else if (VERTICAL_STAFF_ITEMS.has(rightProp)) {
        // Bent-elbow vertical staff/spear/crozier hold beside the shoulder
        armRRot = 0.22 + strideSwing * 0.18 + micro * 0.5;
        elbowRRot = 0.88 + micro * 0.3;
      } else if (TWO_HAND_ITEMS.has(rightProp)) {
        // Braced hip/chest firearm or bow grip; free left arm reaches across to support the fore-end
        armRRot = 0.28 + strideSwing * 0.15 + micro * 0.4;
        elbowRRot = 0.95;
        if (!leftProp) {
          armLRot = 0.32 + strideSwing * 0.15;
          elbowLRot = 0.58;
        }
      } else if (HEAVY_HANG_ITEMS.has(rightProp)) {
        // Heavy hanging carry with subtle weight drop at the shoulder
        armRRot = 0.10 + strideSwing * 0.3;
        elbowRRot = 0.05;
        propShoulderDrop = -0.015;
      } else if (CARRY_FLIP_ITEMS.has(rightProp)) {
        if (ACTIVE_READ_ACTIONS.has(state.action)) {
          // Held up at chest height when presenting/reading/talking
          armRRot = 0.22 + micro;
          elbowRRot = 0.94 + micro * 0.5;
        } else {
          // Relaxed downward carry by top edge when standing/listening/walking
          armRRot = 0.10 + strideSwing * 0.35 + micro * 0.3;
          elbowRRot = 0.12;
        }
      }
    }
    if (leftProp) {
      if (SHIELD_OFFHAND_ITEMS.has(leftProp)) {
        // Bent defensive shield guard across the chest
        armLRot = -0.18 + strideSwing * 0.15 + micro * 0.4;
        elbowLRot = -0.70;
      } else if (leftProp === "torch") {
        // Raised forearm holding torch flame cleanly above shoulder
        armLRot = -0.24 + micro * 0.5;
        elbowLRot = -0.92;
      } else if (leftProp === "lantern") {
        armLRot = -0.10 - strideSwing * 0.3;
        elbowLRot = -0.05;
      } else if (leftProp === "scroll" || leftProp === "tablet") {
        armLRot = -0.18 + micro * 0.4;
        elbowLRot = -0.68;
      }
    }
  }

  // Emotion micro-tremor & narration emphasis gesture accents (skip precision hand-contact actions like clap)
  if (isUpright && !PRECISION_ARM_ACTIONS.has(state.action)) {
    if (em.tremorAmp > 0) {
      armLRot += scareTremor * 1.6;
      armRRot -= scareTremor * 1.6;
    }
    if (em.rageVibAmp > 0) {
      armLRot -= rageVib * 1.4;
      armRRot += rageVib * 1.4;
    }
    if (emphasisPulse > 0 && talking) {
      armRRot += emphasisPulse * 0.12 * reachDir;
      elbowRRot += emphasisPulse * 0.08 * reachDir;
    }
  }

type Legs = { legL: number; kneeL: number; legR: number; kneeR: number };
  const legsFor = (action: ActorAction, expression: ActorExpression, elapsed: number): Legs => {
    const storyLegs = storyPose(action, elapsed, reachDir)?.legs;
    let legLRot = strideSwing;
    let legRRot = -strideSwing;
    // Smooth C∞ asymmetric knee bend: sprint folds smoothly through push-off/recovery and knee drive with no hard corner.
    let kneeLRot =
      state.moveMode === "sprint"
        ? -travelDir * (0.18 + 0.68 * (0.5 - 0.5 * Math.cos(state.stridePhase - 0.55 * travelDir)))
        : state.moveMode === "walk"
          ? -travelDir * Math.max(0, travelDir * legLRot) * 0.85
          : -0.5 * legLRot;
    let kneeRRot =
      state.moveMode === "sprint"
        ? -travelDir * (0.18 + 0.68 * (0.5 - 0.5 * Math.cos(state.stridePhase + Math.PI - 0.55 * travelDir)))
        : state.moveMode === "walk"
          ? -travelDir * Math.max(0, travelDir * legRRot) * 0.85
          : -0.5 * legRRot;

    // Grounded leg stance archetypes when standing (eliminates rigid parallel vertical stick legs).
    if (state.moveMode === "stand" && isUpright) {
      const isWideBrace =
        action === "hands_on_hips" || action === "quick_draw" || action === "slam_desk" ||
        action === "protest" || action === "block_shield" || action === "shake_panic" ||
        action === "argue" || action === "megaphone_shout" || action === "dig_shovel" ||
        expression === "angry" || expression === "shouting";
      const isLunge =
        action === "charge" || action === "sword_swing" || action === "throw" || action === "finger_wag" ||
        action === "shove" || action === "steal_grab";
      if (isWideBrace) {
        legLRot = -0.22;
        legRRot = 0.22;
        kneeLRot = 0.14;
        kneeRRot = -0.14;
      } else if (isLunge) {
        legLRot = -0.26 * reachDir;
        legRRot = 0.34 * reachDir;
        kneeLRot = -0.18 * reachDir;
        kneeRRot = -0.44 * reachDir;
      } else {
        // Relaxed natural contrapposto weight shift
        legLRot = -0.05;
        legRRot = 0.08;
        kneeLRot = 0.02;
        kneeRRot = -0.09;
      }
    }
    if (isUpright && em.tremorAmp > 0 && state.moveMode === "stand") {
      kneeLRot += scareTremor * 2.2;
      kneeRRot -= scareTremor * 2.2;
    }

    if (state.moveMode === "swim") {
      const stroke = Math.sin(state.stridePhase);
      armLRot = 0.85 + stroke * 0.65;
      elbowLRot = 0.35 + Math.max(0, -stroke) * 0.45;
      armRRot = 0.85 - stroke * 0.65;
      elbowRRot = 0.35 + Math.max(0, stroke) * 0.45;
      legLRot = -0.35 + Math.sin(state.stridePhase * 1.8) * 0.22;
      legRRot = -0.35 - Math.sin(state.stridePhase * 1.8) * 0.22;
      kneeLRot = -0.25;
      kneeRRot = -0.25;
    } else if (state.moveMode === "sit") {
      legLRot = 0.72;
      legRRot = 0.68;
      kneeLRot = -0.82;
      kneeRRot = -0.78;
    } else if (state.moveMode === "climb") {
      const cl = Math.sin(state.stridePhase);
      armLRot = 1.15 + cl * 0.55;
      elbowLRot = 0.45;
      armRRot = 1.15 - cl * 0.55;
      elbowRRot = 0.45;
      legLRot = 0.25 - cl * 0.35;
      legRRot = 0.25 + cl * 0.35;
      kneeLRot = -0.55;
      kneeRRot = -0.55;
    } else if (state.moveMode === "fall") {
      const flail = Math.sin(tSec * 6.5) * 0.28;
      armLRot = -0.95 + flail;
      elbowLRot = -0.35;
      armRRot = 0.95 - flail;
      elbowRRot = 0.35;
      legLRot = 0.32;
      legRRot = -0.28;
      kneeLRot = -0.45;
      kneeRRot = -0.45;
    } else if (storyLegs) {
      [legLRot, kneeLRot, legRRot, kneeRRot] = storyLegs;
    } else if (isKneeling(action)) {
      const kDir: -1 | 1 = state.facing === "left" ? -1 : state.facing === "right" ? 1 : reachDir;
      const kl = kneelSideLegs(kDir, 1);
      legLRot = kl.legLRot;
      legRRot = kl.legRRot;
      kneeLRot = kl.kneeLRot;
      kneeRRot = kl.kneeRRot;
    } else if (action === "crouch_inspect") {
      legLRot = 0.34;
      legRRot = -0.22;
      kneeLRot = -0.58;
      kneeRRot = -0.54;
    } else if (action === "work_tool") {
      legLRot = 0.24 * facingDir;
      legRRot = -0.18 * facingDir;
      kneeLRot = -0.34;
      kneeRRot = -0.30;
    } else if (action === "dive_cover") {
      legLRot = 0.72 * reachDir;
      legRRot = 0.48 * reachDir;
      kneeLRot = -1.25;
      kneeRRot = -1.15;
    } else if (action === "faceplant") {
      legLRot = -0.18;
      legRRot = 0.24;
      kneeLRot = -0.15;
      kneeRRot = -0.22;
    } else if (action === "seated_perch") {
      const dangle = Math.sin(tSec * 2.1) * 0.14;
      legLRot = 0.22 + dangle;
      legRRot = 0.18 - dangle;
      kneeLRot = -0.45;
      kneeRRot = -0.45;
    } else if (action === "feet_on_desk") {
      legLRot = 1.35 * reachDir;
      legRRot = 1.25 * reachDir;
      kneeLRot = -0.1;
      kneeRRot = -0.15;
    } else if (action === "tumble") {
      legLRot = 0.9;
      legRRot = -0.6;
      kneeLRot = -1.2;
      kneeRRot = -0.9;
    } else if (action === "spin_chair") {
      legLRot = 0.5;
      legRRot = 0.42;
      kneeLRot = -0.9;
      kneeRRot = -0.85;
    } else if (action === "seated_lounge") {
      legLRot = 0.42;
      legRRot = 0.18;
      kneeLRot = -0.72;
      kneeRRot = -0.32;
    } else if (action === "sit_shocked") {
      legLRot = 0.62;
      legRRot = 0.56;
      kneeLRot = -0.98;
      kneeRRot = -0.94;
    } else if (
      action === "sit_idle" ||
      action === "sit_talk" ||
      action === "sit_type" ||
      action === "sit_write" ||
      action === "sit_read" ||
      action === "sit_raise_hand" ||
      action === "sit_cheer" ||
      action === "sit_sleep" ||
      action === "sleep_desk"
    ) {
      const shift = Math.sin(tSec * 1.4) * 0.03;
      legLRot = 0.48 + shift;
      legRRot = 0.42 - shift;
      kneeLRot = -0.92;
      kneeRRot = -0.88;
    } else if (action === "lying") {
      // Relaxed reclined legs: lower leg rests naturally, upper leg bends gently at the knee; zero motion when dead.
      const breathLeg = expression === "dead" ? 0 : Math.sin(tSec * 1.25) * 0.012;
      legLRot = 0.08 + breathLeg;
      legRRot = 0.22 - breathLeg;
      kneeLRot = -0.14;
      kneeRRot = -0.34;
    } else if (action === "sleeping") {
      // Gently relaxed, slightly bent knees while resting horizontally
      const breathLeg = Math.sin(tSec * 1.15) * 0.02;
      legLRot = 0.14 + breathLeg;
      legRRot = 0.24 - breathLeg;
      kneeLRot = -0.26;
      kneeRRot = -0.38;
    } else if (action === "march") {
      const ph = tSec * 6.8;
      const sw = Math.sin(ph) * 0.48;
      legLRot = sw;
      legRRot = -sw;
      kneeLRot = -Math.max(0, sw) * 1.15;
      kneeRRot = -Math.max(0, -sw) * 1.15;
    } else if (action === "swim_stroke") {
      const kick = Math.sin(tSec * 10.5) * 0.24;
      legLRot = -0.35 + kick;
      legRRot = -0.35 - kick;
      kneeLRot = -0.22;
      kneeRRot = -0.22;
    } else if (action === "climb_ladder") {
      const cl = Math.sin(tSec * 5.2);
      legLRot = 0.28 - cl * 0.36;
      legRRot = 0.28 + cl * 0.36;
      kneeLRot = -0.58;
      kneeRRot = -0.58;
    } else if (action === "ride_mount") {
      const bounce = Math.abs(Math.sin(tSec * 7.2)) * 0.08;
      legLRot = 0.42 + bounce;
      legRRot = -0.28 - bounce;
      kneeLRot = -0.78;
      kneeRRot = -0.78;
    } else if (action === "ride_moto") {
      // Realistic side-profile straddled motorcycle footpeg stance: near thigh forward-down, knee bent cleanly onto footpeg
      const dir = state.facing === "left" ? -1 : 1;
      const vib = Math.sin(tSec * 18) * 0.02;
      legLRot = 0.92 * dir + vib;
      legRRot = 0.92 * dir + vib;
      kneeLRot = -1.12 * dir;
      kneeRRot = -1.12 * dir;
    } else if (action === "beg_plead") {
      legLRot = 0.68;
      legRRot = -0.36;
      kneeLRot = -1.15;
      kneeRRot = -1.22;
    } else if (action === "dance") {
      const dk = computeDanceKinematics(tSec, personality);
      legLRot = dk.legLRot;
      kneeLRot = dk.kneeLRot;
      legRRot = dk.legRRot;
      kneeRRot = dk.kneeRRot;
    } else if (action === "faint") {
      const drop = smoothstep(clamp01((elapsed - 0.55) / 0.65));
      legLRot = -0.05 + drop * 0.38;
      legRRot = 0.08 - drop * 0.24;
      kneeLRot = -0.04 - drop * 0.72;
      kneeRRot = -0.09 - drop * 0.58;
    } else if (action === "big_laugh") {
      const { fold } = bigLaughPulse(elapsed);
      legLRot = lerp(legLRot, 0.22, fold);
      legRRot = lerp(legRRot, 0.24, fold);
      kneeLRot = lerp(kneeLRot, -0.42, fold);
      kneeRRot = lerp(kneeRRot, -0.5, fold);
    }
    return { legL: legLRot, kneeL: kneeLRot, legR: legRRot, kneeR: kneeRRot };
  };
  const mixLegs = (x: Legs, y: Legs, k: number): Legs => ({
    legL: lerp(x.legL, y.legL, k), kneeL: lerp(x.kneeL, y.kneeL, k), legR: lerp(x.legR, y.legR, k), kneeR: lerp(x.kneeR, y.kneeR, k),
  });
  // Legs ease between the old and new action (and expression) like the arms do, so a change never snaps them.
  let legs = legsFor(state.action, state.expression, state.actionElapsedSec);
  if (eb < 1) legs = mixLegs(legsFor(state.action, state.prevExpression, state.actionElapsedSec), legs, eb);
  if (b !== 1) legs = mixLegs(legsFor(state.prevAction, state.prevExpression, prevElapsed), legs, b);
  const { legL: legLRot, kneeL: kneeLRot, legR: legRRot, kneeR: kneeRRot } = legs;

  // Dynamic camera-space arm-reach anti-collision clamp: keeps outstretched arms and held props
  // strictly inside the open midpoint gap between neighboring characters so limbs never penetrate
  // another character's arm or torso (exempting intentional contact/grab actions like carry, arrest, shove, handshake, pat_shoulder, steal_grab).
  const isContactAction =
    state.action === "carry" || state.action === "carried" || state.action === "lying" || state.action === "sleeping" ||
    state.action === "arrest" || state.action === "shove" || state.action === "pat_shoulder" || state.action === "handshake" || state.action === "steal_grab" ||
    state.partnerDir !== undefined ||
    Boolean(STORY_ACTIONS[state.action]?.contact);
  if (clearance && !isContactAction) {
    const UPPER_LEN = 0.34;
    const LOWER_LEN = 0.38;
    const SHOULDER_HALF = 0.38;
    const gapL = clearance.gapL;
    if (gapL !== undefined && gapL < 2.45) {
      const maxReachL = Math.max(0.08, gapL * 0.45 - SHOULDER_HALF);
      const curReachL =
        (armLRot < 0 ? UPPER_LEN * Math.sin(Math.min(Math.PI / 2, -armLRot)) : 0) +
        (armLRot + elbowLRot < 0 ? LOWER_LEN * Math.sin(Math.min(Math.PI / 2, -(armLRot + elbowLRot))) : 0);
      if (curReachL > maxReachL) {
        const ratio = clamp01(maxReachL / (UPPER_LEN + LOWER_LEN));
        const maxAngle = Math.asin(Math.min(0.98, ratio));
        if (armLRot < -maxAngle * 0.82) armLRot = -maxAngle * 0.82;
        const foreL = armLRot + elbowLRot;
        if (foreL < -maxAngle) elbowLRot = -maxAngle - armLRot;
      }
    }
    const gapR = clearance.gapR;
    if (gapR !== undefined && gapR < 2.45) {
      // Extra margin when holding a flat prop (document/scroll/tablet) so the prop edge stays clear of the neighbor's chest.
      const propMargin = rightProp && rightProp !== "none" ? 0.08 : 0;
      const maxReachR = Math.max(0.08, gapR * 0.45 - SHOULDER_HALF - propMargin);
      const curReachR =
        (armRRot > 0 ? UPPER_LEN * Math.sin(Math.min(Math.PI / 2, armRRot)) : 0) +
        (armRRot + elbowRRot > 0 ? LOWER_LEN * Math.sin(Math.min(Math.PI / 2, armRRot + elbowRRot)) : 0);
      if (curReachR > maxReachR) {
        const ratio = clamp01(maxReachR / (UPPER_LEN + LOWER_LEN));
        const maxAngle = Math.asin(Math.min(0.98, ratio));
        if (armRRot > maxAngle * 0.82) armRRot = maxAngle * 0.82;
        const foreR = armRRot + elbowRRot;
        if (foreR > maxAngle) elbowRRot = maxAngle - armRRot;
      }
    }
  }

  const headShakeX = state.action === "head_shake"
    ? Math.sin(tSec * 5.2) * 0.055
    : state.action === "shake_panic"
      ? Math.sin(tSec * 44) * 0.045
      : state.action === "double_take"
        ? (state.actionElapsedSec < 0.32 ? -0.035 * reachDir : 0.052 * reachDir * smoothstep(clamp01((state.actionElapsedSec - 0.32) / 0.14)))
        : state.action === "binoculars" || state.action === "telescope_look"
          ? Math.sin(tSec * 1.15) * 0.028
          : state.action === "read_map"
            ? Math.sin(tSec * 1.7) * 0.022
            : 0;
  const actionHeadTilt = lerp(pPrev.headTilt, pCurr.headTilt, hb);
  const lineOfAction = lerp(LINE_OF_ACTION[state.prevAction] ?? 0, LINE_OF_ACTION[state.action] ?? 0, b);

  // Subtle organic breathing (seeded per character & scaled by emotion) and aperiodic head micro-motion.
  const isDead = state.expression === "dead";
  const isLaughing = state.expression === "laughing";
  const laughBounce = isLaughing ? Math.abs(Math.sin(pTime * 9.5)) : 0;
  const breathFreq = state.action === "sleeping" ? 1.15 : state.action === "lying" ? 1.25 : 1.8 * personality.breathRate * em.breathMult;
  const breathAmp = isDead ? 0 : state.action === "sleeping" ? 0.024 : state.action === "lying" ? 0.018 : 0.012;
  const breathScaleY = 1 + Math.sin(pTime * breathFreq) * breathAmp + laughBounce * 0.018;
  const talkHeadAccent = isDead
    ? 0
    : talking
      ? aperiodicWave(pTime * 3.8) * 0.028 * personality.energyScale
      : aperiodicWave(pTime * 0.95 + 0.6) * 0.014 * personality.energyScale;
  const listenerNod = !talking && isUpright ? -listenerPulse * 0.045 : 0;
  const socialNod = isUpright && social ? -social.reactiveNod * 0.042 + social.reactiveFlinch * 0.035 : 0;
  // A small head nod rides every action change, plus emotion chin-up/droop, spine counter-tilt & reactive nods.
  const headCounterTilt = isUpright ? -emotionTorsoLean * 0.35 : 0;
  const headTiltZ =
    actionHeadTilt +
    headCounterTilt +
    talkHeadAccent +
    (isUpright ? em.headDroop : 0) +
    listenerNod +
    socialNod +
    0.06 * Math.sin(Math.PI * state.actionT) +
    (isLaughing ? Math.sin(pTime * 9.5) * 0.04 : 0);

  // Facial expressions, eased from the previous expression after a reaction.
  const fPrev = faceFor(state.prevExpression);
  const fCurr = faceFor(state.expression);
  const browTilt = lerp(fPrev.browTilt, fCurr.browTilt, eb);
  const browAsym = lerp(fPrev.browAsym, fCurr.browAsym, eb);
  const emphasisBrow = talking ? emphasisPulse * 0.018 : listenerPulse * 0.012;
  const socialBrow = social ? social.reactiveFlinch * 0.022 : 0;
  const browLiftY = lerp(fPrev.browLiftY, fCurr.browLiftY, eb) + emphasisBrow + socialBrow;
  const eyeHeight = state.action === "sit_sleep" || state.action === "sleep_desk" || state.action === "sleeping"
    ? 0.02
    : state.action === "faint" && state.actionElapsedSec > 0.7
      ? lerp(lerp(fPrev.eyeHeight, fCurr.eyeHeight, eb), 0.02, smoothstep(clamp01((state.actionElapsedSec - 0.7) / 0.35)))
      : lerp(fPrev.eyeHeight, fCurr.eyeHeight, eb);
  const headPopScale =
    state.prevExpression !== state.expression && hb > 0 && hb < 1
      ? 1 + 0.07 * Math.sin(Math.min(1, hb) * Math.PI)
      : 1;

  // Story-action extras: the fall, head shift and shut eyes ease in and out with the body.
  const sPrev = pPrev.story;
  const sCurr = pCurr.story;
  const bc = clamp01(b);
  const extra = (pick: (s: StoryPose) => number) => lerp(sPrev ? pick(sPrev) : 0, sCurr ? pick(sCurr) : 0, bc);
  const eyesShut = extra(s => s.eyesShut);
  const storyEyeHeight = eyesShut > 0.96 ? 0 : lerp(eyeHeight, 0.012, eyesShut);

  // Mouth: strictly closed/expressive unless this character is actually speaking.
  let mouthWidth = 0.2;
  let mouthHeight = 0.024;
  let mouthOpen = false;
  let mouthMood: ActorPose2D3D["mouthMood"] = "neutral";
  let visemeKind: VisemeKind = "closed";
  const mouthCornerBias = lerp(expressionCornerBias(state.prevExpression), expressionCornerBias(state.expression), eb);

  if (talking) {
    if (mouthShape && RHUBARB_MOUTH[mouthShape]) {
      const m = RHUBARB_MOUTH[mouthShape]!;
      mouthWidth = m.w;
      mouthHeight = m.h;
      mouthOpen = m.open;
      visemeKind = m.kind;
    } else {
      const talkAmp = 0.5 + 0.5 * Math.sin(tSec * 11.0) * Math.cos(tSec * 4.3);
      mouthHeight = 0.032 + talkAmp * 0.062;
      mouthWidth = mouthHeight > 0.06 ? 0.17 : 0.2;
      mouthOpen = mouthHeight > 0.04;
      visemeKind = mouthHeight > 0.08 ? "wide" : mouthOpen ? "parted" : "closed";
    }
    if (mouthOpen) {
      mouthMood = mouthCornerBias >= 0.45 ? "smile" : mouthCornerBias <= -0.45 ? "frown" : "open";
    } else {
      mouthMood = mouthCornerBias >= 0.45 ? "smile" : mouthCornerBias <= -0.45 ? "frown" : "neutral";
    }
  } else {
    const fm = eb >= 0.5 ? fCurr : fPrev;
    mouthWidth = lerp(fPrev.mouthWidth, fCurr.mouthWidth, eb);
    mouthHeight = lerp(fPrev.mouthHeight, fCurr.mouthHeight, eb);
    mouthOpen = fm.mouthOpen;
    mouthMood = fm.mouthMood;
    visemeKind = mouthOpen ? (mouthHeight > 0.09 ? "wide" : "parted") : "closed";
  }
  // Grin: the teeth stay on screen while talking; syllables part the jaw instead of replacing the smile.
  if (state.expression === "grin" && eb >= 0.5) {
    const parted = talking && mouthOpen ? Math.max(0, Math.min(1, (mouthHeight - 0.035) / 0.07)) : 0;
    mouthWidth = GRIN_MOUTH_W - parted * 0.02;
    mouthHeight = GRIN_MOUTH_H + parted * GRIN_MAX_PART;
    mouthOpen = parted > 0;
    mouthMood = "grin";
  }
  // Shouting: a wide, jaw-dropping yell that pulses in bursts (two-syllable rhythm), eased in with the reaction.
  if (!talking && state.expression === "shouting" && eb >= 0.5) {
    const yell = 0.5 + 0.5 * Math.sin(tSec * 13) * Math.cos(tSec * 3.1);
    mouthHeight = 0.11 + 0.07 * Math.abs(yell);
    mouthWidth = 0.19 + 0.04 * (1 - Math.abs(yell));
    mouthOpen = true;
    mouthMood = "open";
  } else if (!talking && state.action === "big_laugh" && b >= 0.5) {
    // Roaring laugh: a wide smile whose jaw pumps with each "ha"
    mouthHeight = 0.13 + bigLaughPulse(state.actionElapsedSec).shake * 0.07;
    mouthWidth = 0.3;
    mouthOpen = true;
    mouthMood = "smile";
  } else if (!talking && sCurr?.mouth && b >= 0.5) {
    mouthWidth = sCurr.mouth.w;
    mouthHeight = sCurr.mouth.h;
    mouthOpen = sCurr.mouth.h > 0.04;
    mouthMood = sCurr.mouth.mood === "frown" && !mouthOpen ? "frown" : sCurr.mouth.mood;
  } else if (!talking && state.expression === "terrified" && eb >= 0.5) {
    // Terrified: trembling open mouth quiver
    const quiver = Math.sin(tSec * 28) * 0.012;
    mouthHeight = 0.115 + quiver;
    mouthWidth = 0.17 - quiver * 0.5;
    mouthOpen = true;
    mouthMood = "open";
  } else if (!talking && state.expression === "crying" && eb >= 0.5) {
    // Crying: rhythmic sobbing open frown
    const sob = Math.abs(Math.sin(tSec * 8.5));
    mouthHeight = 0.085 + sob * 0.03;
    mouthWidth = 0.21;
    mouthOpen = true;
    mouthMood = "frown";
  } else if (!talking && (state.action === "pulling" || state.action === "shake_panic" || state.action === "shove" || state.action === "dig_shovel") && state.expression !== "happy" && state.expression !== "laughing" && state.expression !== "excited" && state.expression !== "grin" && state.expression !== "sad" && state.expression !== "worried" && state.expression !== "crying") {
    // Physical strain grit-teeth grid mouth
    mouthWidth = 0.21;
    mouthHeight = 0.072;
    mouthOpen = true;
    mouthMood = "grit";
  }

  const shoulderLiftFor = (act: ActorAction, exp: ActorExpression): number =>
    act === "shrug" || act === "shocked" || act === "gasp" || act === "surrender" || act === "cover_ears" || act === "cover_eyes" || act === "double_take" || exp === "scared" || exp === "terrified"
      ? 0.065
      : act === "collapse" || act === "facepalm" || act === "sigh" || act === "sit_sleep" || act === "sleep_desk" || act === "faint" || act === "beg_plead" || exp === "sad" || exp === "crying"
        ? -0.045
        : 0;
  const baseShoulderLift = lerp(
    shoulderLiftFor(state.prevAction, state.prevExpression),
    shoulderLiftFor(state.action, state.expression),
    b,
  );
  const socialShoulder = isUpright && social ? social.reactiveFlinch * 0.028 : 0;
  const shoulderLift = baseShoulderLift + (isUpright ? em.shoulderDelta : 0) + socialShoulder + propShoulderDrop;

  // Whole-rig squash-and-stretch disabled so character proportions (head, face, limbs) stay solid.
  // Replaced with C^1-smooth grounded knee-bend/hip-dip anticipation (#1) and overlapping shoulder/torso/head pop (#2).
  const squashY = 1;
  const squashX = 1;

  // Squared-sine bell: 0 at u<=0 and u>=1, peaks at 1 for u=0.5, with zero velocity at both ends (no sharp corners).
  const smoothBell = (u: number): number => {
    if (u <= 0 || u >= 1) return 0;
    const s = Math.sin(u * Math.PI);
    return s * s;
  };
  // Continuous anticipation-to-pop wave: dips smoothly (-0.35), flows through zero into an accent rise (+0.78), and settles to 0.
  const actionPopWave = (u: number): number => {
    if (u <= 0 || u >= 1) return 0;
    return -0.35 * smoothBell(u / 0.38) + 0.78 * smoothBell((u - 0.24) / 0.76);
  };

  let kneeDipRaw = 0; // smooth thigh bend angle in radians (derived dipY = 0.84 * (1 - cos(theta)) avoids acos singularity)
  let accentPop = 0;
  let headAccentPop = 0; // trails torso/shoulders slightly for overlapping spine-to-neck follow-through
  if (isUpright) {
    if (state.prevExpression !== state.expression && eb > 0 && eb < 1) {
      const w = 0.55 * smoothBell(eb);
      accentPop += w;
      headAccentPop += 0.55 * smoothBell(eb - 0.08);
    }
    if (
      state.prevAction !== state.action &&
      state.actionT > 0 &&
      state.actionT < 1 &&
      isChairSeated(state.action) === isChairSeated(state.prevAction) &&
      isKneeling(state.action) === isKneeling(state.prevAction)
    ) {
      kneeDipRaw += 0.24 * smoothBell(state.actionT / 0.42);
      accentPop += actionPopWave(state.actionT);
      headAccentPop += actionPopWave(state.actionT - 0.08);
    }
    if (state.moveMode === "hop") {
      const hopU = (((tSec * 2.1) % 1) + 1) % 1;
      // Smooth landing/takeoff cushion centered at hopU = 0/1, smooth lift centered at hopU = 0.25.
      const landU = hopU > 0.5 ? (hopU - 0.82) / 0.36 : (hopU + 0.18) / 0.36;
      kneeDipRaw += 0.26 * smoothBell(landU);
      const liftW = 0.52 * smoothBell((hopU - 0.08) / 0.34);
      accentPop += liftW;
      headAccentPop += 0.52 * smoothBell((hopU - 0.14) / 0.34);
    }
    if (state.action === "slam_desk") {
      const cyc = (state.actionElapsedSec % 2.2) / 2.2;
      const w = smoothBell((cyc - 0.34) / 0.22);
      kneeDipRaw += 0.22 * w;
      accentPop -= 0.4 * w;
      headAccentPop -= 0.4 * smoothBell((cyc - 0.37) / 0.22);
    }
    if (state.action === "gavel_bang") {
      const cyc = (state.actionElapsedSec % 1.35) / 1.35;
      const w = smoothBell((cyc - 0.36) / 0.2);
      kneeDipRaw += 0.18 * w;
      accentPop -= 0.3 * w;
      headAccentPop -= 0.3 * smoothBell((cyc - 0.39) / 0.2);
    }
    if (state.action === "shove") {
      const cyc = (state.actionElapsedSec % 1.45) / 1.45;
      accentPop += 0.55 * smoothBell((cyc - 0.24) / 0.26);
      headAccentPop += 0.55 * smoothBell((cyc - 0.28) / 0.26);
    }
    if (state.action === "double_take") {
      accentPop += 0.75 * smoothBell((state.actionElapsedSec - 0.3) / 0.3);
      headAccentPop += 0.75 * smoothBell((state.actionElapsedSec - 0.34) / 0.3);
    }
    if (state.action === "sit_cheer") {
      const wave = 0.5 - 0.5 * Math.cos(tSec * 15.2);
      accentPop += wave * 0.45;
      headAccentPop += (0.5 - 0.5 * Math.cos((tSec - 0.06) * 15.2)) * 0.45;
    }
    if ((state.action === "shocked" || state.action === "gasp") && state.actionElapsedSec < 0.4) {
      const w = smoothBell(state.actionElapsedSec / 0.36);
      kneeDipRaw += 0.2 * w;
      accentPop += 0.8 * w;
      headAccentPop += 0.8 * smoothBell((state.actionElapsedSec - 0.04) / 0.36);
    }
    if (talking && emphasisPulse > 0) {
      const eSmooth = smoothstep(clamp01(emphasisPulse));
      accentPop += 0.45 * eSmooth;
      headAccentPop += 0.45 * eSmooth;
    }
    if (social && social.reactiveFlinch > 0) {
      const fSmooth = smoothstep(clamp01(social.reactiveFlinch));
      kneeDipRaw += 0.18 * fSmooth;
      accentPop -= 0.3 * fSmooth;
      headAccentPop -= 0.3 * fSmooth;
    }
  }
  const canKneeDip =
    isUpright &&
    !isSeatedAction(state.action) &&
    !isKneeling(state.action) &&
    !isDancing &&
    state.moveMode !== "walk" &&
    state.moveMode !== "sprint" &&
    state.action !== "swim_stroke" &&
    state.action !== "climb_ladder" &&
    state.action !== "ride_mount" &&
    state.action !== "ride_moto" &&
    state.action !== "beg_plead" &&
    state.action !== "faint" &&
    state.action !== "big_laugh";
  const kneeDipTheta = canKneeDip ? Math.min(0.34, Math.max(0, kneeDipRaw)) : 0;
  // Exact 2-bone symmetric knee-bend IK for equal 0.42 upper/lower leg lengths:
  // keeps feet locked to the floor while hips dip smoothly by dipY = 0.84 * (1 - cos(theta)).
  const dipY = 0.84 * (1 - Math.cos(kneeDipTheta));
  const dipDir = state.facing === "left" ? -1 : 1;
  const clampedPop = Math.max(-0.6, Math.min(1.0, accentPop));
  const clampedHeadPop = Math.max(-0.6, Math.min(1.0, headAccentPop));
  const finalShoulderLift = Math.max(-0.06, Math.min(0.11, shoulderLift + clampedPop * 0.034));
  const finalTorsoTiltZ = torsoTiltZ + clampedPop * 0.03 * reachDir;
  const finalHeadTiltZ = headTiltZ + clampedHeadPop * 0.036 * reachDir;
  const finalHeadDy = extra(s => s.headDy) + Math.max(0, clampedHeadPop) * 0.014;

  // Overlapping action / 3-frame (~0.1 s) delayed follow-through lag for hair, headwear, capes, and held props.
  const lagDt = 0.1;
  const prevTSec = Math.max(0, tSec - lagDt);
  const prevActionElapsed = Math.max(0, state.actionElapsedSec - lagDt);
  const prevStridePhase = state.moveMode === "sprint"
    ? state.stridePhase - 9.2 * lagDt
    : state.moveMode === "walk"
      ? state.stridePhase - 5.2 * lagDt
      : state.stridePhase - 4.8 * lagDt;
  const prevStrideSwing = state.moveMode === "stand" ? 0 : Math.sin(prevStridePhase) * strideAmp;
  const prevPosture = postureForAction(state.action, prevTSec, prevStrideSwing, reachDir, prevActionElapsed, travelDir, personality, em.gestureEnergy, habit);
  const prevWalkRock = state.moveMode === "walk" ? Math.cos(prevStridePhase) * 0.032 : state.moveMode === "sprint" ? Math.cos(prevStridePhase) * 0.05 : 0;
  const prevHeadTotal = prevPosture.torsoTiltZ + prevWalkRock + prevPosture.headTilt;
  const currHeadTotal = pCurr.torsoTiltZ + walkRock + pCurr.headTilt;
  const headLagRot = Math.max(-0.14, Math.min(0.14, (prevHeadTotal - currHeadTotal) * 0.75 + (state.moveMode !== "stand" ? Math.sin(state.stridePhase - 0.55) * 0.045 : 0)));
  const bodyLagY = Math.max(-0.045, Math.min(0.045, (prevPosture.bodyOffsetY - pCurr.bodyOffsetY) * 0.6 + (state.moveMode === "walk" || state.moveMode === "sprint" ? Math.cos(state.stridePhase - 0.55) * 0.018 : 0)));

  // Held prop & offhand follow-through lag behind walk stride and arm/torso swing, tuned by object weight class.
  const weightScale = propWeight(rightProp);
  const armDeltaLag = (prevPosture.armR - pCurr.armR) * 0.35;
  const emphasisWrist = isUpright && talking && emphasisPulse > 0 ? emphasisPulse * 0.06 * weightScale : 0;
  const propLagRot =
    ((state.moveMode !== "stand"
      ? Math.sin(state.stridePhase - 0.55) * (state.moveMode === "sprint" ? 0.26 : 0.16)
      : aperiodicWave(pTime * 1.45 - 0.45) * 0.05) + armDeltaLag) * weightScale + emphasisWrist;

  const danceHip = (state.action === "dance" || state.prevAction === "dance")
    ? lerp(
        state.prevAction === "dance" ? computeDanceKinematics(tSec, personality).hipShiftX : 0,
        state.action === "dance" ? computeDanceKinematics(tSec, personality).hipShiftX : 0,
        b,
      )
    : 0;

  const danceTurnOffset = (state.action === "dance" || state.prevAction === "dance")
    ? lerp(
        state.prevAction === "dance" ? computeDanceKinematics(tSec, personality).danceTurn : 0,
        state.action === "dance" ? computeDanceKinematics(tSec, personality).danceTurn : 0,
        b,
      )
    : 0;
  const effectiveTurn = Math.max(-1, Math.min(1, state.turn + danceTurnOffset));

  const hands = storyHands(state.action, reachDir);
  const rightShape = (action: ActorAction): HandShape =>
    storyHands(action, reachDir)?.right ??
    (action === "thumbs_up" || action === "thumbs_down" ? action : HAND_POINT.has(action) ? "point" : HAND_OPEN.has(action) ? "open" : "fist");
  // Fingers on their way from the last action's hand shapes.
  const step = state.prevAction === state.action ? HAND_STEPS : handStep(state.actionElapsedSec);
  const handsFrom = step < HAND_STEPS
    ? { left: evaluateHandState(state.prevAction, "left", 0, storyHands(state.prevAction, reachDir)?.left).shape, right: rightShape(state.prevAction), step }
    : undefined;

  const wristLagL = Math.max(-0.18, Math.min(0.18, ((prevPosture.armL + prevPosture.elbowL) - (pCurr.armL + pCurr.elbowL)) * 0.24));
  const wristLagR = Math.max(-0.18, Math.min(0.18, ((prevPosture.armR + prevPosture.elbowR) - (pCurr.armR + pCurr.elbowR)) * 0.24));

  const isStriding = isUpright && !isDancing && (state.moveMode === "walk" || state.moveMode === "sprint");
  const shoePitchAmp = state.moveMode === "sprint" ? 0.28 : 0.2;
  const shoeLRotZ = isStriding ? Math.sin(state.stridePhase) * shoePitchAmp * travelDir : 0;
  const shoeRRotZ = isStriding ? -Math.sin(state.stridePhase) * shoePitchAmp * travelDir : 0;

  return {
    bodyOffsetY: bodyOffsetY - dipY,
    hipShiftX: danceHip + extra(s => s.hipShiftX),
    rootRotZ: extra(s => s.rootRotZ),
    rootY: extra(s => s.rootY),
    headDx: extra(s => s.headDx),
    headDy: finalHeadDy,
    torsoTiltZ: finalTorsoTiltZ,
    armLRot,
    elbowLRot,
    armRRot,
    elbowRRot,
    headTiltZ: finalHeadTiltZ,
    headShakeX,
    legLRot: legLRot + kneeDipTheta * dipDir,
    kneeLRot: kneeLRot - 2 * kneeDipTheta * dipDir,
    legRRot: legRRot + kneeDipTheta * dipDir,
    kneeRRot: kneeRRot - 2 * kneeDipTheta * dipDir,
    breathScaleY,
    browTilt,
    browLiftY: browLiftY + (isUpright && talking && emphasisPulse > 0 ? emphasisPulse * 0.016 : 0),
    browAsym,
    eyeHeight: storyEyeHeight,
    mouthWidth,
    mouthHeight,
    mouthOpen,
    mouthMood,
    visemeKind,
    mouthCornerBias,
    shoeLRotZ,
    shoeRRotZ,
    wristLagL,
    wristLagR,
    turnDipY,
    headPopScale,
    lineOfAction,
    shoulderLift: finalShoulderLift,
    propLagRot,
    squashX,
    squashY,
    headLagRot,
    bodyLagY,
    turn: effectiveTurn,
    handR: rightShape(state.action),
    ...(handsFrom ? { handsFrom } : {}),
    handL: evaluateHandState(state.action, "left", torsoTiltZ + armLRot + elbowLRot, hands?.left),
    handRState: evaluateHandState(
      state.action,
      "right",
      torsoTiltZ + armRRot + elbowRRot,
      rightShape(state.action),
    ),
  };
}

const CHARACTER_SHADING: Record<Scene3dSpec["lighting"], { emissiveIntensity: number; tint: string }> = {
  day: { emissiveIntensity: 0.12, tint: "#FFFFFF" },
  golden: { emissiveIntensity: 0.12, tint: "#FFE9C7" },
  night: { emissiveIntensity: 0.08, tint: "#C7D6F5" },
  dramatic: { emissiveIntensity: 0.1, tint: "#F5C7D0" },
  noir: { emissiveIntensity: 0.08, tint: "#DCE3EE" },
  overcast: { emissiveIntensity: 0.11, tint: "#EEF2F7" },
  candlelit: { emissiveIntensity: 0.1, tint: "#FFD7A8" },
  storm: { emissiveIntensity: 0.09, tint: "#CBD5E1" },
  clinical: { emissiveIntensity: 0.13, tint: "#F5FAFF" },
  sunset: { emissiveIntensity: 0.12, tint: "#FFD6B8" },
};

/** Self-light for flat 2D character parts: low enough that the scene's mood light still shapes them. */
export function characterShading(lighting: Scene3dSpec["lighting"]): { emissiveIntensity: number; tint: string } {
  return CHARACTER_SHADING[lighting];
}


const GAZE_MAX_X = 0.035;
const GAZE_MAX_Y = 0.02;
const SACCADE = 0.008;
const SACCADE_TRANS_SEC = 2 / 30; // crisp 2-frame cartoon eye dart

/**
 * Pupil offset in head space toward a target (world units relative to the head's own axes), clamped to
 * ±0.035 x / ±0.02 y, with crisp 2-frame cartoon eye saccades and 1.2–2.4 s holds (seeded by key).
 * Pass `nervous: true` (for scared/terrified) for rapid nervous eye darts.
 */
export function gazeOffset(
  self: [number, number, number],
  target: [number, number, number] | "camera",
  tSec: number,
  key: string,
  options?: { nervous?: boolean },
): { x: number; y: number } {
  const seed = blinkOffset(key) / 90;
  const basePeriod = 1.2 + 1.2 * seed; // 1.2–2.4 s holds
  const period = options?.nervous ? basePeriod * 0.42 : basePeriod;
  const phase = tSec / period + seed * 7;
  const idx = Math.floor(phase);
  const localSec = (phase - idx) * period;
  const dartT = smoothstep(clamp01(localSec / SACCADE_TRANS_SEC));

  const saccadeXAt = (i: number) => ((blinkOffset(`${key}:sx:${i}`) % 3) - 1) * SACCADE;
  const saccadeYAt = (i: number) => ((blinkOffset(`${key}:sy:${i}`) % 3) - 1) * 0.003;
  const sx = lerp(saccadeXAt(idx - 1), saccadeXAt(idx), dartT);
  const sy = lerp(saccadeYAt(idx - 1), saccadeYAt(idx), dartT);

  if (target === "camera") return { x: sx, y: sy };
  const dx = target[0] - self[0];
  const dy = target[1] - self[1];
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return { x: clamp(dx * 0.015 + sx, GAZE_MAX_X), y: clamp(dy * 0.01 + sy, GAZE_MAX_Y) };
}

/** Eye height of a standing 2D character rig (hips 0.92 + head 1.1 + eyes 0.46). */
export const EYE_HEIGHT_2D = 2.48;

/**
 * Gaze target for character `i`: its lookAt ("camera", "speaker", or an id), else the nearest other
 * character when it is not the speaker, else the camera. `pos` holds each character's [x, z].
 */
export function gazeTarget(
  i: number,
  chars: Pick<CharacterSpec, "id" | "role" | "speaking">[],
  pos: [number, number][],
  lookAts: (string | undefined)[],
): [number, number, number] | "camera" {
  const at = (j: number): [number, number, number] => [pos[j]![0], EYE_HEIGHT_2D, pos[j]![1]];
  const look = lookAts[i];
  if (look === "camera") return "camera";
  if (look === "speaker") {
    const s = chars.findIndex((c, j) => j !== i && shouldCharacterLipSync(c));
    return s >= 0 ? at(s) : "camera";
  }
  if (look) {
    const j = chars.findIndex((c, k) => k !== i && c.id === look);
    return j >= 0 ? at(j) : "camera";
  }
  if (shouldCharacterLipSync(chars[i]!) || chars.length < 2) return "camera";
  let best = -1;
  let bestD = Infinity;
  for (let j = 0; j < chars.length; j++) {
    if (j === i) continue;
    const d = Math.hypot(pos[j]![0] - pos[i]![0], pos[j]![1] - pos[i]![1]);
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return at(best);
}

export type Build = NonNullable<CharacterSpec["build"]>;
export type BodyProportions = { height: number; torsoW: number; headScale: number; eyeSpacing: number };

const BUILDS: Record<Build, BodyProportions> = {
  slim: { height: 1.0, torsoW: 0.76, headScale: 0.78, eyeSpacing: 0.16 },
  average: { height: 1.0, torsoW: 0.88, headScale: 0.78, eyeSpacing: 0.16 },
  stocky: { height: 0.96, torsoW: 1.04, headScale: 0.80, eyeSpacing: 0.17 },
  tall: { height: 1.1, torsoW: 0.84, headScale: 0.76, eyeSpacing: 0.16 },
  short: { height: 0.88, torsoW: 0.9, headScale: 0.81, eyeSpacing: 0.15 },
};

/** Body proportions for a build; with no build, average plus deterministic per-key jitter. */
export function bodyProportions(build: Build | undefined, key: string): BodyProportions {
  if (build) return { ...BUILDS[build] };
  const j = (salt: string) => (blinkOffset(`${key}:${salt}`) / 89) * 2 - 1; // −1..1
  const avg = BUILDS.average;
  return {
    height: avg.height + 0.04 * j("h"),
    torsoW: avg.torsoW + 0.05 * j("w"),
    headScale: avg.headScale,
    eyeSpacing: avg.eyeSpacing + 0.012 * j("e"),
  };
}

/** World height of a character's face, for camera headroom: raised (spec.y), jumping (state.y), carried or lying. */
type HeadState = { y: number; action?: ActorAction; prevAction?: ActorAction; bodyBlend?: number; actionElapsedSec?: number; prevActionElapsedSec?: number; facing?: string };

/** A head measurement for the current action, eased from the previous one so the camera never jumps. */
function blendHead(state: HeadState, of: (action: ActorAction | undefined, elapsedSec: number) => number): number {
  const now = of(state.action, state.actionElapsedSec ?? 0);
  if (state.prevAction === undefined || state.bodyBlend === undefined || state.prevAction === state.action) return now;
  return lerp(of(state.prevAction, state.prevActionElapsedSec ?? 0), now, clamp01(state.bodyBlend));
}

/** True for horizontal resting actions that lie on a bed or floor surface. */
export function isLyingAction(action: ActorAction | undefined): boolean {
  return action === "lying" || action === "sleeping";
}

/** Midpoint along the vertical rig (y = 0 feet .. 2.50 head) used to center a reclined body on (x, z). */
export const LYING_CENTER_Y = 1.22;
/** Vertical offset above a resting surface (floor or mattress top) so the lying back/side silhouette sits flush. */
export const LYING_BODY_RADIUS = 0.26;
/** Distance from the centered body origin to the face end of a lying rig at bodyHeight = 1. */
export const LYING_HEAD_DX = 2.5 - LYING_CENTER_Y; // 1.28

/** How far into a lying/sleeping pose a character is: 0 upright, 1 fully horizontal, blended across reactions. */
export function lyingAmount(state: Pick<Actor3dState, "action" | "prevAction" | "bodyBlend">): number {
  return lerp(Number(isLyingAction(state.prevAction)), Number(isLyingAction(state.action)), clamp01(state.bodyBlend ?? 1));
}

export interface LyingBodyLayout {
  /** Z-rotation in radians (0 upright → +π/2 horizontal). */
  rotZ: number;
  /** Horizontal mirror (+1 for facing right/front with head at -X; -1 for facing left with head at +X, keeping face right-side up). */
  mirrorX: -1 | 1;
  /** Local X offset inside the mirrored parent group that centers the horizontal rig on (state.x, state.z). */
  offsetX: number;
  /** World Y height of the rig origin while lying on `surfaceY`. */
  poseY: number;
  /** World X offset from state.x to the character's head end. */
  headDx: number;
  /** Elongated contact shadow X scale (in world units). */
  shadowScaleX: number;
  /** Contact shadow Z scale (in world units). */
  shadowScaleZ: number;
  /** World Y height of the contact shadow (resting on the surface). */
  shadowY: number;
}

/**
 * Computes centered, facing-aware horizontal transform and shadow geometry for `lying` / `sleeping`.
 * Rotating +π/2 around Z puts the back/spine down (-Y) and face upward (+Y); mirroring X by -1 for
 * `facing: "left"` flips head/feet cleanly to +X/-X while keeping the face right-side up (+Y).
 */
export function lyingBodyLayout(opts: {
  facing?: string;
  bodyHeight?: number;
  surfaceY?: number;
  lying?: number;
}): LyingBodyLayout {
  const lying = clamp01(opts.lying ?? 1);
  const bodyHeight = opts.bodyHeight ?? 1;
  const surfaceY = opts.surfaceY ?? 0;
  const mirrorX: -1 | 1 = opts.facing === "left" ? -1 : 1;
  return {
    rotZ: (Math.PI / 2) * lying,
    mirrorX,
    offsetX: LYING_CENTER_Y * lying,
    poseY: surfaceY + LYING_BODY_RADIUS,
    headDx: -mirrorX * LYING_HEAD_DX * bodyHeight * lying,
    shadowScaleX: lerp(0.42, 1.05 * bodyHeight, lying),
    shadowScaleZ: lerp(0.42, 0.36, lying),
    shadowY: surfaceY * lying + 0.012,
  };
}

export function headHeight(spec: { y?: number }, state: HeadState, surfaceY = 0): number {
  const base = spec.y ?? 0;
  const lyingBase = spec.y !== undefined ? spec.y : surfaceY;
  const standing = base + state.y + 2.5;
  return blendHead(state, (action, elapsed) => {
    if (action === "carried") return base + 1.12;
    if (action === "lying" || action === "sleeping") return lyingBase + LYING_BODY_RADIUS;
    if (action === "crawl") return base + 1.5;
    if (action === "carry_on_head") return standing + 0.4; // room for the load
    if (action === "trip_fall") return lerp(standing, base + 1.2, storyFallen(elapsed));
    return standing;
  });
}

/** Horizontal carried bodies are drawn turned a quarter-turn with the head this far toward -x of the body origin. */
export const HORIZONTAL_HEAD_DX = -1.35;

/** World position of a character's face for close-up framing; horizontal bodies have it at their facing-aware head end. */
export function headPoint(
  spec: { y?: number },
  state: HeadState & { x: number; z: number },
  surfaceY = 0,
  bodyHeight = 1,
): [number, number, number] {
  const dir = state.facing === "left" ? -1 : 1;
  const lyingMirror: -1 | 1 = state.facing === "left" ? -1 : 1;
  const dx = blendHead(state, (action, elapsed) => {
    if (action === "carried") return HORIZONTAL_HEAD_DX;
    if (action === "lying" || action === "sleeping") return -lyingMirror * LYING_HEAD_DX * bodyHeight;
    if (action === "crawl") return 0.45 * dir;
    if (action === "trip_fall") return 0.75 * dir * storyFallen(elapsed);
    return 0;
  });
  return [
    state.x + dx,
    headHeight(spec, state, surfaceY),
    state.z + (state.action === "carried" ? 0.14 : 0),
  ];
}

/** World height of the `chair` dressing's seat top (seat box at 0.7, 0.1 thick). */
export const CHAIR_SEAT_TOP = 0.75;

/** Rig y of a standing leg's hip and knee, and a grounded one-knee kneel's hip. */
const HIP_Y = 0.92;
const STANDING_KNEE_Y = 0.5;
export const KNEEL_HIP_Y = 0.52;

/** How far into a kneel a character is: 0 standing, 1 fully knelt, in between while kneeling down or rising. */
export function kneelAmount(state: Pick<Actor3dState, "action" | "prevAction" | "bodyBlend">): number {
  return lerp(Number(isKneeling(state.prevAction)), Number(isKneeling(state.action)), clamp01(state.bodyBlend ?? 1));
}

/**
 * Side and three-quarter one-knee kneel kinematics (exact 0.42/0.42 HoseLimb bone lengths, un-squashed).
 * Mirrors cleanly by facing direction (`dir`: +1 right, -1 left) so the planted leg is always forward
 * and the kneeling knee + tucked back foot rest on `y = 0`.
 */
export function kneelSideLegs(dir: -1 | 1, kneel = 1): {
  hipY: number;
  legLRot: number;
  kneeLRot: number;
  legRRot: number;
  kneeRRot: number;
  backLeg: "L" | "R";
  backShoeRotZ: number;
} {
  const k = clamp01(kneel);
  const frontUpper = 1.48 * dir * k;
  const frontLower = -1.46 * dir * k;
  const backUpper = -0.14 * dir * k;
  const backLower = -1.38 * dir * k;
  const facingRight = dir >= 0;
  return {
    hipY: lerp(HIP_Y, KNEEL_HIP_Y, k),
    legLRot: facingRight ? backUpper : frontUpper,
    kneeLRot: facingRight ? backLower : frontLower,
    legRRot: facingRight ? frontUpper : backUpper,
    kneeRRot: facingRight ? frontLower : backLower,
    backLeg: facingRight ? "L" : "R",
    backShoeRotZ: -1.15 * dir * k,
  };
}

/**
 * Front- and back-facing foreshortened one-knee kneel layout in rig units (rig y × body height ≈ world y).
 * At `kneel = 0` every coordinate matches a standing leg so transitions from standing have zero jump.
 */
export function kneelLegLayout(kneel = 1): {
  hipY: number;
  thighW: number;
  shinW: number;
  frontKneeY: number;
  frontKneeZ: number;
  frontShinTop: number;
  frontShinBottom: number;
  frontShoeY: number;
  frontShoeZ: number;
  backKneeY: number;
  backKneeZ: number;
  backShinY: number;
  backShoeY: number;
  backShoeZ: number;
} {
  const k = clamp01(kneel);
  const from = (standing: number, knelt: number) => lerp(standing, knelt, k);
  return {
    hipY: from(HIP_Y, KNEEL_HIP_Y),
    thighW: from(0.15, 0.175),
    shinW: from(0.15, 0.155),
    frontKneeY: from(STANDING_KNEE_Y, 0.48),
    frontKneeZ: from(0, 0.3),
    frontShinTop: from(STANDING_KNEE_Y + 0.02, 0.5),
    frontShinBottom: 0.08,
    frontShoeY: from(0.08, 0.075),
    frontShoeZ: from(0, 0.34),
    backKneeY: from(STANDING_KNEE_Y, 0.1),
    backKneeZ: from(0, 0.02),
    backShinY: 0.085,
    backShoeY: from(0.08, 0.085),
    backShoeZ: from(0, -0.22),
  };
}

/** Vertical scale applied to lower garments around the hip pivot while kneeling so hems stay above y = 0. */
export function kneelLowerGarmentScaleY(kneel: number): number {
  return lerp(1, 0.58, clamp01(kneel));
}

const ARM_UPPER_LEN = 0.34;
const ARM_LOWER_LEN = 0.38;

/** Exact 2-bone arm IK in rig angle convention (0 = straight down, +angle = CCW toward +X). */
function solveArm2Bone(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  bendSign: -1 | 1,
): { upperRot: number; elbowRot: number; endX: number; endY: number } {
  const l1 = ARM_UPPER_LEN;
  const l2 = ARM_LOWER_LEN;
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  // Minimum distance 0.35 guarantees |elbowRot| <= ~2.13 rad (no pinched rubber-hose hairpin kinks).
  const minDist = 0.35;
  const maxDist = l1 + l2 - 0.01;
  const rawDist = Math.hypot(dx, dy);
  const dist = Math.max(minDist, Math.min(maxDist, rawDist));
  const baseAngle = Math.atan2(dx, -dy);
  const cosBeta = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const cosGamma = Math.max(-1, Math.min(1, (dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2)));
  const beta = Math.acos(cosBeta);
  const gamma = Math.acos(cosGamma);
  const upperRot = baseAngle - bendSign * beta;
  const elbowRot = bendSign * gamma;
  const ex = rootX + l1 * Math.sin(upperRot);
  const ey = rootY - l1 * Math.cos(upperRot);
  return {
    upperRot,
    elbowRot,
    endX: ex + l2 * Math.sin(upperRot + elbowRot),
    endY: ey - l2 * Math.cos(upperRot + elbowRot),
  };
}

/** How far into a clap a character is: 0 not clapping, 1 fully clapping, in between during reactions. */
export function clapAmount(state: Pick<Actor3dState, "action" | "prevAction" | "bodyBlend">): number {
  return lerp(Number(state.prevAction === "clap"), Number(state.action === "clap"), clamp01(state.bodyBlend ?? 1));
}

/**
 * Width- and view-aware 2-bone IK arm kinematics for `clap`.
 * - Front / back: adapts to actual shoulder width (`child` through `broad`) so palms meet cleanly at `x = 0`
 *   at strike (`strike = 1`) and open wide at `strike = 0`, with smooth elbows (`|elbowRot| <= 2.15 rad`).
 * - Side / three-quarter (`isProfile`): extends both arms forward in `facingDir` in front of the chest with a
 *   natural diagonal-vertical clapping arc and elbows hanging downward, never crossing behind or across the torso.
 */
export function clapArmKinematics(opts: {
  strike: number;
  leftShoulderX: number;
  rightShoulderX: number;
  shoulderY: number;
  facingDir: -1 | 1;
  isProfile: boolean;
}): {
  armLRot: number;
  elbowLRot: number;
  armRRot: number;
  elbowRRot: number;
  impactX: number;
  impactY: number;
} {
  const s = Math.max(-0.12, Math.min(1, opts.strike));
  const { leftShoulderX, rightShoulderX, shoulderY, facingDir, isProfile } = opts;
  const dir = facingDir >= 0 ? 1 : -1;
  const isSideProfile = isProfile && Math.abs(rightShoulderX - leftShoulderX) <= 0.25;

  if (!isSideProfile) {
    // Front, back, and three-quarter views: elbows bend naturally outward/downward (+1 left, -1 right),
    // shifting the clap centerline slightly toward the leading chest edge in three-quarter view.
    const midX = (leftShoulderX + rightShoulderX) / 2;
    const centerShift = isProfile ? dir * 0.08 : 0;
    const cx = midX + centerShift;
    const halfSpan = Math.max(Math.abs(leftShoulderX - midX), Math.abs(rightShoulderX - midX));
    const openHalfX = Math.max(0.28, halfSpan * 0.92);
    const strikeHalfX = 0.022;
    const lxTarget = lerp(cx - openHalfX, cx - strikeHalfX, s);
    const rxTarget = lerp(cx + openHalfX, cx + strikeHalfX, s);
    const yTarget = lerp(shoulderY - 0.26, shoulderY - (isProfile ? 0.2 : 0.16), s);
    const left = solveArm2Bone(leftShoulderX, shoulderY, lxTarget, yTarget, 1);
    const right = solveArm2Bone(rightShoulderX, shoulderY, rxTarget, yTarget, -1);
    return {
      armLRot: left.upperRot,
      elbowLRot: left.elbowRot,
      armRRot: right.upperRot,
      elbowRRot: right.elbowRot,
      impactX: (left.endX + right.endX) / 2,
      impactY: (left.endY + right.endY) / 2,
    };
  }

  // Full side profile (stacked shoulders): both arms extend forward in `dir` in front of the chest
  // with elbows hanging downward (`bendSign = dir`) and palms opening/closing in a diagonal-vertical arc.
  const frontShoulderX = dir === 1 ? Math.max(leftShoulderX, rightShoulderX) : Math.min(leftShoulderX, rightShoulderX);
  const farShoulderX = dir === 1 ? Math.min(leftShoulderX, rightShoulderX) : Math.max(leftShoulderX, rightShoulderX);
  const strikeX =
    dir === 1
      ? Math.min(frontShoulderX + 0.36, farShoulderX + 0.56)
      : Math.max(frontShoulderX - 0.36, farShoulderX - 0.56);
  const strikeY = shoulderY - 0.16;
  const upperOpenX = strikeX - dir * 0.02;
  const upperOpenY = shoulderY - 0.02;
  const lowerOpenX = strikeX;
  const lowerOpenY = shoulderY - 0.31;

  // Left arm takes upper arc when facing right (near arm), right arm takes lower arc; mirrored when facing left.
  const leftIsUpper = dir === 1;
  const lxTarget = lerp(leftIsUpper ? upperOpenX : lowerOpenX, strikeX, s);
  const lyTarget = lerp(leftIsUpper ? upperOpenY : lowerOpenY, strikeY + (leftIsUpper ? 0.015 : -0.015), s);
  const rxTarget = lerp(leftIsUpper ? lowerOpenX : upperOpenX, strikeX, s);
  const ryTarget = lerp(leftIsUpper ? lowerOpenY : upperOpenY, strikeY + (leftIsUpper ? -0.015 : 0.015), s);

  const left = solveArm2Bone(leftShoulderX, shoulderY, lxTarget, lyTarget, dir);
  const right = solveArm2Bone(rightShoulderX, shoulderY, rxTarget, ryTarget, dir);
  return {
    armLRot: left.upperRot,
    elbowLRot: left.elbowRot,
    armRRot: right.upperRot,
    elbowRRot: right.elbowRot,
    impactX: (left.endX + right.endX) / 2,
    impactY: (left.endY + right.endY) / 2,
  };
}

/** Chair sitting: every seated action but a perch on a ledge and feet up on a desk, whose legs are drawn another way. */
export const isChairSeated = (action: ActorAction): boolean => isSeatedAction(action) && action !== "feet_on_desk" && action !== "seated_perch";

/** How far into a chair a character is: 0 standing, 1 seated, in between while sitting down or standing up. */
export function sitAmount(state: Pick<Actor3dState, "action" | "prevAction" | "bodyBlend">): number {
  return lerp(Number(isChairSeated(state.prevAction)), Number(isChairSeated(state.action)), clamp01(state.bodyBlend ?? 1));
}

/**
 * Seated front-facing legs, in rig units (rig y × body height ≈ world y): the thighs lie flat along the seat from the
 * hips to the knees, and the shins hang from the knees in front of the seat's front edge down to the shoes. The knee
 * is the front of the thigh and the top of the shin, not a separate round cap.
 */
export function seatedLegLayout(bodyHeight: number, action?: string, sit = 1): {
  /** Rig y of the thighs at the hips, and at the knees. Level on the seat; the knees are lower on the way down. */
  thighY: number;
  kneeY: number;
  /** Forward (local +z) reach of the knees from the body plane. */
  kneeZ: number;
  thighW: number;
  shinW: number;
  /** Rig y of the shin's top (the knee) and bottom (above the shoe). */
  shinTop: number;
  shinBottom: number;
  /** Shoe centre height and forward offset. */
  shoeY: number;
  shoeZ: number;
} {
  const h = Math.max(0.5, bodyHeight);
  // A startled sitter jerks the knees up a little off the seat.
  const lift = action === "sit_shocked" ? 0.04 : 0;
  const thighY = (CHAIR_SEAT_TOP + 0.025) / h + lift;
  const from = (standing: number, seated: number) => lerp(standing, seated, sit);
  return {
    thighY: from(HIP_Y, thighY),
    kneeY: from(STANDING_KNEE_Y, thighY),
    kneeZ: from(0, 0.36),
    thighW: from(0.15, 0.2),
    shinW: from(0.15, 0.165),
    shinTop: from(STANDING_KNEE_Y + 0.02, thighY + 0.02),
    shinBottom: 0.1,
    shoeY: from(0.1, 0.075),
    shoeZ: from(0, 0.4),
  };
}
