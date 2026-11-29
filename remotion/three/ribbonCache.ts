import * as THREE from "three";

export const RIBBON_CACHE_MAX = 512;
const cache = new Map<string, THREE.ShapeGeometry>();

/** Flat ribbon geometry shared per `key` (LRU-cached; evicted geometries are disposed). `outline` runs only on a miss. */
export function ribbonGeometry(key: string, outline: () => [number, number][]): THREE.ShapeGeometry {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const geo = new THREE.ShapeGeometry(new THREE.Shape(outline().map(([x, y]) => new THREE.Vector2(x, y))));
  cache.set(key, geo);
  if (cache.size > RIBBON_CACHE_MAX) {
    const oldest = cache.keys().next().value as string;
    cache.get(oldest)!.dispose();
    cache.delete(oldest);
  }
  return geo;
}
