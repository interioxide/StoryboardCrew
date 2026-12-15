/**
 * Canonical real-life physical scale registry for procedural watercraft, land vehicles,
 * and aircraft (`1 world unit ≈ 1 meter`, anchored to ~1.8u human character height).
 *
 * Pure TypeScript (no React or Three.js runtime imports) so it can be shared safely
 * across `remotion/three/`, `remotion/lib/`, and `src/`.
 */

export interface VehicleScaleSpec {
  /** Overall hull/body length along local X (meters / world units). */
  readonly length: number;
  /** Overall beam/width/wingspan along local Z (meters / world units). */
  readonly width: number;
  /** Hull or body structural height (excluding masts/antennas). */
  readonly height: number;
  /** Full visual height including masts, sails, tail fin, or rotor mast. */
  readonly totalHeight: number;
  /** Walkable deck elevation above vessel base Y (0 for non-walkable vehicles). */
  readonly deckY: number;
  /** Playable deck half-length along local X (0 for non-walkable vehicles). */
  readonly deckHalfX: number;
  /** Playable deck half-width along local Z (0 for non-walkable vehicles). */
  readonly deckHalfZ: number;
  /** Approximate 3D bounding sphere radius at `scale = 1`. */
  readonly boundingRadius: number;
  /** True when the vessel/vehicle is monumental (`boundingRadius >= 5u`) and merits cinematic establishing framing. */
  readonly monumental: boolean;
  /** Scale multiplier applied to legacy miniature procedural geometry when scaling uniformly (1 for custom-authored real-scale meshes). */
  readonly renderScale: number;
}

const HISTORIC_SHIP_ERAS = new Set(["ancient", "medieval", "renaissance"]);

export function isHistoricShipEra(era?: string): boolean {
  return era !== undefined && HISTORIC_SHIP_ERAS.has(era);
}

function makeSpec(spec: Omit<VehicleScaleSpec, "boundingRadius" | "monumental">): VehicleScaleSpec {
  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;
  const halfH = spec.totalHeight * 0.5;
  const boundingRadius = Math.hypot(halfL, halfW, halfH);
  return {
    ...spec,
    boundingRadius: +boundingRadius.toFixed(2),
    monumental: boundingRadius >= 5.0,
  };
}

/** Real-life physical scale table keyed by prop/dressing type (`ship-historic` vs `ship-modern` for era-aware ships). */
export const VEHICLE_SCALE_TABLE = {
  // Watercraft
  "wooden-skiff": makeSpec({
    length: 3.8,
    width: 1.25,
    height: 0.52,
    totalHeight: 0.65,
    deckY: 0.14,
    deckHalfX: 1.45,
    deckHalfZ: 0.55,
    renderScale: 1,
  }),
  "boat": makeSpec({
    length: 3.8,
    width: 1.25,
    height: 0.52,
    totalHeight: 0.65,
    deckY: 0.14,
    deckHalfX: 1.45,
    deckHalfZ: 0.55,
    renderScale: 1,
  }),
  "fishing-boat": makeSpec({
    length: 6.8,
    width: 2.1,
    height: 0.88,
    totalHeight: 2.35,
    deckY: 0.34,
    deckHalfX: 2.65,
    deckHalfZ: 0.92,
    renderScale: 1,
  }),
  "ship-historic": makeSpec({
    length: 16.5,
    width: 5.2,
    height: 3.8,
    totalHeight: 11.8,
    deckY: 2.08,
    deckHalfX: 5.4,
    deckHalfZ: 2.25,
    renderScale: 1,
  }),
  "ship-modern": makeSpec({
    length: 20.0,
    width: 5.6,
    height: 3.2,
    totalHeight: 8.6,
    deckY: 2.48,
    deckHalfX: 7.4,
    deckHalfZ: 2.45,
    renderScale: 1,
  }),
  "warship": makeSpec({
    length: 22.0,
    width: 4.6,
    height: 2.8,
    totalHeight: 9.2,
    deckY: 2.18,
    deckHalfX: 8.2,
    deckHalfZ: 2.05,
    renderScale: 1,
  }),

  // Land vehicles
  "motorcycle": makeSpec({
    length: 2.1,
    width: 0.82,
    height: 1.15,
    totalHeight: 1.15,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 1.0,
  }),
  "car": makeSpec({
    length: 4.6,
    width: 1.85,
    height: 1.45,
    totalHeight: 1.45,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 1.0,
  }),
  "jeepney": makeSpec({
    length: 6.4,
    width: 2.05,
    height: 2.3,
    totalHeight: 2.3,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 1.72,
  }),
  "tank": makeSpec({
    length: 7.6,
    width: 3.4,
    height: 2.55,
    totalHeight: 2.55,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 2.15,
  }),
  "bus": makeSpec({
    length: 11.0,
    width: 2.55,
    height: 3.05,
    totalHeight: 3.05,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 2.25,
  }),
  "train": makeSpec({
    length: 16.0,
    width: 3.05,
    height: 3.5,
    totalHeight: 3.5,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 2.5,
  }),

  // Aircraft
  "helicopter": makeSpec({
    length: 10.5,
    width: 2.4,
    height: 3.2,
    totalHeight: 3.4,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 2.45,
  }),
  "fighter-jet": makeSpec({
    length: 13.5,
    width: 9.6,
    height: 3.6,
    totalHeight: 3.6,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 2.85,
  }),
  "airplane": makeSpec({
    length: 24.0,
    width: 22.0,
    height: 6.8,
    totalHeight: 6.8,
    deckY: 0,
    deckHalfX: 0,
    deckHalfZ: 0,
    renderScale: 4.5,
  }),
} as const satisfies Record<string, VehicleScaleSpec>;

export type VehicleScaleKey = keyof typeof VEHICLE_SCALE_TABLE;

/** Resolves the real-life scale spec for a procedural prop/dressing type (era-aware for `"ship"`). */
export function getVehicleScale(type: string, era?: string): VehicleScaleSpec | null {
  if (type === "ship") {
    return isHistoricShipEra(era) ? VEHICLE_SCALE_TABLE["ship-historic"] : VEHICLE_SCALE_TABLE["ship-modern"];
  }
  if (type in VEHICLE_SCALE_TABLE) {
    return VEHICLE_SCALE_TABLE[type as VehicleScaleKey];
  }
  return null;
}

/** True when a placed prop represents a monumental vessel/vehicle/aircraft (`scaled boundingRadius >= 5u`). */
export function isMonumentalProp(prop: { type: string; scale?: number }, era?: string): boolean {
  const spec = getVehicleScale(prop.type, era);
  if (!spec) return false;
  const sc = prop.scale ?? 1;
  return spec.boundingRadius * sc >= 5.0;
}
