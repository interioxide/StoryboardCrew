import type {
  AnimalSpecies,
  CharacterSpec,
  DressingKind,
  Prop3dSpec,
  Scene3dSpec,
  SetPieceSpec,
  WaterModuleSpec,
} from "../../src/script/scriptJson.js";
import { getVehicleScale } from "./vehicleScale.ts";

export type WaterLayoutKind = NonNullable<WaterModuleSpec["layout"]>;

/**
 * Shared geometric constants for water layouts (imported by both `Environments.tsx` and
 * `src/script/checks.ts` so shoreline boundaries and waterline elevations never drift).
 */
export const WATER_LAYOUT_METRICS = {
  full: { waterY: -0.55 },
  "ocean-front": { shoreZ: 4.65, waterY: -0.16, waterMinZ: 4.65 },
  "river-bank": { shoreZ: 4.72, waterY: -0.22, waterMinZ: 4.72 },
  horizon: { shoreZ: -8.05, waterY: -0.12, waterMaxZ: -8.05 },
} as const;

/** Height of a scene's water, or none. */
export const waterLevel = (scene3d: Pick<Scene3dSpec, "water">): number | undefined => {
  const layout = scene3d.water?.layout ?? "none";
  return layout === "none" ? undefined : WATER_LAYOUT_METRICS[layout].waterY;
};

/** Inner wall faces of the standard room enclosure in `Environments.tsx`. */
export const ROOM_WALL_BOUNDS = {
  backZ: -8.25,
  leftX: -12.75,
  rightX: 12.75,
  ceilingY: 9.6,
} as const;

/** Z-band of the horizon-continuous road strip in `Environments.tsx` when `ground.road` is true. */
export const ROAD_Z_BOUNDS = {
  minZ: -2.12,
  maxZ: 2.12,
} as const;

export type PlacementDomain =
  | "water-surface"
  | "underwater"
  | "airborne"
  | "space"
  | "land-vehicle"
  | "outdoor-land"
  | "island"
  | "indoor-floor"
  | "wall-mounted"
  | "land-actor"
  | "any";

const WATER_SURFACE_PROPS = new Set<string>(["ship", "warship", "turtle-ship", "panokseon", "atakebune", "boat", "fishing-boat", "wooden-skiff"]);
const UNDERWATER_ONLY_PROPS = new Set<string>([
  "jellyfish", "octopus", "sea-turtle", "manta-ray", "anglerfish",
  "coral-reef", "kelp-forest", "shipwreck", "hydrothermal-vent",
]);
const SPACE_ONLY_PROPS = new Set<string>([
  "planet", "sun", "moon", "black-hole", "asteroid", "comet", "nebula-cloud", "spaceship", "space-station",
  "galaxy", "galaxy-field", "horizon-sphere", "cmb-sphere", "cosmic-web", "light-wave", "observable-universe", "balloon-universe",
]);
const AIRBORNE_PROPS = new Set<string>(["airplane", "fighter-jet", "helicopter"]);
const LAND_VEHICLE_PROPS = new Set<string>(["train", "bus", "jeepney", "tank"]);
const OUTDOOR_LAND_PROPS = new Set<string>([
  "building", "house", "tower", "tree", "monument", "merlion",
  "castle", "bridge", "stone-bridge", "expressway", "port-crane", "factory",
  "rice-paddy", "colonial-palace", "volcano", "pyramid", "grain-field",
]);

const WALL_MOUNTED_DRESSING = new Set<DressingKind>([
  "poster", "calendar", "wall-phone", "clock", "window", "door", "sticky-note",
]);
const LAND_VEHICLE_DRESSING = new Set<DressingKind>(["car", "motorcycle"]);
const OUTDOOR_LAND_DRESSING = new Set<DressingKind>(["fence", "bush", "flowers", "streetlight"]);
const INDOOR_FLOOR_DRESSING = new Set<DressingKind>([
  "sofa", "armchair", "floor-lamp", "fridge", "bed", "nightstand", "rug", "bookshelf", "tv", "electric-fan",
]);

const AQUATIC_ANIMALS = new Set<AnimalSpecies>(["fish", "shark", "whale", "dolphin"]);
const BIRD_ANIMALS = new Set<AnimalSpecies>(["vulture", "black-vulture", "eagle", "hawk", "crow", "pigeon", "owl", "seagull"]);

