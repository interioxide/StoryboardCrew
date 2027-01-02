import type { DressingItemSpec, Prop3dSpec, Scene3dSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import type { CatalogEntryInfo } from "./modelMatch.ts";
import { VEHICLE_SCALE_TABLE } from "./vehicleScale.ts";
import { isWalkableDeckPart } from "./worldPlacement.ts";

/** Oriented 2D bounding box in the XZ ground plane. */
export interface ObstacleOBB {
  name: string;
  cx: number;
  cz: number;
  /** Half-width along local X. */
  hx: number;
  /** Half-depth along local Z. */
  hz: number;
  /** Y-axis rotation in radians (Three.js convention: +rotY rotates +X toward -Z). */
  rotY: number;
}

/**
 * Ground-level [widthX, heightY, depthZ] footprints for solid built-in 3D props.
 * Props absent from this map (e.g. sky vehicles, flags, flat islands/paddies, bridges) are non-blocking.
 */
export const PROP_FOOTPRINT: Partial<Record<Prop3dSpec["type"], readonly [number, number, number]>> = {
  jeepney: [VEHICLE_SCALE_TABLE.jeepney.length, VEHICLE_SCALE_TABLE.jeepney.height, VEHICLE_SCALE_TABLE.jeepney.width],
  bus: [VEHICLE_SCALE_TABLE.bus.length, VEHICLE_SCALE_TABLE.bus.height, VEHICLE_SCALE_TABLE.bus.width],
  train: [VEHICLE_SCALE_TABLE.train.length, VEHICLE_SCALE_TABLE.train.height, VEHICLE_SCALE_TABLE.train.width],
  tank: [VEHICLE_SCALE_TABLE.tank.length, VEHICLE_SCALE_TABLE.tank.height, VEHICLE_SCALE_TABLE.tank.width],
  // Props3D rotates type === "car" by Math.PI / 2 around Y, so the 4.48m length runs along X and 2.22m width along Z.
  car: [4.48, 1.55, 2.22],
  desk: [1.7, 0.9, 0.9],
  tree: [0.9, 3.0, 0.9],
  house: [3.2, 2.8, 2.8],
  building: [3.4, 5.0, 3.4],
  tower: [2.2, 6.0, 2.2],
  factory: [4.4, 3.4, 3.2],
  "colonial-palace": [5.2, 4.0, 3.4],
  castle: [4.8, 4.4, 4.2],
  pyramid: [5.0, 4.2, 5.0],
  volcano: [6.0, 5.0, 6.0],
  monument: [1.8, 3.6, 1.8],
  merlion: [2.0, 3.2, 2.2],
  sarcophagus: [2.4, 1.1, 1.1],
  "papal-throne": [1.8, 2.6, 1.5],
  candelabra: [0.7, 1.8, 0.7],
  drum: [0.85, 0.9, 0.85],
  crocodile: [0.7, 0.45, 2.2],
  "crocodile-skeleton": [0.7, 0.45, 2.2],
  "reindeer-sleigh": [6.4, 1.8, 1.3],
  "cash-stack": [1.0, 0.7, 0.7],
  "server-rack": [1.1, 2.2, 0.95],
  microchip: [2.2, 2.6, 0.4],
  ship: [VEHICLE_SCALE_TABLE["ship-historic"].length, VEHICLE_SCALE_TABLE["ship-historic"].height, VEHICLE_SCALE_TABLE["ship-historic"].width],
  "fishing-boat": [VEHICLE_SCALE_TABLE["fishing-boat"].length, VEHICLE_SCALE_TABLE["fishing-boat"].height, VEHICLE_SCALE_TABLE["fishing-boat"].width],
  "wooden-skiff": [VEHICLE_SCALE_TABLE["wooden-skiff"].length, VEHICLE_SCALE_TABLE["wooden-skiff"].height, VEHICLE_SCALE_TABLE["wooden-skiff"].width],
  warship: [VEHICLE_SCALE_TABLE.warship.length, VEHICLE_SCALE_TABLE.warship.height, VEHICLE_SCALE_TABLE.warship.width],
  "turtle-ship": [VEHICLE_SCALE_TABLE["turtle-ship"].length, VEHICLE_SCALE_TABLE["turtle-ship"].height, VEHICLE_SCALE_TABLE["turtle-ship"].width],
  panokseon: [VEHICLE_SCALE_TABLE.panokseon.length, VEHICLE_SCALE_TABLE.panokseon.height, VEHICLE_SCALE_TABLE.panokseon.width],
  atakebune: [VEHICLE_SCALE_TABLE.atakebune.length, VEHICLE_SCALE_TABLE.atakebune.height, VEHICLE_SCALE_TABLE.atakebune.width],
  trophy: [0.8, 1.2, 0.8],
  "port-crane": [2.6, 5.0, 2.4],
};

const WALKABLE_WATERCRAFT_MODELS = new Set([
  "wooden-boat", "yacht", "sail-ship", "galleon-ship", "cruise-ship", "container-ship", "battleship",
]);

/** Measured [widthX, heightY, depthZ] footprints at scale = 1 for local GLB models (catalog + real GLB bounds). */
export const DEFAULT_MODEL_FOOTPRINTS: Readonly<Record<string, readonly [number, number, number]>> = {
  "sedan-car": [2.22, 1.55, 4.48],
  "modern-house": [6.24, 5.2, 5.5],
  "cottage-house": [5.4, 4.8, 4.8],
  "cabin-shed": [3.6, 3.4, 3.4],
  "historic-cannon": [1.06, 1.15, 1.51],
  "horse-animated": [0.37, 1.5, 1.27],
  "kitchen-fridge": [1.1, 2.1, 0.85],
  "treasure-chest": [0.85, 0.75, 0.65],
  "wooden-chair": [1.0, 1.0, 1.13],
  "table-lamp": [0.55, 0.55, 0.55],
  "modern-laptop": [0.52, 0.32, 0.47],
};

function resolveModelFootprint(
  modelId: string,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
): readonly [number, number, number] {
  const def = DEFAULT_MODEL_FOOTPRINTS[modelId];
  const cat = modelCatalog?.[modelId];
  if (def && cat?.footprint) {
    return [Math.max(def[0], cat.footprint[0]), Math.max(def[1], cat.targetHeightM), Math.max(def[2], cat.footprint[1])];
  }
  if (def) return def;
  if (cat?.footprint) return [cat.footprint[0], cat.targetHeightM, cat.footprint[1]];
  return [1.4, cat?.targetHeightM ?? 1.4, 1.4];
}

/** Rotate a 2D vector (x, z) by Three.js Y-rotation angle `rotY`. */
function rotXZ(x: number, z: number, rotY: number): [number, number] {
  if (!rotY) return [x, z];
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  // Three.js rotation around +Y: x' = x*cos + z*sin, z' = -x*sin + z*cos
  return [x * c + z * s, -x * s + z * c];
}

/** Inverse rotate (world -> local) by -rotY. */
function invRotXZ(x: number, z: number, rotY: number): [number, number] {
  return rotXZ(x, z, -rotY);
}

/** Collect solid ground-level XZ obstacles from a Scene3D spec (props, GLB models, setPieces, floor dressing). */
export function collectSceneObstacles(
  scene: Scene3dSpec,
  pct = 0,
  dressingFootprints?: Partial<Record<DressingItemSpec["kind"], readonly [number, number, number]>>,
  wallDressing?: ReadonlySet<string>,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
): ObstacleOBB[] {
  const out: ObstacleOBB[] = [];

  // 1. Built-in 3D props and catalog GLB models
  for (const prop of scene.props ?? []) {
    // Walkable/boardable watercraft hold characters on their deck or inside their cockpit — never push sailors off.
    if (prop.type === "ship" || prop.type === "warship" || prop.type === "turtle-ship" || prop.type === "panokseon" || prop.type === "atakebune" || prop.type === "fishing-boat" || prop.type === "wooden-skiff") continue;
    const sc = prop.scale ?? 1;
    if (prop.type === "model") {
      if (!prop.model || WALKABLE_WATERCRAFT_MODELS.has(prop.model)) continue;
      const [w, h, d] = resolveModelFootprint(prop.model, modelCatalog);
      if (h * sc < 0.08 || Math.max(w, d) * sc < 0.25) continue;
      if ((prop.y ?? 0) >= 0.65 && Math.max(w, d) * sc < 0.75) continue;
      out.push({
        name: `model:${prop.model}`,
        cx: prop.x,
        cz: prop.z,
        hx: (w * sc) / 2,
        hz: (d * sc) / 2,
        rotY: prop.rotY ?? 0,
      });
      continue;
    }
    const fp = PROP_FOOTPRINT[prop.type];
    if (!fp) continue;
    const [w, , d] = fp;
    if ((prop.y ?? 0) >= 0.65 && Math.max(w, d) * sc < 0.75) continue;
    // Jeepney chassis is slightly forward-biased (+0.25 local X)
    const localOffX = prop.type === "jeepney" ? 0.25 * sc : 0;
    const [ox, oz] = rotXZ(localOffX, 0, prop.rotY ?? 0);
    out.push({
      name: prop.type,
      cx: prop.x + ox,
      cz: prop.z + oz,
      hx: (w * sc) / 2,
      hz: (d * sc) / 2,
      rotY: prop.rotY ?? 0,
    });
  }

  // 2. Composable 3D setPieces (ground-level solid parts only)
  for (const piece of scene.setPieces ?? []) {
    if (piece.revealAtPct !== undefined && pct < piece.revealAtPct) continue;
    if (piece.hideAtPct !== undefined && pct >= piece.hideAtPct) continue;
    if (piece.hollow || piece.attachTo || /bars|grate|cage/i.test(piece.name)) continue;
    addSetPieceObstacles(piece, out);
  }

  // 3. Floor dressing
  if (dressingFootprints) {
    for (const d of scene.dressing ?? []) {
      if (wallDressing?.has(d.kind)) continue;
      const fp = dressingFootprints[d.kind];
      if (!fp) continue;
      const sc = d.scale ?? 1;
      // Skip flat floor coverings (rugs) and tabletop/elevated items resting on furniture
      if (fp[1] * sc < 0.08 || d.pos[1] >= 0.65) continue;
      out.push({
        name: d.kind,
        cx: d.pos[0],
        cz: d.pos[2],
        hx: (fp[0] * sc) / 2,
        hz: (fp[2] * sc) / 2,
        rotY: d.rotY ?? 0,
      });
    }
  }

  return out;
}

function addSetPieceObstacles(piece: SetPieceSpec, out: ObstacleOBB[]): void {
  const sc = Math.max(0.01, piece.scale ?? 1);
  const pieceRotY = piece.rotY ?? 0;
  const [bx, by, bz] = piece.pos;

  for (const part of piece.parts) {
    // Skip transparent water/glass sheets, thin wires, or flat floor decals
    if (part.material === "water") continue;
    // A pier/deck/raft slab is ground to stand on (deck zones lift people onto it), not a wall to push them off.
    if (isWalkableDeckPart(piece, part)) continue;
    const [w, h, d] = part.size;
    if (h * sc < 0.08 || Math.max(w, d) * sc < 0.14) continue;
    // Skip overhead roofs/canopies/bulbs well above character head height
    const minY = by + (part.pos[1] - h / 2) * sc;
    const maxY = by + (part.pos[1] + h / 2) * sc;
    if (minY >= 1.75 || maxY <= 0.06) continue;

    const sides = part.mirrorX ? [1, -1] : [1];
    const count = part.repeat?.count ?? 1;
    const [sx, , sz] = part.repeat?.step ?? [0, 0, 0];
    const stepRotY = part.repeat?.stepRotY ?? 0;

    for (const side of sides) {
      for (let ri = 0; ri < count; ri++) {
        const lx = side * (part.pos[0] + ri * sx) * sc;
        const lz = (part.pos[2] + ri * sz) * sc;
        const [wx, wz] = rotXZ(lx, lz, pieceRotY);
        const totalRotY = pieceRotY + side * ((part.rotY ?? 0) + ri * stepRotY);
        out.push({
          name: piece.name,
          cx: bx + wx,
          cz: bz + wz,
          hx: (w * sc) / 2,
          hz: (d * sc) / 2,
          rotY: totalRotY,
        });
      }
    }
  }
}

/** Character shoulder/arm half-width in world units + clearance margin so torso, arms, and feet never clip solid props. */
export const CHARACTER_OBSTACLE_RADIUS = 0.66;
/** Inner torso/core half-radius used by validation to reject authored character placements that physically penetrate solid geometry. */
export const CHARACTER_CORE_RADIUS = 0.24;

/** True when (x, z) penetrates any obstacle OBB inflated by `bodyRadius`. */
export function isPointColliding(
  x: number,
  z: number,
  obstacles: ReadonlyArray<ObstacleOBB>,
  bodyRadius = CHARACTER_OBSTACLE_RADIUS,
): boolean {
  for (const ob of obstacles) {
    const [lx, lz] = invRotXZ(x - ob.cx, z - ob.cz, ob.rotY);
    if (Math.abs(lx) < ob.hx + bodyRadius && Math.abs(lz) < ob.hz + bodyRadius) {
      return true;
    }
  }
  return false;
}

const SEATED_ACTIONS = new Set([
  "seated_slumped", "seated_perch", "seated_lounge", "feet_on_desk", "spin_chair",
  "sit_idle", "sit_talk", "sit_type", "sit_write", "sit_read", "sit_shocked",
  "sit_raise_hand", "sit_cheer", "sit_sleep", "sleep_desk", "wake_startled", "sit_laugh", "sit_eat", "sit_weep",
]);

/** Horizontal resting actions that may occupy beds, daybeds, sofas, cots, mats, or sarcophagi. */
export const LYING_ACTIONS = new Set(["lying", "sleeping"]);

/** Furniture/set-piece names that a lying or sleeping character rests ON TOP OF rather than collides with. */
export const LYING_SURFACE_OBSTACLE_RE = /(bed|sofa|couch|bench|cot|mat|daybed|stretcher|sarcophagus|mattress|futon|bunk)/i;

const SEAT_OR_DESK_OBSTACLE_RE = /(chair|armchair|bench|sofa|stool|throne|couch|seat|desk|table|console|counter|workstation|crt|monitor|keyboard|modem|tower)/i;
const WATERCRAFT_OBSTACLE_RE = /^(ship|warship|turtle-ship|panokseon|atakebune|fishing-boat|wooden-skiff|boat)$/i;

/** Filters out obstacles a character legitimately rests on or sits at (chairs/desks when seated, beds when lying, watercraft when elevated). */
export function obstaclesForCharacterAction(
  obstacles: ReadonlyArray<ObstacleOBB>,
  action: string,
  y = 0,
): ReadonlyArray<ObstacleOBB> {
  const baseObstacles = SEATED_ACTIONS.has(action)
    ? obstacles.filter(ob => !SEAT_OR_DESK_OBSTACLE_RE.test(ob.name))
    : LYING_ACTIONS.has(action)
      ? obstacles.filter(ob => !LYING_SURFACE_OBSTACLE_RE.test(ob.name))
      : obstacles;
  return y > 0.15
    ? baseObstacles.filter(ob => !WATERCRAFT_OBSTACLE_RE.test(ob.name))
    : baseObstacles;
}

/** Where someone sits in a scene, and where they stand when they get up. */
export type SeatPlace = { at: readonly [number, number]; stand: readonly [number, number] };

const SEAT_OBSTACLE_RE = /(chair|armchair|bench|sofa|stool|throne|couch|seat)/i;
/** Clear floor between a seat's front edge and someone standing in front of it. */
const STAND_GAP = 0.08;
/** Up to `near` from their seat people keep their place at it; past `far` they are like anyone else in the room. */
const SEAT_REACH = { near: 0.45, far: 1 };

/** How much someone at (x, z) keeps their place at a seat: 1 at it, 0 once they have walked away. */
export function seatHold(place: SeatPlace | undefined, x: number, z: number): number {
  if (!place) return 0;
  return Math.max(0, Math.min(1, (SEAT_REACH.far - Math.hypot(x - place.at[0], z - place.at[1])) / (SEAT_REACH.far - SEAT_REACH.near)));
}

/** The place of someone sitting at (x, z): they get up onto the floor in front of the seat, short of a desk. Undefined when no seat is there. */
export function seatPlaceAt(x: number, z: number, obstacles: ReadonlyArray<ObstacleOBB>): SeatPlace | undefined {
  const seat = obstacles.find(ob => SEAT_OBSTACLE_RE.test(ob.name) && isPointColliding(x, z, [ob], 0.1));
  if (!seat) return undefined;
  const [lx, lz] = invRotXZ(x - seat.cx, z - seat.cz, seat.rotY);
  const front = lz >= -0.05 ? 1 : -1;
  const others = obstacles.filter(ob => !SEAT_OBSTACLE_RE.test(ob.name));
  const spot = (out: number): [number, number] => {
    const [wx, wz] = rotXZ(lx, front * out, seat.rotY);
    return [seat.cx + wx, seat.cz + wz];
  };
  const from = Math.abs(lz);
  for (let out = Math.max(from, seat.hz + STAND_GAP); out > from; out -= 0.02) {
    const stand = spot(out);
    if (!isPointColliding(stand[0], stand[1], others, 0.03)) return { at: [x, z], stand };
  }
  return { at: [x, z], stand: [x, z] };
}

/**
 * Push standing/walking characters cleanly outside any solid 3D prop, setPiece, or floor dressing OBB.
 * When a character is pinched between two close obstacles (e.g. vehicle + trash-can), falls back to a
 * deterministic nearest-free-spot search (favoring foreground +Z) so characters NEVER stay pinned inside geometry.
 *
 * `places` (one per character) are the seats they use in this scene. Someone who gets up from one steps in front of it:
 * their own chair and desk must not push them away, or they would slide through the furniture and back.
 */
export function resolveCharacterObstacles<T extends { x: number; y: number; z: number; action: string; prevAction?: string; bodyBlend?: number }>(
  states: ReadonlyArray<T>,
  obstacles: ReadonlyArray<ObstacleOBB>,
  bodyRadius = CHARACTER_OBSTACLE_RADIUS,
  places: ReadonlyArray<SeatPlace | undefined> = [],
): T[] {
  if (states.length === 0 || obstacles.length === 0) return states.map(s => ({ ...s }));

  const resolved = states.map(s => ({ ...s }));

  // Sitting down / lying down or standing up: ease between the spot beside the furniture and the spot on it.
  const b = (s: T) => s.bodyBlend ?? 1;
  const shifting = (s: T) =>
    s.prevAction !== undefined &&
    s.prevAction !== s.action &&
    b(s) < 1 &&
    (SEATED_ACTIONS.has(s.action) !== SEATED_ACTIONS.has(s.prevAction) ||
      LYING_ACTIONS.has(s.action) !== LYING_ACTIONS.has(s.prevAction));
  const before = states.some(shifting)
    ? resolveCharacterObstacles(states.map(s => ({ x: s.x, y: s.y, z: s.z, action: s.prevAction ?? s.action })), obstacles, bodyRadius, places)
    : undefined;

  for (let i = 0; i < resolved.length; i++) {
    const st = resolved[i]!;
    // Carried or elevated characters (e.g. perched high above ground) aren't blocked by floor props
    if (st.action === "carried" || st.y > 1.2) continue;
    // Seated characters sit ON chairs/benches and tuck their knees right up to desks/tables/consoles;
    // lying/sleeping characters rest ON beds, daybeds, sofas, cots, mats, or sarcophagi;
    // characters elevated onto a vessel deck stand ON the ship rather than being pushed off into the sea.
    const place = SEATED_ACTIONS.has(st.action) || LYING_ACTIONS.has(st.action) ? undefined : places[i];
    const hold = seatHold(place, st.x, st.z);
    const free = pushOut(st, obstaclesForCharacterAction(obstacles, st.action, st.y), bodyRadius);
    if (!place || hold <= 0) {
      [st.x, st.z] = free;
      continue;
    }
    const up = { x: st.x + place.stand[0] - place.at[0], z: st.z + place.stand[1] - place.at[1] };
    const kept = pushOut(up, obstaclesForCharacterAction(obstacles, "sit_idle", st.y), bodyRadius);
    st.x = free[0] + (kept[0] - free[0]) * hold;
    st.z = free[1] + (kept[1] - free[1]) * hold;
  }

  if (before) {
    for (const [i, st] of resolved.entries()) {
      if (!shifting(states[i]!)) continue;
      const k = Math.max(0, Math.min(1, b(st)));
      st.x = before[i]!.x + (st.x - before[i]!.x) * k;
      st.z = before[i]!.z + (st.z - before[i]!.z) * k;
    }
  }
  return resolved;
}

/** The nearest spot to `from` clear of every obstacle (`from` itself when it already is). */
function pushOut(from: { x: number; z: number }, activeObstacles: ReadonlyArray<ObstacleOBB>, bodyRadius: number): [number, number] {
  const st = { x: from.x, z: from.z };
  if (!isPointColliding(st.x, st.z, activeObstacles, bodyRadius)) return [st.x, st.z];

  const origX = st.x;
  const origZ = st.z;

  // Stage 1: Fast local push-out (up to 4 passes)
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const ob of activeObstacles) {
      const [lx, lz] = invRotXZ(st.x - ob.cx, st.z - ob.cz, ob.rotY);
      const limX = ob.hx + bodyRadius;
      const limZ = ob.hz + bodyRadius;
      if (Math.abs(lx) >= limX || Math.abs(lz) >= limZ) continue;

      const penX = limX - Math.abs(lx);
      const penZ = limZ - Math.abs(lz);
      const EPS = 0.05;
      let pushLx = 0;
      let pushLz = 0;
      if (penZ <= penX + 0.18) {
        const signZ = lz >= -0.05 ? 1 : -1;
        pushLz = signZ * (penZ + EPS);
      } else {
        const signX = lx >= 0 ? 1 : -1;
        pushLx = signX * (penX + EPS);
      }
      const [wx, wz] = rotXZ(pushLx, pushLz, ob.rotY);
      st.x += wx;
      st.z += wz;
      moved = true;
    }
    if (!moved) break;
  }

  // Stage 2: If still colliding (pinched between 2+ tight obstacles), find the nearest guaranteed-free spot
  if (isPointColliding(st.x, st.z, activeObstacles, bodyRadius)) {
    let bestX = st.x;
    let bestZ = st.z;
    let bestScore = Infinity;

    for (let ring = 1; ring <= 16; ring++) {
      const r = ring * 0.35;
      for (let k = 0; k < 16; k++) {
        const ang = (k * Math.PI * 2) / 16;
        const cx = origX + Math.cos(ang) * r;
        const cz = origZ + Math.sin(ang) * r;
        if (isPointColliding(cx, cz, activeObstacles, bodyRadius)) continue;
        // Prefer stepping slightly forward (+Z, toward camera/foreground) rather than behind opaque walls (-Z)
        const behindPenalty = cz < origZ ? (origZ - cz) * 0.45 : 0;
        const score = r + behindPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestX = cx;
          bestZ = cz;
        }
      }
      if (bestScore < Infinity) break;
    }

    st.x = bestX;
    st.z = bestZ;
  }
  return [st.x, st.z];
}

