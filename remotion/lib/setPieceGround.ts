import type { SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { isSmallObjectShape } from "./smallObjects.ts";

const SUPPORT_SURFACE_NAME = /table|bench|desk|counter|shelf|altar|podium|pedestal|stand|cart|cot|stretcher/i;
const HANGING_OR_WALL_NAME = /lamp|chandelier|pendant|sign|banner|seal|clock|painting|frame|window|curtain/i;

type SurfaceSlab = {
  ownerIndex: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
};

/** Local Y bottom extent of a single setPiece part relative to its parent setPiece origin. */
export function partLocalMinY(part: SetPiecePartSpec): number {
  const [w, h, d] = part.size;
  const py = part.pos[1];
  const rx = part.rotX ?? 0;
  const rz = part.rotZ ?? 0;

  let below: number;
  if (isSmallObjectShape(part.shape) && Math.abs(rx) < 0.05 && Math.abs(rz) < 0.05) {
    // SmallObjects3D compound builders are bottom-grounded at y = 0..+h
    below = 0;
  } else if (part.shape === "dome" && Math.abs(rx) < 0.05 && Math.abs(rz) < 0.05) {
    // Three.js hemisphere (thetaLength = PI/2) sits from y = 0..+h
    below = 0;
  } else if (part.shape === "torus") {
    const rOuter = w + h;
    below = Math.abs(Math.cos(rx)) * rOuter + Math.abs(Math.sin(rx)) * h;
  } else if (part.shape === "capsule") {
    // CapsuleGeometry(w/2, max(0.01, h - w)) has total height max(h, w)
    const totalH = Math.max(h, w);
    below = 0.5 * (totalH * Math.abs(Math.cos(rx)) * Math.abs(Math.cos(rz)) + w * Math.abs(Math.sin(rz)) + d * Math.abs(Math.sin(rx)) * Math.abs(Math.cos(rz)));
  } else {
    const cx = Math.abs(Math.cos(rx));
    const sx = Math.abs(Math.sin(rx));
    const cz = Math.abs(Math.cos(rz));
    const sz = Math.abs(Math.sin(rz));
    below = 0.5 * (h * cx * cz + w * sz + d * sx * cz);
  }

  let minY = py - below;
  if (part.repeat && part.repeat.count > 1 && part.repeat.step[1] < 0) {
    minY += part.repeat.step[1] * (part.repeat.count - 1);
  }
  return minY;
}

/** Lowest local Y across all parts of a setPiece (relative to piece.pos[1]). */
export function setPieceLocalMinY(piece: SetPieceSpec): number {
  if (!piece.parts || piece.parts.length === 0) return 0;
  let minY = Infinity;
  for (const part of piece.parts) {
    const m = partLocalMinY(part);
    if (m < minY) minY = m;
  }
  return Number.isFinite(minY) ? minY : 0;
}

/**
 * Computes automatic Y lift (`>= 0`) for tabletop/shelf setPieces whose centered geometry
 * (such as `lathe` bottles/bowls or `cylinder` jars placed at `pos[1] ≈ tabletopY`) would
 * otherwise sink halfway through a supporting table, bench, desk, or shelf.
 */
export function computeTabletopSetPieceLifts(setPieces: readonly SetPieceSpec[]): number[] {
  const lifts = setPieces.map(() => 0);
  if (setPieces.length < 2) return lifts;

  // 1. Collect horizontal supporting slabs (tabletops, workbench tops, shelves).
  const slabs: SurfaceSlab[] = [];
  for (let i = 0; i < setPieces.length; i++) {
    const piece = setPieces[i]!;
    const sc = Math.max(0.001, piece.scale ?? 1);
    const [px, py, pz] = piece.pos;
    const isNamedSurface = SUPPORT_SURFACE_NAME.test(piece.name);

    for (const part of piece.parts) {
      if (part.shape !== "box" && part.shape !== "rounded-box") continue;
      if (Math.abs(part.rotX ?? 0) > 0.1 || Math.abs(part.rotZ ?? 0) > 0.1) continue;
      const [w, h, d] = part.size;
      const worldW = w * sc;
      const worldH = h * sc;
      const worldD = d * sc;
      const topY = py + (part.pos[1] + h * 0.5) * sc;
      // Wide flat horizontal surface (tabletop or lower shelf)
      if (worldW >= 0.45 && worldD >= 0.3 && worldH <= 0.28 && topY >= 0.2) {
        if (!isNamedSurface && topY < 0.45) continue;
        const cx = px + part.pos[0] * sc;
        const cz = pz + part.pos[2] * sc;
        slabs.push({
          ownerIndex: i,
          minX: cx - worldW * 0.5,
          maxX: cx + worldW * 0.5,
          minZ: cz - worldD * 0.5,
          maxZ: cz + worldD * 0.5,
          topY,
        });
      }
    }
  }

  if (slabs.length === 0) return lifts;

  // 2. For each elevated non-surface piece resting over a slab, lift if its world bottom dips below slab.topY.
  for (let i = 0; i < setPieces.length; i++) {
    const piece = setPieces[i]!;
    const [px, py, pz] = piece.pos;
    if (py < 0.15 || py > 1.85) continue;
    if (SUPPORT_SURFACE_NAME.test(piece.name) || HANGING_OR_WALL_NAME.test(piece.name)) continue;

    // Pick the closest supporting slab whose horizontal footprint contains (px, pz) and whose topY is near py.
    let bestSlab: SurfaceSlab | null = null;
    let bestDist = Infinity;
    for (const slab of slabs) {
      if (slab.ownerIndex === i) continue;
      if (px < slab.minX - 0.08 || px > slab.maxX + 0.08) continue;
      if (pz < slab.minZ - 0.08 || pz > slab.maxZ + 0.08) continue;
      const dist = Math.abs(py - slab.topY);
      if (py >= slab.topY - 0.15 && py <= slab.topY + 0.35 && dist < bestDist) {
        bestDist = dist;
        bestSlab = slab;
      }
    }

    if (!bestSlab) continue;
    const sc = Math.max(0.001, piece.scale ?? 1);
    const worldMinY = py + setPieceLocalMinY(piece) * sc;
    if (worldMinY < bestSlab.topY - 0.002) {
      lifts[i] = bestSlab.topY - worldMinY;
    }
  }

  return lifts;
}
