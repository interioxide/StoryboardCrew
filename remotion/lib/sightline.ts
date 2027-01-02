import type { DressingItemSpec, Prop3dSpec, Scene3dSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { DRESSING_FOOTPRINT } from "./dressing.ts";
import { PROP_FOOTPRINT } from "./obstacles3d.ts";

export type Vec3 = readonly [number, number, number];

export interface Aabb3D {
  min: Vec3;
  max: Vec3;
}

export interface CharacterSightline {
  charId: string;
  camPos: Vec3;
  target: Vec3;
}

const NON_OCCLUDING_SURFACE_PROPS = new Set<string>(["desk"]);
const NON_OCCLUDING_DRESSING = new Set<string>([
  "desk",
  "counter",
  "nightstand",
  "rug",
  "chair",
  "armchair",
  "bench",
  "sofa",
  "stool",
  "couch",
]);

/**
 * 3D slab ray-AABB intersection for the segment `origin -> target`.
 * Returns true when the segment hits `[min, max]` strictly between `minT` and `maxT`.
 */
export function rayHitsAabb(
  origin: Vec3,
  target: Vec3,
  min: Vec3,
  max: Vec3,
  minT = 0.03,
  maxT = 0.98,
): boolean {
  let tMin = minT;
  let tMax = maxT;
  for (let axis = 0; axis < 3; axis++) {
    const o = origin[axis]!;
    const dir = target[axis]! - o;
    const lo = min[axis]!;
    const hi = max[axis]!;
    if (Math.abs(dir) < 1e-6) {
      if (o < lo || o > hi) return false;
    } else {
      let t1 = (lo - o) / dir;
      let t2 = (hi - o) / dir;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return tMax >= tMin;
}

/** World-space AABB for a solid built-in 3D prop (with `PROP_FOOTPRINT`). */
export function propAabb(prop: Pick<Prop3dSpec, "type" | "x" | "y" | "z" | "rotY" | "scale">): Aabb3D | undefined {
  // Never hide walkable/boardable watercraft that characters stand on or sit inside.
  if (prop.type === "ship" || prop.type === "warship" || prop.type === "turtle-ship" || prop.type === "panokseon" || prop.type === "atakebune" || prop.type === "fishing-boat" || prop.type === "wooden-skiff") return undefined;
  const fp = PROP_FOOTPRINT[prop.type];
  if (!fp) return undefined;
  const sc = prop.scale ?? 1;
  const [w, h, d] = fp;
  const rotY = prop.rotY ?? 0;
  const localOffX = prop.type === "jeepney" ? 0.25 * sc : 0;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const cx = prop.x + localOffX * c;
  const cz = prop.z - localOffX * s;
  const hx = (Math.abs(w * c) + Math.abs(d * s)) * (sc / 2);
  const hz = (Math.abs(w * s) + Math.abs(d * c)) * (sc / 2);
  const baseY = prop.y ?? 0;
  return {
    min: [cx - hx, baseY, cz - hz],
    max: [cx + hx, baseY + h * sc, cz + hz],
  };
}

/** World-space AABB for a dressing item. */
export function dressingAabb(item: Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">): Aabb3D | undefined {
  const fp = DRESSING_FOOTPRINT[item.kind];
  if (!fp) return undefined;
  const sc = item.scale ?? 1;
  const [w, h, d] = fp;
  if (h * sc < 0.15) return undefined;
  const rotY = item.rotY ?? 0;
  const c = Math.abs(Math.cos(rotY));
  const s = Math.abs(Math.sin(rotY));
  const hx = (w * c + d * s) * (sc / 2);
  const hz = (w * s + d * c) * (sc / 2);
  const baseY = item.pos[1];
  return {
    min: [item.pos[0] - hx, baseY, item.pos[2] - hz],
    max: [item.pos[0] + hx, baseY + h * sc, item.pos[2] + hz],
  };
}

/** World-space AABBs for solid parts of a composable `setPiece`. */
export function setPiecePartAabbs(piece: SetPieceSpec): Aabb3D[] {
  const out: Aabb3D[] = [];
  const sc = Math.max(0.01, piece.scale ?? 1);
  const pieceRotY = piece.rotY ?? 0;
  const [bx, by, bz] = piece.pos;

  for (const part of piece.parts) {
    if (part.material === "water" || part.material === "glass") continue;
    const [w, h, d] = part.size;
    if (h * sc < 0.15) continue;
    const sides = part.mirrorX ? [1, -1] : [1];
    const count = part.repeat?.count ?? 1;
    const [sx, sy, sz] = part.repeat?.step ?? [0, 0, 0];
    const stepRotY = part.repeat?.stepRotY ?? 0;

    for (const side of sides) {
      for (let ri = 0; ri < count; ri++) {
        const lx = side * (part.pos[0] + ri * sx) * sc;
        const ly = (part.pos[1] + ri * sy) * sc;
        const lz = (part.pos[2] + ri * sz) * sc;
        const cp = Math.cos(pieceRotY);
        const sp = Math.sin(pieceRotY);
        const cx = bx + lx * cp + lz * sp;
        const cy = by + ly;
        const cz = bz - lx * sp + lz * cp;
        const totalRotY = pieceRotY + side * ((part.rotY ?? 0) + ri * stepRotY);
        const ct = Math.abs(Math.cos(totalRotY));
        const st = Math.abs(Math.sin(totalRotY));
        const hx = (w * ct + d * st) * (sc / 2);
        const hy = (h * sc) / 2;
        const hz = (w * st + d * ct) * (sc / 2);
        out.push({
          min: [cx - hx, cy - hy, cz - hz],
          max: [cx + hx, cy + hy, cz + hz],
        });
      }
    }
  }
  return out;
}

/**
 * Indices of props that block any camera-to-character upper-body sightline.
 * Skips surface/desk props and low objects (`maxY < 1.15`).
 */
export function hiddenOccludingPropIndices(
  props: readonly Pick<Prop3dSpec, "type" | "x" | "y" | "z" | "rotY" | "scale">[],
  sightlines: readonly CharacterSightline[],
): Set<number> {
  const hidden = new Set<number>();
  if (!props.length || !sightlines.length) return hidden;
  props.forEach((prop, i) => {
    if (NON_OCCLUDING_SURFACE_PROPS.has(prop.type)) return;
    const box = propAabb(prop);
    if (!box || box.max[1] < 1.15) return;
    if (sightlines.some(s => rayHitsAabb(s.camPos, s.target, box.min, box.max))) {
      hidden.add(i);
    }
  });
  return hidden;
}

/**
 * Indices of dressing items that block any camera-to-character upper-body sightline.
 * Skips floor/tabletop surfaces and `focusDressing`.
 */
export function hiddenOccludingDressingIndices(
  items: readonly Pick<DressingItemSpec, "kind" | "pos" | "rotY" | "scale">[],
  sightlines: readonly CharacterSightline[],
  focusDressing?: number,
): Set<number> {
  const hidden = new Set<number>();
  if (!items.length || !sightlines.length) return hidden;
  items.forEach((item, i) => {
    if (i === focusDressing || NON_OCCLUDING_DRESSING.has(item.kind)) return;
    const box = dressingAabb(item);
    if (!box || box.max[1] < 1.15) return;
    if (sightlines.some(s => rayHitsAabb(s.camPos, s.target, box.min, box.max))) {
      hidden.add(i);
    }
  });
  return hidden;
}

export interface CharacterSightlineBlocker {
  charId: string;
  blocker: string;
}

/**
 * Finds props, dressing items, or tall setPieces that block the camera sightline
 * to any character's upper body (`y = 1.25`) in a `Scene3dSpec`.
 */
export function findCharacterSightlineBlockers(
  scene3d: Pick<Scene3dSpec, "props" | "dressing" | "setPieces">,
  sightlines: readonly CharacterSightline[],
  focusSetPiece?: string,
  focusDressing?: number,
): CharacterSightlineBlocker[] {
  const out: CharacterSightlineBlocker[] = [];
  if (!sightlines.length) return out;
  const seen = new Set<string>();

  (scene3d.props ?? []).forEach((prop, i) => {
    if (NON_OCCLUDING_SURFACE_PROPS.has(prop.type)) return;
    const box = propAabb(prop);
    if (!box || box.max[1] < 1.15) return;
    for (const s of sightlines) {
      if (rayHitsAabb(s.camPos, s.target, box.min, box.max)) {
        const key = `prop:${i}:${s.charId}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ charId: s.charId, blocker: `prop ${i} "${prop.type}"` });
        }
      }
    }
  });

  (scene3d.dressing ?? []).forEach((item, i) => {
    if (i === focusDressing || NON_OCCLUDING_DRESSING.has(item.kind)) return;
    const box = dressingAabb(item);
    if (!box || box.max[1] < 1.15) return;
    for (const s of sightlines) {
      if (rayHitsAabb(s.camPos, s.target, box.min, box.max)) {
        const key = `dressing:${i}:${s.charId}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ charId: s.charId, blocker: `dressing ${i} "${item.kind}"` });
        }
      }
    }
  });

  for (const piece of scene3d.setPieces ?? []) {
    if (piece.name === focusSetPiece || piece.revealAtPct !== undefined) continue;
    const boxes = setPiecePartAabbs(piece);
    for (const box of boxes) {
      if (box.max[1] < 1.15) continue;
      for (const s of sightlines) {
        if (rayHitsAabb(s.camPos, s.target, box.min, box.max)) {
          const key = `setPiece:${piece.name}:${s.charId}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ charId: s.charId, blocker: `setPiece "${piece.name}"` });
          }
        }
      }
    }
  }

  return out;
}

function pointInAabb(pt: readonly [number, number, number], min: readonly [number, number, number], max: readonly [number, number, number]): boolean {
  return pt[0] >= min[0] && pt[0] <= max[0] && pt[1] >= min[1] && pt[1] <= max[1] && pt[2] >= min[2] && pt[2] <= max[2];
}

/**
 * Returns non-focused `setPiece` and `prop` labels that intersect a showcase camera sightline
 * (`[camPos, target]`) or enclose `camPos` (e.g. a `prop-ecu` camera sitting inside a table in front of a chair).
 */
export function findFocusSightlineBlockers(
  scene3d: Partial<Pick<Scene3dSpec, "props" | "setPieces">>,
  sightlines: readonly { pos: readonly [number, number, number]; target: readonly [number, number, number] }[],
  focusSetPiece?: string,
  focusDressing?: number,
): string[] {
  if (!sightlines.length || (!focusSetPiece && focusDressing === undefined)) return [];
  const out: string[] = [];
  const seen = new Set<string>();

  (scene3d.props ?? []).forEach((prop, i) => {
    if (NON_OCCLUDING_SURFACE_PROPS.has(prop.type)) return;
    const box = propAabb(prop);
    if (!box) return;
    for (const s of sightlines) {
      if (pointInAabb(s.pos, box.min, box.max) || rayHitsAabb(s.pos, s.target, box.min, box.max)) {
        const label = `prop ${i} "${prop.type}"`;
        if (!seen.has(label)) {
          seen.add(label);
          out.push(label);
        }
      }
    }
  });

  for (const piece of scene3d.setPieces ?? []) {
    if (piece.name === focusSetPiece || piece.revealAtPct !== undefined) continue;
    for (const box of setPiecePartAabbs(piece)) {
      for (const s of sightlines) {
        if (pointInAabb(s.pos, box.min, box.max) || rayHitsAabb(s.pos, s.target, box.min, box.max)) {
          const label = `setPiece "${piece.name}"`;
          if (!seen.has(label)) {
            seen.add(label);
            out.push(label);
          }
        }
      }
    }
  }

  return out;
}

export interface CharacterBodyVolume {
  charId: string;
  pos: Vec3;
  seated?: boolean;
  lying?: boolean;
  heightScale?: number;
}

/** World-space 3D bounding box for a character's standing, seated, or lying body. */
export function characterAabb(v: CharacterBodyVolume): Aabb3D {
  const h = Math.max(0.5, v.heightScale ?? 1);
  const [x, y, z] = v.pos;
  if (v.lying) {
    return {
      min: [x - 0.55, y, z - 0.3],
      max: [x + 0.55, y + 0.65 * h, z + 0.3],
    };
  }
  const topY = y + (v.seated ? 2.15 : 2.5) * h;
  return {
    min: [x - 0.34, y + 0.1, z - 0.26],
    max: [x + 0.34, topY, z + 0.26],
  };
}

/** Returns IDs of other characters whose body blocks the camera sightline to `targetFace`. */
export function findCharacterToCharacterBlockers(
  camPos: Vec3,
  targetCharId: string,
  targetFace: Vec3,
  characters: readonly CharacterBodyVolume[],
): string[] {
  const out: string[] = [];
  for (const ch of characters) {
    if (ch.charId === targetCharId) continue;
    const box = characterAabb(ch);
    if (rayHitsAabb(camPos, targetFace, box.min, box.max, 0.02, 0.96)) {
      out.push(ch.charId);
    }
  }
  return out;
}

/** Returns IDs of characters whose body sits within `minClearance` horizontal units and matching height of `camPos`. */
export function findLensCharacterCollisions(
  camPos: Vec3,
  characters: readonly CharacterBodyVolume[],
  minClearance = 1.15,
): string[] {
  const out: string[] = [];
  for (const ch of characters) {
    const distXZ = Math.hypot(camPos[0] - ch.pos[0], camPos[2] - ch.pos[2]);
    if (distXZ >= minClearance) continue;
    const box = characterAabb(ch);
    if (camPos[1] >= box.min[1] - 0.35 && camPos[1] <= box.max[1] + 0.35) {
      out.push(ch.charId);
    }
  }
  return out;
}

const SIXTEEN_WAY_VIEWS = [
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
] as const;

function wrapAnglePi(angle: number): number {
  let a = (angle + Math.PI) % (2 * Math.PI);
  if (a <= 0) a += 2 * Math.PI;
  return a - Math.PI;
}

/** Checks whether an explicit side-facing (`"left"` / `"right"`) character is turned into a rear view by the camera azimuth. */
export function checkSideFacingCoherence(
  facing: string | undefined,
  facingMode: string | undefined,
  camPos: Vec3,
  charPos: Vec3,
): { flippedToRear: boolean; resolvedView: string } {
  if (facingMode === "screen" || (facing !== "left" && facing !== "right")) {
    return { flippedToRear: false, resolvedView: facing ?? "front" };
  }
  const worldYaw = facing === "right" ? Math.PI / 2 : -Math.PI / 2;
  const dx = camPos[0] - charPos[0];
  const dz = camPos[2] - charPos[2];
  const camYaw = Math.hypot(dx, dz) < 1e-4 ? 0 : Math.atan2(dx, dz);
  const relYaw = wrapAnglePi(worldYaw - camYaw);
  const step = Math.PI / 8;
  const idx = ((Math.round(relYaw / step) % 16) + 16) % 16;
  const resolvedView = SIXTEEN_WAY_VIEWS[idx]!;
  return {
    flippedToRear: Math.abs(relYaw) > (9 * Math.PI) / 16,
    resolvedView,
  };
}
