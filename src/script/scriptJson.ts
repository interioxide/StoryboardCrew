import { CHEEKS, FACE_SHAPES, HERITAGES, JAWS, LIPS } from "../../remotion/lib/people/settings.js";
import { SECTION_ITEMS, SECTION_SPOTS } from "../../remotion/lib/model/damSection.js";
import { PIER_ITEMS, PIER_SPOTS } from "../../remotion/lib/model/pierSection.js";
import { VOLCANO_EVENTS, VOLCANO_PLACES } from "../../remotion/lib/model/volcanoSection.js";
import { VOLCANO_MOVES } from "../../remotion/lib/model/volcanoCamera.js";
import { TOILET_LOOKS } from "../../remotion/lib/toilet/camera.js";
import { TOILET_STAGES } from "../../remotion/lib/toilet/stages.js";
import { BURST_PATTERNS, FIREWORK_EVENTS, FIREWORK_MOVES, FIREWORK_PLACES, FIREWORK_SPOTS, STAR_COLOURS } from "../../remotion/lib/model/fireworksSite.js";
import { CUTAWAY_MOVES } from "../../remotion/lib/model/cutawayCamera.js";
import type { EngineDims } from "../../remotion/lib/engineering/kinematics.js";
import type { Model } from "./modelFile.js";
import type { EngineeringNotes } from "../config/engineeringNotes.js";
import type { EngineeringMaterial } from "../../remotion/lib/engineering/parts.js";
import { FINISHES } from "../../remotion/lib/finish.js";
import { CHARACTER_STYLES } from "../../remotion/lib/people/settings.js";
import { z } from "zod";
import { closestObjectNames, HOUSE_STYLES, SET_PIECE_OBJECTS, SET_PIECE_OBJECT_NAMES, type SetPieceObjectName } from "./setPieceObjects.js";
import { GESTURE_KINDS } from "../../remotion/lib/gestures.js";
import { CTA_KINDS, ON_SCREEN_KINDS } from "./markup.js";
import { PHOTO_HEAD_VARIANTS } from "./photoHeadVariants.js";
import { WorldSchema } from "./worldSchema.js";

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex color like #1D1D1F");

/** Channel id: lowercase kebab-case, equal to its folder under channels/. */
export const CHANNEL_ID_RE = /^[a-z0-9][a-z0-9-]*$/;

export const ActorExpressionSchema = z.enum([
  "neutral", "happy", "surprised", "worried", "determined", "angry",
  "curious", "shocked", "mind_blown", "thinking", "smug", "laughing",
  "disgusted", "scared", "terrified", "sad", "crying", "suspicious", "sleepy", "excited", "deadpan",
  "eyes_closed", "dead", "shouting",
  /** Wide closed-jaw smile showing both rows of teeth, cheeks squinting the eyes (cocky / cheeky / delighted). */
  "grin",
]);

export const CharacterGestureSchema = z.enum(["none", ...GESTURE_KINDS]);
export type CharacterGesture = z.infer<typeof CharacterGestureSchema>;

export const ActorActionSchema = z.enum([
  "standing", "pointing", "presenting", "celebrating", "thinking", "holding",
  "running", "pulling", "falling", "shocked",
  "present", "point_object", "point_viewer", "point_up", "count_fingers",
  "facepalm", "think_chin", "whisper", "gasp", "arms_crossed", "lean",
  "hold_prop", "run_panic", "celebrate", "sneak", "collapse", "peek_from_edge",
  "hand_over", "slam_desk", "arrest",
  "sign_law", "oath", "inspect", "bribe_accept", "protest",
  "write", "read", "salute", "carry", "row", "pray", "sigh",
  "seated_slumped", "carried", "lying",
  "sword_swing", "aim_weapon", "block_shield", "charge", "throw",
  /** Cavalry & archery battle actions. */
  "cavalry_charge", "mounted_archery", "draw_bow", "loose_arrow",
  "kneel", "bow_respect", "wave", "clap",
  "crouch_inspect", "seated_perch", "seated_lounge", "work_tool", "shake_panic", "hold_sign_up",
  "hands_on_hips", "faceplant", "dive_cover", "sip_cup", "quick_draw", "finger_wag",
  /** Smooth, flowing dance sway (never use shake_panic or hop-mode for dancing). */
  "dance",
  /** Reference DNA full-body actions: boss feet up on the desk, comic head-over-heels roll, office-chair spin. */
  "feet_on_desk", "tumble", "spin_chair",
  /** Seated acting poses for desks, computers, classrooms, courtrooms, cafés, and press tables. */
  "sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked",
  "sit_raise_hand", "sit_cheer", "sit_sleep", "sleep_desk",
  /** Horizontal bed/floor sleeping pose. */
  "sleeping",
  /** Diplomacy, conflict & interpersonal actions. */
  "handshake", "surrender", "argue", "shove", "pat_shoulder", "beckon", "cover_ears", "cover_eyes",
  /** Media, courtroom & modern tech actions. */
  "phone_call", "scroll_phone", "podium_speech", "gavel_bang", "megaphone_shout", "take_photo",
  /** Science, espionage & discovery actions. */
  "binoculars", "telescope_look", "eavesdrop", "pour_flask", "read_map", "steal_grab",
  /** Travel, labor & exploration actions. */
  "steer_wheel", "ride_mount", "ride_moto", "march", "dig_shovel", "climb_ladder", "swim_stroke",
  /** Social toast, approval/verdict, comedy & high-retention reaction actions. */
  "toast_drink", "double_take", "count_money", "wipe_sweat", "beg_plead", "mic_drop", "faint",
  /** Belly-holding, head-back roar that doubles over into knee slaps; laughing face built in. */
  "big_laugh",
  /** Story actions: key-pose acting in remotion/lib/storyActions.ts. */
  "fan_self", "shock_bill", "empty_pockets", "weep", "hug", "kneel_hug", "cradle_baby", "cradle_baby_guard", "point_laugh", "trip_fall",
  "crawl", "interview_mic", "mano_po", "karaoke_sing", "eat_kamayan", "eat_fruit", "sign_of_cross", "jeepney_hang", "plant_rice",
  "carry_on_head", "hammer_forge", "push_cart", "ring_bell", "handcuffed", "dragged_away", "punch", "dodge",
  "hide_under", "cough_sick", "shiver_cold", "limp", "yawn_stretch", "wake_startled", "selfie", "livestream",
  "check_watch", "cast_vote", "sit_laugh", "sit_eat", "sit_weep",
  "take_hit", "offer_hand",
  /** Registered modular body & head gestures (from remotion/lib/gestures.ts). */
  ...GESTURE_KINDS,
]);

/** Face/head effects drawn on a character (sweat drop, red face flush, marks above the head). */
export const CharacterFxSchema = z.enum([
  "tears", "sweat_drop", "anger_vein", "blush", "question_mark",
  "exclamation", "lightbulb", "sparkles", "gloom_lines", "shock_lines", "face_flush",
  "musical_notes", "steam_ears", "rage_purple", "eye_glint", "rage_glow", "zzz",
]);

/** Where a character looks: "camera", "speaker", or another character's id. */
export const LookAtSchema = z.union([z.literal("camera"), z.literal("speaker"), z.string().min(1).max(32)]);

/** 16-way character facing direction (22.5° increments; world compass heading by default, or 2D screen plane when facingMode is "screen"). */
export const CharacterFacingSchema = z.enum([
  "front",
  "front-front-right",
  "front-right",
  "right-front-right",
  "right",
  "right-back-right",
  "back-right",
  "back-back-right",
  "back",
  "back-back-left",
  "back-left",
  "left-back-left",
  "left",
  "left-front-left",
  "front-left",
  "front-front-left",
]);
export type CharacterFacing = z.infer<typeof CharacterFacingSchema>;

/** Whether a character's facing is interpreted in 3D world space (auto-switching 16-way with camera orbit) or locked to the 2D screen plane. */
export const CharacterFacingModeSchema = z.enum(["world", "screen"]);
export type CharacterFacingMode = z.infer<typeof CharacterFacingModeSchema>;

export const ActorReactionBeatSchema = z.object({
  /** Scene progress fraction (0..1) where the character switches action/expression to match the storyline. */
  atPct: z.number().min(0).max(1).optional(),
  /** Or: 0-based index of the narration word (tags excluded) the reaction lands on; resolved to atPct at plan time. */
  atWord: z.number().int().min(0).optional(),
  action: ActorActionSchema.optional(),
  gesture: CharacterGestureSchema.optional(),
  expression: ActorExpressionSchema.optional(),
  /** Face effect that appears from this beat on. */
  fx: CharacterFxSchema.optional(),
  /** Gaze target from this beat on. */
  lookAt: LookAtSchema.optional(),
  /** Profile facing direction from this beat on (e.g. "back" -> "front" dramatic reveal). */
  facing: CharacterFacingSchema.optional(),
}).refine(b => (b.atPct === undefined) !== (b.atWord === undefined), {
  message: "a reaction needs exactly one of atPct or atWord",
});

export const ActorChoreography3dBeatSchema = z.object({
  /** Scene progress fraction (0..1) for this 3D stage waypoint. */
  atPct: z.number().min(0).max(1),
  /** World X coordinate (-60..60). */
  x: z.number().min(-60).max(60),
  /** Optional world Y altitude (0 = ground; positive = airborne leap/flight). */
  y: z.number().min(-4).max(30).optional(),
  /** World Z coordinate (-60..60). */
  z: z.number().min(-60).max(60),
  /** Travel cadence between the previous waypoint and this waypoint. */
  mode: z.enum(["stand", "walk", "sprint", "hop", "swim", "sit", "climb", "fall"]).default("walk").optional(),
  /** Character facing direction in 2D plane. */
  facing: CharacterFacingSchema.optional(),
});

export const BADGE_SHAPES = ["round", "shield", "star", "ribbon-medal", "id-card", "lapel-pin"] as const;
export const BADGE_MOTIFS = ["star", "eagle", "scales", "cross", "sun", "crown", "stripes", "press", "medical"] as const;
export const SCREEN_MOTIFS = [
  "generic", "terminal", "email", "alert", "code",
  "tv-news", "tv-bw", "chart", "radar", "cctv", "medical", "social",
] as const;

export const SCREEN_SUBJECTS = [
  "auto", "anchor", "firing-squad", "courtroom", "raid", "crowd",
  "protest", "city", "ship", "rocket", "factory", "hospital", "map",
] as const;

export const SEAL_MOTIFS = [
  "bsp", "eagle", "scales", "globe", "star-wreath", "bank",
  "crown", "cross-keys", "shield", "sun-rays", "torch", "anchor", "wax",
] as const;

export const CharacterAccessorySchema = z.object({
  style: z.enum([
    "necklace", "pendant", "rosary", "medallion", "earrings", "scarf",
    "brooch", "badge", "epaulettes", "wristband", "gloves", "belt-pouch", "satchel",
    "face-mask", "blindfold",
    "stethoscope", "tool-belt", "backpack", "handbag",
  ]),
  color: hexColor.optional(),
  accentColor: hexColor.optional(),
  /** Optional silhouette shape when style === "badge" (defaults to "round"). */
  badgeShape: z.enum(BADGE_SHAPES).optional(),
  /** Optional inner emblem motif when style === "badge" (defaults to "star"). */
  badgeMotif: z.enum(BADGE_MOTIFS).optional(),
});

export const SHAPE_2D_KINDS = [
  "rect", "circle", "oval", "triangle", "trapezoid", "diamond",
  "pentagon", "hexagon", "octagon", "crescent", "star", "arc", "ring",
  "teardrop", "shield", "leaf", "flame", "wave", "zigzag", "arrow",
  "strip", "cross", "polygon", "path",
] as const;

export const CharacterCustomAccentSchema = z.object({
  anchor: z.enum(["head", "torso", "left-arm", "right-arm", "left-hand", "right-hand", "back", "waist", "left-foot", "right-foot"]),
  shape: z.enum(SHAPE_2D_KINDS),
  size: z.tuple([z.number().positive().max(1.6), z.number().positive().max(1.6)]).default([0.3, 0.3]),
  offset: z.tuple([z.number().min(-1.2).max(1.2), z.number().min(-1.2).max(1.2)]).default([0, 0]),
  rotZ: z.number().min(-6.3).max(6.3).optional(),
  color: hexColor,
  fill2: hexColor.optional(),
  pattern: z.enum(["none", "stripes-h", "stripes-v", "plaid", "dots", "chevron", "scales", "gradient-v"]).optional(),
  opacity: z.number().min(0.1).max(1).optional(),
  emissive: hexColor.optional(),
  outline: z.boolean().default(true).optional(),
  strokeColor: hexColor.optional(),
  strokeWidth: z.number().min(0.5).max(2).optional(),
  /** Custom 2D polygon vertices [[x, y], ...] (clamped [-1.2..1.2]) when shape === "polygon". */
  points: z.array(z.tuple([z.number().min(-1.2).max(1.2), z.number().min(-1.2).max(1.2)])).min(3).max(16).optional(),
  /** Safe SVG path commands (M, L, Q, C, Z) in local anchor units when shape === "path". */
  path: z.string().min(3).max(800).optional(),
  /** Draws both left and mirrored right sides automatically. */
  mirrorX: z.boolean().optional(),
  /** Depth relative to the anchor slot ("behind" for capes/wings/hair, "front" for crests/collars). */
  zLayer: z.enum(["behind", "front"]).optional(),
  /** Repeats this shape along a linear or rotational step (button rows, beads, armor scales, feathers). */
  repeat: z.object({
    count: z.number().int().min(2).max(8),
    stepX: z.number().min(-0.6).max(0.6).optional(),
    stepY: z.number().min(-0.6).max(0.6).optional(),
    stepRotZ: z.number().min(-1.6).max(1.6).optional(),
  }).optional(),
});

export const CharacterTattooSchema = z.object({
  placement: z.enum(["neck", "left-arm", "right-arm", "both-arms", "chest", "face", "back"]),
  style: z.enum(["blackwork", "tribal", "batok", "sleeve", "band", "minimal"]).default("blackwork"),
  color: hexColor.default("#1C2228"),
  opacity: z.number().min(0.2).max(1).default(0.84),
});

/**
 * Modular, dynamically parameterized character appearance.
 * When present on a character, these slots drive Character2D3D directly so any
 * historical, modern, or futuristic era/culture can be illustrated via JSON alone.
 */
/** Optional real-life photo-head cutout attached to a 2D character's head bone (opt-in documentary collage style). */
const PhotoHeadPlacementShape = {
  /** Local PNG path relative to the video folder (e.g. `heads/jose_rizal.png`) or shared `assets/images/...`. */
  src: z.string().trim().min(1),
  /** Uniform scale multiplier relative to the default rig head height. */
  scale: z.number().min(0.5).max(1.8).optional(),
  /** Horizontal offset in head-local rig units. */
  offsetX: z.number().min(-0.4).max(0.4).optional(),
  /** Vertical offset in head-local rig units. */
  offsetY: z.number().min(-0.4).max(0.4).optional(),
  /** Flip the photo horizontally relative to character facing. */
  flipX: z.boolean().optional(),
  /** Override normalized bottom-up chin/neck anchor ratio (0 = bottom edge, 0.5 = mid-height). */
  anchorY: z.number().min(0).max(0.5).optional(),
};

export const PhotoHeadSchema = z.object({
  ...PhotoHeadPlacementShape,
  /** Draw a dark cutout outline (baked during cut-heads by default). */
  outline: z.boolean().optional(),
  /** Other real photos of the same person, shown for matching expressions and views (each with its own placement). */
  variants: z.partialRecord(z.enum(PHOTO_HEAD_VARIANTS), z.object(PhotoHeadPlacementShape)).optional(),
});
export type PhotoHeadSpec = z.infer<typeof PhotoHeadSchema>;