/** Classify a 3D prop type (with optional catalog domain metadata for GLB models). */
export function propDomain(type: string, catalogDomain?: PlacementDomain): PlacementDomain {
  if (type === "model" && catalogDomain) return catalogDomain;
  if (WATER_SURFACE_PROPS.has(type)) return "water-surface";
  if (type === "submarine" || UNDERWATER_ONLY_PROPS.has(type)) return "underwater";
  if (SPACE_ONLY_PROPS.has(type)) return "space";
  if (AIRBORNE_PROPS.has(type)) return "airborne";
  if (LAND_VEHICLE_PROPS.has(type)) return "land-vehicle";
  if (type === "island") return "island";
  if (OUTDOOR_LAND_PROPS.has(type)) return "outdoor-land";
  return "any";
}

/** Classify a 3D dressing kind into its real-world spatial domain. */
export function dressingDomain(kind: DressingKind): PlacementDomain {
  if (WALL_MOUNTED_DRESSING.has(kind)) return "wall-mounted";
  if (LAND_VEHICLE_DRESSING.has(kind)) return "land-vehicle";
  if (OUTDOOR_LAND_DRESSING.has(kind)) return "outdoor-land";
  if (INDOOR_FLOOR_DRESSING.has(kind)) return "indoor-floor";
  return "any";
}

/** Classify an articulated 3D animal species into its real-world habitat domain. */
export function animalDomain(species: AnimalSpecies): PlacementDomain {
  if (AQUATIC_ANIMALS.has(species)) return "underwater";
  if (BIRD_ANIMALS.has(species)) return "airborne";
  return "land-actor";
}

export type DeckSupport = {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
  deckY: number;
  /** Optional sloped ramp axis in local deck coordinates ("x" = -halfW..+halfW, "z" = -halfD..+halfD). */
  slopeAxis?: "x" | "z";
  /** Elevation at the negative end of `slopeAxis` (local -halfW or -halfD). */
  deckYStart?: number;
  /** Elevation at the positive end of `slopeAxis` (local +halfW or +halfD). */
  deckYEnd?: number;
  kind: string;
};

/** Conservative walkable deck footprint `[halfW, halfD, deckY]` at scale 1 for non-vehicle terrain supports (islands). */
const TERRAIN_DECK_SPECS: Record<string, readonly [number, number, number]> = {
  island: [2.1, 2.1, 0.7],
};

/** Interior cockpit/deck floor fraction per `boat-hull` hullStyle (matches `remotion/lib/geo/hull.ts`). */
const BOAT_HULL_FLOOR_FRAC: Record<string, number> = {
  skiff: 0.333,
  dugout: 0.28,
  sampan: 0.321,
  galleon: 0.492,
  junk: 0.54,
  cargo: 0.88,
  warship: 0.88,
  "turtle-ship": 0.9,
  panokseon: 0.9,
  atakebune: 0.88,
};

export type SolidVolume = {
  /** World-space origin of the vessel/structure. */
  x: number;
  z: number;
  rotY: number;
  /** Local-space solid AABB relative to vessel origin (already scaled by prop.scale). */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  label: string;
};

export type WorldZones = {
  isRoom: boolean;
  isVehicleInterior: boolean;
  isUnderwater: boolean;
  isSpace: boolean;
  isMicro: boolean;
  isOutdoor: boolean;
  waterLayout: WaterLayoutKind;
  waterY: number;
  decks: DeckSupport[];
  solidVolumes: SolidVolume[];
  isPointInWater: (x: number, z: number) => boolean;
};

/**
 * True when world-space `z` lies inside the active water zone (expanded landward by `margin`
 * so land-rooted trees, bushes, and huts never wade into or straddle the shoreline).
 */
export function isZInWater(waterLayout: WaterLayoutKind | string, z: number, margin = 0): boolean {
  if (waterLayout === "full") return true;
  if (waterLayout === "ocean-front") return z >= WATER_LAYOUT_METRICS["ocean-front"].waterMinZ - margin;
  if (waterLayout === "river-bank") return z >= WATER_LAYOUT_METRICS["river-bank"].waterMinZ - margin;
  if (waterLayout === "horizon") return z <= WATER_LAYOUT_METRICS.horizon.waterMaxZ + margin;
  return false;
}

const DECK_SET_PIECE_RE = /(deck|pier|dock|platform|bridge|barge|raft|hull|ship|boat|destroyer|carrier|island|isle|jetty|wharf|gangplank|boarding)/i;
const GANGPLANK_RE = /(gangplank|boarding)/i;