// ── Land-vehicle OBB collision detection & deterministic separation ───────────

const LAND_VEHICLE_PROP_TYPES = new Set<string>(["car", "jeepney", "bus", "train", "tank"]);
const LAND_VEHICLE_MODEL_RE = /(sedan|car|van|truck|suv|taxi|bus|jeep|train|tank|ambulance|police|vehicle|wagon|pickup|jeepney|tricycle|motorcycle)/i;

/** True when a 3D prop represents a solid land vehicle (built-in or catalog GLB model). */
export function isVehicleProp(prop: Prop3dSpec): boolean {
  if (LAND_VEHICLE_PROP_TYPES.has(prop.type)) return true;
  if (prop.type === "model" && prop.model) {
    if (WALKABLE_WATERCRAFT_MODELS.has(prop.model)) return false;
    return LAND_VEHICLE_MODEL_RE.test(prop.model);
  }
  return false;
}

export interface VehicleCollision {
  idxA: number;
  idxB: number;
  labelA: string;
  labelB: string;
  mtvX: number;
  mtvZ: number;
  overlap: number;
}

function vehiclePropLabel(prop: Prop3dSpec): string {
  return prop.type === "model" && prop.model ? `model:${prop.model}` : prop.type;
}

function vehicleOBB(
  prop: Prop3dSpec,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
): ObstacleOBB | null {
  if (!isVehicleProp(prop)) return null;
  const sc = prop.scale ?? 1;
  const rotY = prop.rotY ?? 0;
  if (prop.type === "model" && prop.model) {
    const [w, , d] = resolveModelFootprint(prop.model, modelCatalog);
    return {
      name: vehiclePropLabel(prop),
      cx: prop.x,
      cz: prop.z,
      hx: (w * sc) / 2,
      hz: (d * sc) / 2,
      rotY,
    };
  }
  const fp = PROP_FOOTPRINT[prop.type];
  if (!fp) return null;
  const [w, , d] = fp;
  const localOffX = prop.type === "jeepney" ? 0.25 * sc : 0;
  const [ox, oz] = rotXZ(localOffX, 0, rotY);
  return {
    name: vehiclePropLabel(prop),
    cx: prop.x + ox,
    cz: prop.z + oz,
    hx: (w * sc) / 2,
    hz: (d * sc) / 2,
    rotY,
  };
}