export const CharacterAppearanceSchema = z.object({
  /** Draw the whole figure as one flat ink shape, hiding face and clothing detail (for people whose looks are unknown). */
  silhouette: z.boolean().optional(),
  /** Optional cropped real-life face+hair photo cutout (replaces procedural face/hair/ears/eyewear on front/3/4/side views). */
  photoHead: PhotoHeadSchema.optional(),
  hairStyle: z.object({
    style: z.enum([
      "short", "long", "topknot", "braid", "curly", "bob", "slick",
      "bald", "tonsure", "ponytail", "wavy", "spiky", "bun", "pigtails",
      "long-layered", "half-up", "pixie", "side-braid",
      "pompadour", "side-part", "buzz", "afro",
      "side-swept", "curtains",
      /** Pinned up softly, with curls that come loose, as around 1900. 2D people wear a plain bun. */
      "loose-bun",
    ]),
    color: hexColor.optional(),
    length: z.number().min(0.5).max(1.8).optional(),
  }).optional(),
  headwear: z.object({
    style: z.enum([
      "none", "morion", "kabuto", "salakot", "conical-hat", "jingasa", "headband", "putong", "turban",
      "crown", "tiara", "mitre", "hood", "tricorne", "top-hat", "beret", "cap",
      "helmet", "chinese-general-helmet", "wide-brim", "gat", "feathered-hat", "laurel-wreath", "visor-helmet", "cyber-visor",
      "headscarf", "hijab", "santa-hat",
      /** From here on for 3D people only, here and in the slots below (`remotion/lib/people/wardrobe/items.ts`). */
      "hard-hat", "police-cap", "surgical-cap",
    ]),
    color: hexColor.optional(),
    trimColor: hexColor.optional(),
    crestColor: hexColor.optional(),
  }).optional(),
  facialFeatures: z.object({
    species: z.enum(["human", "monkey"]).optional(),
    muzzleColor: hexColor.optional(),
    skinTone: hexColor.optional(),
    facialHair: z.enum(["none", "mustache", "drooping-mustache", "beard", "goatee", "full-beard", "long-beard", "stubble"]).optional(),
    facialHairColor: hexColor.optional(),
    eyeShape: z.enum(["round", "almond", "hooded", "wide"]).optional(),
    /** Iris colour of 3D people; left out, it suits their heritage. */
    eyeColor: hexColor.optional(),
    noseShape: z.enum(["straight", "button", "aquiline", "broad"]).optional(),
    eyelashes: z.boolean().optional(),
    lipColor: hexColor.optional(),
    brows: z.enum(["normal", "thick", "arched", "stern"]).optional(),
    ageLines: z.enum(["none", "light", "deep"]).optional(),
    /** The next five shape 3D people only. Skin tone is set apart and never follows from `heritage`. */
    faceShape: z.enum(FACE_SHAPES).optional(),
    jaw: z.enum(JAWS).optional(),
    lips: z.enum(LIPS).optional(),
    cheeks: z.enum(CHEEKS).optional(),
    /** The region whose faces this one starts from; unset = suits the other people and the channel. */
    heritage: z.enum(HERITAGES).optional(),
    eyewear: z.enum(["none", "round", "square", "monocle", "sunglasses", "cyber-visor"]).optional(),
  }).optional(),
  upperClothing: z.object({
    style: z.enum([
      "tunic", "cuirass", "chinese-general-armor", "samurai-do", "kimono", "hanfu", "doublet", "robe", "baro", "coat",
      "shirt", "vest", "toga", "uniform-jacket", "hoodie", "blazer", "spacesuit", "exo-suit",
      "blouse", "dress", "filipiniana",
      "t-shirt", "polo-shirt", "scrubs", "lab-coat",
    ]),
    color: hexColor,
    secondaryColor: hexColor.optional(),
    trimColor: hexColor.optional(),
    collar: z.enum(["none", "ruff", "high", "mandarin", "lapel", "open", "y-wrap"]).optional(),
    sleeves: z.enum(["full", "short", "wide", "rolled", "sleeveless"]).optional(),
    beltColor: hexColor.optional(),
    /** Optional necktie color — renders a properly aligned knot + blade inside the torso layer (behind front arms). */
    tieColor: hexColor.optional(),
  }).optional(),
  lowerClothing: z.object({
    style: z.enum([
      "trousers", "breeches", "hakama", "bahag", "robe-skirt", "sarong", "skirt", "shorts",
      "armor-tassets", "leggings", "exo-greaves", "jeans",
    ]),
    color: hexColor,
    trimColor: hexColor.optional(),
  }).optional(),
  footwear: z.object({
    style: z.enum(["boots", "sandals", "shoes", "waraji", "barefoot", "greaves", "sneakers", "combat-boots"]),
    color: hexColor,
    trimColor: hexColor.optional(),
  }).optional(),
  outerwear: z.object({
    style: z.enum(["none", "cape", "sash", "shoulder-mantle", "bandolier", "apron", "pauldron", "safety-vest"]),
    color: hexColor,
    trimColor: hexColor.optional(),
  }).optional(),
  accessories: z.array(CharacterAccessorySchema).max(4).optional(),
  /** Which hand holds `weaponOrProp` (default "right"). "left" frees the right arm, e.g. `cradle_baby_guard` with a spear. */
  weaponHand: z.enum(["right", "left"]).optional(),
  weaponOrProp: z.object({
    style: z.enum([
      "none", "katana", "rapier", "kampilan", "kris", "pike", "spear", "matchlock", "musket", "bow",
      "baton", "staff", "halberd", "dagger", "scroll", "book", "crozier", "scepter",
      "lantern", "astrolabe", "quill", "briefcase", "document", "gavel",
      "smartphone", "laptop", "tablet", "laser-tool", "hologram-pad",
      "violin", "drum", "lute", "guitar", "flute", "trumpet", "tambourine",
      /** A glass Coca-Cola bottle with the real wordmark on its label. */
      "cola-bottle",
      "bolo", "sickle", "hammer", "wrench", "clipboard",
    ]),
    color: hexColor.optional(),
    accentColor: hexColor.optional(),
    scale: z.number().min(0.5).max(1.8).optional(),
  }).optional(),
  offhand: z.object({
    style: z.enum([
      "none", "round-shield", "kalasag", "kite-shield", "buckler",
      "lantern", "scroll", "torch", "scabbard", "tablet", "holo-shield",
    ]),
    color: hexColor.optional(),
    trimColor: hexColor.optional(),
  }).optional(),
  customAccents: z.array(CharacterCustomAccentSchema).max(12).optional(),
  tattoos: z.array(CharacterTattooSchema).max(6).optional(),
});

export const MOTION_EASES = ["linear", "inCubic", "outCubic", "inOutCubic", "outBack", "outElastic", "smooth"] as const;
export const ARM_POSE_NAMES = ["rest", "reach", "offer", "receive", "retract"] as const;

/** One eased arm move to a calibrated key pose between two scene fractions (remotion/lib/motionClip.ts). */
export const MotionSegmentSchema = z.object({
  arm: z.enum(["left", "right", "both"]),
  pose: z.enum(ARM_POSE_NAMES),
  start: z.number().min(0).max(1),
  end: z.number().min(0).max(1),
  /** How far into the move the arm already is at `start` (0..1, default 0). */
  phaseStart: z.number().min(0).max(1).optional(),
  /** How far into the move the arm gets by `end` (0..1, default 1). */
  phaseEnd: z.number().min(0).max(1).optional(),
  ease: z.enum(MOTION_EASES).optional(),
}).refine(s => s.end > s.start, { message: "motionSegments: end must be greater than start" });

/** A timed 2-bone IK reach: the hand eases onto `point`, holds, then eases back to its normal pose. */
export const HandTargetSchema = z.object({
  arm: z.enum(["left", "right"]),
  atPct: z.number().min(0).max(1).optional(),
  atWord: z.number().int().min(0).optional(),
  /**
   * Hand position measured from that arm's shoulder in arm-length rig units (the arm is 0.72 long):
   * x across, y up. With `space: "partner"` x points toward the side the character acts toward
   * (its partner or facing side); with `"rig"` x is the character's own right (+) / left (−).
   */
  point: z.tuple([z.number().min(-0.8).max(0.8), z.number().min(-0.8).max(0.8)]),
  space: z.enum(["rig", "partner"]).default("partner").optional(),
  /** How long the hand holds on the target, as a scene fraction (default 0.2). */
  durationPct: z.number().min(0.02).max(1).optional(),
  ease: z.enum(MOTION_EASES).optional(),
}).refine(t => (t.atPct === undefined) !== (t.atWord === undefined), { message: "handTargets: set exactly one of atPct or atWord" });

/** Arm drawing: "two-bone" (elbow joint, default) or one "continuous" curved ink stroke with a bounded sag. */
export const InkPathSchema = z.object({
  mode: z.enum(["two-bone", "continuous"]),
  /** Downward midpoint sag in rig units for "continuous" (clamped to a quarter of the limb length). */
  sag: z.number().min(0).max(0.25).optional(),
});

export const CharacterSpecSchema = z.object({
  /** Optional identifier referenced by scene3d.followTarget (e.g. "hero", "char-1"). */
  id: z.string().min(1).max(32).optional(),
  role: z.enum(["founder", "executive", "worker", "scientist", "soldier", "leader", "citizen", "narrator"]),
  label: z.string().max(28).optional(),
  /** Shapes the body and face of a 3D person. 2D people do not use it. */
  gender: z.enum(["female", "male"]).optional(),
  expression: ActorExpressionSchema.default("neutral"),
  action: ActorActionSchema.default("standing"),
  /** Optional composable gesture overlay layered onto standing, seated, or walking postures. */
  gesture: CharacterGestureSchema.optional(),
  headAngle: z.enum(["head_front", "head_34L", "head_34R"]).default("head_front").optional(),
  fx: CharacterFxSchema.optional(),
  /** Body build; unset = average with small per-character jitter so extras are never clones. "child" shrinks the whole figure (about 2/3 adult height) with a larger head. */
  build: z.enum(["slim", "average", "stocky", "tall", "short", "child"]).optional(),
  /** Gaze target; default: the nearest other character (or the camera when alone or speaking). */
  lookAt: LookAtSchema.optional(),
  /** Initial 16-way character facing (22.5° steps; see CharacterFacingSchema). Defaults to "front" (or "left" if flipX is true). */
  facing: CharacterFacingSchema.optional(),
  /** "world" (default): auto-resolves 1-of-16 view relative to the 3D camera angle. "screen": locks facing to the 2D billboard plane. */
  facingMode: CharacterFacingModeSchema.optional(),
  flipX: z.boolean().optional(),
  costume: z.enum([
    "none", "casual", "tunic", "toga", "suit", "labcoat", "armor", "uniform",
    "helmet", "crown", "explorer_hat", "pap_white", "colonial_police", "trench", "barong",
    "papal_vestments", "clergy_robe", "royal_robe",
  ]).optional(),
  hair: z.enum(["short", "slick", "spiky", "long", "bob", "bald", "cap", "crown", "helmet", "papal_tiara", "mitre", "tonsure"]).optional(),
  facialHair: z.enum(["none", "mustache", "beard", "goatee"]).optional(),
  /** Visual age cues on the face (subtle creases for middle-aged/elderly figures). */
  age: z.enum(["young", "middle", "elder"]).optional(),
  eyewear: z.enum(["none", "round", "square", "sunglasses"]).optional(),
  prop: z.enum(["none", "briefcase", "money", "chip", "document", "chart", "megaphone", "magnifying-glass", "gavel", "sign", "crozier", "scroll", "scepter", "bandage"]).default("none"),
  position: z.enum(["left", "center", "right"]).default("center"),
  /** Optional explicit 3D starting position (overrides position slot). */
  x: z.number().min(-60).max(60).optional(),
  /** Optional vertical elevation (e.g. sitting on a raised throne dais or lying atop a sarcophagus). */
  y: z.number().min(-2).max(6).optional(),
  z: z.number().min(-60).max(60).optional(),
  /** Optional Point-B destination [x, z] shorthand for smooth accelerated Point-A-to-Point-B locomotion. */
  moveTo: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]).optional(),
  /** Optional battlefield side ("ally" | "enemy") used with scene3d.battlefield standoff spacing & focus-shift. */
  faction: z.enum(["ally", "enemy"]).optional(),
  /** Carry on as this character (same `id`) ended the previous scene: acting, clothes and held items, plus place and movement between 3D scenes. */
  continues: z.boolean().optional(),
  /** People with the same name here are dressed alike on purpose (a guard, a school, a crew). Only checked, never drawn. */
  uniform: z.string().min(1).max(40).optional(),
  /** Why this person looks different from here on ("ten years later", "dressed for the wedding"). Only checked, never drawn. */
  newLook: z.string().min(3).max(120).optional(),
  /** false = don't react by themselves when another character punches, hugs or greets them. */
  react: z.boolean().optional(),
  /** Optional 3D movement waypoints across the scene. */
  choreography: z.array(ActorChoreography3dBeatSchema).max(8).optional(),
  /** Optional gradual materialize/fade-in (e.g. a clone emerging from another character's body). */
  emerge: z.object({
    startPct: z.number().min(0).max(1),
    endPct: z.number().min(0).max(1),
    initialOpacity: z.number().min(0.05).max(0.95).optional(),
  }).refine(e => e.endPct > e.startPct, { message: "emerge: endPct must be greater than startPct" }).optional(),
  /** Optional scene progress (0..1) by which the character has gone out of sight (down a chimney, into a hole or doorway): they shrink toward their feet just before it, then are not drawn. */
  hideAtPct: z.number().min(0).max(1).optional(),
  /** What leaves the hand during the `throw` action (a stone when unset; "none" draws nothing). */
  throwObject: z.object({
    kind: z.enum(["stone", "pouch", "ball", "coin", "bottle", "none"]).default("stone"),
    color: hexColor.optional(),
    /** How far ahead it lands, in world units. */
    distance: z.number().min(0.5).max(8).default(2.4),
  }).optional(),
  /** Something held in both hands in front of the body; the arms stay on it whatever the action. */
  holding: z.object({
    kind: z.enum(["gold", "frankincense", "myrrh", "gift-box"]),
    color: hexColor.optional(),
    /** Hand it to this character (id): both reach, it changes hands, and they keep it. */
    passTo: z.string().min(1).max(40).optional(),
    /** Scene progress (0..1) when the hand-over starts, and how much of the scene it takes. */
    passAtPct: z.number().min(0).max(1).default(0.35),
    passDurationPct: z.number().min(0.1).max(1).default(0.45),
  }).optional(),
  /** Optional timed mid-scene expression/action switches (up to 6 chained micro-reactions). */
  reactions: z.array(ActorReactionBeatSchema).max(6).optional(),
  /** Optional targeted close-up eye-glance micro-acting cue (shifts pupils without moving head). */
  eyeGlance: z.object({
    direction: z.enum(["left", "right", "up", "down", "target"]).default("right"),
    targetPos: z.tuple([z.number().min(-20).max(20), z.number().min(-2).max(10), z.number().min(-20).max(20)]).optional(),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    durationSec: z.number().min(0.15).max(5).default(0.9),
  }).optional(),
  /** Optional eased multi-beat arm performance (key poses rest/reach/offer/receive/retract), up to 8 moves. */
  motionSegments: z.array(MotionSegmentSchema).max(8).optional(),
  /** Optional timed hand reaches solved with 2-bone IK, up to 6. */
  handTargets: z.array(HandTargetSchema).max(6).optional(),
  /** 3D people: this hand turns that page, finger and thumb on its edge until it lies down. Beats `handTargets` for that arm meanwhile. */
  turnsPage: z.object({
    arm: z.enum(["left", "right"]).default("right"),
    /** Name of the custom set piece whose first part is the page: a thin box that flips half a turn round `z`, with its `pivot` on the spine. */
    piece: z.string().min(1),
    /** Worked out by the plan from that set piece; never written in a script. */
    page: z.object({ hinge: z.tuple([z.number(), z.number(), z.number()]), width: z.number(), depth: z.number(), rotY: z.number(), atPct: z.number(), durationPct: z.number() }).optional(),
  }).optional(),
  /** Optional arm stroke style: one continuous curved ink line instead of a jointed elbow. */
  inkPath: InkPathSchema.optional(),
  /** Legacy field (character lip-sync is disabled project-wide). */
  speaking: z.boolean().optional(),
  palette: z.object({
    skin: hexColor.optional(),
    hair: hexColor.optional(),
    outfit: hexColor.optional(),
  }).optional(),
  /** Dynamic modular appearance parameters (overrides legacy costume/hair/prop when provided). */
  appearance: CharacterAppearanceSchema.optional(),
  /** Optional mounted cavalry animal (renders a synchronized 3D EquineRig horse beneath the character). */
  mount: z.object({
    species: z.enum(["horse"]).default("horse"),
    color: hexColor.optional(),
    secondaryColor: hexColor.optional(),
    tack: z.boolean().optional(),
    saddleColor: hexColor.optional(),
    bardingColor: hexColor.optional(),
    scale: z.number().min(0.6).max(2.2).optional(),
  }).optional(),
});