/** A set piece people can stand on: named like a deck, pier, jetty or boat, or built around a boat hull. */
export function isDeckSetPiece(sp: Pick<SetPieceSpec, "name" | "parts">): boolean {
  return (sp.parts ?? []).some(pt => pt.shape === "boat-hull") || DECK_SET_PIECE_RE.test(sp.name ?? "");
}

/**
 * A part of a deck set piece that forms its walking surface: a wide, low slab (or a gangplank ramp).
 * People stand on top of it, so it lifts them (deck zones) instead of pushing them away (obstacles).
 */
export function isWalkableDeckPart(sp: Pick<SetPieceSpec, "name" | "parts" | "pos" | "scale">, pt: SetPieceSpec["parts"][number]): boolean {
  if (pt.shape === "boat-hull" || !isDeckSetPiece(sp)) return false;
  const sc = sp.scale ?? 1;
  const w = (pt.size?.[0] ?? 0) * sc;
  const h = (pt.size?.[1] ?? 0) * sc;
  const d = (pt.size?.[2] ?? 0) * sc;
  // Allow narrower gangplank ramps (width/depth >= 0.55u), otherwise require wide horizontal deck slabs
  const minSpan = GANGPLANK_RE.test(sp.name ?? "") ? 0.55 : 1.5;
  if (w < minSpan || d < minSpan || h > 1.35) return false;
  const partTop = sp.pos[1] + (pt.pos?.[1] ?? 0) * sc + h / 2;
  return partTop >= -0.15 && partTop <= 1.35;
}

