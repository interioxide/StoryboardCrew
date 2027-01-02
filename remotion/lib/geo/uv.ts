import * as THREE from "three";

/**
 * Projects box/extrusion UVs into physical world-space meters based on each vertex's position and normal,
 * so brick, wood grain, stone, and fabric textures maintain consistent real-world density regardless of
 * object aspect ratio or size. Mutates `geo.attributes.uv` in place and returns `geo`.
 */
export function scaleBoxUvs<T extends THREE.BufferGeometry>(
  geo: T,
  tileMetres = 1.0,
): T {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!pos || !norm) return geo;

  const inv = 1 / Math.max(0.05, tileMetres);
  let uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uv || uv.count !== pos.count) {
    uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    geo.setAttribute("uv", uv);
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));

    // Triplanar dominant-axis projection in world meters
    if (ax >= ay && ax >= az) {
      uv.setXY(i, z * inv, y * inv);
    } else if (ay >= ax && ay >= az) {
      uv.setXY(i, x * inv, z * inv);
    } else {
      uv.setXY(i, x * inv, y * inv);
    }
  }
  uv.needsUpdate = true;
  return geo;
}