export const FlagSpecSchema = z.object({
  layout: z.enum([
    "horizontal-stripes", "vertical-stripes", "saltire", "cross", "canton", "solid", "nobori-vertical",
  ]),
  colors: z.array(hexColor).min(1).max(7),
  emblem: z.enum(["none", "sun", "crescent", "circle", "diamond", "star", "ragged-saltire"]).optional(),
  emblemColor: hexColor.optional(),
  /** Optional hoist-side triangle overlay (e.g. Zimbabwe, Cuba, Bahamas, Palestine, Sudan). */
  hoistTriangle: z.object({
    color: hexColor,
    borderColor: hexColor.optional(),
    emblem: z.enum(["none", "star", "sun", "circle", "crescent"]).optional(),
    emblemColor: hexColor.optional(),
  }).optional(),
  /** Optional arc of N stars across the center band (e.g. Venezuela = 8). */
  starArcCount: z.number().int().min(3).max(12).optional(),
  /** "pole" (default grounded waving flagpole) or "wall" (flat hanging interior tapestry/banner). */
  mounted: z.enum(["pole", "wall"]).optional(),
});

export const MODEL_ID_RE = /^[a-z0-9][a-z0-9._-]*$/i;

export const BIO_PROP_TYPES = [
  "red-blood-cell", "white-blood-cell", "virus", "bacteria", "dna-helix", "neuron", "cell",
  "body-silhouette", "organ-heart", "organ-lungs", "organ-brain", "organ-digestive",
] as const;
export type BioPropType = (typeof BIO_PROP_TYPES)[number];

export const SPACE_PROP_TYPES = [
  "planet", "sun", "moon", "black-hole", "asteroid", "comet", "nebula-cloud", "spaceship", "space-station",
  "galaxy", "galaxy-field", "horizon-sphere", "cmb-sphere", "cosmic-web", "light-wave", "observable-universe", "balloon-universe",
] as const;
export type SpacePropType = (typeof SPACE_PROP_TYPES)[number];

export const UNDERWATER_PROP_TYPES = [
  "jellyfish", "octopus", "sea-turtle", "manta-ray", "anglerfish",
  "submarine", "coral-reef", "kelp-forest", "shipwreck", "hydrothermal-vent",
] as const;
export type UnderwaterPropType = (typeof UNDERWATER_PROP_TYPES)[number];

export const Prop3dSchema = z.object({
  type: z.enum([
    "building", "house", "tower", "server-rack", "microchip", "cash-stack",
    "ship", "fishing-boat", "warship", "turtle-ship", "panokseon", "atakebune", "island", "trophy", "desk", "tree", "monument", "merlion",
    "rocket", "airplane", "fighter-jet", "helicopter", "satellite",
    "train", "bus", "car", "jeepney", "tank",
    "castle", "bridge", "stone-bridge", "expressway", "port-crane", "factory", "rice-paddy", "colonial-palace", "volcano", "pyramid",
    "sarcophagus", "candelabra", "wooden-skiff", "papal-throne", "shoes", "drum", "grain-field", "crocodile", "crocodile-skeleton", "reindeer-sleigh",
    ...BIO_PROP_TYPES,
    ...SPACE_PROP_TYPES,
    ...UNDERWATER_PROP_TYPES,
    "flag", "model",
  ]),
  /** Country, state, or historical empire id when type === "flag" (e.g. "singapore", "philippines", "rome", "uk"). */
  flag: z.string().min(1).max(32).optional(),
  /** Procedural custom flag definition (renders any historical, clan, or futuristic flag without code changes). */
  flagSpec: FlagSpecSchema.optional(),
  /** Local .glb model id in assets/models/<model>.glb (required when type === "model"). */
  model: z.string().regex(MODEL_ID_RE, "model id must be alphanumeric/dash/dot").optional(),
  /** Currency symbol for type === "cash-stack" matching the story (e.g. "₱", "$", "€", "₽", "¥", "£"). */
  currency: z.string().trim().min(1).max(6).optional(),
  /** Optional banknote denomination printed on type === "cash-stack" (e.g. "1000", "100", "500"). */
  denomination: z.string().trim().min(1).max(8).optional(),
  /** Optional total monetary amount for type === "cash-stack" aligned to the script (e.g. 400000 for ₱400,000). */
  amount: z.number().positive().optional(),
  /** Optional highlighted internal organ when type === "body-silhouette". */
  highlightOrgan: z.enum(["none", "heart", "lungs", "brain", "digestive"]).optional(),
  /** Optional planetary surface/type preset when type === "planet". */
  planetStyle: z.enum(["earth", "mars", "gas-giant", "ice", "ringed", "exoplanet"]).optional(),
  /** Optional planetary ring override when type === "planet". */
  hasRing: z.boolean().optional(),
  /** Growth of space per second on type "galaxy-field" or "cosmic-web" (0.05 = 5% of its first size each second). Galaxies move apart and redden; they don't grow. */
  expand: z.number().min(0).max(0.5).optional(),
  /** On type "observable-universe": how wide the ball is cut open toward the camera, 0 (whole) to 1 (the front half; default). */
  cutaway: z.number().min(0).max(1).optional(),
  /** Scene progress (0..1) when the cut starts to open (default: open from the first frame). */
  cutAtPct: z.number().min(0).max(1).optional(),
  /** Steady movement of a prop in units per second [x, y, z]. */
  drift: z.tuple([z.number().min(-4).max(4), z.number().min(-4).max(4), z.number().min(-4).max(4)]).optional(),
  /** On type "galaxy-field" or "observable-universe": galaxies farther out than this fraction of its radius turn to `color` (default dark red), as out of reach. */
  reach: z.number().min(0.05).max(1).optional(),
  /** On type "galaxy-field": leaves the middle empty out to this fraction of the radius, for another object to sit in. */
  hollow: z.number().min(0).max(0.95).optional(),
  /** Scene progress (0..1) when `reach` starts to show (default: from the first frame). */
  reachAtPct: z.number().min(0).max(1).optional(),
  /** Optional computer workstation on type === "desk" (false/omitted = clean desk/table with no computer). */
  hasComputer: z.boolean().optional(),
  /** Optional story-driven monitor motif when type === "desk" and hasComputer is true. */
  screenMotif: z.enum(SCREEN_MOTIFS).optional(),
  /** Optional illustrated subject for TV/monitor screens when type === "desk" and hasComputer is true. */
  screenSubject: z.enum(SCREEN_SUBJECTS).optional(),
  /** Optional monitor header title when type === "desk" and hasComputer is true. */
  screenTitle: z.string().max(32).optional(),
  /** Optional story-specific screen lines when type === "desk" and hasComputer is true. */
  screenLines: z.array(z.string().max(48)).max(6).optional(),
  /** Optional monitor highlight accent hex when type === "desk" and hasComputer is true. */
  screenAccent: hexColor.optional(),
  /** Optional silhouette style for type === "desk" ("executive" | "modern-table" | "study" | "conference"). */
  deskStyle: z.enum(["executive", "modern-table", "study", "conference"]).optional(),
  /** Optional boarding structure on type === "ship" or "warship" ("gangplank" | "ladder" | "none"). */
  boarding: z.enum(["gangplank", "ladder", "none"]).optional(),
  /** Optional hull side for boarding structures ("starboard" = +Z, "port" = -Z). */
  boardingSide: z.enum(["starboard", "port"]).optional(),
  /** Reindeer pulling a type === "reindeer-sleigh" (default 8; 0 = the sleigh alone). */
  reindeer: z.number().int().min(0).max(8).optional(),
  x: z.number().min(-60).max(60),
  /** Optional elevation above the floor (e.g. placing a cash-stack or trophy on top of a desk). */
  y: z.number().min(-4).max(12).optional(),
  z: z.number().min(-60).max(60),
  rotX: z.number().min(-6.3).max(6.3).optional(),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  rotZ: z.number().min(-6.3).max(6.3).optional(),
  /** Optional local image file in assets/images/<file> displayed on a 3D model's screen surface (e.g. cellphone.glb). */
  screenImage: z.string().regex(/^[a-zA-Z0-9._-]+$/, "screenImage must be a safe filename").optional(),
  /** Optional scene progress (0..1) when this prop appears (hidden before this). */
  revealAtPct: z.number().min(0).max(1).optional(),
  scale: z.number().min(0.2).max(5).default(1),
  color: hexColor.optional(),
  /** Real-world habitat validation mode: "logical" (default) or "free" for surreal/metaphorical placement. */
  placement: z.enum(["logical", "free"]).optional(),
});

export const DEFAULT_OVERLAYS = "captions-only";

export const SURFACE_FINISHES = ["clean", "worn", "aged", "wet"] as const;
export type SurfaceFinish = (typeof SURFACE_FINISHES)[number];

export const LATHE_PRESETS = [
  "vase", "amphora", "bottle", "chalice", "column", "turned-leg", "lamp-shade", "bowl", "barrel",
  "plate", "cup", "jar", "pot", "flask", "mortar", "pestle",
] as const;
export type LathePreset = (typeof LATHE_PRESETS)[number];

export const HULL_STYLES = [
  "skiff", "dugout", "sampan", "galleon", "junk", "cargo", "warship",
] as const;
export type HullStyle = (typeof HULL_STYLES)[number];

export const ORGANIC_PRESETS = [
  "cushion", "sack", "boulder", "foliage-clump",
  "fruit-curved", "food-mound", "loaf", "pastry",
] as const;
export type OrganicPreset = (typeof ORGANIC_PRESETS)[number];

export const SMALL_OBJECT_SHAPES = [
  "utensil-spoon", "utensil-fork", "utensil-knife", "utensil-ladle", "utensil-chopsticks",
  "food-banana-bunch", "food-plate-meal",
  "cookware-pot", "tableware-mug", "bottle-labeled", "dropper-vial", "mortar-pestle", "woven-tray",
] as const;
export type SmallObjectShape = (typeof SMALL_OBJECT_SHAPES)[number];

export const LIGHTING_MOODS = [
  "day", "golden", "night", "dramatic", "noir", "overcast", "candlelit", "storm", "clinical", "sunset",
] as const;

export const SET_PIECE_SHAPES = [
  "box", "rounded-box", "cylinder", "cone", "arch", "sphere", "sign",
  "wedge", "gable-roof", "hip-roof", "curved-roof", "stairs", "dome", "pyramid", "capsule", "ring",
  "torus", "prism", "extrude-path", "lathe", "tube", "boat-hull", "portal-doors", "coin", "seal", "screen", "painting", "talisman", "shoe", "drum", "grain-stalk", "grain-patch", "crocodile", "crocodile-skeleton", "starfruit",
  ...SMALL_OBJECT_SHAPES,
] as const;

export const SetPiecePartAnimateSchema = z.object({
  /** Smoothly shifts the part's base color toward `to` starting at `atPct`/`atWord` (e.g. cold steel → hot glow). */
  colorShift: z.object({
    to: hexColor,
    atPct: z.number().min(0).max(1).optional(),
    atWord: z.number().int().min(0).optional(),
    durationPct: z.number().min(0.02).max(1).optional(),
  }).optional(),
  /** Smoothly ramps emissive glow toward `to` starting at `atPct`/`atWord`. */
  emissiveShift: z.object({
    to: hexColor,
    atPct: z.number().min(0).max(1).optional(),
    atWord: z.number().int().min(0).optional(),
    durationPct: z.number().min(0.02).max(1).optional(),
    intensity: z.number().min(0).max(2.5).optional(),
  }).optional(),
  /** Slides the part by local `delta` [dx, dy, dz] starting at `atPct`/`atWord` (e.g. closing rail gap, sliding caliper, falling coin). */
  move: z.object({
    delta: z.tuple([z.number().min(-45).max(45), z.number().min(-45).max(45), z.number().min(-45).max(45)]),
    atPct: z.number().min(0).max(1).optional(),
    atWord: z.number().int().min(0).optional(),
    durationPct: z.number().min(0.02).max(1).optional(),
  }).optional(),
  /** High-frequency tremor/vibration starting at `atPct`/`atWord` (e.g. groaning steel, rattling car, quake). */
  vibrate: z.object({
    amp: z.number().min(0.005).max(0.5),
    freq: z.number().min(2).max(60).optional(),
    atPct: z.number().min(0).max(1).optional(),
    atWord: z.number().int().min(0).optional(),
  }).optional(),
  /** Physical flip/tumble: the part spins `turns` times around `axis` (a coin toss, a flipped table, a tossed phone). */
  flip: z.object({
    axis: z.enum(["x", "y", "z"]).default("x"),
    turns: z.number().min(0.25).max(8).default(1),
    /** Arc height while flipping (world units, default 0.6). */
    hop: z.number().min(0).max(4).optional(),
    atPct: z.number().min(0).max(1).optional(),
    atWord: z.number().int().min(0).optional(),
    durationPct: z.number().min(0.02).max(1).optional(),
  }).optional(),
});