/** Compute the active spatial zones (water, land, walls, decks) for a 3D scene. */
export function worldZonesFor(scene3d: Pick<Scene3dSpec, "enclosure" | "ground" | "water" | "envPalette" | "props" | "setPieces"> & { era?: Scene3dSpec["era"] }): WorldZones {
  const enc = scene3d.enclosure?.type;
  const isRoom = enc === "room" || enc === "prison" || (scene3d.enclosure === undefined && Boolean(scene3d.envPalette?.wallColor));
  const isFluid = enc === "fluid";
  const isVessel = enc === "vessel";
  const isSpace = enc === "space";
  const isUnderwater = enc === "underwater" || scene3d.ground?.kind === "seabed";
  const isVehicleInterior =
    enc === "car-interior" || enc === "aircraft-interior" || enc === "cockpit" || enc === "train-interior" || enc === "bus-interior";
  const isMicro = isFluid || isVessel || (scene3d.ground?.kind === "none" && scene3d.water?.layout !== "full") || scene3d.ground?.kind === "tissue";
  const isOutdoor = !isRoom && !isFluid && !isVessel && !isSpace && !isUnderwater && !isVehicleInterior;

  const waterLayout: WaterLayoutKind =
    isMicro || isSpace || isUnderwater
      ? "none"
      : (scene3d.water?.layout ?? (scene3d.envPalette?.waterColor && isOutdoor ? "horizon" : "none"));

  const waterY =
    waterLayout === "full"
      ? WATER_LAYOUT_METRICS.full.waterY
      : waterLayout === "ocean-front"
        ? WATER_LAYOUT_METRICS["ocean-front"].waterY
        : waterLayout === "river-bank"
          ? WATER_LAYOUT_METRICS["river-bank"].waterY
          : waterLayout === "horizon"
            ? WATER_LAYOUT_METRICS.horizon.waterY
            : 0;

  const isPointInWater = (_x: number, z: number): boolean => isZInWater(waterLayout, z);

  const decks: DeckSupport[] = [];
  const solidVolumes: SolidVolume[] = [];
  for (const p of scene3d.props ?? []) {
    const vSpec = getVehicleScale(p.type, scene3d.era);
    const tSpec = TERRAIN_DECK_SPECS[p.type];
    const sc = p.scale ?? 1;
    const baseY = p.y ?? (p.type === "island" ? 0 : waterY);
    // Register permanent non-walkable vessel superstructures (sloped roofs, castles, pavilions)
    if (p.type === "turtle-ship") {
      solidVolumes.push({
        x: p.x,
        z: p.z,
        rotY: p.rotY ?? 0,
        minX: -7.2 * sc,
        maxX: 7.2 * sc,
        minY: baseY + 1.8 * sc,
        maxY: baseY + 4.7 * sc,
        minZ: -3.0 * sc,
        maxZ: 3.0 * sc,
        label: "turtle-ship permanent roof",
      });
    } else if (p.type === "atakebune") {
      solidVolumes.push({
        x: p.x,
        z: p.z,
        rotY: p.rotY ?? 0,
        minX: -6.2 * sc,
        maxX: 4.6 * sc,
        minY: baseY + 2.1 * sc,
        maxY: baseY + 5.6 * sc,
        minZ: -2.3 * sc,
        maxZ: 2.3 * sc,
        label: "atakebune castle",
      });
    } else if (p.type === "panokseon") {
      solidVolumes.push({
        x: p.x,
        z: p.z,
        rotY: p.rotY ?? 0,
        minX: -7.8 * sc,
        maxX: -4.2 * sc,
        minY: baseY + 2.4 * sc,
        maxY: baseY + 5.9 * sc,
        minZ: -2.0 * sc,
        maxZ: 2.0 * sc,
        label: "panokseon command pavilion",
      });
    }
    const halfW = vSpec && vSpec.deckHalfX > 0 ? vSpec.deckHalfX : tSpec ? tSpec[0] : 0;
    const halfD = vSpec && vSpec.deckHalfZ > 0 ? vSpec.deckHalfZ : tSpec ? tSpec[1] : 0;
    const deckH = vSpec && vSpec.deckHalfX > 0 ? vSpec.deckY : tSpec ? tSpec[2] : 0;
    if (halfW <= 0 || halfD <= 0) continue;
    decks.push({
      x: p.x,
      z: p.z,
      halfW: halfW * sc,
      halfD: halfD * sc,
      rotY: p.rotY ?? 0,
      deckY: baseY + deckH * sc,
      kind: p.type,
    });
    // Register sloped walkable boarding gangplank when boarding === "gangplank" on ship/warship
    if ((p.type === "ship" || p.type === "warship" || p.type === "turtle-ship" || p.type === "panokseon" || p.type === "atakebune") && p.boarding === "gangplank" && vSpec) {
      const sideSign = p.boardingSide === "port" ? -1 : 1;
      const run = Math.max(2.6, vSpec.deckY * 1.65) * sc;
      const hullEdge = vSpec.width * 0.45 * sc;
      const localX = (p.type === "warship" ? -4.2 : 0.2) * sc;
      const localZ = sideSign * (hullEdge + run * 0.5);
      const rot = p.rotY ?? 0;
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const gx = p.x + localX * cosR + localZ * sinR;
      const gz = p.z - localX * sinR + localZ * cosR;
      const topY = baseY + deckH * sc;
      const shoreY = Math.max(0, baseY);
      decks.push({
        x: gx,
        z: gz,
        halfW: 0.52 * sc,
        halfD: run * 0.5,
        rotY: rot,
        deckY: (topY + shoreY) * 0.5,
        slopeAxis: "z",
        // On starboard (+Z), -halfD touches hull (topY) and +halfD touches shore (shoreY); mirrored on port (-Z)
        deckYStart: sideSign > 0 ? topY : shoreY,
        deckYEnd: sideSign > 0 ? shoreY : topY,
        kind: `${p.type}-gangplank`,
      });
    }
  }

  for (const sp of scene3d.setPieces ?? []) {
    const hasBoatHullPart = (sp.parts ?? []).some(pt => pt.shape === "boat-hull");
    if (!isDeckSetPiece(sp)) continue;
    const sc = sp.scale ?? 1;
    let maxHalfW = 0;
    let maxHalfD = 0;
    let topY = -Infinity;
    for (const pt of sp.parts ?? []) {
      const w = (pt.size?.[0] ?? 0) * sc;
      const h = (pt.size?.[1] ?? 0) * sc;
      const d = (pt.size?.[2] ?? 0) * sc;
      if (pt.shape === "boat-hull") {
        const floorFrac = BOAT_HULL_FLOOR_FRAC[pt.hullStyle ?? "skiff"] ?? 0.333;
        const cockpitY = sp.pos[1] + (pt.pos?.[1] ?? 0) * sc + h * floorFrac;
        maxHalfW = Math.max(maxHalfW, Math.abs(pt.pos?.[0] ?? 0) * sc + w * 0.42);
        maxHalfD = Math.max(maxHalfD, Math.abs(pt.pos?.[2] ?? 0) * sc + d * 0.42);
        topY = Math.max(topY, cockpitY);
        continue;
      }
      if (isWalkableDeckPart(sp, pt)) {
        const partTop = sp.pos[1] + (pt.pos?.[1] ?? 0) * sc + h / 2;
        maxHalfW = Math.max(maxHalfW, Math.abs(pt.pos?.[0] ?? 0) * sc + w / 2);
        maxHalfD = Math.max(maxHalfD, Math.abs(pt.pos?.[2] ?? 0) * sc + d / 2);
        topY = Math.max(topY, partTop);
      }
    }
    if (maxHalfW > 0 && maxHalfD > 0 && Number.isFinite(topY)) {
      decks.push({
        x: sp.pos[0],
        z: sp.pos[2],
        halfW: maxHalfW,
        halfD: maxHalfD,
        rotY: sp.rotY ?? 0,
        deckY: hasBoatHullPart ? topY : Math.max(0, topY),
        kind: sp.name ?? (hasBoatHullPart ? "boat-hull" : "deck"),
      });
    }
  }

  return {
    isRoom,
    isVehicleInterior,
    isUnderwater,
    isSpace,
    isMicro,
    isOutdoor,
    waterLayout,
    waterY,
    decks,
    solidVolumes,
    isPointInWater,
  };
}

