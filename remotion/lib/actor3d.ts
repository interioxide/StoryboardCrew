import type { ActorAction, ActorExpression, CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";

export type Actor3dState = {
  x: number;
  y: number;
  z: number;
  moveMode: "stand" | "walk" | "sprint" | "hop" | "swim" | "sit" | "climb" | "fall";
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
  /** Seconds elapsed since the current action began (0 at scene start or at the reaction beat). */
  actionElapsedSec: number;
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
  /** Subtle horizontal head-shake offset for calm refusal (`head_shake`). */
  headShakeX: number;
  legLRot: number;
  kneeLRot: number;
  legRRot: number;
  kneeRRot: number;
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
  /** Shoulder rise (+) on shrug/shock or drop (−) on sad/collapse. */
  shoulderLift: number;
  /** Secondary follow-through sway (radians) on held prop lagging behind walk/gesture motion. */
  propLagRot: number;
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

  let fallLocalT = pct;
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
          fallLocalT = rawT;
          const mode = b.mode ?? "walk";
          const eased = mode === "stand" ? 1 : smoothstep(rawT);
          x = a.x + (b.x - a.x) * eased;
          z = a.z + (b.z - a.z) * eased;
          const moving = Math.hypot(b.x - a.x, b.z - a.z) > 0.05;
          moveMode = (mode === "sit" || mode === "swim" || mode === "climb" || mode === "fall") ? mode : (moving ? mode : "stand");
          if (b.facing) facing = b.facing;
          else if (Math.abs(b.x - a.x) > 0.08) facing = b.x > a.x ? "right" : "left";
          break;
        }
      }
    }
  }

  let expression: ActorExpression = spec.expression;
  let prevExpression: ActorExpression = spec.expression;
  let expressionBlend = 1;
  let action: ActorAction = spec.action;
  let prevAction: ActorAction = spec.action;
  let actionBlend = 1;
  let actionT = 1;
  let actionStartPct = 0;
  let fx: CharacterSpec["fx"] = spec.fx;
  let lookAt: string | undefined = spec.lookAt;
  let runStartPct = spec.action === "running" || spec.action === "run_panic" ? 0 : -1;
  const sceneDurSec = Math.max(0.5, durationFrames / Math.max(1, fps));

  if (spec.reactions && spec.reactions.length > 0) {
    // atWord beats are resolved to atPct by the render plan; an unresolved one starts at 0.
    const sortedReactions = spec.reactions.map(r => ({ ...r, atPct: r.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct);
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
          actionStartPct = r.atPct;
          actionT = clamp01((pct - r.atPct) / Math.max(1e-4, blendSpanPct));
          actionBlend = actingBlend(actionT);
          if (r.action === "running" || r.action === "run_panic" || r.action === "charge") {
            runStartPct = r.atPct;
          }
        }
      }
    }
  }
  const actionElapsedSec = Math.max(0, (pct - actionStartPct) * sceneDurSec);

  // Global auto-flee / fast sprint when running or run_panic is active without explicit choreography waypoints:
  // move rapidly away from center/danger instead of running in place slowly.
  const hasWaypoints = Boolean(waypoints && waypoints.length > 0);
  if (!hasWaypoints && (action === "running" || action === "run_panic")) {
    moveMode = "sprint";
    const elapsedSec = Math.max(0, (pct - Math.max(0, runStartPct)) * sceneDurSec);
    const fleeDir: -1 | 1 = spec.flipX ? -1 : startX < 0 ? -1 : 1;
    const speed = action === "run_panic" ? 3.2 : 2.5;
    x = startX + fleeDir * speed * elapsedSec;
    facing = fleeDir > 0 ? "right" : "left";
  }

  // Grounded locomotion cadence: walk, sprint, hop, swim, sit, climb, fall.
  let stridePhase = 0;
  if (moveMode === "walk") {
    stridePhase = tSec * 5.2;
    y = Math.abs(Math.sin(stridePhase)) * 0.06;
  } else if (moveMode === "sprint") {
    stridePhase = tSec * 13.5;
    y = Math.abs(Math.sin(stridePhase)) * 0.15;
  } else if (moveMode === "hop") {
    stridePhase = tSec * 4.8;
    const u = (tSec * 2.1) % 1;
    y = 4 * 0.3 * u * (1 - u); // parabolic gravity arc
  } else if (moveMode === "swim") {
    stridePhase = tSec * 3.8;
    y = -0.3 + Math.sin(tSec * 2.4) * 0.04;
  } else if (moveMode === "sit") {
    y = -0.24;
  } else if (moveMode === "climb") {
    stridePhase = tSec * 3.6;
    y = Math.sin(stridePhase) * 0.04;
  } else if (moveMode === "fall") {
    // Use waypoint-local progress so mid-scene falls descend smoothly with gravity instead of snapping to y = 0.
    const u = clamp01(fallLocalT * 1.15);
    y = Math.max(0, 1.35 * (1 - u * u));
  }

  return { x, y, z, moveMode, stridePhase, facing, expression, prevExpression, expressionBlend, action, prevAction, actionBlend, actionT, actionElapsedSec, fx, lookAt };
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
  charge: 0.2,
  bow_respect: 0.16,
  collapse: -0.2,
  celebrate: -0.12,
  celebrating: -0.12,
  shocked: -0.1,
  gasp: -0.1,
};