export const SetPiecePartSchema = z.object({
  shape: z.enum(SET_PIECE_SHAPES),
  /** Width, height, depth (or [outerR, tubeR, arcFrac] for torus; [radius, len, _] for tube) in 3D world units. */
  size: z.tuple([
    z.number().positive().max(24),
    z.number().positive().max(24),
    z.number().positive().max(24),
  ]),
  /** Local offset [x, y, z] relative to the parent set piece. */
  pos: z.tuple([z.number().min(-16).max(16), z.number().min(-4).max(16), z.number().min(-16).max(16)]).default([0, 0, 0]),
  rotX: z.number().min(-6.3).max(6.3).optional(),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  rotZ: z.number().min(-6.3).max(6.3).optional(),
  /** Optional top-to-bottom scale ratio for tapered cylinders (e.g. 0.4 for cannon/trunk/chimney) or hip-roof ridge width. */
  topScale: z.number().min(0.05).max(3).optional(),
  /** Optional edge bevel radius for rounded-box, prism, and extrude-path. */
  bevel: z.number().min(0.01).max(0.5).optional(),
  /** Number of treads when shape === "stairs" (default 5). */
  steps: z.number().int().min(2).max(16).optional(),
  color: hexColor,
  secondaryColor: hexColor.optional(),
  emissive: hexColor.optional(),
  material: z.enum([
    "matte",
    "wood",
    "stone",
    "brick",
    "metal",
    "glass",
    "fabric",
    "plaster",
    "stucco",
    "plastic",
    "ceramic",
    "ceramic-glazed",
    "terracotta",
    "wicker",
    "brushed-metal",
    "food-grain",
    "food-baked",
    "food-fruit",
    "food-sauce",
    "foliage",
    "thatch",
    "water",
    "rock",
    "bark",
    "roof-tile",
    "asphalt",
    "snow",
    "sand",
    "fur",
    "feather",
    "scales",
    "membrane",
    "tissue",
  ]).optional(),
  opacity: z.number().min(0.1).max(1).optional(),
  /** Optional surface finish override ("clean" | "worn" | "aged" | "wet"); auto-derived from scene era/weather when omitted. */
  finish: z.enum(SURFACE_FINISHES).optional(),
  /** Named real-world revolved silhouette when shape === "lathe". */
  lathePreset: z.enum(LATHE_PRESETS).optional(),
  /** Optional hull silhouette preset when shape === "boat-hull" (default "skiff"). */
  hullStyle: z.enum(HULL_STYLES).optional(),
  /** Optional hollow cockpit override when shape === "boat-hull" (defaults per hullStyle). */
  hollow: z.boolean().optional(),
  /** Optional seeded organic sculpted displacement preset (cushion, sack, boulder, foliage-clump). */
  organicPreset: z.enum(ORGANIC_PRESETS).optional(),
  inkOutline: z.boolean().default(true).optional(),
  /** Optional local hinge/pivot offset [x, y, z] applied before rotation & oscillate animation. */
  pivot: z.tuple([z.number().min(-8).max(8), z.number().min(-8).max(8), z.number().min(-8).max(8)]).optional(),
  /** Optional deterministic sinusoidal part articulation (flapping wings, pendulums, oars, tails, windmill blades). */
  oscillate: z.object({
    axis: z.enum(["x", "y", "z"]).default("z"),
    amp: z.number().min(0.01).max(3.2),
    freq: z.number().min(0.1).max(12),
    phase: z.number().min(-6.3).max(6.3).optional(),
  }).optional(),
  /** Optional story-timed part animations (color/emissive heat shift, sliding delta, vibration). */
  animate: SetPiecePartAnimateSchema.optional(),
  /** Optional short label rendered on "sign" parts (or curved rim legend on "coin" and "seal" parts). */
  text: z.string().max(40).optional(),
  /** Optional embossed relief motif rendered on "coin" parts. */
  coinMotif: z.enum(["sol-invictus", "chi-rho", "generic"]).optional(),
  /** Optional illustrated heraldic motif rendered on "seal" parts (government, central bank, court, organization, or wax seals). */
  sealMotif: z.enum(SEAL_MOTIFS).optional(),
  /** Optional official ring/enamel accent hex color for "seal" parts (defaults to "#1B365D"). */
  sealAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /** Optional bottom curved inscription for "seal" parts (e.g. founding year "1993" or short motto). */
  sealSubtitle: z.string().max(24).optional(),
  /** Optional image file name in `assets/images/` rendered on "seal" parts instead of the procedural emblem. */
  image: z.string().regex(/^[a-zA-Z0-9._-]+$/).optional(),
  /** Optional UI/broadcast motif rendered on "screen" parts (TVs, computer monitors, wall displays, terminals). */
  screenMotif: z.enum(SCREEN_MOTIFS).optional(),
  /** Optional illustrated broadcast/feed subject for "screen" parts ("auto" infers from title/screenLines). */
  screenSubject: z.enum(SCREEN_SUBJECTS).optional(),
  /** Optional story-specific lines rendered inside a "screen" part (up to 6 crisp lines). */
  screenLines: z.array(z.string().max(48)).max(6).optional(),
  /** Optional highlight/banner accent hex color for "screen" parts. */
  screenAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /** Optional illustrated artwork motif rendered on "painting" parts (church frescoes, museum oil paintings, tapestries, portraits). */
  paintingMotif: z.enum(["medieval-trial", "portrait", "landscape", "religious", "battle", "maritime"]).optional(),
  /** Optional medium/surface treatment for "painting" parts (default "fresco"). */
  paintingStyle: z.enum(["fresco", "oil", "tapestry", "icon"]).optional(),
  /** Optional botanical grain species/condition when shape === "grain-stalk" or "grain-patch". */
  grainStyle: z.enum(["wheat", "rye", "rice", "ergot-rye"]).optional(),
  /** Optional creature state when shape === "crocodile" ("alive" default, "dead" closes eyes & mouth and stills motion). */
  creatureState: z.enum(["alive", "resting", "dead"]).optional(),
  /** Normalized scene fraction (0..1) when `portal-doors` begin swinging open (default 0.15). */
  openAtPct: z.number().min(0).max(1).optional(),
  /** Normalized scene fraction duration over which `portal-doors` swing open (default 0.45). */
  openDurationPct: z.number().min(0.02).max(1).optional(),
  /** Maximum outward swing angle in degrees for `portal-doors` (default 95). */
  openAngleDeg: z.number().min(10).max(160).optional(),
  /** 2D polygon vertices [[x, y], ...] for "prism" or [r, y] profile points for "lathe". */
  points: z.array(z.tuple([z.number().min(-12).max(12), z.number().min(-12).max(12)])).min(3).max(16).optional(),
  /** 3D spline control points [[x, y, z], ...] for "tube" (ropes, rigging, arches, cables, branches). */
  points3d: z.array(z.tuple([z.number().min(-16).max(16), z.number().min(-4).max(16), z.number().min(-16).max(16)])).min(2).max(12).optional(),
  /** Safe SVG path string (M, L, Q, C, Z) extruded to depth size[2] when shape === "extrude-path". */
  path: z.string().min(3).max(800).optional(),
  /** Automatically mirrors this part across local X (twin towers, wing fins, pillars, eaves). */
  mirrorX: z.boolean().optional(),
  /** Repeats this part along a 3D step (colonnades, palisades, stairs, window rows, pike arrays). */
  repeat: z.object({
    count: z.number().int().min(2).max(12),
    step: z.tuple([z.number().min(-8).max(8), z.number().min(-8).max(8), z.number().min(-8).max(8)]),
    stepRotY: z.number().min(-3.2).max(3.2).optional(),
  }).optional(),
});

const SetPieceShape = z.object({
  name: z.string().min(1).max(40),
  pos: z.tuple([z.number().min(-60).max(60), z.number().min(-4).max(12), z.number().min(-60).max(60)]),
  rotX: z.number().min(-6.3).max(6.3).optional(),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  rotZ: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.2).max(4).default(1).optional(),
  /** Optional whole-piece procedural motion (bobbing, swaying, spinning, circular orbit, or flyby). */
  anim: z.object({
    kind: z.enum(["none", "bob", "sway", "spin", "orbit", "flyby"]),
    amp: z.number().min(0).max(6).optional(),
    freq: z.number().min(0.05).max(8).optional(),
    radius: z.number().min(0.2).max(12).optional(),
    phase: z.number().min(-6.3).max(6.3).optional(),
    axis: z.enum(["x", "y", "z"]).optional(),
  }).optional(),
  /** Optional scene progress (0..1) when this set piece rises into view (hidden beforehand so landmarks never spoil narration). */
  revealAtPct: z.number().min(0).max(1).optional(),
  /** Optional scene progress (0..1) when this set piece disappears (e.g. an old building replaced by a new one). */
  hideAtPct: z.number().min(0).max(1).optional(),
  /** Optional character id or role this set piece rides/follows in 3D space (e.g. a flying cloud under a leaping character; `pos` becomes a local offset). */
  attachTo: z.string().min(1).max(40).optional(),
  /**
   * Where a rider's feet go on a bicycle or motorcycle that rides a `ride_moto` character (`attachTo`): the footpeg,
   * or the crank centre when `crank` (pedal arm length) is set and the pedals turn. Local x, y like `parts[].pos`.
   */
  footrest: z.object({
    pos: z.tuple([z.number().min(-4).max(4), z.number().min(0).max(4)]),
    crank: z.number().min(0.05).max(0.3).optional(),
  }).optional(),
  /** True for hollow chambers, furnaces, cages, or front bars/grates that characters are intentionally staged inside/behind (never ejects characters). */
  hollow: z.boolean().optional(),
  /** "free" keeps the piece exactly where authored instead of letting gravity rest it. */
  placement: z.enum(["logical", "free"]).optional(),
  /**
   * Exploded view: at `atPct` the parts fly apart from the piece's centre (by `spread` world units),
   * hold for `holdS` seconds so each part reads, then fly back together.
   */
  explode: z.object({
    atPct: z.number().min(0).max(1).optional(),
    /** Or: narration word index the parts fly apart on (resolved to atPct by the plan). */
    atWord: z.number().int().min(0).optional(),
    spread: z.number().min(0.2).max(4).default(1),
    holdS: z.number().min(0.3).max(6).default(1.5),
  }).optional(),
  parts: z.array(SetPiecePartSchema).min(1).max(12),
  /** Draw a ready-illustrated library object instead of `parts`. */
  object: z.object({
    name: z.enum(SET_PIECE_OBJECT_NAMES, {
      error: iss => `unknown library object "${String(iss.input)}"; did you mean ${closestObjectNames(String(iss.input)).join(", ")}? (all names: ${SET_PIECE_OBJECT_NAMES.join(", ")})`,
    }),
    size: z.tuple([z.number().min(0.05).max(12), z.number().min(0.05).max(12), z.number().min(0.05).max(12)]).optional(),
    color: hexColor.optional(),
    secondaryColor: hexColor.optional(),
    seed: z.number().int().min(0).max(9999).optional(),
    /** A house's windows: true lamplit, false dark. Left out, they are lit at night. */
    lit: z.boolean().optional(),
    /** The moment the house's windows light up; dark before it. */
    lightsOn: z.object({ atPct: z.number().min(0).max(1).optional(), atWord: z.number().int().min(0).optional() }).optional(),
  }).optional(),
});

/** A library object gets one stand-in box of its size, so collision, grounding and framing work as for any piece. */
export const SetPieceSchema = z.preprocess(raw => {
  const piece = raw as { object?: { name?: string; size?: number[]; color?: string }; parts?: unknown } | undefined;
  const entry = SET_PIECE_OBJECTS[piece?.object?.name as SetPieceObjectName];
  if (!piece?.object || piece.parts || !entry) return raw;
  const [w, h, d] = piece.object.size ?? entry.size;
  return { ...piece, parts: [{ shape: "box", size: [w, h, d], pos: [0, (h ?? 1) / 2, 0], color: piece.object.color ?? entry.color }] };
}, SetPieceShape);

export const ANIMAL_SPECIES = [
  "vulture", "black-vulture", "eagle", "hawk", "crow", "pigeon", "owl", "seagull",
  "pig", "dog", "horse", "cow", "sheep", "wolf", "bear", "deer", "cat", "lion", "elephant",
  "fish", "shark", "whale", "dolphin",
] as const;

export const ANIMAL_BEHAVIORS = [
  "soar_circle", "flap_fly", "glide", "dive", "startle_burst", "perch_idle", "peck",
  "idle_breathe", "sniff_eat", "walk", "trot", "gallop", "sit_pant", "bark_howl", "rear_up", "flee",
  "leap", "lie_rest",
  "swim_cruise", "school_circle", "dart", "breach_jump",
] as const;

export const AnimalReactionBeatSchema = z.object({
  atPct: z.number().min(0).max(1).optional(),
  atWord: z.number().int().min(0).optional(),
  behavior: z.enum(ANIMAL_BEHAVIORS),
}).refine(b => (b.atPct === undefined) !== (b.atWord === undefined), {
  message: "an animal reaction needs exactly one of atPct or atWord",
});

/** First-class articulated 3D animal rig (birds, quadrupeds, aquatic creatures) with realistic gait/wingbeat/flocking physics. */
export const AnimalSpecSchema = z.object({
  /** Optional id so scene3d.followTarget can track this animal with cinematic camera moves. */
  id: z.string().min(1).max(32).optional(),
  species: z.enum(ANIMAL_SPECIES),
  pos: z.tuple([z.number().min(-20).max(20), z.number().min(-4).max(14), z.number().min(-20).max(20)]),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.2).max(4).default(1).optional(),
  /** Optional coat/plumage color override. */
  color: hexColor.optional(),
  /** Optional head/belly/wingtip accent color override. */
  secondaryColor: hexColor.optional(),
  behavior: z.enum(ANIMAL_BEHAVIORS).default("idle_breathe"),
  /** Radius in world units for circular soaring or schooling behaviors. */
  orbitRadius: z.number().min(0.3).max(10).optional(),
  /** Cadence / travel speed multiplier (default 1). */
  speed: z.number().min(0.2).max(3).optional(),
  /** Deterministic phase offset in radians so multiple animals never sync robotically. */
  phase: z.number().min(-6.3).max(6.3).optional(),
  /** Spawns an organic staggered flock/herd/school around `pos` when > 1. */
  flockCount: z.number().int().min(1).max(10).optional(),
  /** Spatial spread radius for multi-animal flocks/herds (default 1.8). */
  flockSpread: z.number().min(0.4).max(6).optional(),
  /** Optional timed mid-scene behavior transitions (e.g. soar_circle -> startle_burst on a narration word). */
  reactions: z.array(AnimalReactionBeatSchema).max(4).optional(),
  /** Optional snout/muzzle anatomy state (for canine storytelling, e.g. missing upper snout after injury or healed nostrils). */
  snoutState: z.enum(["intact", "injured", "healed"]).optional(),
  /** Optional ear shape override (e.g. perked/semi-erect for Aspins & shepherd mixes vs floppy). */
  earStyle: z.enum(["floppy", "perked", "semi-erect", "rounded", "broad"]).optional(),
  /** Optional collar or chest harness accent color. */
  collarColor: hexColor.optional(),
  /** Real-world habitat validation mode: "logical" (default) or "free" for surreal/metaphorical placement. */
  placement: z.enum(["logical", "free"]).optional(),
});

const worldVec3 = z.tuple([z.number().min(-60).max(60), z.number().min(-4).max(48), z.number().min(-60).max(60)]);

/** A visible light source in the set (lamp glow, flashlight cone, window light, light under a door, screen glow). */
export const PracticalLightSchema = z.object({
  type: z.enum(["lamp", "flashlight", "window", "door-crack", "screen"]),
  pos: worldVec3,
  color: hexColor.optional(),
  /** Where a flashlight points (also aims window light). */
  target: worldVec3.optional(),
  intensity: z.number().min(0).max(3).optional(),
});

/** Reusable ink-outlined set dressing (character scale: 1 m ≈ 1.5 units). */
export const DRESSING_KINDS = [
  "sofa", "armchair", "lamp", "floor-lamp", "plant", "poster", "calendar", "wall-phone", "fridge", "counter",
  "bed", "nightstand", "clock", "rug", "window", "door", "desk", "chair", "bookshelf", "tv",
  "mug", "pumpkin", "sticky-note", "sign", "fence", "bush", "flowers", "car", "motorcycle", "streetlight", "trash-can", "crate",
  "electric-fan", "chandelier",
] as const;

/** One dressing item. `pos` is its base on the floor (wall items: their centre on the wall). */
export const DressingItemSchema = z.object({
  kind: z.enum(DRESSING_KINDS),
  pos: worldVec3,
  rotY: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.3).max(3).optional(),
  color: hexColor.optional(),
  /** Text on sticky-note, sign, poster, clock, or tv header. */
  text: z.string().max(24).optional(),
  /** Optional story-driven screen motif when kind === "tv". */
  screenMotif: z.enum(SCREEN_MOTIFS).optional(),
  /** Optional illustrated broadcast subject when kind === "tv". */
  screenSubject: z.enum(SCREEN_SUBJECTS).optional(),
  /** Optional story-specific lower-third / readout lines when kind === "tv". */
  screenLines: z.array(z.string().max(48)).max(6).optional(),
  /** Optional screen accent hex color when kind === "tv". */
  screenAccent: hexColor.optional(),
  /** Real-world habitat validation mode: "logical" (default) or "free" for surreal/metaphorical placement. */
  placement: z.enum(["logical", "free"]).optional(),
});

export const Camera3dSchema = z.enum([
  "dolly-in", "dolly-out", "pull-back-reveal",
  "orbit-left", "orbit-right", "fly-over",
  "drone-pull-away", "drone-orbit", "drone-glide", "drone-reveal",
  "low-angle-push", "high-angle", "birds-eye",
  "crane-up", "crane-down", "pedestal-up",
  "tilt-up-reveal", "tilt-down-reveal",
  "follow-actor", "chase-actor", "front-follow", "orbit-follow",
  "over-the-shoulder", "side-track", "dutch-push",
  "pan-left", "pan-right", "close-up-push", "two-shot",
  "pov", "top-down", "foreground-ots", "prop-ecu",
  "orbit-around", "orbit-reveal", "arc-push", "spiral-crane",
  "snap-zoom", "crash-zoom", "zoom-out-shock", "dolly-zoom",
  "whip-pan", "whip-pan-right", "reaction-whip", "impact-shake",
  "raking-bow", "diagonal-sweep", "deck-tracking",
  "ground-skim", "macro-prop-orbit", "projectile-track", "follow-projectile", "fly-in-arrive", "aerial-dive", "window-push-through", "abyss-tilt-down",
  /** Cinematic dive onto the story's object: focusSetPiece / focusDressing (or the followTarget without one). */
  "object-dive",
  /** Pure overhead vertical plunge onto a desk, map, bed, or floor subject. */
  "top-down-plunge",
  /** Banked spiraling plunge down onto a dramatic reveal or impact beat. */
  "corkscrew-dive",
  /** Sweeping dive toward a subject that banks past them to reveal what is behind them. */
  "dive-past",
  /** One continuous flight: rises off the current subject, travels over the set and lands framing `flyTo` (reference DNA). */
  "fly-between",
  /** Holds a two-layer foreground/background frame while smoothly pulling DoF focus from primary to secondary subject. */
  "rack-focus",
  /** Starts low on hands/object and glides smoothly upward while pushing in to reveal the hero's face. */
  "hero-reveal",
  /** Prestige-documentary gentle 20° horizontal arc combined with a steady push-in and feathered settle. */
  "dolly-arc-settle",
  /** B6-inspired rapid accordion whip push-in onto a character or prop with brief easeOutBack settle. */
  "whip-push-in",
  /** Continuous accordion whip pull-out from tight framing back to an establishing wide frame. */
  "whip-pull-out",
  /** Pushes physically through a doorway or portal-doors set piece along the forward axis. */
  "portal-push-through",
  /** Transfers camera focus & DoF smoothly across a scene or battlefield from followTarget to focusTo. */
  "focus-shift",
  /** Launches upward tracking an ascending shell/projectile setPiece while ground & skyline recede below. */
  "sky-climb-follow",
  "static",
]);
export type Camera3d = z.infer<typeof Camera3dSchema>;