/**
 * Exact 2D Separating Axis Theorem (SAT) overlap test between two oriented boxes in the XZ plane.
 * Returns the minimum translation vector `{ mtvX, mtvZ, overlap }` that pushes `b` clear of `a`
 * (including `gap` metres of clearance), or `null` when separated.
 */
export function obbOverlapMTV(
  a: ObstacleOBB,
  b: ObstacleOBB,
  gap = 0.35,
): { mtvX: number; mtvZ: number; overlap: number } | null {
  const halfGap = Math.max(0, gap) / 2;
  const ahx = a.hx + halfGap;
  const ahz = a.hz + halfGap;
  const bhx = b.hx + halfGap;
  const bhz = b.hz + halfGap;

  const [axX, axZ] = rotXZ(1, 0, a.rotY);
  const [azX, azZ] = rotXZ(0, 1, a.rotY);
  const [bxX, bxZ] = rotXZ(1, 0, b.rotY);
  const [bzX, bzZ] = rotXZ(0, 1, b.rotY);

  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;

  const axes: Array<[number, number]> = [
    [axX, axZ],
    [azX, azZ],
    [bxX, bxZ],
    [bzX, bzZ],
  ];

  let minOverlap = Infinity;
  let bestAxisX = 0;
  let bestAxisZ = 1;

  for (const [ux, uz] of axes) {
    const rA = ahx * Math.abs(ux * axX + uz * axZ) + ahz * Math.abs(ux * azX + uz * azZ);
    const rB = bhx * Math.abs(ux * bxX + uz * bxZ) + bhz * Math.abs(ux * bzX + uz * bzZ);
    const dist = dx * ux + dz * uz;
    const overlap = rA + rB - Math.abs(dist);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = dist < 0 ? -1 : 1;
      bestAxisX = ux * sign;
      bestAxisZ = uz * sign;
    }
  }

  // Exact tie (coincident centers): separate cleanly along +X
  if (Math.abs(dx) < 1e-4 && Math.abs(dz) < 1e-4) {
    bestAxisX = 1;
    bestAxisZ = 0;
  }

  return {
    mtvX: bestAxisX * minOverlap,
    mtvZ: bestAxisZ * minOverlap,
    overlap: minOverlap,
  };
}