function postureForAction(
  action: ActorAction,
  tSec: number,
  strideSwing: number,
  reachDir: -1 | 1 = 1,
  actionT = tSec,
  travelDir: -1 | 1 = 1,
): ActionPosture {
  const sway = Math.sin(tSec * 1.9) * 0.04;
  const gentlePulse = Math.sin(tSec * 2.6) * 0.07;
  const d = reachDir;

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
      return { bodyOffsetY: -0.04, torsoTiltZ: -0.2 * travelDir, armL: -strideSwing * 1.25 - 0.22, elbowL: 0.9, armR: strideSwing * 1.25 + 0.22, elbowR: 0.9, headTilt: -0.07 * travelDir };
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
    case "lying":
      return { bodyOffsetY: 0, torsoTiltZ: 0.04, armL: -0.16, elbowL: -0.1, armR: 0.16, elbowR: 0.1, headTilt: -0.15 };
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
      // Authoritative arrest / badge-or-warrant thrust forward toward target
      const thrust = 0.5 + 0.5 * Math.sin(actionT * 2.1);
      return d > 0
        ? { bodyOffsetY: -0.02, torsoTiltZ: -0.1, armL: -0.35, elbowL: 0.6, armR: 1.05 + thrust * 0.28, elbowR: 0.35 - thrust * 0.2, headTilt: -0.04 }
        : { bodyOffsetY: -0.02, torsoTiltZ: 0.1, armL: -1.05 - thrust * 0.28, elbowL: -0.35 + thrust * 0.2, armR: 0.35, elbowR: -0.6, headTilt: 0.04 };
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
      // Two-handed matchlock / musket / bow aim with subtle breath steadiness
      const recoil = Math.sin(actionT * 2.2) * 0.03;
      return {
        bodyOffsetY: -0.04,
        torsoTiltZ: -0.12 * d,
        armL: 0.92 * d,
        elbowL: 0.42 * d,
        armR: (1.18 + recoil) * d,
        elbowR: 0.22 * d,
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
        bodyOffsetY: -0.34,
        torsoTiltZ: -0.08 * d,
        armL: -0.18,
        elbowL: 0.55,
        armR: 0.28,
        elbowR: 0.65,
        headTilt: -0.16,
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
      // Forearms angled upward (~48° at impact) so palms meet upright in front of upper chest
      // without ever crossing wrists on slim, average, or stocky builds.
      return {
        bodyOffsetY: -0.012 * strike + 0.02 * (1 - Math.max(0, strike)),
        torsoTiltZ: sway * 0.038,
        armL: -0.78 + strike * 0.82,
        elbowL: 2.68 - strike * 0.42,
        armR: 0.78 - strike * 0.82,
        elbowR: -2.68 + strike * 0.42,
        headTilt: 0.045 * Math.max(0, strike) + sway * 0.025,
      };
    }
    case "standing":
    default: {
      // Subtle organic weight shift & relaxed breathing drift so listening characters never look frozen.
      const weightShift = Math.sin(tSec * 1.15) * 0.018;
      return {
        bodyOffsetY: Math.sin(tSec * 1.8) * 0.006,
        torsoTiltZ: weightShift,
        armL: -strideSwing * 0.65 - 0.11 + weightShift * 0.7,
        elbowL: 0.16,
        armR: strideSwing * 0.65 + 0.11 + weightShift * 0.7,
        elbowR: -0.16,
        headTilt: Math.sin(tSec * 0.9 + 0.8) * 0.022,
      };
    }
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
const HAND_OPEN = new Set<ActorAction>(["present", "presenting", "shrug", "celebrate", "clap"]);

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
    case "shouting":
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
      f.browLiftY = 0.02;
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
    skip: a.action === "carried" || a.action === "lying",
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

/** Evaluates grounded, story-driven body language and facial expression for Character2D3D. */
export function evaluateActorPose(
  state: Actor3dState,
  tSec: number,
  talking: boolean,
  mouthShape?: string,
  reachDir: -1 | 1 = 1,
  clearance?: Pick<NeighborClearance, "gapL" | "gapR">,
): ActorPose2D3D {
  const strideAmp = state.moveMode === "sprint" ? 0.38 : state.moveMode === "walk" ? 0.24 : state.moveMode === "hop" ? 0.2 : 0;
  const strideSwing = state.moveMode === "stand" ? 0 : Math.sin(state.stridePhase) * strideAmp;
  const travelDir: -1 | 1 = state.facing === "left" ? -1 : 1;

  const pPrev = postureForAction(state.prevAction, tSec, strideSwing, reachDir, tSec, travelDir);
  const pCurr = postureForAction(state.action, tSec, strideSwing, reachDir, state.actionElapsedSec, travelDir);
  const b = state.actionBlend;

  const bodyOffsetY = lerp(pPrev.bodyOffsetY, pCurr.bodyOffsetY, b);
  // Natural grounded weight-shift & forward lean matching travel direction (left or right).
  const sprintLean = state.moveMode === "sprint" ? -0.09 * travelDir : 0;
  const swimLean = state.moveMode === "swim" ? (-0.36 + Math.sin(state.stridePhase) * 0.05) * travelDir : 0;
  const walkRock = state.moveMode === "walk" ? Math.cos(state.stridePhase) * 0.032 : state.moveMode === "sprint" ? Math.cos(state.stridePhase) * 0.05 : 0;
  const torsoTiltZ = lerp(pPrev.torsoTiltZ, pCurr.torsoTiltZ, b) + walkRock + sprintLean + swimLean;

  let armLRot = lerp(pPrev.armL, pCurr.armL, b);
  let elbowLRot = lerp(pPrev.elbowL, pCurr.elbowL, b);
  let armRRot = lerp(pPrev.armR, pCurr.armR, b);
  let elbowRRot = lerp(pPrev.elbowR, pCurr.elbowR, b);
  let legLRot = strideSwing;
  let legRRot = -strideSwing;
  // Natural asymmetric knee bend: planted leg stays straighter, swinging leg bends cleanly.
  let kneeLRot = state.moveMode === "walk" || state.moveMode === "sprint" ? -Math.max(0, legLRot) * 0.85 : -0.5 * legLRot;
  let kneeRRot = state.moveMode === "walk" || state.moveMode === "sprint" ? -Math.max(0, legRRot) * 0.85 : -0.5 * legRRot;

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
  } else if (state.action === "kneel") {
    legLRot = 0.65;
    legRRot = -0.35;
    kneeLRot = -1.1;
    kneeRRot = -1.2;
  }

  // Dynamic camera-space arm-reach damping: when an orbit camera compresses spacing between
  // neighboring characters, smoothly tuck any arm stretching outward into the neighbor's torso.
  if (clearance && state.action !== "carry" && state.action !== "carried" && state.action !== "lying") {
    const gapL = clearance.gapL;
    if (gapL !== undefined && gapL < 1.65) {
      const t = clamp01((gapL - 0.85) / 0.8);
      if (armLRot < -0.22) armLRot = lerp(-0.22, armLRot, t);
      const foreL = armLRot + elbowLRot;
      if (foreL < -0.35) {
        const clampedForeL = lerp(-0.35, foreL, t);
        elbowLRot = clampedForeL - armLRot;
      }
    }
    const gapR = clearance.gapR;
    if (gapR !== undefined && gapR < 1.65) {
      const t = clamp01((gapR - 0.85) / 0.8);
      if (armRRot > 0.22) armRRot = lerp(0.22, armRRot, t);
      const foreR = armRRot + elbowRRot;
      if (foreR > 0.35) {
        const clampedForeR = lerp(0.35, foreR, t);
        elbowRRot = clampedForeR - armRRot;
      }
    }
  }

  const headShakeX = state.action === "head_shake" ? Math.sin(tSec * 5.2) * 0.055 : 0;
  const actionHeadTilt = lerp(pPrev.headTilt, pCurr.headTilt, b);
  const lineOfAction = lerp(LINE_OF_ACTION[state.prevAction] ?? 0, LINE_OF_ACTION[state.action] ?? 0, b);

  // Subtle organic breathing and calm head micro-motion (plus rhythmic chuckle bounce when laughing).
  const isLaughing = state.expression === "laughing";
  const laughBounce = isLaughing ? Math.abs(Math.sin(tSec * 9.5)) : 0;
  const breathScaleY = 1 + Math.sin(tSec * 1.8) * 0.012 + laughBounce * 0.018;
  const talkHeadAccent = talking ? Math.sin(tSec * 5.2) * 0.025 : Math.sin(tSec * 1.1) * 0.015;
  // A small head nod rides every action change.
  const headTiltZ = actionHeadTilt + talkHeadAccent + 0.06 * Math.sin(Math.PI * state.actionT) + (isLaughing ? Math.sin(tSec * 9.5) * 0.04 : 0);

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
  // Shouting: a wide, jaw-dropping yell that pulses in bursts (two-syllable rhythm), eased in with the reaction.
  if (!talking && state.expression === "shouting" && eb >= 0.5) {
    const yell = 0.5 + 0.5 * Math.sin(tSec * 13) * Math.cos(tSec * 3.1);
    mouthHeight = 0.11 + 0.07 * Math.abs(yell);
    mouthWidth = 0.19 + 0.04 * (1 - Math.abs(yell));
    mouthOpen = true;
    mouthMood = "open";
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
  }

  const shoulderLiftFor = (act: ActorAction, exp: ActorExpression): number =>
    act === "shrug" || act === "shocked" || act === "gasp" || exp === "scared" || exp === "terrified"
      ? 0.065
      : act === "collapse" || act === "facepalm" || act === "sigh" || exp === "sad" || exp === "crying"
        ? -0.045
        : 0;
  const shoulderLift = lerp(
    shoulderLiftFor(state.prevAction, state.prevExpression),
    shoulderLiftFor(state.action, state.expression),
    b,
  );

  // Held prop lags slightly behind walk stride and action swing for natural weight & follow-through.
  const propLagRot =
    state.moveMode !== "stand"
      ? Math.sin(state.stridePhase - 0.55) * (state.moveMode === "sprint" ? 0.26 : 0.16)
      : Math.sin(tSec * 1.9 - 0.5) * 0.05;

  return {
    bodyOffsetY,
    torsoTiltZ,
    armLRot,
    elbowLRot,
    armRRot,
    elbowRRot,
    headTiltZ,
    headShakeX,
    legLRot,
    kneeLRot,
    legRRot,
    kneeRRot,
    breathScaleY,
    browTilt,
    browLiftY,
    eyeHeight,
    mouthWidth,
    mouthHeight,
    mouthOpen,
    mouthMood,
    lineOfAction,
    shoulderLift,
    propLagRot,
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

/** World height of a character's face, for camera headroom: raised (spec.y), jumping (state.y), carried or lying. */
export function headHeight(spec: { y?: number }, state: { y: number; action?: string }): number {
  const base = spec.y ?? 0;
  if (state.action === "carried") return base + 1.12;
  if (state.action === "lying") return base + 0.34;
  return base + state.y + 2.5;
}

/** Horizontal bodies (carried/lying) are drawn turned a quarter-turn with the head this far toward -x of the body origin. */
export const HORIZONTAL_HEAD_DX = -1.35;

/** World position of a character's face for close-up framing; horizontal bodies have it at one end, not above the origin. */
export function headPoint(spec: { y?: number }, state: { x: number; y: number; z: number; action?: string }): [number, number, number] {
  const horizontal = state.action === "carried" || state.action === "lying";
  return [
    state.x + (horizontal ? HORIZONTAL_HEAD_DX : 0),
    headHeight(spec, state),
    state.z + (state.action === "carried" ? 0.14 : 0),
  ];
}