/** A cut to a new camera inside a scene; exactly one of atPct / atWord (word index, resolved at plan time). */
export const Shot3dSchema = z.object({
  atPct: z.number().min(0).max(1).optional(),
  atWord: z.number().int().min(0).optional(),
  camera: Camera3dSchema,
  shot: z.enum(["ECU", "CU", "MS", "WIDE", "ESTAB"]).optional(),
  /** Framing priority when monumental real-scale vessels/vehicles are present: "auto" (default), "vessel", or "characters". */
  frameScale: z.enum(["auto", "vessel", "characters"]).optional(),
  followTarget: z.string().min(1).max(32).optional(),
  /** Destination subject for `focus-shift`: character id/role, faction ("ally" | "enemy"), or world [x, y, z]. */
  focusTo: z.union([
    z.string().min(1).max(32),
    z.tuple([z.number().min(-60).max(60), z.number().min(-2).max(48), z.number().min(-60).max(60)]),
  ]).optional(),
  /** Projectile id in `scene3d.projectiles` to track along its ballistic flight path (used by follow-projectile / projectile-track). */
  followProjectile: z.string().min(1).max(32).optional(),
  /** Named setPiece to frame (used by macro-prop-orbit, ground-skim and object-dive). */
  focusSetPiece: z.string().min(1).max(48).optional(),
  /** Index into `dressing` of the item to frame (prop-ecu, object-dive). */
  focusDressing: z.number().int().min(0).max(15).optional(),
  /** Index into `props` of the item to frame (prop-ecu, object-dive): e.g. a held phone showing its screen. */
  focusProp: z.number().int().min(0).max(15).optional(),
  /** Push-in speed for dolly-in / low-angle-push / close-up-push: "steady" (default) or "payoff" (the final reveal push). */
  pushSpeed: z.enum(["steady", "payoff"]).optional(),
  /** Continuous virtual-drone swoop: smoothly glide from the previous shot's camera pose instead of hard-cutting. */
  smooth: z.boolean().optional(),
  /** For camera "fly-between": world [x, z] the camera flies to and lands on (a second location in the same set). */
  flyTo: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]).optional(),
  /** Real-world battlefield standoff distance between opposing "ally" and "enemy" armies (1u ≈ 1m). */
  battlefield: z.object({
    separation: z.number().min(12).max(60).default(24),
    axis: z.enum(["x", "z"]).default("x"),
  }).optional(),
}).refine(b => (b.atPct === undefined) !== (b.atWord === undefined), {
  message: "a shot needs exactly one of atPct or atWord",
});

export const GroundModuleSchema = z.object({
  kind: z.enum(["asphalt", "cobble", "wood", "tile", "sand", "grass", "dirt", "tissue", "seabed", "none"]).default("cobble"),
  color: hexColor.optional(),
  accent: hexColor.optional(),
  /** Renders a crisp non-tiled city street strip (single dashed centerline, shoulder lines, concrete curbs) over the ground. */
  road: z.boolean().optional(),
});

export const WaterModuleSchema = z.object({
  layout: z.enum(["none", "ocean-front", "river-bank", "horizon", "full"]).default("none"),
  shallowColor: hexColor.optional(),
  deepColor: hexColor.optional(),
  waveAmp: z.number().min(0).max(0.25).optional(),
});

export const EnclosureModuleSchema = z.object({
  type: z.enum(["open", "room", "prison", "fluid", "vessel", "space", "underwater", "car-interior", "aircraft-interior", "cockpit", "train-interior", "bus-interior", "engineering"]).default("open"),
  wallColor: hexColor.optional(),
  trimColor: hexColor.optional(),
  archStyle: z.enum(["none", "roman", "gothic", "columns"]).default("none"),
  windows: z.enum(["none", "stained-glass", "tall", "shuttered", "panoramic", "industrial", "curtained", "blinds", "arched", "lattice"]).default("none"),
  ceiling: z.enum(["none", "flat", "vaulted", "beamed"]).default("none"),
  /** For type "room" in the realistic look: finish the room like the inside of this library house. */
  house: z.enum(HOUSE_STYLES).optional(),
  /** Optional cross-section cutaway diorama ("underground" adds soil strata + recessed bunker/tunnel slice). */
  cutaway: z.enum(["none", "underground"]).optional(),
  /** For enclosure.type === "vessel": tunnel inner radius in world units (default 6.5). */
  radius: z.number().min(3).max(12).optional(),
  /** For enclosure.type === "vessel": heartbeat wall pulse speed multiplier (0 = still, 1 = default ~72 bpm). */
  pulseRate: z.number().min(0).max(3).optional(),
});

export const BackdropModuleSchema = z.enum([
  "none", "mountains", "skyline", "town", "forest", "palms", "crystals",
]);

export const WeatherModuleSchema = z.enum(["none", "rain", "snow", "ash", "mist", "micro-particles", "space-dust", "bubbles"]);

export const SCENE_ERAS = [
  "ancient", "medieval", "renaissance", "early-modern", "vintage", "modern", "futuristic",
] as const;

export type SceneEra = (typeof SCENE_ERAS)[number];
export type GroundModuleSpec = z.infer<typeof GroundModuleSchema>;
export type WaterModuleSpec = z.infer<typeof WaterModuleSchema>;
export type EnclosureModuleSpec = z.infer<typeof EnclosureModuleSchema>;
export type BackdropModule = z.infer<typeof BackdropModuleSchema>;
export type WeatherModule = z.infer<typeof WeatherModuleSchema>;

export const EnvPaletteSchema = z.object({
  skyTop: hexColor.optional(),
  skyBottom: hexColor.optional(),
  groundColor: hexColor.optional(),
  groundAccent: hexColor.optional(),
  fogColor: hexColor.optional(),
  wallColor: hexColor.optional(),
  waterColor: hexColor.optional(),
  /** Optional regional flora style for outdoor backdrops (e.g. "tropical" palms for SE Asia, "pine" for alpine, "arid" for desert). */
  flora: z.enum(["temperate", "tropical", "pine", "arid", "none"]).optional(),
});

export const VFX_3D_KINDS = [
  "explosion", "splash", "lightning", "sparks", "fire", "smoke",
  "muzzle-flash", "shockwave", "confetti", "particles", "musical-notes",
  "mushroom-cloud", "ground-cracks", "debris-burst", "smoke-trails",
  /** Banknotes burst up and flutter down (a payout, a bribe, a jackpot). */
  "money-burst",
  /** Low-lying rolling cavalry/infantry ground dust plumes. */
  "dust-cloud",
  /** Drifting glowing war cinders and warm battlefield smoke haze. */
  "ember-haze",
  /** 3D pyrotechnic aerial firework detonation with parabolic comet trails, glowing stars, shockwave, and crackle. */
  "firework-burst",
] as const;

/** World-space 3D visual effect anchored at [x, y, z] and timed to a narration word or scene fraction. */
export const Vfx3dSchema = z.object({
  kind: z.enum(VFX_3D_KINDS),
  pos: z.tuple([z.number().min(-60).max(60), z.number().min(-2).max(48), z.number().min(-60).max(60)]),
  /** Scene progress (0..1) when the effect starts (default 0). */
  atPct: z.number().min(0).max(1).optional(),
  /** Or: 0-based narration word index (tags excluded) when the effect fires; resolved to atPct in plan.ts. */
  atWord: z.number().int().min(0).optional(),
  /** Scene fraction the effect stays active (defaults to ~0.24 for bursts, 1.0 for sustained effects). */
  durationPct: z.number().min(0.05).max(1).optional(),
  scale: z.number().min(0.2).max(8).default(1).optional(),
  color: hexColor.optional(),
  /** Optional secondary color for dual-tone modular particle effects (e.g. embers, petals, magic wisps). */
  secondaryColor: hexColor.optional(),
  /** 3D pyrotechnic shell pattern when kind === "firework-burst". */
  burstPattern: z.enum(["peony", "chrysanthemum", "ring", "willow", "heart"]).optional(),
  /** Modular particle geometry when kind === "particles". */
  particleShape: z.enum(["sphere", "box", "cone", "plane", "ring", "star"]).optional(),
  /** Modular particle motion pattern when kind === "particles". */
  motion: z.enum(["burst", "rise", "fall", "swirl", "stream", "pulse"]).optional(),
  /** Number of emitted particles when kind === "particles" (default 12). */
  count: z.number().int().min(4).max(32).optional(),
  /** Spatial spread radius in metres when kind === "particles" (default 1.6). */
  spread: z.number().min(0.2).max(6).optional(),
  /** Adds a subtle colored pointLight glow when true. */
  glow: z.boolean().optional(),
});

export const CROWD_BEHAVIORS = ["watch", "cheer", "dance", "protest", "march", "sit", "stroll", "panic", "battle", "archery"] as const;
export const CROWD_PEOPLE = ["mixed", "women", "men"] as const;
export const CROWD_PROPS = ["none", "auto", "signs", "flags", "phones", "umbrellas", "torches"] as const;

export const CROWD_CLOTHING_STYLES = [
  "civilian",
  "tunic",
  "robe",
  "armor-lamellar",
  "armor-plate",
  "armor-roman",
  "uniform",
  "suit",
  "workwear",
] as const;

export const CROWD_HEADWEAR_STYLES = [
  "auto",
  "none",
  "helmet-chinese",
  "helmet-roman",
  "helmet-medieval",
  "helmet-modern",
  "conical-hat",
  "turban",
  "headscarf",
  "hood",
  "cap",
  "fedora",
  "beret",
] as const;

export const CROWD_CAPE_STYLES = ["none", "auto", "short", "long", "commander-only"] as const;
export const CROWD_FOOTWEAR_STYLES = ["auto", "shoes", "boots", "greaves", "sandals"] as const;
export const CROWD_GEAR_STYLES = [
  "auto",
  "none",
  "spear",
  "halberd",
  "sword",
  "bow",
  "musket",
  "rifle",
  "flag",
  "torch",
  "sign",
  "phone",
  "umbrella",
  "tool",
] as const;
export const CROWD_SHIELD_STYLES = ["none", "auto", "round", "kite", "scutum", "buckler"] as const;
export const CROWD_ACCESSORY_STYLES = [
  "pauldrons",
  "belt-plaque",
  "sash",
  "quiver",
  "scabbard",
  "backpack",
  "lantern",
  "glasses",
  "shoulder-pad",
] as const;

export const CrowdWardrobeSchema = z.object({
  clothing: z.enum(CROWD_CLOTHING_STYLES).optional(),
  headwear: z.enum(CROWD_HEADWEAR_STYLES).optional(),
  cape: z.enum(CROWD_CAPE_STYLES).optional(),
  capeColor: hexColor.optional(),
  footwear: z.enum(CROWD_FOOTWEAR_STYLES).optional(),
  gear: z.enum(CROWD_GEAR_STYLES).optional(),
  shield: z.enum(CROWD_SHIELD_STYLES).optional(),
  shieldColor: hexColor.optional(),
  accessories: z.array(z.enum(CROWD_ACCESSORY_STYLES)).max(6).optional(),
  trimColor: hexColor.optional(),
  /** Optional region/ethnicity-accurate skin tone palette cycled across the crowd. */
  skinTones: z.array(hexColor).min(1).max(6).optional(),
  /** Optional region/ethnicity-accurate hair color palette cycled across the crowd. */
  hairColors: z.array(hexColor).min(1).max(6).optional(),
});

export type CrowdWardrobeSpec = z.infer<typeof CrowdWardrobeSchema>;

/** A block of instanced/rigged 3D background figures (audience, rally, stadium, market, army, or street crowd). */
export const CrowdSchema = z.object({
  /** World [x, z] of the block's front-centre. */
  pos: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]),
  /** Optional world Y elevation (auto-seated onto ship/platform deckY when omitted). */
  y: z.number().min(-4).max(20).optional(),
  /** Optional world [x, z] destination for advancing/retreating crowd formations with smooth acceleration. */
  moveTo: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]).optional(),
  /** Optional battlefield side ("ally" | "enemy") used with scene3d.battlefield standoff spacing & focus-shift. */
  faction: z.enum(["ally", "enemy"]).optional(),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  rows: z.number().int().min(1).max(8).optional(),
  cols: z.number().int().min(1).max(14).optional(),
  /** Gap between figures in world units (default 0.85). */
  spacing: z.number().min(0.5).max(2).optional(),
  /** In 3D, who is in the crowd; armies are men and other crowds mixed when left out. */
  people: z.enum(CROWD_PEOPLE).optional(),
  /** Clothing colors cycled across the crowd. */
  colors: z.array(hexColor).min(1).max(8).optional(),
  /** Crowd behavior preset ("watch" | "cheer" | "dance" | "protest" | "march" | "sit" | "stroll" | "panic"). */
  behavior: z.enum(CROWD_BEHAVIORS).optional(),
  /** Handheld crowd props ("none" | "auto" | "signs" | "flags" | "phones" | "umbrellas" | "torches"). Defaults to "auto". */
  props: z.enum(CROWD_PROPS).optional(),
  /** Optional faction/era wardrobe and battle gear overrides for rigged 3D crowd humans. */
  wardrobe: CrowdWardrobeSchema.optional(),
  /** Optional world-space [x, z] focal point that crowd members naturally turn their heads toward. */
  lookAt: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]).optional(),
  /** Word the crowd starts cheering (jumping, arms up); resolved to cheerAtPct by the plan. */
  cheerAtWord: z.number().int().min(0).optional(),
  cheerAtPct: z.number().min(0).max(1).optional(),
});

/** Styles of the "zoom in so the viewer can read it" document beat (reference Short jpFJ8Z_F-qU). */
export const DOC_REVEAL_STYLES = ["push-read", "raise-unroll", "quill-macro"] as const;
export const DOC_KINDS = ["scroll", "paper", "letter", "newspaper", "contract", "ledger", "telegram", "phone", "id-card", "receipt"] as const;

/** A word-timed beat inside a document reveal (resolved from atWord to atPct at plan time). */
const docTimed = {
  atWord: z.number().int().min(0).optional(),
  atPct: z.number().min(0).max(1).optional(),
};

/**
 * In-world document the camera reads: a real 3D paper/scroll with legible text that fills the frame
 * above the captions, lines written on the words that say them, and an optional stamp slam.
 */
export const DocRevealSchema = z.object({
  ...docTimed,
  style: z.enum(DOC_REVEAL_STYLES).default("push-read"),
  /** Character id/role holding the document (raise/push start from their hand); omitted = no holder. */
  holder: z.string().min(1).max(32).optional(),
  kind: z.enum(DOC_KINDS).default("paper"),
  title: z.string().min(1).max(28),
  /** Small set-in-type line under the title (texture, not read aloud). */
  smallPrint: z.string().min(1).max(60).optional(),
  /**
   * Up to 4 big key lines, each optionally appearing on its word; `hand` = handwritten.
   * On a `phone` each line is a chat bubble that pops in; `me: true` = sent by the holder (right, blue).
   */
  lines: z.array(z.object({
    ...docTimed,
    text: z.string().min(1).max(28),
    hand: z.boolean().optional(),
    me: z.boolean().optional(),
    /** A red stroke drawn through this line on its word (right after the paper lands when untimed). */
    crossOut: z.object({ ...docTimed }).optional(),
  })).min(1).max(4),
  /** Rubber/wax stamp that slams onto the paper on its word; `onLine` (1 = first) lands it on that key line. */
  stamp: z.object({ ...docTimed, text: z.string().min(1).max(14), color: hexColor.optional(), onLine: z.number().int().min(1).max(4).optional() }).optional(),
  /** Crossed-out text with its correction (e.g. "40 coins" -> "400 coins!"). */
  strike: z.object({ text: z.string().min(1).max(24), replace: z.string().min(1).max(24).optional() }).optional(),
  /** Seconds the document holds readable after it lands (at least the reading time; 0.8-4). */
  holdS: z.number().min(0.8).max(4).optional(),
});
export type DocRevealSpec = z.infer<typeof DocRevealSchema>;

