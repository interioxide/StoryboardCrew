import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { scaleBoxUvs } from "./geo/uv.ts";

const beveledBoxCache = new Map<string, RoundedBoxGeometry>();

/**
 * Cached low-segment (segments = 2) beveled box geometry so PBR light catches edges cleanly
 * without rebuilding buffers or blowing up CPU triangle counts. Optionally projects UVs into
 * physical world meters so procedural textures never stretch on elongated beams or small props.
 */
export function getBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  maxRadius = 0.032,
  worldUv = true,
): RoundedBoxGeometry {
  const minDim = Math.max(0.004, Math.min(w, h, d));
  const r = Math.min(maxRadius, minDim * 0.22);
  const key = `${w.toFixed(3)}x${h.toFixed(3)}x${d.toFixed(3)}r${r.toFixed(4)}u${worldUv ? 1 : 0}`;
  const hit = beveledBoxCache.get(key);
  if (hit) return hit;
  const geo = new RoundedBoxGeometry(w, h, d, 3, r);
  if (worldUv) scaleBoxUvs(geo, 1.0);
  beveledBoxCache.set(key, geo);
  return geo;
}
