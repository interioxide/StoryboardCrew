import type { ActorAction, ActorExpression, CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";

export type Actor3dState = {
  x: number;
  y: number;
  z: number;
  moveMode: "stand" | "walk" | "sprint" | "hop";
  stridePhase: number;
  facing: "left" | "right" | "front";
  expression: ActorExpression;
  /** Expression before the latest expression reaction (eases into `expression`). */
  prevExpression: ActorExpression;
  /** 0..1 blend from prevExpression to expression. */
  expressionBlend: number;
  /** −1 profile left … 0 front … +1 profile right, eased over TURN_EASE_FRAMES. */
  turn: number;
  /** Raw 0..1 progress through the latest action change (drives the head nod). */
  actionT: number;
  /** Gaze target in effect (spec.lookAt, overridden by reactions); undefined = default rule. */
  lookAt?: string;
  action: ActorAction;
  /** Previous action before the most recent reaction beat (for smooth pose blending). */
  prevAction: ActorAction;
  /** 0..1 blend progress from prevAction -> action after a reaction trigger. */
  actionBlend: number;
  /** Face effect active now (spec.fx, overridden by the latest reaction that sets one). */
  fx: CharacterSpec["fx"];
};

export type ActorPose2D3D = {
  bodyOffsetY: number;
  torsoTiltZ: number;
  armLRot: number;
  elbowLRot: number;
  armRRot: number;
  elbowRRot: number;
  headTiltZ: number;
  legLRot: number;
  legRRot: number;
  breathScaleY: number;
  browTilt: number;
  browLiftY: number;
  eyeHeight: number;
  mouthWidth: number;
  mouthHeight: number;
  mouthOpen: boolean;
  mouthMood: "neutral" | "smile" | "frown" | "open";
  /** −1 profile left … 0 front … +1 profile right. */
  turn: number;
  /** Right-hand shape for readable gestures. */
  handR: "fist" | "point" | "open";
  /** Whole-body bend (−0.25..0.25): the torso top shifts sideways by lineOfAction × 0.6. */
  lineOfAction: number;
};

export const SLOT_X: Record<CharacterSpec["position"], number> = {
  left: -2.4,
  center: 0,
  right: 2.4,
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Determines whether a character should lip-sync to the narration audio.
 * Story characters are silent by default; only host, narrator role, or characters
 * explicitly marked `speaking: true` lip-sync.
 */
export function shouldCharacterLipSync(spec: Pick<CharacterSpec, "role" | "host" | "speaking">): boolean {
  if (spec.speaking === true) return true;
  if (spec.speaking === false) return false;
  return spec.host === true || spec.role === "narrator";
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

/** Pure deterministic evaluation of a 2D character's 3D world position, natural stride cycle, and timed reactions. */
function evaluateActor3dCore(
  spec: CharacterSpec,
  frame: number,
  durationFrames: number,
  fps: number,
): Omit<Actor3dState, "turn"> {
  const startX = spec.x ?? SLOT_X[spec.position];
  const startZ = spec.z ?? 2.2;
  const pct = durationFrames <= 1 ? 0 : clamp01(frame / (durationFrames - 1));
  const tSec = frame / Math.max(1, fps);

  let x = startX;
  let y = 0;
  let z = startZ;
  let moveMode: Actor3dState["moveMode"] = "stand";
  let facing: Actor3dState["facing"] = spec.flipX ? "left" : "front";

  const waypoints = spec.choreography;
  if (waypoints && waypoints.length > 0) {
    const sorted = [...waypoints].sort((a, b) => a.atPct - b.atPct);
    const chain = sorted[0]!.atPct > 0
      ? [{ atPct: 0, x: startX, z: startZ, mode: "stand" as const, facing }, ...sorted]
      : sorted;

    if (pct <= chain[0]!.atPct) {
      x = chain[0]!.x;
      z = chain[0]!.z;
      moveMode = chain[0]!.mode ?? "stand";
      if (chain[0]!.facing) facing = chain[0]!.facing;
    } else if (pct >= chain[chain.length - 1]!.atPct) {
      const last = chain[chain.length - 1]!;
      x = last.x;
      z = last.z;
      moveMode = "stand";
      if (last.facing) facing = last.facing;
    } else {
      for (let i = 0; i < chain.length - 1; i++) {
        const a = chain[i]!;
        const b = chain[i + 1]!;
        if (pct >= a.atPct && pct <= b.atPct) {
          const span = Math.max(1e-5, b.atPct - a.atPct);
          const rawT = clamp01((pct - a.atPct) / span);
          const mode = b.mode ?? "walk";
          const eased = mode === "stand" ? 1 : smoothstep(rawT);
          x = a.x + (b.x - a.x) * eased;
          z = a.z + (b.z - a.z) * eased;
          const moving = Math.hypot(b.x - a.x, b.z - a.z) > 0.05;
          moveMode = moving ? mode : "stand";
          if (b.facing) facing = b.facing;
          else if (Math.abs(b.x - a.x) > 0.08) facing = b.x > a.x ? "right" : "left";
          break;
        }
      }
    }
  }

  // Calm, grounded locomotion cadence (no exaggerated cartoon bouncing).
  let stridePhase = 0;
  if (moveMode === "walk") {
    stridePhase = tSec * 4.4;
    y = Math.abs(Math.sin(stridePhase)) * 0.06;
  } else if (moveMode === "sprint") {
    stridePhase = tSec * 7.2;
    y = Math.abs(Math.sin(stridePhase)) * 0.12;
  } else if (moveMode === "hop") {
    stridePhase = tSec * 4.8;
    y = Math.abs(Math.sin(stridePhase)) * 0.28;
  }

  let expression: ActorExpression = spec.expression;
  let prevExpression: ActorExpression = spec.expression;
  let expressionBlend = 1;
  let action: ActorAction = spec.action;
  let prevAction: ActorAction = spec.action;
  let actionBlend = 1;
  let actionT = 1;
  let fx: CharacterSpec["fx"] = spec.fx;
  let lookAt: string | undefined = spec.lookAt;

  if (spec.reactions && spec.reactions.length > 0) {
    // atWord beats are resolved to atPct by the render plan; an unresolved one starts at 0.
    const sortedReactions = spec.reactions.map(r => ({ ...r, atPct: r.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct);
    const sceneDurSec = Math.max(0.5, durationFrames / Math.max(1, fps));
    const blendSpanPct = Math.min(0.15, 0.28 / sceneDurSec);

    for (const r of sortedReactions) {
      if (pct >= r.atPct) {
        if (r.expression && r.expression !== expression) {
          prevExpression = expression;
          expression = r.expression;
          expressionBlend = smoothstep(clamp01((pct - r.atPct) / Math.max(1e-4, blendSpanPct)));
        }
        if (r.fx) fx = r.fx;
        if (r.lookAt) lookAt = r.lookAt;
        if (r.action && r.action !== action) {
          prevAction = action;
          action = r.action;
          actionT = clamp01((pct - r.atPct) / Math.max(1e-4, blendSpanPct));
          actionBlend = actingBlend(actionT);
        }
      }
    }
  }

  return { x, y, z, moveMode, stridePhase, facing, expression, prevExpression, expressionBlend, action, prevAction, actionBlend, actionT, fx, lookAt };
}

export const TURN_EASE_FRAMES = 6;

/** Target turn for a facing/move: profile-leaning while walking sideways, three-quarter when standing sideways. */
function turnTarget(st: Pick<Actor3dState, "facing" | "moveMode">): number {
  if (st.facing === "front") return 0;
  const sign = st.facing === "right" ? 1 : -1;
  return sign * (st.moveMode === "walk" || st.moveMode === "sprint" ? 0.85 : 0.4);
}

/** Position, locomotion, facing, expression and action of one character at a scene frame. */
export function evaluateActor3d(
  spec: CharacterSpec,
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
};

const LINE_OF_ACTION: Partial<Record<ActorAction, number>> = {
  sneak: 0.22,
  lean: 0.18,
  collapse: -0.2,
  celebrate: -0.12,
  celebrating: -0.12,
  shocked: -0.1,
  gasp: -0.1,
};

function postureForAction(action: ActorAction, tSec: number, strideSwing: number): ActionPosture {
  const sway = Math.sin(tSec * 1.9) * 0.04;
  const gentlePulse = Math.sin(tSec * 2.6) * 0.07;

  switch (action) {
    case "pointing":
    case "point_object":
    case "point_viewer":
      return { bodyOffsetY: 0, torsoTiltZ: -0.04, armL: -0.18 - strideSwing * 0.4, elbowL: 0.2, armR: 1.25 + sway, elbowR: 0.15, headTilt: -0.03 };
    case "point_up":
      return { bodyOffsetY: 0.02, torsoTiltZ: -0.02, armL: -0.16, elbowL: 0.18, armR: 1.75 + sway, elbowR: 0.85, headTilt: 0.07 };
    case "presenting":
    case "present":
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.52 - sway, elbowL: -0.45, armR: 0.62 + sway, elbowR: 0.55, headTilt: 0.02 };
    case "celebrating":
    case "celebrate":
      return { bodyOffsetY: Math.abs(Math.sin(tSec * 2.8)) * 0.05, torsoTiltZ: sway * 0.6, armL: -2.05 - gentlePulse, elbowL: -0.35, armR: 2.05 + gentlePulse, elbowR: 0.35, headTilt: 0.06 };
    case "thinking":
    case "think_chin":
      return { bodyOffsetY: 0, torsoTiltZ: 0.03, armL: -0.22, elbowL: 0.55, armR: 0.72 + sway * 0.3, elbowR: 1.65, headTilt: 0.11 };
    case "holding":
    case "hold_prop":
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.14 - strideSwing * 0.4, elbowL: 0.15, armR: 0.35 + sway * 0.3, elbowR: 0.82, headTilt: 0 };
    case "running":
      return { bodyOffsetY: -0.03, torsoTiltZ: -0.14, armL: -strideSwing * 1.0 - 0.18, elbowL: 0.75, armR: strideSwing * 1.0 + 0.18, elbowR: 0.75, headTilt: -0.05 };
    case "run_panic":
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.16, armL: -1.35 - gentlePulse, elbowL: -0.65, armR: 1.35 + gentlePulse, elbowR: 0.65, headTilt: 0.07 };
    case "pulling":
      return { bodyOffsetY: -0.06, torsoTiltZ: 0.16, armL: -0.95 + sway, elbowL: -0.35, armR: 1.0 + sway, elbowR: 0.35, headTilt: -0.07 };
    case "falling":
      return { bodyOffsetY: -0.14, torsoTiltZ: 0.28, armL: -1.75 + gentlePulse, elbowL: -0.35, armR: 1.6 - gentlePulse, elbowR: 0.35, headTilt: 0.12 };
    case "collapse":
      return { bodyOffsetY: -0.24, torsoTiltZ: 0.34, armL: -0.55, elbowL: -0.45, armR: 0.45, elbowR: 0.45, headTilt: -0.16 };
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
      return { bodyOffsetY: -0.03, torsoTiltZ: -0.1, armL: -0.18, elbowL: 0.2, armR: 0.68, elbowR: 1.55, headTilt: -0.07 };
    case "lean":
      return { bodyOffsetY: -0.02, torsoTiltZ: -0.12, armL: -0.22, elbowL: 0.25, armR: 0.28, elbowR: 0.35, headTilt: -0.04 };
    case "sneak":
      return { bodyOffsetY: -0.14, torsoTiltZ: -0.16, armL: -0.42 - strideSwing * 0.35, elbowL: 0.65, armR: 0.52 + strideSwing * 0.35, elbowR: 0.72, headTilt: -0.05 };
    case "count_fingers":
      return { bodyOffsetY: 0, torsoTiltZ: -0.02, armL: -0.35, elbowL: 0.65, armR: 0.75 + gentlePulse * 0.5, elbowR: 0.95, headTilt: 0.04 };
    case "peek_from_edge":
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.18, armL: -0.28, elbowL: 0.45, armR: 0.38, elbowR: 0.55, headTilt: -0.08 };
    case "standing":
    default:
      return { bodyOffsetY: 0, torsoTiltZ: 0, armL: -strideSwing * 0.65 - 0.1, elbowL: 0.14, armR: strideSwing * 0.65 + 0.1, elbowR: -0.14, headTilt: 0 };
  }
}

const RHUBARB_MOUTH: Record<string, { w: number; h: number; open: boolean }> = {
  X: { w: 0.2, h: 0.024, open: false },
  A: { w: 0.2, h: 0.028, open: false },
  B: { w: 0.21, h: 0.055, open: true },
  C: { w: 0.19, h: 0.082, open: true },
  D: { w: 0.18, h: 0.105, open: true },
  E: { w: 0.16, h: 0.075, open: true },
  F: { w: 0.14, h: 0.065, open: true },
  G: { w: 0.2, h: 0.05, open: true },
  H: { w: 0.19, h: 0.065, open: true },
};

const HAND_POINT = new Set<ActorAction>(["pointing", "point_object", "point_viewer", "point_up", "count_fingers"]);
const HAND_OPEN = new Set<ActorAction>(["present", "presenting", "shrug", "celebrate"]);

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

type Face = {
  browTilt: number;
  browLiftY: number;
  eyeHeight: number;
  mouthWidth: number;
  mouthHeight: number;
  mouthOpen: boolean;
  mouthMood: ActorPose2D3D["mouthMood"];
};

/** Resting (non-speaking) face values for one expression. */
function faceFor(e: ActorExpression): Face {
  const f: Face = { browTilt: 0, browLiftY: 0, eyeHeight: 0.115, mouthWidth: 0.2, mouthHeight: 0.024, mouthOpen: false, mouthMood: "neutral" };
  switch (e) {
    case "angry":
    case "determined":
      f.browTilt = 0.26;
      f.browLiftY = -0.02;
      break;
    case "suspicious":
    case "disgusted":
      f.browTilt = 0.18;
      f.eyeHeight = 0.08;
      break;
    case "worried":
    case "sad":
    case "scared":
      f.browTilt = -0.22;
      f.browLiftY = 0.015;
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
      f.browLiftY = 0.02;
      break;
    case "sleepy":
    case "deadpan":
      f.eyeHeight = 0.055;
      f.browLiftY = -0.015;
      break;
    default:
      break;
  }
  if (e === "surprised" || e === "shocked" || e === "mind_blown") {
    Object.assign(f, { mouthWidth: 0.13, mouthHeight: 0.085, mouthOpen: true, mouthMood: "open" });
  } else if (e === "laughing" || e === "excited" || e === "happy" || e === "smug") {
    const big = e === "laughing" || e === "excited";
    Object.assign(f, { mouthWidth: 0.22, mouthHeight: big ? 0.065 : 0.036, mouthOpen: big, mouthMood: "smile" });
  } else if (e === "sad" || e === "worried" || e === "angry" || e === "scared" || e === "disgusted") {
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

/** Evaluates grounded, story-driven body language and facial expression for Character2D3D. */
export function evaluateActorPose(
  state: Actor3dState,
  tSec: number,
  talking: boolean,
  mouthShape?: string,
): ActorPose2D3D {
  const strideAmp = state.moveMode === "sprint" ? 0.38 : state.moveMode === "walk" ? 0.24 : state.moveMode === "hop" ? 0.2 : 0;
  const strideSwing = state.moveMode === "stand" ? 0 : Math.sin(state.stridePhase) * strideAmp;

  const pPrev = postureForAction(state.prevAction, tSec, strideSwing);
  const pCurr = postureForAction(state.action, tSec, strideSwing);
  const b = state.actionBlend;

  const bodyOffsetY = lerp(pPrev.bodyOffsetY, pCurr.bodyOffsetY, b);
  const torsoTiltZ = lerp(pPrev.torsoTiltZ, pCurr.torsoTiltZ, b);
  const armLRot = lerp(pPrev.armL, pCurr.armL, b);
  const elbowLRot = lerp(pPrev.elbowL, pCurr.elbowL, b);
  const armRRot = lerp(pPrev.armR, pCurr.armR, b);
  const elbowRRot = lerp(pPrev.elbowR, pCurr.elbowR, b);
  const actionHeadTilt = lerp(pPrev.headTilt, pCurr.headTilt, b);
  const lineOfAction = lerp(LINE_OF_ACTION[state.prevAction] ?? 0, LINE_OF_ACTION[state.action] ?? 0, b);

  // Subtle organic breathing and calm head micro-motion (no rapid nodding).
  const breathScaleY = 1 + Math.sin(tSec * 1.8) * 0.012;
  const talkHeadAccent = talking ? Math.sin(tSec * 5.2) * 0.025 : Math.sin(tSec * 1.1) * 0.015;
  // A small head nod rides every action change.
  const headTiltZ = actionHeadTilt + talkHeadAccent + 0.06 * Math.sin(Math.PI * state.actionT);

  // Facial expressions, eased from the previous expression after a reaction.
  const fPrev = faceFor(state.prevExpression);
  const fCurr = faceFor(state.expression);
  const eb = state.expressionBlend;
  const browTilt = lerp(fPrev.browTilt, fCurr.browTilt, eb);
  const browLiftY = lerp(fPrev.browLiftY, fCurr.browLiftY, eb);
  const eyeHeight = lerp(fPrev.eyeHeight, fCurr.eyeHeight, eb);

  // Mouth: strictly closed/expressive unless this character is actually speaking.
  let mouthWidth = 0.2;
  let mouthHeight = 0.024;
  let mouthOpen = false;
  let mouthMood: ActorPose2D3D["mouthMood"] = "neutral";

  if (talking) {
    if (mouthShape && RHUBARB_MOUTH[mouthShape]) {
      const m = RHUBARB_MOUTH[mouthShape]!;
      mouthWidth = m.w;
      mouthHeight = m.h;
      mouthOpen = m.open;
    } else {
      const talkAmp = 0.5 + 0.5 * Math.sin(tSec * 11.0) * Math.cos(tSec * 4.3);
      mouthHeight = 0.032 + talkAmp * 0.062;
      mouthWidth = mouthHeight > 0.06 ? 0.17 : 0.2;
      mouthOpen = mouthHeight > 0.04;
    }
    mouthMood = mouthOpen ? "open" : "neutral";
  } else {
    const fm = eb >= 0.5 ? fCurr : fPrev;
    mouthWidth = lerp(fPrev.mouthWidth, fCurr.mouthWidth, eb);
    mouthHeight = lerp(fPrev.mouthHeight, fCurr.mouthHeight, eb);
    mouthOpen = fm.mouthOpen;
    mouthMood = fm.mouthMood;
  }

  return {
    bodyOffsetY,
    torsoTiltZ,
    armLRot,
    elbowLRot,
    armRRot,
    elbowRRot,
    headTiltZ,
    legLRot: strideSwing,
    legRRot: -strideSwing,
    breathScaleY,
    browTilt,
    browLiftY,
    eyeHeight,
    mouthWidth,
    mouthHeight,
    mouthOpen,
    mouthMood,
    lineOfAction,
    turn: state.turn,
    handR: HAND_POINT.has(state.action) ? "point" : HAND_OPEN.has(state.action) ? "open" : "fist",
  };
}

const CHARACTER_SHADING: Record<Scene3dSpec["lighting"], { emissiveIntensity: number; tint: string }> = {
  day: { emissiveIntensity: 0.12, tint: "#FFFFFF" },
  golden: { emissiveIntensity: 0.12, tint: "#FFE9C7" },
  night: { emissiveIntensity: 0.08, tint: "#C7D6F5" },
  dramatic: { emissiveIntensity: 0.1, tint: "#F5C7D0" },
  noir: { emissiveIntensity: 0.08, tint: "#DCE3EE" },
};

/** Self-light for flat 2D character parts: low enough that the scene's mood light still shapes them. */
export function characterShading(lighting: Scene3dSpec["lighting"]): { emissiveIntensity: number; tint: string } {
  return CHARACTER_SHADING[lighting];
}


const GAZE_MAX_X = 0.035;
const GAZE_MAX_Y = 0.02;
const SACCADE = 0.008;

/**
 * Pupil offset in head space toward a target (world units relative to the head's own axes), clamped to
 * ±0.035 x / ±0.02 y, plus a deterministic ±0.008 x saccade that changes every 1.3–2.1 s (seeded by key).
 */
export function gazeOffset(
  self: [number, number, number],
  target: [number, number, number] | "camera",
  tSec: number,
  key: string,
): { x: number; y: number } {
  const seed = blinkOffset(key) / 90;
  const period = 1.3 + 0.8 * seed;
  const idx = Math.floor(tSec / period + seed * 7);
  const saccade = ((blinkOffset(`${key}:${idx}`) % 3) - 1) * SACCADE;
  if (target === "camera") return { x: saccade, y: 0 };
  const dx = target[0] - self[0];
  const dy = target[1] - self[1];
  const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
  return { x: clamp(dx * 0.015 + saccade, GAZE_MAX_X), y: clamp(dy * 0.01, GAZE_MAX_Y) };
}

/** Eye height of a standing 2D character rig (hips 0.92 + head 1.1 + eyes 0.46). */
export const EYE_HEIGHT_2D = 2.48;

/**
 * Gaze target for character `i`: its lookAt ("camera", "speaker", or an id), else the nearest other
 * character when it is not the speaker, else the camera. `pos` holds each character's [x, z].
 */
export function gazeTarget(
  i: number,
  chars: Pick<CharacterSpec, "id" | "role" | "host" | "speaking">[],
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
  slim: { height: 1.0, torsoW: 0.76, headScale: 1.0, eyeSpacing: 0.16 },
  average: { height: 1.0, torsoW: 0.88, headScale: 1.0, eyeSpacing: 0.16 },
  stocky: { height: 0.96, torsoW: 1.04, headScale: 1.02, eyeSpacing: 0.17 },
  tall: { height: 1.1, torsoW: 0.84, headScale: 0.98, eyeSpacing: 0.16 },
  short: { height: 0.88, torsoW: 0.9, headScale: 1.04, eyeSpacing: 0.15 },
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