/** 3D world-space callout pointer line + phone-readable pill label anchored to an organelle, cell, or anatomical structure. */
export const Callout3dSchema = z.object({
  target: worldVec3,
  label: z.string().trim().min(1).max(24),
  sublabel: z.string().trim().min(1).max(32).optional(),
  side: z.enum(["auto", "left", "right"]).default("auto").optional(),
  color: hexColor.optional(),
  atWord: z.number().int().min(0).optional(),
  atPct: z.number().min(0).max(1).optional(),
  /** Optional fraction of scene duration the callout remains visible before fading out. */
  durationPct: z.number().min(0.05).max(1).optional(),
  /** Optional named setPiece whose live animated world offset this callout rides along with. */
  attachToSetPiece: z.string().min(1).max(48).optional(),
});
export type Callout3dSpec = z.infer<typeof Callout3dSchema>;

export const PROJECTILE_KINDS = ["arrow", "bolt", "bullet", "cannonball", "spear"] as const;
export type ProjectileKind = (typeof PROJECTILE_KINDS)[number];

export const ProjectileSpecSchema = z.object({
  id: z.string().min(1).max(32).optional(),
  kind: z.enum(PROJECTILE_KINDS),
  from: z.tuple([z.number().min(-60).max(60), z.number().min(0).max(20), z.number().min(-60).max(60)]),
  to: z.tuple([z.number().min(-60).max(60), z.number().min(0).max(20), z.number().min(-60).max(60)]),
  /** Parabolic arc apex height above the chord midpoint in world units (default depends on kind). */
  arcHeight: z.number().min(0).max(12).optional(),
  /** Launch timing: scene fraction (0..1) or narration word index (resolved to atPct by plan.ts). */
  atPct: z.number().min(0).max(1).optional(),
  atWord: z.number().int().min(0).optional(),
  /** Flight duration as fraction of scene length (default 0.35). */
  durationPct: z.number().min(0.05).max(1).optional(),
  /** Volley count (1 = single projectile, up to 24 = arrow/bolt volley). */
  count: z.number().int().min(1).max(24).optional(),
  /** Spatial spread radius at origin/target for volleys in world units (default 1.2). */
  spread: z.number().min(0).max(6).optional(),
  color: hexColor.optional(),
  trailColor: hexColor.optional(),
  impactVfx: z.enum(["dust", "sparks", "explosion", "stick", "none"]).optional(),
  /**
   * Where a sticking arrow/bolt/spear comes to rest. "ground" (default): it falls to the ground near
   * `to` and plants tip-first. "aim": it stops at `to` exactly (a wall, door, shield or post at that height).
   */
  landOn: z.enum(["ground", "aim"]).optional(),
  /**
   * Lead a moving target (default true): when `to` is on a crowd block or a character that moves
   * (`moveTo`), the volley lands where that target is at impact time instead of where it started.
   */
  leadTarget: z.boolean().optional(),
});

/**
 * A ready-built machine whose geometry and numbers come from machine-sheet.json. Parts are named
 * (see remotion/lib/engineering/parts.ts); `value` in a label is an id in the sheet's `values`.
 */
/** When something appears and, optionally, leaves: by spoken word or scene fraction. */
const machineTiming = {
  atWord: z.number().int().min(0).optional(),
  atPct: z.number().min(0).max(1).optional(),
  untilWord: z.number().int().min(0).optional(),
  untilPct: z.number().min(0).max(1).optional(),
};

/** How a scene looks at its subject: the same for the engine and for a model. */
function subjectView(partRef: z.ZodString, maxCut: number) {
  return {
    /** The camera closes in on a part at the end of the scene, or opens out from it at the start: a change of scale. */
    zoom: z.object({
      part: partRef,
      direction: z.enum(["in", "out"]),
      /** In a `section` or `works` view, when the move starts. */
      atWord: z.number().int().min(0).optional(),
      atPct: z.number().min(0).max(1).optional(),
    }).optional(),
    /** Section cut: only the named parts are sliced. */
    cut: z.object({
      parts: z.array(partRef).min(1).max(15),
      axis: z.enum(["x", "y", "z"]).default("z"),
      /** Position along the axis, in real millimetres from the subject's own zero. */
      at: z.number().min(-maxCut).max(maxCut).default(0),
      atWord: z.number().int().min(0).optional(),
      atPct: z.number().min(0).max(1).optional(),
      /** Parts that normally stay whole (shafts, pins, valves, springs, rod) but are cut here on purpose. */
      allowWhole: z.array(partRef).max(15).optional(),
    }).optional(),
    /** Housing that fades to a see-through shell, so the moving parts inside stay in view. */
    seeThrough: z.object({
      parts: z.array(partRef).min(1).max(15),
      atWord: z.number().int().min(0).optional(),
      atPct: z.number().min(0).max(1).optional(),
    }).optional(),
    /** Exploded view in assembly order; it closes again from `untilWord`. The subject must be holding still. */
    explode: z.object({
      /** Only these parts move; all of them when left out. */
      parts: z.array(partRef).min(1).max(17).optional(),
      atWord: z.number().int().min(0).optional(),
      atPct: z.number().min(0).max(1).optional(),
      untilWord: z.number().int().min(0).optional(),
      untilPct: z.number().min(0).max(1).optional(),
      /** Dashed lines from each part back to its place. */
      guides: z.boolean().default(true),
    }).optional(),
    /** Colour parts by relative heat, with a legend. */
    heat: z.object({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional() }).optional(),
    /** Direction of force (piston, rod, valves) or turning (crankshaft, camshaft) on a part. */
    arrows: z.array(z.object({
      kind: z.enum(["force", "torque"]),
      part: partRef,
      value: z.string().min(1).max(40).optional(),
      ...machineTiming,
    })).max(6).default([]),
    /** Measurements drawn on the subject, each named by the sheet value it shows. */
    dimensions: z.array(z.object({ value: z.string().min(1).max(40), ...machineTiming })).max(8).default([]),
    labels: z.array(z.object({
      part: partRef,
      text: z.string().min(1).max(32).optional(),
      value: z.string().min(1).max(40).optional(),
      /** Dim the other parts while this label shows. */
      spotlight: z.boolean().optional(),
      /** In a dam's `section`, a river pier's `works` or a `fireworks` view, the exact place pointed at instead of the part's middle. */
      spot: z.enum([...new Set([...SECTION_SPOTS, ...PIER_SPOTS, ...FIREWORK_SPOTS])]).optional(),
      ...machineTiming,
    }).refine(l => l.text !== undefined || l.value !== undefined, { message: "a label needs `text` or `value`" })).max(12).default([]),
  };
}

export const MachineSchema = z.object({
  type: z.enum(["four-stroke-engine", "car-engine"]),
  /** How many times life size the machine is drawn; labels and dimensions still state real sizes. */
  displayScale: z.number().min(1).max(40).default(6),
  motion: z.object({
    /** Crank angle at the start: 0 is top dead centre at the start of the power stroke. */
    startDeg: z.number().min(0).max(720).default(0),
    /** Speed shown on screen; 0 holds still. */
    shownRpm: z.number().min(0).max(120).default(20),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    /** Slow down and rest exactly at this crank angle. */
    holdAtDeg: z.number().min(0).max(720).optional(),
    holdAtWord: z.number().int().min(0).optional(),
    holdAtPct: z.number().min(0).max(1).optional(),
  }).prefault({}),
  ...subjectView(z.string().max(32), 500),
  /** Gas moving through the ports and filling the cylinder. */
  flow: z.boolean().default(false),
  /** Show the current stroke's name, taken from the crank angle (cylinder 1's on a car engine). */
  strokeName: z.boolean().default(false),
  /** The motorcycle round a four-stroke engine: `whole` shows all of it, its side opening to the engine; `fade` starts on it and fades to the engine alone. */
  motorcycle: z.enum(["whole", "fade"]).optional(),
  /** The exhaust pipe and muffler on a four-stroke engine, smoking as it runs. */
  exhaust: z.boolean().default(false),
  /** Degrees the camera stands to the right of straight ahead. */
  azimuth: z.number().min(-90).max(90).optional(),
});

/** A model from model.json, shown on the engineering stage. */
export const ModelViewSchema = z.strictObject({
  /** A model named in model.json. */
  name: z.string().min(1).max(32),
  /** Degrees the camera stands to the right of straight ahead; the stage's own angle when left out. */
  azimuth: z.number().min(-90).max(90).optional(),
  /** How many times life size it is drawn (below 1 shrinks it); picked to fill the frame when left out. */
  displayScale: z.number().positive().max(10_000_000).optional(),
  motion: z.strictObject({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    holdAtWord: z.number().int().min(0).optional(),
    holdAtPct: z.number().min(0).max(1).optional(),
    /** Sheet value: how long the shown process takes for real; the scene states how much faster or slower it runs. */
    processTime: z.string().max(40).optional(),
    /** Two sheet values, for a process whose length is only known as a range. */
    processSpan: z.tuple([z.string().max(40), z.string().max(40)]).optional(),
  }).prefault({}),
  /** Settings from the model's `states`, switched on spoken words. */
  states: z.array(z.strictObject({
    state: z.string().max(32),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
  })).max(12).default([]),
  /** The part whose drive path is picked out: everything not carrying load to it is dimmed. */
  loadPath: z.string().max(32).optional(),
  /** Parts picked out in turn on spoken words, the rest dimmed; each lasts until the next. */
  highlight: z.array(z.strictObject({
    parts: z.array(z.string().max(64)).min(1).max(12),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
  })).max(12).default([]),
  flow: z.boolean().default(false),
  /** From this word, parts being pulled and pushed take their two colours, with arrows. */
  forces: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional() }).optional(),
  /** Parts put up in turn on spoken words; a part not listed is there from the start. */
  build: z.array(z.strictObject({
    parts: z.array(z.string().max(64)).min(1).max(24),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
  })).max(12).default([]),
  /** Parts taken off in turn on spoken words, outermost first. */
  peel: z.array(z.strictObject({
    parts: z.array(z.string().max(64)).min(1).max(24),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
  })).max(12).default([]),
  /** From this word the ground shakes; \`damper\` and \`isolated\` add those to the same building and the same shaking. */
  shake: z.strictObject({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    /** Seconds of shaking already gone by at that word, so a later scene can start with the sway built up. */
    fromS: z.number().min(0).max(40).default(0),
    damper: z.boolean().default(false),
    isolated: z.boolean().default(false),
  }).optional(),
  /** Arrows for the water's push, growing with depth, and the dam's answer to it. */
  pressure: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional() }).optional(),
  /** The reservoir at work. Gates open at this word; time runs fast and the scene says so. */
  water: z.strictObject({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    gates: z.boolean().default(false),
    turbines: z.boolean().default(false),
    hoursPerSecond: z.number().positive().max(720).default(0.5),
    /** Start with the water this share of the sheet's depth, to compare depths. */
    depthShare: z.number().min(0.1).max(1).default(1),
  }).optional(),
  /**
   * A gravity dam cut open and filling the frame, from the bedrock to the sky. `through` picks what the cut passes
   * through; `show` adds what the narration names, each from its word.
   */
  section: z.strictObject({
    through: z.enum(["powerhouse", "spillway"]).default("powerhouse"),
    show: z.array(z.strictObject({ item: z.enum(SECTION_ITEMS), ...machineTiming })).max(12).default([]),
    /** How the camera flies through the scene. */
    move: z.enum(CUTAWAY_MOVES).optional(),
  }).optional(),
  /**
   * A bridge pier being built in a river, cut open and filling the frame. `show` brings in each step from its word;
   * a step with no timing already stands when the scene opens.
   */
  works: z.strictObject({
    show: z.array(z.strictObject({
      item: z.enum(PIER_ITEMS),
      /** How far along the step is as it starts, and how far this scene takes it, for a step told over two scenes. */
      from: z.number().min(0).max(1).default(0),
      to: z.number().min(0).max(1).default(1),
      ...machineTiming,
    })).max(PIER_ITEMS.length).default([]),
    /** How the camera flies through the scene. */
    move: z.enum(CUTAWAY_MOVES).optional(),
  }).optional(),
  /**
   * A stratovolcano in its landscape, filling the frame. `show` starts each event on its word; one with no timing is
   * already going when the scene opens. Each shot names the place it ends on and how the camera gets there.
   */
  volcano: z.strictObject({
    show: z.array(z.strictObject({ item: z.enum(VOLCANO_EVENTS), ...machineTiming })).max(VOLCANO_EVENTS.length).default([]),
    shots: z.array(z.strictObject({
      look: z.enum(VOLCANO_PLACES),
      move: z.enum(VOLCANO_MOVES).default("drift"),
      atWord: z.number().int().min(0).optional(),
      atPct: z.number().min(0).max(1).optional(),
      /** One unbroken move from where the shot before ended, not a cut. */
      join: z.boolean().default(false),
    })).max(6).default([]), // none = chosen for the scene (autoCamera.ts)
    light: z.enum(["day", "golden", "storm"]).default("day"),
  }).optional(),
  /**
   * An aerial shell at a night launch site, filling the frame. `show` starts each event on its word; one with no timing
   * is already over or under way when the scene opens. `pattern` and `colours` describe the shell itself; `bursts` adds
   * others in the sky.
   */
  fireworks: z.strictObject({
    show: z.array(z.strictObject({ item: z.enum(FIREWORK_EVENTS), atWord: machineTiming.atWord, atPct: machineTiming.atPct })).max(FIREWORK_EVENTS.length).default([]),
    pattern: z.enum(BURST_PATTERNS).default("peony"),
    colours: z.array(z.enum(STAR_COLOURS)).min(1).max(4).default(["red", "gold"]),
    bursts: z.array(z.strictObject({
      pattern: z.enum(BURST_PATTERNS).default("peony"),
      colours: z.array(z.enum(STAR_COLOURS)).min(1).max(4).default(["gold"]),
      /** Where it opens, in burst widths right of and above the shell's own. */
      at: z.tuple([z.number().min(-1.2).max(1.2), z.number().min(-0.8).max(0.6)]).default([0, 0]),
      /** Degrees a ring or heart is turned away from the viewer. */
      tilt: z.number().min(-90).max(90).default(0),
      size: z.number().min(0.4).max(1.2).default(0.7),
      atWord: machineTiming.atWord, atPct: machineTiming.atPct,
    })).max(8).default([]),
    shots: z.array(z.strictObject({
      look: z.enum(FIREWORK_PLACES),
      move: z.enum(FIREWORK_MOVES).default("drift"),
      atWord: machineTiming.atWord, atPct: machineTiming.atPct,
      /** One unbroken move from where the shot before ended, not a cut. */
      join: z.boolean().default(false),
    })).max(6).default([]), // none = chosen for the scene (autoCamera.ts)
  }).optional(),
  /** The tunnel boring machine works from this word: push, stop, build a ring. */
  bore: z.strictObject({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    /** Seconds of video for one push and one ring. */
    cycleS: z.number().min(2).max(30).default(6),
    /** Cycles already gone at that word, so a later scene can start part way. */
    from: z.number().min(0).max(6).default(0),
  }).optional(),
  /** The ground bends from \`strainAt\` while the fault is locked and snaps at \`breakAt\`. */
  quake: z.strictObject({
    strainAtWord: z.number().int().min(0).optional(),
    strainAt: z.number().min(0).max(1).optional(),
    breakAtWord: z.number().int().min(0).optional(),
    breakAt: z.number().min(0).max(1).optional(),
  }).optional(),
  /** P and S waves leave the focus at this word; \`secondsPerSecond\` is how much of the quake each second of video shows. */
  waves: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional(), secondsPerSecond: z.number().positive().max(60).default(5) }).optional(),
  /** From this word to the end of the scene, \`years\` of running water wear the land at the sheet's rate. */
  erode: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional(), years: z.number().positive().max(1e8) }).optional(),
  /** Water eats the cave out from small to full size from this word. */
  dissolve: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional() }).optional(),
  /** The cave's roof gives way at this word and the ground above drops in. */
  collapse: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional() }).optional(),
  /** The seafloor lifts at this word; each second of video is \`minutesPerSecond\` of the wave's journey. */
  tsunami: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional(), minutesPerSecond: z.number().positive().max(60).default(6) }).optional(),
  /** The volcano erupts from this word, as its magma makes it unless \`style\` says otherwise and \`cause\` cites why. */
  erupt: z.strictObject({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    style: z.enum(["flow", "explode"]).optional(),
    cause: z.string().url().optional(),
    hazards: z.array(z.enum(["lava", "ash", "pyroclastic", "mudflow"])).max(4).default([]),
  }).optional(),
  /** The plates move from this word to the end of the scene, through this many years. */
  drift: z.strictObject({ atWord: z.number().int().min(0).optional(), atPct: z.number().min(0).max(1).optional(), years: z.number().positive().max(2e8) }).optional(),
  /** Marks north on the block, so it can follow a north-up map of the same place. */
  place: z.strictObject({ name: z.string().min(1).max(40) }).optional(),
  /** One quantity drawn larger than real so it can be seen; the scene states it and labels keep the real value. */
  exaggerate: z.strictObject({ of: z.enum(["height", "sway", "bending", "movement", "slip"]), times: z.number().gt(1).max(1000) }).optional(),
  // Lengths in a model run from nanometres to kilometres, so a cut has no useful fixed range.
  ...subjectView(z.string().max(64), 1e12),
});

