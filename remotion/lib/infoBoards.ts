import type { InfoBoardSpec, SetPieceSpec } from "../../src/script/scriptJson.js";

/** Canvas aspect (w/h) and world size [w, h] of each variant's face at scale 1. */
export const INFO_BOARD_FACE: Record<InfoBoardSpec["variant"], { aspect: number; size: [number, number] }> = {
  board: { aspect: 1.6, size: [2.4, 1.5] },
  screen: { aspect: 1.78, size: [2.2, 1.24] },
  billboard: { aspect: 2.4, size: [4.8, 2.0] },
  tag: { aspect: 0.62, size: [0.5, 0.8] },
  gauge: { aspect: 1, size: [1.3, 1.3] },
};

/** 0..1 reveal of a board's text at scene progress `pct` (instant when no time is set). */
export function infoBoardReveal(spec: Pick<InfoBoardSpec, "atPct">, pct: number, durationFrames: number, fps: number): number {
  if (spec.atPct === undefined) return 1;
  const secs = ((pct - spec.atPct) * Math.max(1, durationFrames - 1)) / Math.max(1, fps);
  return Math.max(0, Math.min(1, secs / 0.25));
}

/** Vertical lift added to a board's authored Y by its stand/posts. */
export function infoBoardLift(spec: Pick<InfoBoardSpec, "variant" | "pos">): number {
  return spec.variant === "billboard" ? 2.2 : spec.variant === "board" && spec.pos[1] < 0.5 ? 0.9 : 0;
}

type Aabb3 = { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number };

function setPieceAabbs(setPieces: readonly SetPieceSpec[]): Aabb3[] {
  const boxes: Aabb3[] = [];
  for (const sp of setPieces) {
    const spScale = sp.scale ?? 1;
    const spYaw = sp.rotY ?? 0;
    const cosY = Math.cos(spYaw);
    const sinY = Math.sin(spYaw);
    for (const part of sp.parts) {
      if (part.shape === "tube") continue;
      const [sx, sy, sz] = part.size;
      if (sy * spScale < 0.15) continue;
      const [lx, ly, lz] = part.pos ?? [0, 0, 0];
      const count = part.repeat?.count ?? 1;
      const [rx, ry, rz] = part.repeat?.step ?? [0, 0, 0];
      const mirrors = part.mirrorX ? [1, -1] : [1];
      for (let i = 0; i < count; i++) {
        for (const m of mirrors) {
          const px = (lx + rx * i) * m * spScale;
          const py = (ly + ry * i) * spScale;
          const pz = (lz + rz * i) * spScale;
          const wx = sp.pos[0] + px * cosY + pz * sinY;
          const wy = sp.pos[1] + py;
          const wz = sp.pos[2] - px * sinY + pz * cosY;
          const halfX = (Math.abs(sx * cosY) + Math.abs(sz * sinY)) * 0.5 * spScale;
          const halfZ = (Math.abs(sx * sinY) + Math.abs(sz * cosY)) * 0.5 * spScale;
          const halfY = sy * 0.5 * spScale;
          boxes.push({
            minX: wx - halfX,
            maxX: wx + halfX,
            minY: wy - halfY,
            maxY: wy + halfY,
            minZ: wz - halfZ,
            maxZ: wz + halfZ,
          });
        }
      }
    }
  }
  return boxes;
}

/**
 * Resolves a collision-free world position `[x, y, z]` for an in-world InfoBoard:
 * 1. Lifts non-`tag` boards above head height (`y >= 2.55`) whenever a character stands in front of
 *    or directly underneath the board so faces/bodies never obscure the text.
 * 2. Pushes the board horizontally out of any intersecting solid `setPiece` (walls/buildings/props)
 *    along the smallest actual exit displacement.
 */
export function resolveInfoBoardPos(
  spec: InfoBoardSpec,
  setPieces?: readonly SetPieceSpec[],
  characterFootprints?: readonly (readonly [number, number])[],
): [number, number, number] {
  const [faceW, faceH] = INFO_BOARD_FACE[spec.variant].size;
  const s = spec.scale ?? 1;
  const yaw = spec.rotY ?? 0;
  const w = (faceW + 0.12) * s;
  const h = (faceH + 0.12) * s;
  const d = 0.08 * s;
  const halfX = (Math.abs(w * Math.cos(yaw)) + Math.abs(d * Math.sin(yaw))) * 0.5;
  const halfZ = (Math.abs(w * Math.sin(yaw)) + Math.abs(d * Math.cos(yaw))) * 0.5;
  const lift = infoBoardLift(spec);

  let x = spec.pos[0];
  let y = spec.pos[1];
  let z = spec.pos[2];

  // 1. Lift above nearby / foreground characters' heads (skip hanging price tags)
  if (spec.variant !== "tag" && characterFootprints && characterFootprints.length > 0) {
    const minClearBottomY = 2.55;
    if (y + lift < minClearBottomY) {
      const blockedByChar = characterFootprints.some(([cx, cz]) => {
        const horizOverlap = Math.abs(cx - x) < halfX + 0.55;
        const inFrontOrUnder = cz >= z - 0.8 && cz <= z + 2.8;
        return horizOverlap && inFrontOrUnder;
      });
      if (blockedByChar) {
        y = Math.max(y, minClearBottomY - lift);
      }
    }
  }

  // 2. Push out of any intersecting solid setPiece (up to 3 relaxation passes)
  if (setPieces && setPieces.length > 0) {
    const boxes = setPieceAabbs(setPieces);
    const pad = 0.15;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      const bMinY = y + lift;
      const bMaxY = bMinY + h;
      for (const box of boxes) {
        const bMinX = x - halfX;
        const bMaxX = x + halfX;
        const bMinZ = z - halfZ;
        const bMaxZ = z + halfZ;
        const ox = Math.min(bMaxX, box.maxX) - Math.max(bMinX, box.minX);
        const oy = Math.min(bMaxY, box.maxY) - Math.max(bMinY, box.minY);
        const oz = Math.min(bMaxZ, box.maxZ) - Math.max(bMinZ, box.minZ);
        if (ox > 0 && oy > 0 && oz > 0) {
          const exitRight = box.maxX - bMinX;
          const exitLeft = bMaxX - box.minX;
          const exitFront = box.maxZ - bMinZ;
          const exitBack = bMaxZ - box.minZ;
          const minExit = Math.min(exitRight, exitLeft, exitFront, exitBack);
          if (minExit === exitRight) x += exitRight + pad;
          else if (minExit === exitLeft) x -= exitLeft + pad;
          else if (minExit === exitFront) z += exitFront + pad;
          else z -= exitBack + pad;
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  return [x, y, z];
}
