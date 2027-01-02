/**
 * Pure-TS 3D flag collision detection and deterministic render-time auto-clearance.
 *
 * Prevents `"type": "flag"` props (both flagpole and waving cloth) from clipping into:
 * - other `flag` props,
 * - ship masts, rigging, and billowing sails (or modern ship superstructures),
 * - tall solid props and `setPieces`, and
 * - characters.
 *
 * Shared by `src/script/checks.ts` (pre-render validation) and `remotion/lib/stageCast.ts`
 * (deterministic render-time auto-nudge).
 */

import type { CharacterSpec, Prop3dSpec, Scene3dSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { PROP_FOOTPRINT } from "./obstacles3d.ts";
import { isHistoricShipEra } from "./vehicleScale.ts";
import { deckHeightAt, type WorldZones } from "./worldPlacement.ts";

export interface FlagSpan3D {
  idx: number;
  /** Pole base XZ. */
  px: number;
  pz: number;
  /** Cloth start/end XZ (along +X rotated by rotY). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Pole vertical span. */
  poleYMin: number;
  poleYMax: number;
  /** Cloth vertical span. */
  yMin: number;
  yMax: number;
  /** Wave amplitude lateral clearance. */
  wave: number;
  /** Cloth width. */
  w: number;
}

export interface FlagObstacleBox {
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface FlagCollisionIssue {
  flagIdx: number;
  obstacleLabel: string;
}

/** Computes the 3D pole and cloth span for a `"type": "flag"` prop. */
export function computeFlagSpan(p: Pick<Prop3dSpec, "x" | "y" | "z" | "rotY" | "scale" | "flagSpec">, idx: number): FlagSpan3D {
  const sc = p.scale ?? 1;
  const isNobori = p.flagSpec?.layout === "nobori-vertical";
  const w = (isNobori ? 0.72 : 1.75) * sc;
  const h = (isNobori ? 1.95 : 1.1) * sc;
  const baseY = p.y ?? 0;
  const yMid = baseY + (isNobori ? 3.28 : 3.75) * sc;
  const rotY = p.rotY ?? 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const x0 = p.x + 0.04 * sc * cos;
  const z0 = p.z - 0.04 * sc * sin;
  const x1 = p.x + (0.04 * sc + w) * cos;
  const z1 = p.z - (0.04 * sc + w) * sin;
  const wave = (isNobori ? 0.08 : 0.14) * sc;
  return {
    idx,
    px: p.x,
    pz: p.z,
    x0,
    z0,
    x1,
    z1,
    poleYMin: baseY,
    poleYMax: baseY + 4.4 * sc,
    yMin: yMid - h / 2,
    yMax: yMid + h / 2,
    wave,
    w,
  };
}

function rotXZ(x: number, z: number, rotY: number): [number, number] {
  if (!rotY) return [x, z];
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [x * c + z * s, -x * s + z * c];
}

function addRotatedBox(
  out: FlagObstacleBox[],
  label: string,
  originX: number,
  originY: number,
  originZ: number,
  rotY: number,
  localX: number,
  localY: number,
  localZ: number,
  sizeX: number,
  sizeY: number,
  sizeZ: number,
  scale = 1,
): void {
  const [wx, wz] = rotXZ(localX * scale, localZ * scale, rotY);
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const halfX = ((sizeX * c + sizeZ * s) * scale) * 0.5;
  const halfZ = ((sizeX * s + sizeZ * c) * scale) * 0.5;
  const halfY = (sizeY * scale) * 0.5;
  const cx = originX + wx;
  const cy = originY + localY * scale;
  const cz = originZ + wz;
  out.push({
    label,
    minX: cx - halfX,
    maxX: cx + halfX,
    minY: cy - halfY,
    maxY: cy + halfY,
    minZ: cz - halfZ,
    maxZ: cz + halfZ,
  });
}

/** Collects 3D boxes representing ship sails/masts, tall props, tall setPieces, and characters that flags must not clip. */
export function collectFlagObstacles(
  props: readonly Prop3dSpec[] | undefined,
  setPieces: readonly SetPieceSpec[] | undefined,
  characters: readonly Pick<CharacterSpec, "id" | "role" | "x" | "y" | "z">[] | undefined,
  era?: Scene3dSpec["era"],
): FlagObstacleBox[] {
  const out: FlagObstacleBox[] = [];
  const historic = isHistoricShipEra(era);

  for (let i = 0; i < (props?.length ?? 0); i++) {
    const p = props![i]!;
    if (p.type === "flag") continue;
    const sc = p.scale ?? 1;
    const rot = p.rotY ?? 0;
    const py = p.y ?? 0;

    if (p.type === "ship" && historic) {
      // Historic galleon/carrack masts + billowing sails (matches remotion/three/Watercraft3D.tsx)
      addRotatedBox(out, `ship#${i} mainmast/mainsail`, p.x, py, p.z, rot, -2.0, 7.6, 0, 3.6, 6.2, 5.8, sc);
      addRotatedBox(out, `ship#${i} foremast/foresail`, p.x, py, p.z, rot, 4.7, 6.5, 0, 2.8, 5.6, 4.4, sc);
      addRotatedBox(out, `ship#${i} mizzenmast/sail`, p.x, py, p.z, rot, -5.6, 6.4, 0, 3.2, 4.6, 2.2, sc);
      continue;
    }
    if (p.type === "ship" && !historic) {
      addRotatedBox(out, `ship#${i} superstructure`, p.x, py, p.z, rot, -5.4, 5.2, 0, 4.6, 5.4, 5.4, sc);
      addRotatedBox(out, `ship#${i} crane`, p.x, py, p.z, rot, 2.5, 4.8, 0, 3.6, 4.6, 1.2, sc);
      continue;
    }
    if (p.type === "warship") {
      addRotatedBox(out, `warship#${i} bridge`, p.x, py, p.z, rot, -0.8, 4.6, 0, 6.2, 5.2, 3.2, sc);
      continue;
    }
    if (p.type === "wooden-skiff" || p.type === "fishing-boat") continue;

    const fp = PROP_FOOTPRINT[p.type];
    if (!fp) continue;
    const [w, h, d] = fp;
    if (h * sc < 1.2) continue;
    addRotatedBox(out, `prop "${p.type}"`, p.x, py, p.z, rot, 0, h * 0.5, 0, w, h, d, sc);
  }

  for (const sp of setPieces ?? []) {
    const sc = sp.scale ?? 1;
    const rot = sp.rotY ?? 0;
    const [bx, by, bz] = sp.pos;
    for (const part of sp.parts ?? []) {
      if (part.material === "water" || part.shape === "boat-hull") continue;
      const [w, h, d] = part.size;
      const topY = by + (part.pos[1] + h * 0.5) * sc;
      if (topY < 1.4 || Math.max(w, h, d) * sc < 0.25) continue;
      addRotatedBox(out, `setPiece "${sp.name}"`, bx, by, bz, rot, part.pos[0], part.pos[1], part.pos[2], w, h, d, sc);
    }
  }

  for (const ch of characters ?? []) {
    if (ch.x === undefined || ch.z === undefined) continue;
    const cy = ch.y ?? 0;
    out.push({
      label: `character "${ch.id ?? ch.role}"`,
      minX: ch.x - 0.55,
      maxX: ch.x + 0.55,
      minY: cy,
      maxY: cy + 2.05,
      minZ: ch.z - 0.55,
      maxZ: ch.z + 0.55,
    });
  }

  return out;
}

/** True when a flag's cloth or pole intersects a 3D obstacle box. */
export function flagIntersectsBox(span: FlagSpan3D, box: FlagObstacleBox): boolean {
  const pad = span.wave + 0.08;
  // 1. Cloth segment vs inflated box
  if (!(span.yMax < box.minY || span.yMin > box.maxY)) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = span.x0 + (span.x1 - span.x0) * t;
      const z = span.z0 + (span.z1 - span.z0) * t;
      if (x >= box.minX - pad && x <= box.maxX + pad && z >= box.minZ - pad && z <= box.maxZ + pad) {
        return true;
      }
    }
  }
  // 2. Flagpole cylinder vs box
  if (!(span.poleYMax < box.minY || span.poleYMin > box.maxY)) {
    const polePad = 0.14;
    if (
      span.px >= box.minX - polePad &&
      span.px <= box.maxX + polePad &&
      span.pz >= box.minZ - polePad &&
      span.pz <= box.maxZ + polePad
    ) {
      return true;
    }
  }
  return false;
}

