import type { ActorAction, ActorExpression, CharacterSpec } from "../../src/script/scriptJson.js";

export type Actor3dState = {
  x: number;
  y: number;
  z: number;
  moveMode: "stand" | "walk" | "sprint" | "hop";
  stridePhase: number;
  facing: "left" | "right" | "front";
  expression: ActorExpression;
  action: ActorAction;
};

const SLOT_X: Record<CharacterSpec["position"], number> = {
  left: -2.4,
  center: 0,
  right: 2.4,
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);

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

/** Pure deterministic evaluation of a 2D character's 3D world position, walk/hop cycle, and timed reactions. */
export function evaluateActor3d(
  spec: CharacterSpec,
  frame: number,
  durationFrames: number,
  fps: number,
): Actor3dState {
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
    // Implicit starting anchor at atPct=0 if the first waypoint starts later.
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

  let stridePhase = 0;
  if (moveMode === "walk") {
    stridePhase = tSec * 7.5;
    y = Math.abs(Math.sin(stridePhase)) * 0.14;
  } else if (moveMode === "sprint") {
    stridePhase = tSec * 12.5;
    y = Math.abs(Math.sin(stridePhase)) * 0.24;
  } else if (moveMode === "hop") {
    stridePhase = tSec * 8.0;
    y = Math.abs(Math.sin(stridePhase)) * 0.55;
  }

  let expression: ActorExpression = spec.expression;
  let action: ActorAction = spec.action;
  if (spec.reactions && spec.reactions.length > 0) {
    const sortedReactions = [...spec.reactions].sort((a, b) => a.atPct - b.atPct);
    for (const r of sortedReactions) {
      if (pct >= r.atPct) {
        if (r.expression) expression = r.expression;
        if (r.action) action = r.action;
      }
    }
  }

  return { x, y, z, moveMode, stridePhase, facing, expression, action };
}