/** The cutaway toilet (`remotion/three/toilet/`). Each step, shot and mark starts on its word. */
export const ToiletSchema = z.strictObject({
  /** The stage the scene opens in: the one the scene before ended in, unless `restart` is set. */
  from: z.enum(TOILET_STAGES).default("rest"),
  restart: z.boolean().optional(),
  steps: z.array(z.strictObject({
    to: z.enum(TOILET_STAGES), atWord: machineTiming.atWord, atPct: machineTiming.atPct,
    /** Seconds the change takes; each stage has a usual one. */
    overS: z.number().min(0.3).max(8).optional(),
  })).max(6).default([]),
  /** The first is where the scene opens; the camera glides to each of the others. */
  shots: z.array(z.strictObject({
    look: z.enum(TOILET_LOOKS), atWord: machineTiming.atWord, atPct: machineTiming.atPct, overS: z.number().min(0.4).max(8).optional(),
  })).min(1).max(5),
  /** Arrows and gas for what cannot be seen. */
  marks: z.array(z.strictObject({
    kind: z.enum(["press", "pull", "climb", "air", "gas"]), atWord: machineTiming.atWord, atPct: machineTiming.atPct, untilPct: z.number().min(0).max(1).optional(),
  })).max(5).default([]),
});

/** Filled in by the render planner from machine-sheet.json; scripts cannot set it. */
export type MachineData = {
  dims: EngineDims;
  /** Ready-to-draw "Name: value" text for every sheet value that may be shown. */
  texts: Record<string, string>;
  /** The same values without their names. */
  numbers: Record<string, string>;
  /** The channel's words for the on-screen notes; `{n}` is replaced by a number. */
  notes: EngineeringNotes;
  materials: Record<string, EngineeringMaterial>;
  /** How many times slower than the real machine the motion is shown; null when held still. */
  slowed: number | null;
  typicalTiming: boolean;
  /** A car engine's layout; absent for the single cylinder. */
  car?: import("../../remotion/lib/engineering/carEngine.js").CarEngine;
};

export type MachineSpec = z.infer<typeof MachineSchema> & { data?: MachineData };

/** Filled in by the render planner from model.json and the fact sheet; scripts cannot set it. */
export type ModelData = {
  model: Model;
  /** Lengths in millimetres, everything else in base units. */
  values: Record<string, number>;
  texts: Record<string, string>;
  numbers: Record<string, string>;
  notes: EngineeringNotes;
  /** How many times slower than real the turning is shown; 1 when already readable. */
  slowdown: number;
  grid: { mm: number; label: string };
  typicalValues: boolean;
  /** Some drawn size has no source at all. */
  illustrativeSizes?: boolean;
  /** How much faster or slower than real the shown process runs, or the sourced range it takes. */
  processNotes: string[];
  /** The gear selections in the order shown, the first from the start; empty when nothing changes. */
  selections: { atPct: number; rpm: Record<string, number>; orbit: Record<string, number>; shift: Record<string, [number, number, number]>; path: string[]; pressed?: boolean; braking?: boolean; late?: string[]; circuit?: { current: Record<string, [number, number]>; power: Record<string, number>; open: string[]; frequency: number }; cells?: Record<string, { level: number; charging: boolean; failing: boolean }>; data?: string[] }[];
  /** A home circuit's region and insulation colours. */
  wiring?: { region: string; live: string; neutral: string; earth?: string | undefined };
};

export type ModelSpec = z.infer<typeof ModelViewSchema> & { displayScale: number; data?: ModelData };

export const Scene3dSchema = z.object({
  ground: GroundModuleSchema.optional(),
  water: WaterModuleSchema.optional(),
  enclosure: EnclosureModuleSchema.optional(),
  backdrop: BackdropModuleSchema.optional(),
  weather: WeatherModuleSchema.optional(),
  lighting: z.enum(LIGHTING_MOODS).default("day"),
  /** Optional ending lighting mood for smooth in-scene time-of-day sweeps (e.g. day -> night -> golden). */
  lightingTo: z.enum(LIGHTING_MOODS).optional(),
  /** Optional radial scene-level lighting/mood propagation wave radiating from a 3D world origin. */
  lightingWave: z.object({
    toMood: z.enum(LIGHTING_MOODS),
    origin: z.tuple([z.number().min(-20).max(20), z.number().min(-2).max(12), z.number().min(-20).max(20)]).default([0, 1.2, 0]),
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    durationSec: z.number().min(0.15).max(8).default(1.2),
  }).optional(),
  /** Optional horizontal azimuth override (degrees, -180..180) for the key directional light and PMREM hotspot. */
  keyAzimuth: z.number().min(-180).max(180).optional(),
  /** Optional vertical elevation override (degrees, 5..85) for the key directional light and PMREM hotspot. */
  keyElevation: z.number().min(5).max(85).optional(),
  /** Opening camera; "auto" (the default) lets resolveAutoCameras in autoCamera.ts choose one that fits the story. */
  camera: z.enum([...Camera3dSchema.options, "auto"]).default("auto"),
  /** For camera "prop-ecu": index into `dressing` of the item to frame. */
  focusDressing: z.number().int().min(0).max(15).optional(),
  /** For cameras "macro-prop-orbit" / "ground-skim": name of a `setPieces` item to frame. */
  focusSetPiece: z.string().min(1).max(48).optional(),
  /** Automatically insert a smooth word-timed zoom-in when narration names a staged object (default true; set false to disable). */
  autoObjectZoom: z.boolean().optional(),
  /** Optional cinematic framing scale (tightens/widens lens FOV & distance; "ESTAB" frames monumental ships/aircraft). */
  shot: z.enum(["ECU", "CU", "MS", "WIDE", "ESTAB"]).optional(),
  /** Framing priority when monumental real-scale vessels/vehicles are present: "auto" (default), "vessel", or "characters". */
  frameScale: z.enum(["auto", "vessel", "characters"]).optional(),
  /** Push-in speed of the opening shot: "steady" (default) or "payoff" (the final reveal push). */
  pushSpeed: z.enum(["steady", "payoff"]).optional(),
  /** For camera "fly-between": world [x, z] the camera flies to and lands on (a second location in the same set). */
  flyTo: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]).optional(),
  /** Real-world battlefield standoff distance between opposing "ally" and "enemy" armies (1u ≈ 1m). */
  battlefield: z.object({
    separation: z.number().min(12).max(60).default(24),
    axis: z.enum(["x", "z"]).default("x"),
  }).optional(),
  /** Up to 4 cuts after the opening shot (`camera`/`shot`/`followTarget`). Shots average about 3 s; a long shot is fine while the camera moves. */
  shots: z.array(Shot3dSchema).max(4).optional(),
  /** Character id or role to track or frame (used by follow-actor, chase-actor, over-the-shoulder, close-up-push, side-track, etc.). */
  followTarget: z.string().min(1).max(32).optional(),
  /** Destination subject for `focus-shift`: character id/role, faction ("ally" | "enemy"), or world [x, y, z]. */
  focusTo: z.union([
    z.string().min(1).max(32),
    z.tuple([z.number().min(-60).max(60), z.number().min(-2).max(48), z.number().min(-60).max(60)]),
  ]).optional(),
  /** Projectile id in `scene3d.projectiles` to track along its ballistic flight path (used by follow-projectile / projectile-track). */
  followProjectile: z.string().min(1).max(32).optional(),
  /** Organic handheld breathing/drift intensity (0 = locked tripod, 0.35 = default subtle cinema drift, 1 = noticeable handheld). */
  handheld: z.number().min(0).max(1).optional(),
  /** Optional subtle 2.39:1 cinematic letterbox bars. */
  letterbox: z.boolean().optional(),
  /** Historical era visual treatment & anachronism-check target (ancient/medieval/renaissance/early-modern/vintage/modern/futuristic). */
  era: z.enum(SCENE_ERAS).optional(),
  props: z.array(Prop3dSchema).max(16).default([]),
  setPieces: z.array(SetPieceSchema).max(14).default([]),
  /** Up to 10 articulated 3D animals / flocks (birds, quadrupeds, aquatic creatures) with organic locomotion. */
  animals: z.array(AnimalSpecSchema).max(10).optional(),
  /** Up to 4 practical lights (lamp, flashlight, window, door-crack, screen). */
  practicals: z.array(PracticalLightSchema).max(4).optional(),
  /** Up to 16 set-dressing items that tell the story (sticky notes, signs, sofa, lamp...). */
  dressing: z.array(DressingItemSchema).max(16).optional(),
  /** Up to 3 instanced background crowds. */
  crowd: z.array(CrowdSchema).max(6).optional(),
  /** Slow motion: the 3D world (characters, props, set pieces, VFX) slows to `rate` on a word, then ramps back; camera and voice keep real time. */
  slowmo: z.object({
    atWord: z.number().int().min(0).optional(),
    atPct: z.number().min(0).max(1).optional(),
    /** Scene fraction the world stays slowed (default 0.25). */
    durationPct: z.number().min(0.05).max(0.6).optional(),
    /** World speed while slowed (default 0.3). */
    rate: z.number().min(0.05).max(0.9).optional(),
  }).optional(),
  /** Up to 10 world-space 3D visual effects (explosions, splashes, lightning, sparks, fire, smoke, muzzle-flash, shockwave, confetti). */
  vfx: z.array(Vfx3dSchema).max(14).optional(),
  /** Up to 16 deterministic 3D ballistic projectiles or volleys (arrows, bolts, bullets, cannonballs, spears). */
  projectiles: z.array(ProjectileSpecSchema).max(16).optional(),
  /** A ready-built machine for engineering explainers; needs machine-sheet.json beside script.json. */
  machine: MachineSchema.optional(),
  /** An assembled model for engineering explainers; needs model.json and machine-sheet.json beside script.json. */
  model: ModelViewSchema.optional(),
  /** A flush toilet cut open in its bathroom, filling the frame, its water moving through named stages. No people. */
  toilet: ToiletSchema.optional(),
  /** Zoom-to-read document beat: a legible in-world document filling the frame above the captions. */
  docReveal: DocRevealSchema.optional(),
  /** Up to 4 world-space 3D callout pointer lines & organelle/anatomy labels. */
  callouts: z.array(Callout3dSchema).max(4).optional(),
  accentColor: hexColor.optional(),
  /** Optional dynamic environment palette overrides (sky, ground, fog, walls, water) for any era or region. */
  envPalette: EnvPaletteSchema.optional(),
  /** Real-world habitat validation mode for the whole scene: "logical" (default) or "free" for surreal/metaphorical visuals. */
  placement: z.enum(["logical", "free"]).optional(),
});

export const Camera2dSpecSchema = z.object({
  shot: z.enum(["ECU", "CU", "MS", "WIDE"]).default("WIDE"),
  move: z.enum(["static", "push_in", "pull_out", "zoom_punch", "whip_pan", "shake", "dutch_tilt"]).default("static"),
  focusX: z.number().min(-0.5).max(0.5).optional(),
  focusY: z.number().min(-0.5).max(0.5).optional(),
  tiltDeg: z.number().min(-15).max(15).optional(),
});

