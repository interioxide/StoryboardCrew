import type {
  AnimalSpecies,
  CharacterSpec,
  DressingKind,
  Prop3dSpec,
  Scene3dSpec,
  WaterModuleSpec,
} from "../../src/script/scriptJson.js";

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

const WATER_SURFACE_PROPS = new Set<string>(["ship", "warship", "boat", "fishing-boat", "wooden-skiff"]);
const UNDERWATER_ONLY_PROPS = new Set<string>([
  "jellyfish", "octopus", "sea-turtle", "manta-ray", "anglerfish",
  "coral-reef", "kelp-forest", "shipwreck", "hydrothermal-vent",
]);
const SPACE_ONLY_PROPS = new Set<string>([
  "planet", "sun", "moon", "black-hole", "asteroid", "comet", "nebula-cloud", "spaceship", "space-station",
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
  kind: string;
};

/** Conservative walkable deck footprint `[halfW, halfD, deckY]` at scale 1 for vessels and islands. */
const DECK_SPECS: Record<string, readonly [number, number, number]> = {
  ship: [1.85, 0.9, 0.96],
  warship: [2.2, 0.95, 0.95],
  boat: [1.1, 0.55, 0.45],
  "fishing-boat": [1.25, 0.55, 0.35],
  "wooden-skiff": [1.0, 0.48, 0.32],
  island: [2.1, 2.1, 0.7],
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
  isPointInWater: (x: number, z: number) => boolean;
};

/** Compute the active spatial zones (water, land, walls, decks) for a 3D scene. */
export function worldZonesFor(scene3d: Pick<Scene3dSpec, "enclosure" | "ground" | "water" | "envPalette" | "props" | "setPieces">): WorldZones {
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

  const isPointInWater = (_x: number, z: number): boolean => {
    if (waterLayout === "full") return true;
    if (waterLayout === "ocean-front") return z >= WATER_LAYOUT_METRICS["ocean-front"].waterMinZ;
    if (waterLayout === "river-bank") return z >= WATER_LAYOUT_METRICS["river-bank"].waterMinZ;
    if (waterLayout === "horizon") return z <= WATER_LAYOUT_METRICS.horizon.waterMaxZ;
    return false;
  };

  const decks: DeckSupport[] = [];
  for (const p of scene3d.props ?? []) {
    const spec = DECK_SPECS[p.type];
    if (!spec) continue;
    const sc = p.scale ?? 1;
    const baseY = p.y ?? (p.type === "island" ? 0 : waterY);
    decks.push({
      x: p.x,
      z: p.z,
      halfW: spec[0] * sc,
      halfD: spec[1] * sc,
      rotY: p.rotY ?? 0,
      deckY: baseY + spec[2] * sc,
      kind: p.type,
    });
  }

  const DECK_SET_PIECE_RE = /(deck|pier|dock|platform|bridge|barge|raft|hull|ship|boat|destroyer|carrier|island|isle|jetty|wharf|gangplank)/i;
  for (const sp of scene3d.setPieces ?? []) {
    if (!DECK_SET_PIECE_RE.test(sp.name ?? "")) continue;
    const sc = sp.scale ?? 1;
    let maxHalfW = 0;
    let maxHalfD = 0;
    let topY = -Infinity;
    for (const pt of sp.parts ?? []) {
      const w = (pt.size?.[0] ?? 0) * sc;
      const h = (pt.size?.[1] ?? 0) * sc;
      const d = (pt.size?.[2] ?? 0) * sc;
      // Only treat wide horizontal deck/platform slabs as walkable decks (not tall superstructures/cabins)
      if (w < 1.5 || d < 1.5 || h > 1.35) continue;
      const partTop = sp.pos[1] + (pt.pos?.[1] ?? 0) * sc + h / 2;
      if (partTop >= -0.15 && partTop <= 1.35) {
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
        deckY: Math.max(0, topY),
        kind: sp.name ?? "deck",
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
    isPointInWater,
  };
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
      top = top === undefined ? d.deckY : Math.max(top, d.deckY);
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
      if (zones.isRoom || zones.isVehicleInterior) {
        errors.push(`scene ${sceneId}: outdoor prop ${label} cannot be placed inside an indoor room enclosure`);
      } else if (zones.isUnderwater || zones.isSpace) {
        errors.push(`scene ${sceneId}: land prop ${label} cannot be placed in an underwater or space world`);
      } else if (zones.isPointInWater(px, pz) && deckSupportAt(zones, px, pz) === undefined) {
        errors.push(`scene ${sceneId}: land prop ${label} at (${px}, ${pz}) is inside the water zone (${zones.waterLayout}); move it onto land or an island/deck`);
      }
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
