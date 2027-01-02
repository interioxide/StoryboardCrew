import * as THREE from "three";

export const INK = "#1D1D1F";

/** Per-axis hull scale so a thickness (world units) gives the same line weight on big and small objects. Flat axes stay 1. */
export function inkHullScale(size: [number, number, number], thickness: number): [number, number, number] {
  return size.map(a => (a > 1e-4 ? 1 + (2 * thickness) / a : 1)) as [number, number, number];
}

const HULL_MATERIAL = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const CREASE_MATERIAL = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.78 });
const SUBTLE_CREASE_MATERIAL = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.24 });
const creaseCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();
const subtleCreaseCache = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();

export type InkOutlinePlan = {
  hull: boolean;
  creases: boolean;
  thresholdDeg: number;
  subtle: boolean;
};

/** Resolves what ink geometry to emit for a given style-bible `ink_outlines` mode. */
export function inkOutlinePlan(mode: "off" | "subtle" | "toon", allowCreases = true): InkOutlinePlan {
  if (mode === "off") return { hull: false, creases: false, thresholdDeg: 35, subtle: false };
  if (mode === "subtle") return { hull: false, creases: allowCreases, thresholdDeg: 42, subtle: true };
  return { hull: true, creases: allowCreases, thresholdDeg: 35, subtle: false };
}

/** Each mesh's transform relative to `root`, so hull/crease copies line up when added as root's siblings. */
function forEachMeshRelative(root: THREE.Object3D, fn: (mesh: THREE.Mesh, rel: THREE.Matrix4) => void, owner?: string) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.ink === false) return;
    // A mesh already outlined by a nested ink wrapper is skipped by outer wrappers.
    if (m.userData.inkOwner && m.userData.inkOwner !== owner) return;
    fn(m, inv.clone().multiply(m.matrixWorld));
  });
}

function wrap(rel: THREE.Matrix4, child: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.copy(rel);
  g.add(child);
  return g;
}

/**
 * Inverted-hull ink silhouette: for each mesh in `object`, a back-faced ink copy scaled out by `thickness`
 * about the geometry's own centre. Shares geometry, never mutates `object`.
 */
export function buildInkHull(object: THREE.Object3D, thickness: number, owner?: string): THREE.Group {
  const out = new THREE.Group();
  forEachMeshRelative(object, (mesh, rel) => {
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const k = inkHullScale([size.x, size.y, size.z], thickness);
    const hull = new THREE.Mesh(geo, HULL_MATERIAL);
    hull.scale.set(...k);
    hull.position.set(centre.x * (1 - k[0]), centre.y * (1 - k[1]), centre.z * (1 - k[2]));
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.userData.ink = false;
    out.add(wrap(rel, hull));
  }, owner);
  return out;
}

/** Crease lines (edges sharper than `thresholdDeg`) for each mesh in `object`; edge geometry is cached per source geometry. */
export function buildInkCreases(object: THREE.Object3D, thresholdDeg = 35, owner?: string, subtle = false): THREE.Group {
  const out = new THREE.Group();
  const cache = subtle ? subtleCreaseCache : creaseCache;
  const mat = subtle ? SUBTLE_CREASE_MATERIAL : CREASE_MATERIAL;
  forEachMeshRelative(object, (mesh, rel) => {
    let edges = cache.get(mesh.geometry);
    if (!edges) {
      edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
      cache.set(mesh.geometry, edges);
    }
    const lines = new THREE.LineSegments(edges, mat);
    lines.userData.ink = false;
    out.add(wrap(rel, lines));
  }, owner);
  return out;
}

/** Tags every not-yet-owned mesh under `root` as outlined by `owner`, so outer ink wrappers skip it. */
export function claimInkMeshes(root: THREE.Object3D, owner: string): void {
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.userData.ink !== false && !m.userData.inkOwner) m.userData.inkOwner = owner;
  });
}