/** Returns the label of the first permanent solid roof/superstructure intersecting a character at `(x, y, z)`, or `undefined`. */
export function solidVolumeAt(
  zones: Pick<WorldZones, "solidVolumes">,
  x: number,
  y: number,
  z: number,
  charHeight = 1.75,
): string | undefined {
  const charTop = y + charHeight;
  for (const v of zones.solidVolumes) {
    if (charTop <= v.minY || y >= v.maxY) continue;
    const a = -v.rotY;
    const rx = x - v.x;
    const rz = z - v.z;
    const lx = rx * Math.cos(a) + rz * Math.sin(a);
    const lz = -rx * Math.sin(a) + rz * Math.cos(a);
    if (lx >= v.minX && lx <= v.maxX && lz >= v.minZ && lz <= v.maxZ) {
      return v.label;
    }
  }
  return undefined;
}

/** Highest walkable ship/boat/island/platform deck height covering `(x, z)`, or `undefined` if none covers it. */
export function deckSupportAt(zones: Pick<WorldZones, "decks">, x: number, z: number): number | undefined {
  let top: number | undefined;
  for (const d of zones.decks) {
    const a = -d.rotY;
    const rx = x - d.x;
    const rz = z - d.z;
    const lx = rx * Math.cos(a) + rz * Math.sin(a);
    const lz = -rx * Math.sin(a) + rz * Math.cos(a);
    if (Math.abs(lx) <= d.halfW && Math.abs(lz) <= d.halfD) {
      let y = d.deckY;
      if (d.slopeAxis && d.deckYStart !== undefined && d.deckYEnd !== undefined) {
        const span = d.slopeAxis === "x" ? d.halfW : d.halfD;
        const coord = d.slopeAxis === "x" ? lx : lz;
        const t = span > 1e-5 ? Math.max(0, Math.min(1, (coord + span) / (2 * span))) : 0.5;
        y = d.deckYStart + (d.deckYEnd - d.deckYStart) * t;
      }
      top = top === undefined ? y : Math.max(top, y);
    }
  }
  return top;
}

/** Highest walkable ship/boat/island deck height covering `(x, z)`, or `0` if none covers it. */
export function deckHeightAt(zones: Pick<WorldZones, "decks">, x: number, z: number): number {
  return deckSupportAt(zones, x, z) ?? 0;
}

/**
 * Deterministically snaps indoor wall-mounted dressing flush against the nearest room wall plane
 * when authored close to a wall, preventing floating frames or clocks.
 */
export function snapWallDressingPos(
  pos: readonly [number, number, number],
  isRoom: boolean,
): [number, number, number] {
  if (!isRoom) return [pos[0], pos[1], pos[2]];
  let [x, y, z] = pos;
  if (z <= -7.2) {
    z = ROOM_WALL_BOUNDS.backZ + 0.06;
  } else if (x <= -11.5) {
    x = ROOM_WALL_BOUNDS.leftX + 0.06;
  } else if (x >= 11.5) {
    x = ROOM_WALL_BOUNDS.rightX - 0.06;
  }
  return [x, y, z];
}