/** Finds all flag collisions against ship sails/masts, tall props/setPieces, and characters. */
export function findFlagCollisions(
  props: readonly Prop3dSpec[] | undefined,
  setPieces: readonly SetPieceSpec[] | undefined,
  characters: readonly Pick<CharacterSpec, "id" | "role" | "x" | "y" | "z">[] | undefined,
  era?: Scene3dSpec["era"],
): FlagCollisionIssue[] {
  if (!props?.length) return [];
  const flags = props.map((p, idx) => ({ p, idx })).filter(f => f.p.type === "flag");
  if (!flags.length) return [];
  const obstacles = collectFlagObstacles(props, setPieces, characters, era);
  const issues: FlagCollisionIssue[] = [];
  for (const { p, idx } of flags) {
    const span = computeFlagSpan(p, idx);
    for (const ob of obstacles) {
      if (flagIntersectsBox(span, ob)) {
        issues.push({ flagIdx: idx, obstacleLabel: ob.label });
        break;
      }
    }
  }
  return issues;
}

/**
 * Deterministic render-time flag clearance: nudges any `"type": "flag"` prop that clips a ship sail/mast,
 * tall solid prop/setPiece, or character to the nearest collision-free position (keeping deck flags on deck).
 */
export function resolveFlagCollisions(
  props: readonly Prop3dSpec[],
  setPieces: readonly SetPieceSpec[] | undefined,
  characters: readonly Pick<CharacterSpec, "id" | "role" | "x" | "y" | "z">[] | undefined,
  zones: WorldZones,
  era?: Scene3dSpec["era"],
): Prop3dSpec[] {
  if (!props.some(p => p.type === "flag")) return props as Prop3dSpec[];
  const obstacles = collectFlagObstacles(props, setPieces, characters, era);
  if (!obstacles.length) return props as Prop3dSpec[];

  let changed = false;
  const resolved = props.map((p, idx) => {
    if (p.type !== "flag") return p;
    const origSpan = computeFlagSpan(p, idx);
    const hasHit = (cand: Prop3dSpec) => {
      const sp = computeFlagSpan(cand, idx);
      return obstacles.some(ob => flagIntersectsBox(sp, ob));
    };
    if (!hasHit(p)) return p;

    const startedOnDeck = deckHeightAt(zones, p.x, p.z) > 0;
    // First try rotating the cloth away from the obstacle without moving the pole
    for (const rotDelta of [Math.PI, Math.PI * 0.5, -Math.PI * 0.5]) {
      const cand: Prop3dSpec = { ...p, rotY: (p.rotY ?? 0) + rotDelta };
      if (!hasHit(cand)) {
        changed = true;
        return cand;
      }
    }
    // Otherwise search deterministic expanding rings of candidate XZ offsets
    const rings = [1.2, 2.2, 3.4, 4.8, 6.4];
    const dirs = 12;
    for (const r of rings) {
      for (let d = 0; d < dirs; d++) {
        const ang = (d / dirs) * Math.PI * 2;
        const nx = +(p.x + Math.cos(ang) * r).toFixed(2);
        const nz = +(p.z + Math.sin(ang) * r).toFixed(2);
        const deckY = deckHeightAt(zones, nx, nz);
        if (startedOnDeck && deckY <= 0) continue;
        if (!startedOnDeck && zones.isPointInWater(nx, nz) && deckY <= 0) continue;
        const ny = deckY > 0 ? deckY : p.y;
        const cand: Prop3dSpec = { ...p, x: nx, z: nz, ...(ny !== undefined ? { y: ny } : {}) };
        if (!hasHit(cand)) {
          changed = true;
          return cand;
        }
      }
    }
    return p;
  });

  return changed ? resolved : (props as Prop3dSpec[]);
}