/** Find all overlapping land-vehicle prop pairs using exact oriented bounding boxes (SAT). */
export function findVehicleCollisions(
  props: ReadonlyArray<Prop3dSpec> | undefined,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
  gap = 0.35,
): VehicleCollision[] {
  if (!props || props.length < 2) return [];
  const entries: Array<{ idx: number; obb: ObstacleOBB }> = [];
  for (let i = 0; i < props.length; i++) {
    const obb = vehicleOBB(props[i]!, modelCatalog);
    if (obb) entries.push({ idx: i, obb });
  }
  const collisions: VehicleCollision[] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]!;
      const b = entries[j]!;
      const hit = obbOverlapMTV(a.obb, b.obb, gap);
      if (hit) {
        collisions.push({
          idxA: a.idx,
          idxB: b.idx,
          labelA: a.obb.name,
          labelB: b.obb.name,
          mtvX: hit.mtvX,
          mtvZ: hit.mtvZ,
          overlap: hit.overlap,
        });
      }
    }
  }
  return collisions;
}

/**
 * Deterministically nudge overlapping land vehicles apart along their SAT minimum-translation axis
 * so no two vehicles (car, sedan-car, jeepney, bus, train, tank) ever clip into each other at render.
 */
export function resolveVehicleOverlaps(
  props: ReadonlyArray<Prop3dSpec>,
  modelCatalog?: Readonly<Record<string, CatalogEntryInfo>>,
  gap = 0.35,
  maxPasses = 8,
): Prop3dSpec[] {
  if (props.length < 2) return props.slice();
  const out = props.map(p => ({ ...p }));
  const vehicleIndices: number[] = [];
  for (let i = 0; i < out.length; i++) {
    if (isVehicleProp(out[i]!)) vehicleIndices.push(i);
  }
  if (vehicleIndices.length < 2) return out;

  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false;
    for (let i = 0; i < vehicleIndices.length; i++) {
      for (let j = i + 1; j < vehicleIndices.length; j++) {
        const ia = vehicleIndices[i]!;
        const ib = vehicleIndices[j]!;
        const obbA = vehicleOBB(out[ia]!, modelCatalog);
        const obbB = vehicleOBB(out[ib]!, modelCatalog);
        if (!obbA || !obbB) continue;
        const hit = obbOverlapMTV(obbA, obbB, gap);
        if (!hit) continue;

        // Split the separation push symmetrically so vehicles stay centered around the lane
        const halfX = hit.mtvX * 0.5;
        const halfZ = hit.mtvZ * 0.5;
        const eps = 0.01;
        const len = Math.hypot(hit.mtvX, hit.mtvZ) || 1;
        const padX = (hit.mtvX / len) * eps;
        const padZ = (hit.mtvZ / len) * eps;
        out[ia] = { ...out[ia]!, x: out[ia]!.x - halfX - padX, z: out[ia]!.z - halfZ - padZ };
        out[ib] = { ...out[ib]!, x: out[ib]!.x + halfX + padX, z: out[ib]!.z + halfZ + padZ };
        moved = true;
      }
    }
    if (!moved) break;
  }

  return out;
}