const CHAR_SPOT_X: Record<string, number> = { left: -1.8, center: 0, right: 1.8 };

function characterPos(ch: CharacterSpec): [number, number] {
  const x = ch.x ?? CHAR_SPOT_X[ch.position ?? "center"] ?? 0;
  const z = ch.z ?? 0;
  return [x, z];
}

export type PlacementValidationResult = {
  errors: string[];
  warnings: string[];
};

/**
 * Validates real-world spatial placement for all props, dressing, animals, and characters in a 3D scene.
 * Returns blocking `errors` for physically impossible placements and advisory `warnings` for unusual ones.
 */
export function validateWorldPlacement(
  sceneId: string,
  scene3d: Scene3dSpec,
  characters: ReadonlyArray<CharacterSpec> = [],
  modelDomains?: Record<string, PlacementDomain>,
): PlacementValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if ((scene3d as { placement?: "logical" | "free" }).placement === "free") {
    return { errors, warnings };
  }

  const zones = worldZonesFor(scene3d);

  // 1. Props
  for (const pr of scene3d.props ?? []) {
    if ((pr as { placement?: "logical" | "free" }).placement === "free") continue;
    const catDomain = pr.type === "model" && pr.model ? modelDomains?.[pr.model] : undefined;
    const domain = propDomain(pr.type, catDomain);
    const px = pr.x;
    const pz = pr.z;
    const label = pr.type === "model" && pr.model ? `model "${pr.model}"` : `"${pr.type}"`;

    if (domain === "water-surface") {
      if (zones.isRoom || zones.isVehicleInterior) {
        errors.push(`scene ${sceneId}: watercraft ${label} cannot be placed inside an indoor enclosure; use an outdoor water layout or set placement: "free"`);
      } else if (zones.waterLayout === "none") {
        errors.push(`scene ${sceneId}: watercraft ${label} at z=${pz} has no water in the scene — add water: { layout: "horizon" } with z <= -8.5 (or water: { layout: "full" } for open sea)`);
      } else if (!zones.isPointInWater(px, pz)) {
        const hint =
          zones.waterLayout === "horizon"
            ? `horizon water starts at z <= ${WATER_LAYOUT_METRICS.horizon.waterMaxZ}; move it to z <= -8.5`
            : `${zones.waterLayout} water starts at z >= ${WATER_LAYOUT_METRICS[zones.waterLayout === "river-bank" ? "river-bank" : "ocean-front"].waterMinZ}; move it into the water or switch to water.layout: "horizon"`;
        errors.push(`scene ${sceneId}: watercraft ${label} at z=${pz} is on land (${hint})`);
      }
    } else if (domain === "underwater") {
      const okSubmarineOnWater = pr.type === "submarine" && zones.waterLayout !== "none" && zones.isPointInWater(px, pz);
      if (!zones.isUnderwater && !okSubmarineOnWater) {
        errors.push(`scene ${sceneId}: underwater prop ${label} requires enclosure.type: "underwater" or ground.kind: "seabed"${pr.type === "submarine" ? " (or placed in a water zone)" : ""}`);
      }
    } else if (domain === "space") {
      if (!zones.isSpace) {
        errors.push(`scene ${sceneId}: space prop ${label} requires enclosure.type: "space" (or set placement: "free")`);
      }
    } else if (domain === "airborne") {
      if (zones.isRoom || zones.isVehicleInterior || zones.isUnderwater) {
        errors.push(`scene ${sceneId}: airborne prop ${label} cannot be placed inside an indoor or underwater enclosure`);
      }
    } else if (domain === "island") {
      if (zones.waterLayout === "none" || !zones.isPointInWater(px, pz)) {
        errors.push(`scene ${sceneId}: "island" at z=${pz} must sit inside a water zone (set water.layout to "horizon", "ocean-front", "river-bank", or "full")`);
      }
    } else if (domain === "land-vehicle" || domain === "outdoor-land") {
      const margin = pr.type === "tree" ? 0.5 : 0;
      if (zones.isRoom || zones.isVehicleInterior) {
        errors.push(`scene ${sceneId}: outdoor prop ${label} cannot be placed inside an indoor room enclosure`);
      } else if (zones.isUnderwater || zones.isSpace) {
        errors.push(`scene ${sceneId}: land prop ${label} cannot be placed in an underwater or space world`);
      } else if (isZInWater(zones.waterLayout, pz, margin) && deckSupportAt(zones, px, pz) === undefined) {
        errors.push(`scene ${sceneId}: land prop ${label} at (${px}, ${pz}) is inside the water zone (${zones.waterLayout}); move it onto land or an island/deck`);
      }
    }
  }

  // 1b. Tree/foliage setPieces must not sit in water without an island/deck
  const TREE_SET_PIECE_RE = /(^|_|-|\b)(tree|palm|pine|oak|cypress|willow|bamboo|bush|hedge|forest)($|_|-|\b)/i;
  for (const sp of scene3d.setPieces ?? []) {
    if (!TREE_SET_PIECE_RE.test(sp.name ?? "")) continue;
    const [sx, , sz] = sp.pos;
    if (isZInWater(zones.waterLayout, sz, 0.5) && deckSupportAt(zones, sx, sz) === undefined) {
      errors.push(`scene ${sceneId}: tree/foliage setPiece "${sp.name}" at (${sx}, ${sz}) is inside the water zone (${zones.waterLayout}); move it onto land or an island`);
    }
  }

  // 2. Dressing
  for (const d of scene3d.dressing ?? []) {
    if ((d as { placement?: "logical" | "free" }).placement === "free") continue;
    const domain = dressingDomain(d.kind);
    const [dx, , dz] = d.pos;
    if (domain === "wall-mounted") {
      if (!zones.isRoom && !zones.isVehicleInterior) {
        errors.push(`scene ${sceneId}: wall-mounted dressing "${d.kind}" at (${dx}, ${dz}) requires a room enclosure (cannot float in an open outdoor scene)`);
      }
    } else if (domain === "land-vehicle" || domain === "outdoor-land") {
      if (zones.isRoom || zones.isVehicleInterior) {
        errors.push(`scene ${sceneId}: outdoor dressing "${d.kind}" cannot be placed inside a room enclosure`);
      } else if (zones.isPointInWater(dx, dz) && deckSupportAt(zones, dx, dz) === undefined) {
        errors.push(`scene ${sceneId}: land dressing "${d.kind}" at (${dx}, ${dz}) is inside the water zone (${zones.waterLayout}); move it onto land`);
      }
    } else if (domain === "indoor-floor") {
      if (zones.isPointInWater(dx, dz) && deckSupportAt(zones, dx, dz) === undefined) {
        errors.push(`scene ${sceneId}: indoor furniture "${d.kind}" at (${dx}, ${dz}) is inside the water zone (${zones.waterLayout})`);
      } else if (zones.isOutdoor) {
        warnings.push(`scene ${sceneId}: indoor furniture "${d.kind}" is placed in an outdoor scene; add enclosure: { type: "room" } or set placement: "free" if intentional`);
      }
    }
  }

  // 3. Animals
  for (const a of scene3d.animals ?? []) {
    if ((a as { placement?: "logical" | "free" }).placement === "free") continue;
    const domain = animalDomain(a.species);
    const [ax, , az] = a.pos;
    if (domain === "underwater") {
      const inSurfaceWater = zones.waterLayout !== "none" && zones.isPointInWater(ax, az);
      if (!zones.isUnderwater && !inSurfaceWater) {
        errors.push(`scene ${sceneId}: aquatic animal "${a.species}" at (${ax}, ${az}) requires an underwater scene or placement inside a water zone`);
      }
    } else if (domain === "land-actor") {
      if (zones.isUnderwater || zones.isSpace) {
        errors.push(`scene ${sceneId}: land animal "${a.species}" cannot be placed in an underwater or space world`);
      } else if (zones.isPointInWater(ax, az) && deckSupportAt(zones, ax, az) === undefined) {
        errors.push(`scene ${sceneId}: land animal "${a.species}" at (${ax}, ${az}) is standing in water with no ship deck or island beneath it`);
      }
    }
  }

  // 4. Characters standing unsupported in water
  if (zones.isOutdoor && zones.waterLayout !== "none") {
    for (const ch of characters) {
      const [cx, cz] = characterPos(ch);
      if (zones.isPointInWater(cx, cz) && deckSupportAt(zones, cx, cz) === undefined && ch.y === undefined) {
        errors.push(`scene ${sceneId}: character "${ch.id ?? ch.role}" at (${cx}, ${cz}) is standing on water (${zones.waterLayout}) with no ship, boat, or island beneath them`);
      }
    }
  }

  return { errors, warnings };
}
