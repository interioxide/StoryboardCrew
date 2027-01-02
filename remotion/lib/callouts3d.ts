import * as THREE from "three";
import type { Callout3dSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { setPiecePrimaryOffset, type Camera3dPose } from "./camera3d.ts";

export interface ProjectedCallout {
  index: number;
  label: string;
  sublabel?: string;
  color: string;
  /** Exact projected 3D anchor in screen pixels. */
  anchorX: number;
  anchorY: number;
  /** Elbow knee point in screen pixels. */
  kneeX: number;
  kneeY: number;
  /** Label pill box anchor edge (left edge if side === "right", right edge if side === "left"). */
  boxX: number;
  boxY: number;
  side: "left" | "right";
  /** Entrance progress 0..1 (0 = hidden, 1 = fully landed). */
  progress: number;
}

/** Project a 3D world point through a Camera3dPose into 2D screen pixels; returns null if behind camera. */
export function projectWorldPoint(
  point: readonly [number, number, number],
  pose: Camera3dPose,
  width: number,
  height: number,
): { x: number; y: number } | null {
  const cam = new THREE.PerspectiveCamera(pose.fov, width / Math.max(1, height), 0.1, 200);
  cam.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  cam.up.set(pose.up[0], pose.up[1], pose.up[2]);
  cam.lookAt(pose.lookAt[0], pose.lookAt[1], pose.lookAt[2]);
  if (pose.roll !== 0) cam.rotateZ(pose.roll);
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();

  const v = new THREE.Vector3(point[0], point[1], point[2]).project(cam);
  // NDC z > 1 means behind the far plane / camera
  if (v.z > 1 || v.z < -1) return null;
  const x = (v.x * 0.5 + 0.5) * width;
  const y = (-v.y * 0.5 + 0.5) * height;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/**
 * Projects and lays out up to 4 world-space callouts into non-overlapping, safe-zone-clamped
 * elbow pointer lines and pill badges.
 */
export function layoutCallouts3d(
  callouts: readonly Callout3dSpec[],
  pose: Camera3dPose,
  width: number,
  height: number,
  scenePct: number,
  setPieces?: Scene3dSpec["setPieces"],
  tSec = 0,
  worldPct = scenePct,
): ProjectedCallout[] {
  if (!callouts.length) return [];
  const isPortrait = height > width;
  const safeTop = height * (isPortrait ? 0.14 : 0.11);
  // Stay well above the caption band (~72% in 9:16, ~80% in 16:9)
  const safeBottom = height * (isPortrait ? 0.68 : 0.78);
  const sideMargin = width * (isPortrait ? 0.05 : 0.04);
  const minGapY = isPortrait ? 104 : 82;
  const elbowDx = width * (isPortrait ? 0.09 : 0.07);
  const elbowDy = height * 0.04;

  const raw: ProjectedCallout[] = [];
  for (let i = 0; i < callouts.length; i++) {
    const c = callouts[i]!;
    const startPct = c.atPct ?? 0;
    const enterP = Math.max(0, Math.min(1, (scenePct - startPct) / 0.08));
    let exitP = 1;
    if (c.durationPct !== undefined) {
      const endPct = startPct + c.durationPct;
      if (scenePct >= endPct) continue;
      exitP = Math.max(0, Math.min(1, (endPct - scenePct) / 0.07));
    }
    const progress = Math.min(enterP, exitP);
    if (progress <= 0.001) continue;

    const [ox, oy, oz] = c.attachToSetPiece
      ? setPiecePrimaryOffset(setPieces, c.attachToSetPiece, tSec, worldPct)
      : [0, 0, 0];
    const liveTarget: [number, number, number] = [c.target[0] + ox, c.target[1] + oy, c.target[2] + oz];
    const pt = projectWorldPoint(liveTarget, pose, width, height);
    if (!pt) continue;
    // Skip anchors way outside the frame
    if (pt.x < -width * 0.15 || pt.x > width * 1.15 || pt.y < -height * 0.15 || pt.y > height * 1.15) continue;

    const side: "left" | "right" =
      c.side === "left" || c.side === "right"
        ? c.side
        : pt.x >= width * 0.5
          ? "right"
          : "left";

    const dir = side === "right" ? 1 : -1;
    const rawBoxY = Math.max(safeTop, Math.min(safeBottom, pt.y - elbowDy));
    const kneeX = Math.max(sideMargin + 16, Math.min(width - sideMargin - 16, pt.x + dir * elbowDx));
    const boxX = Math.max(sideMargin, Math.min(width - sideMargin, kneeX + dir * (width * 0.04)));

    raw.push({
      index: i,
      label: c.label,
      sublabel: c.sublabel,
      color: c.color ?? "#38BDF8",
      anchorX: pt.x,
      anchorY: pt.y,
      kneeX,
      kneeY: rawBoxY,
      boxX,
      boxY: rawBoxY,
      side,
      progress,
    });
  }

  // De-overlap vertical positions per side so two callouts on the same side never collide
  for (const side of ["left", "right"] as const) {
    const group = raw.filter(r => r.side === side).sort((a, b) => a.boxY - b.boxY);
    for (let i = 1; i < group.length; i++) {
      const prev = group[i - 1]!;
      const curr = group[i]!;
      if (curr.boxY - prev.boxY < minGapY) {
        curr.boxY = Math.min(safeBottom, prev.boxY + minGapY);
        curr.kneeY = curr.boxY;
      }
    }
  }

  return raw;
}