export const GeoMapPinSchema = z.object({
  label: z.string().min(1).max(36),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  color: hexColor.optional(),
  flag: z.string().trim().min(2).max(3).optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GeoMapZoneSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  radiusKm: z.number().min(5).max(5000),
  label: z.string().min(1).max(36).optional(),
  color: hexColor.optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GEO_MAP_ROUTE_MARKERS = ["arrow", "ship", "plane", "army", "train", "dot", "none"] as const;
export const GEO_MAP_ROUTE_LINES = ["dashed", "solid"] as const;
export const GeoMapRouteMarkerSchema = z.enum(GEO_MAP_ROUTE_MARKERS);

const GeoCoordSchema = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

export const GeoMapRouteSchema = z.object({
  waypoints: z.array(GeoCoordSchema).min(2).max(24),
  color: hexColor.optional(),
  label: z.string().max(40).optional(),
  showDistance: z.boolean().optional(),
  marker: GeoMapRouteMarkerSchema.optional(),
  /** "dashed" (default) flows along a journey; "solid" is a fixed feature such as a fault line, border or pipeline. */
  line: z.enum(GEO_MAP_ROUTE_LINES).optional(),
  atWord: z.number().int().min(0).optional(),
});

/** Plain place-name text with no pin. Flat SVG map only. */
export const GeoMapLabelSchema = z.object({
  text: z.string().min(1).max(36),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  color: hexColor.optional(),
  size: z.enum(["md", "lg"]).optional(),
  /** Which end of the text sits on the point: "start" runs right of it, "end" runs left of it. */
  anchor: z.enum(["start", "middle", "end"]).optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GeoMapFactionSchema = z.object({
  countries: z.array(z.string().min(1)).min(1).max(24),
  color: hexColor,
  label: z.string().min(1).max(36).optional(),
  spread: z.enum(["simultaneous", "sequential"]).optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GeoMapTerritorySchema = z.object({
  points: z.array(GeoCoordSchema).min(3).max(64),
  color: hexColor,
  borderColor: hexColor.optional(),
  label: z.string().min(1).max(36).optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GeoMapRegionSchema = z.object({
  country: z.string().min(1).max(60),
  name: z.string().min(1).max(80),
  color: hexColor,
  borderColor: hexColor.optional(),
  label: z.string().min(1).max(36).optional(),
  atWord: z.number().int().min(0).optional(),
});

export const GeoMapYearTickerSchema = z.object({
  from: z.number().int(),
  to: z.number().int().optional(),
  era: z.enum(["BCE", "CE"]).optional(),
});

export const GeoMapWidgetsSchema = z.object({
  legend: z.boolean().optional(),
  scaleBar: z.boolean().optional(),
  yearTicker: GeoMapYearTickerSchema.optional(),
});

export const GeoMapHostOverlaySchema = z.object({
  corner: z.enum(["bottom-left", "bottom-right"]).default("bottom-left"),
  size: z.enum(["sm", "md"]).optional(),
});

export const GeoMapSpecSchema = z.object({
  /** "svg" (default): the flat SVG map. "globe3d": a lit WebGL paper-relief globe with a globe-to-region dive (globe only). */
  renderer: z.enum(["svg", "globe3d"]).optional(),
  projection: z.enum(["mercator", "globe"]).optional(),
  /** Smoothly track the camera along the primary route when pins/waypoints are far apart ("auto" | true | false). */
  followRoute: z.union([z.literal("auto"), z.boolean()]).optional(),
  detail: z.enum(["standard", "high"]).optional(),
  showOceans: z.boolean().optional(),
  showRivers: z.boolean().optional(),
  /** Natural Earth 10m lakes, drawn as water. Flat SVG map only. */
  showLakes: z.boolean().optional(),
  from: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    zoom: z.number().min(0.6).max(360).default(1.2),
    pitch: z.number().min(0).max(45).optional(),
    bearing: z.number().min(-45).max(45).optional(),
  }).optional(),
  to: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    zoom: z.number().min(0.6).max(360).default(4.5),
    pitch: z.number().min(0).max(45).optional(),
    bearing: z.number().min(-45).max(45).optional(),
  }),
  highlightCountries: z.array(z.string().min(1)).max(12).optional(),
  factions: z.array(GeoMapFactionSchema).max(6).optional(),
  regions: z.array(GeoMapRegionSchema).max(8).optional(),
  territories: z.array(GeoMapTerritorySchema).max(6).optional(),
  pins: z.array(GeoMapPinSchema).max(6).optional(),
  labels: z.array(GeoMapLabelSchema).max(8).optional(),
  zones: z.array(GeoMapZoneSchema).max(4).optional(),
  route: z.object({
    fromLat: z.number().min(-90).max(90),
    fromLon: z.number().min(-180).max(180),
    toLat: z.number().min(-90).max(90),
    toLon: z.number().min(-180).max(180),
    label: z.string().max(40).optional(),
    showDistance: z.boolean().optional(),
    color: hexColor.optional(),
    marker: GeoMapRouteMarkerSchema.optional(),
    atWord: z.number().int().min(0).optional(),
  }).optional(),
  routes: z.array(GeoMapRouteSchema).max(6).optional(),
  /** Where a tsunami starting here has got to after each of \`hours\`, computed over the bundled seafloor depths. Open ocean only. */
  arrivals: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    hours: z.array(z.number().positive().max(30)).min(1).max(8),
    atWord: z.number().int().min(0).optional(),
  }).optional(),
  widgets: GeoMapWidgetsSchema.optional(),
  hostOverlay: GeoMapHostOverlaySchema.optional(),
  sfx: z.boolean().optional(),
  theme: z.enum(["editorial-parchment", "vice-twilight", "satellite-dark", "paper-atlas"]).default("vice-twilight").optional(),
});

export const CutoutSpecSchema = z.object({
  src: z.string().min(1),
  license: z.string().min(1),
  source_url: z.string().url(),
  caption: z.string().optional(),
});

/** One reaction for a whole group of characters on a word (the room gasps, everyone turns). Expanded per character by the plan. */
export const GroupReactionSchema = z.object({
  atWord: z.number().int().min(0),
  /** "extras" = everyone except speaking characters; "all" = every character in the scene. */
  who: z.enum(["extras", "all"]).default("extras"),
  action: ActorActionSchema.optional(),
  gesture: CharacterGestureSchema.optional(),
  expression: ActorExpressionSchema.optional(),
  fx: CharacterFxSchema.optional(),
  lookAt: LookAtSchema.optional(),
});

export const NumberTickerPositionSchema = z.enum(["upper-center", "top-left", "above-captions"]);
export type NumberTickerPosition = z.infer<typeof NumberTickerPositionSchema>;

export const NumberTickerSpecSchema = z.object({
  /** Starting numeric value before the rolling count begins (default 0). */
  from: z.number().finite().default(0),
  /** Target numeric value displayed once the roll completes. */
  value: z.number().finite(),
  /** Fixed decimal places to render (defaults to 0 when both from & value are integers). */
  decimals: z.number().int().min(0).max(4).optional(),
  /** Static prefix rendered before the number (e.g. "₱", "$", "+"). */
  prefix: z.string().max(12).optional(),
  /** Static suffix rendered after the number (e.g. "%", " boto", "M"). */
  suffix: z.string().max(16).optional(),
  /** Optional compact uppercase eyebrow label above the rolling number. */
  label: z.string().trim().max(36).optional(),
  /** 0-based spoken word index (tags excluded) when the ticker appears and starts rolling. */
  atWord: z.number().int().min(0).optional(),
  /** Duration of the rolling animation in seconds (0.3–3.0, default 0.9). */
  durationS: z.number().min(0.3).max(3.0).default(0.9),
  /** Optional hold duration in seconds after appearing before fading out (omit to hold until scene end or next ticker at same position). */
  holdS: z.number().min(0.4).max(15).optional(),
  /** Safe-zone placement on screen. */
  position: NumberTickerPositionSchema.default("upper-center"),
  /** Optional hex fill color for the rolling digits (defaults to channel highlight color). */
  color: hexColor.optional(),
  /** Play a subtle "pop" SFX when the ticker enters (default true). */
  sfx: z.boolean().optional(),
});

/** The way a one-take gets into a scene from the place before it. */
export const PassageSchema = z.object({
  through: z.enum(["doorway", "past", "dark", "cloud"]),
  /** doorway: the middle of its sill [x, y, z], in the place before. */
  at: z.tuple([z.number().min(-20).max(20), z.number().min(-2).max(12), z.number().min(-20).max(20)]).optional(),
  /** doorway: width and height. */
  size: z.tuple([z.number().min(0.8).max(8), z.number().min(1).max(8)]).optional(),
  /** doorway: degrees round that it faces; 0 faces the viewer. */
  turn: z.number().min(-80).max(80).optional(),
  /** past: the way the camera goes. */
  side: z.enum(["left", "right"]).optional(),
}).strict();
export type PassageSpec = z.infer<typeof PassageSchema>;

export const SceneSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["hook", "body", "shoutout", "outro"]),
  narration: z.string().min(1),
  template: z.string().min(1),
  pose: z.string().min(1),
  onScreenText: z.array(z.string()),
  /** Scripted on-screen text copied from script.md `OnScreen:` lines (kind + exact text), optionally timed to a spoken word. */
  onScreen: z
    .array(z.object({ kind: z.enum(ON_SCREEN_KINDS), text: z.string().trim().min(1), atWord: z.number().int().min(0).optional() }))
    .optional(),
  templateProps: z.record(z.string(), z.unknown()),
  sources: z.array(z.string()).optional(),
  geoMap: GeoMapSpecSchema.optional(),
  scene3d: Scene3dSchema.optional(),
  characters: z.array(CharacterSpecSchema).max(32).optional(),
  camera: Camera2dSpecSchema.optional(),
  transition: z.enum([
    "match_cut", "match_dissolve", "speed_zoom", "character_wipe", "zoom_through", "shape_morph", "iris",
    "dissolve", "fade", "smash_cut", "whip_pan", "whip_swoop", "sky_vault", "object_wipe", "light_leak", "luma_fade", "cut_on_action",
    "slide_left", "slide_right", "slide_up", "slide_down",
    /** 5-frame dissolve: the default scene change (style_bible transitions.default). */
    "quick_dissolve",
    /** The outgoing 3D camera surges forward and the incoming one arrives moving, over a quick dissolve (a camera-carried change). */
    "camera_carry",
    /** Macro-to-micro dive: outgoing scene surges into the focal point with a brief microscope lens bloom while the incoming microscopic world expands out. */
    "micro_dive",
    /** Emotional transitions (EMOTIONAL_TRANSITIONS in checks.ts): each needs a `transitionReason`. */
    "memory_fade", "color_drain", "eyelid_close", "shadow_creep", "dawn_rise", "heartbeat", "ink_bleed", "fracture", "time_sweep", "glitch_tear",
  ]).optional(),
  /** Play on from the previous scene as one unbroken camera shot (same place, no transition). */
  continuesShot: z.boolean().optional(),
  /** Come into this scene from a different place as one camera move, with no cut. */
  passage: PassageSchema.optional(),
  /** false = a quiet scene: no automatic sounds (cut, camera, pop/blip, document, map, ticker). Audio tags like [sting] still play. */
  sfx: z.boolean().optional(),
  /** The story moment and feeling that earned this transition, e.g. "she learns her son died". Not shown on screen. */
  transitionReason: z.string().trim().min(1).max(160).optional(),
  fx: z.array(z.enum([
    "smoke_puff", "dust_cloud", "speed_lines", "impact_stars", "bonk",
    "sparkle", "sweat", "heart_pop", "explosion", "splash", "smear_frame", "impact_flash",
    "lightning", "sparks", "comic_burst",
  ])).optional(),
  /** Optional opt-in retro CRT broadcast overlay for this scene (composited beneath captions). */
  crt: z.boolean().optional(),
  cutout: CutoutSpecSchema.optional(),
  rehook: z.boolean().optional(),
  /** This scene speaks a script.md `Cta:` beat: draws the follow or comment card over it. */
  cta: z.enum(CTA_KINDS).optional(),
  /** On-screen source credit for a data scene, e.g. "World Bank, 2024"; default: publishers from `sources`. "" hides it. */
  sourceCredit: z.string().trim().max(60).optional(),
  /** Long-form: this scene opens a script.md chapter (its `Chapter:` title); becomes a timestamp in upload.txt. */
  chapter: z.string().trim().min(1).max(80).optional(),
  /** Word index (tags not counted) where the template card, its pop, `[reveal]` ding and scene fx land; default: the scene start. */
  revealAtWord: z.number().int().min(0).optional(),
  /** Up to 4 crowd-wide reactions (the room reacts together on a word). */
  groupReactions: z.array(GroupReactionSchema).max(4).optional(),
  /** Optional NumberFlow-style rolling-digit numeric tickers triggered on spoken words. */
  numberTickers: z.array(NumberTickerSpecSchema).max(4).optional(),
});

export type VideoFormat = "short-9x16" | "landscape-16x9";
export type VideoMode = "documentary" | "fiction";

export const LOOKS = ["illustrated", "realistic"] as const;
export type VideoLook = (typeof LOOKS)[number];

export const ScriptJsonSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  /** Channel this video belongs to (channels/<id>/). Omitted = the default channel. */
  channel: z.string().regex(CHANNEL_ID_RE).optional(),
  topic: z.string().min(1),
  /** Story mode: "documentary" (default, fact-checked with web sources) or "fiction" (AI-created original story, no web sources required). */
  mode: z.enum(["documentary", "fiction"]).optional(),
  format: z.enum(["short-9x16", "landscape-16x9"]).default("short-9x16"),
  /** How the 3D scenes are drawn. Recorded when the video is created, so a later change of the channel never alters it. Missing = illustrated. */
  look: z.enum(LOOKS).optional(),
  /** Realistic look only: "cinematic" adds reflections, soft glow, beams of light, ground detail and a film grade. Recorded when the video is created. Missing = standard. */
  finish: z.enum(FINISHES).optional(),
  /** Realistic look only: "3d" draws people as solid 3D figures. Recorded when the video is created. Missing = 2d. */
  characterStyle: z.enum(CHARACTER_STYLES).optional(),
  /** Optional custom max video duration in seconds (10–3600). Defaults to 60s Short when omitted. */
  targetDurationSeconds: z.number().int().min(10).max(3600).optional(),
  presentation: z.enum(["cinematic", "infographic"]).default("cinematic"),
  /** Per-video override of channel.json `hideWatermark` (default false): omit the top-right channel watermark on hook/body scenes when true. */
  hideWatermark: z.boolean().optional(),
  /** Per-video override of channel.json `hideOutroLogo` (default false): omit the channel logo and fallback channel name in the outro scene when true. */
  hideOutroLogo: z.boolean().optional(),
  /** Set per video, never by the channel (absent = DEFAULT_OVERLAYS): "captions-only" draws only the captions over the picture. */
  overlays: z.enum(["full", "captions-only"]).optional(),
  /** Per-video toggle for infographic templates (default/absent = true). Set false to render 3D scenes only without infographic cards. */
  infographics: z.boolean().optional(),
  /** Per-video override of channel.json `ending`: "payoff" ends on the last payoff shot (no outro scene, no follow card). */
  ending: z.enum(["outro", "payoff"]).optional(),
  /** Per-video override of channel.json `sourceCredit.enabled`: true shows on-screen "Source: ..." badges on data scenes (hidden by default). */
  showSourceCredit: z.boolean().optional(),
  /** Per-video TTS pronunciation overrides (term -> spoken form) merged over the channel's pronunciation.yaml; captions keep the original narration spelling. */
  pronunciation: z.record(z.string().min(1), z.string().min(1)).optional(),
  voice: z.string().min(1),
  hook: z.object({ text: z.string().min(1), measuredSeconds: z.number() }),
  narrationSeconds: z.number(),
  /** The whole video is one shot through the places of its scenes: each scene after the first continues the shot or has a passage. "one-take-cuts" allows a few cuts. */
  oneTake: z.enum(["one-take", "one-take-cuts"]).optional(),
  /** One lasting 3D world behind every scene; the scenes then have no scene3d or geoMap. */
  world: z.lazy(() => WorldSchema).optional(),
  scenes: z.array(SceneSchema).min(1),
  metadata: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    hashtags: z.array(z.string()),
    thumbnailText: z.string().min(1),
    heroSceneId: z.string().min(1).optional(),
    thumbnailLogo: z.string().min(1).optional(),
    thumbnailLogoPosition: z.enum(["center", "bottom"]).optional(),
  }),
});

export type CharacterSpec = z.infer<typeof CharacterSpecSchema>;
export type CharacterAppearanceSpec = z.infer<typeof CharacterAppearanceSchema>;
export type CharacterAccessorySpec = z.infer<typeof CharacterAccessorySchema>;
export type CharacterCustomAccentSpec = z.infer<typeof CharacterCustomAccentSchema>;
export type FlagSpec = z.infer<typeof FlagSpecSchema>;
export type EnvPaletteSpec = z.infer<typeof EnvPaletteSchema>;
export type ActorExpression = z.infer<typeof ActorExpressionSchema>;
export type ActorAction = z.infer<typeof ActorActionSchema>;
export type ActorReactionBeat = z.infer<typeof ActorReactionBeatSchema>;
export type ActorChoreography3dBeat = z.infer<typeof ActorChoreography3dBeatSchema>;
export type GeoMapPinSpec = z.infer<typeof GeoMapPinSchema>;
export type GeoMapZoneSpec = z.infer<typeof GeoMapZoneSchema>;
export type GeoMapRouteMarker = (typeof GEO_MAP_ROUTE_MARKERS)[number];
export type GeoMapRouteSpec = z.infer<typeof GeoMapRouteSchema>;
export type GeoMapFactionSpec = z.infer<typeof GeoMapFactionSchema>;
export type GeoMapTerritorySpec = z.infer<typeof GeoMapTerritorySchema>;
export type GeoMapYearTickerSpec = z.infer<typeof GeoMapYearTickerSchema>;
export type GeoMapWidgetsSpec = z.infer<typeof GeoMapWidgetsSchema>;
export type GeoMapHostOverlaySpec = z.infer<typeof GeoMapHostOverlaySchema>;
export type GeoMapSpec = z.infer<typeof GeoMapSpecSchema>;
export type Prop3dSpec = z.infer<typeof Prop3dSchema>;
export type SetPiecePartSpec = z.infer<typeof SetPiecePartSchema>;
export type SetPieceSpec = z.infer<typeof SetPieceSchema>;
export type AnimalSpecies = (typeof ANIMAL_SPECIES)[number];
export type AnimalBehavior = (typeof ANIMAL_BEHAVIORS)[number];
export type AnimalReactionBeat = z.infer<typeof AnimalReactionBeatSchema>;
export type AnimalSpec = z.infer<typeof AnimalSpecSchema>;
export type PracticalLightSpec = z.infer<typeof PracticalLightSchema>;
export type Shot3dSpec = z.infer<typeof Shot3dSchema>;
export type DressingItemSpec = z.infer<typeof DressingItemSchema>;
export type DressingKind = (typeof DRESSING_KINDS)[number];
export type Scene3dSpec = Omit<z.infer<typeof Scene3dSchema>, "machine" | "model" | "camera"> & {
  camera: Camera3d;
  machine?: MachineSpec;
  /** As written in a script, or planned with its `data`. */
  model?: z.infer<typeof ModelViewSchema> | ModelSpec;
};
export type Vfx3dSpec = z.infer<typeof Vfx3dSchema>;
export type ProjectileSpec = z.infer<typeof ProjectileSpecSchema>;
export type CrowdBehavior = (typeof CROWD_BEHAVIORS)[number];
export type CrowdPropKind = (typeof CROWD_PROPS)[number];
export type CrowdSpec = z.infer<typeof CrowdSchema>;
type ParsedScene = z.infer<typeof SceneSchema>;
/** A scene whose opening camera is settled. */
export type Scene = Omit<ParsedScene, "scene3d"> & {
  scene3d?: (Omit<NonNullable<ParsedScene["scene3d"]>, "camera"> & { camera: Camera3d }) | undefined;
};
export type NumberTickerSpec = z.infer<typeof NumberTickerSpecSchema>;
/** Straight from the schema: a scene's camera can still be "auto". */
export type ParsedScriptJson = z.infer<typeof ScriptJsonSchema>;
/** A script with every "auto" camera chosen (resolveAutoCameras); the checks, planner and renderer only take this. */
export type ScriptJson = Omit<ParsedScriptJson, "scenes"> & { scenes: Scene[] };

export type ThrowObject = NonNullable<CharacterSpec["throwObject"]>;
