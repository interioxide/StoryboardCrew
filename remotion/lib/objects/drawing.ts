/**
 * The drawing rules that make parts read as solid illustrated objects: textures laid out in metres
 * (never stretched by a part's size) and shading that darkens the foot and undersides.
 */
import * as THREE from "three";

export type Surface = "wood" | "stone" | "weave" | "clay" | "metal" | "plaster" | "tile" | "cloth" | "glow" | "plain";

/** Metres covered by one repeat of each surface pattern. */
export const TILE_METRES: Record<Surface, number> = {
  wood: 0.5, stone: 0.9, weave: 0.22, clay: 0.6, metal: 0.5, plaster: 1.2, tile: 0.7, cloth: 0.3, glow: 1, plain: 1,
};

/** Darkest tone at the foot of an object, and the height (as part of the object) where it fades out. */
export const FOOT_SHADE = 0.62;
const FOOT_REACH = 0.4;
/** Extra darkening where a part meets another, and how far from the joint it reaches (metres). */
const CORNER_SHADE = 0.24;
const CORNER_REACH = 0.1;

const SURFACES: Record<string, Surface> = {
  matte: "plain", plastic: "plain", ceramic: "plain", wood: "wood", stone: "stone", rock: "plaster",
  plaster: "plaster", stucco: "plaster", metal: "metal", fabric: "cloth",
};
/** The drawn surface for a set-piece material, or null when the material keeps its own look (glass, brick, fur…). */
export const surfaceFor = (material: string | undefined): Surface | null => SURFACES[material ?? "matte"] ?? null;

/**
 * Returns a copy of `geo` (already placed in the object's space) with box-projected texture coordinates
 * and vertex shading. On each face the pattern's grain (u) runs along the part's longer side.
 */
export function drawn(
  geo: THREE.BufferGeometry,
  surface: Surface,
  objectHeight: number,
  /** `toObject` places a part's own geometry in the object; `neighbours` are the other parts it meets. */
  { toObject, neighbours = [] }: { toObject?: THREE.Matrix4; neighbours?: THREE.Box3[] } = {},
): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo.clone();
  out.computeBoundingBox();
  const size = out.boundingBox!.getSize(new THREE.Vector3()).toArray();
  const pos = out.getAttribute("position") as THREE.BufferAttribute;
  const nor = out.getAttribute("normal") as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  const color = new Float32Array(pos.count * 3);
  const tile = TILE_METRES[surface];
  const reach = Math.max(0.05, objectHeight * FOOT_REACH);
  const at = new THREE.Vector3();
  const up = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  if (toObject) turn.getNormalMatrix(toObject);
  for (let t = 0; t < pos.count; t += 3) {
    // Project each triangle along the axis it faces most.
    const sum = [0, 1, 2].map(a => Math.abs(nor.getComponent(t, a) + nor.getComponent(t + 1, a) + nor.getComponent(t + 2, a)));
    const facing = sum.indexOf(Math.max(...sum));
    let [u, v] = [0, 1, 2].filter(a => a !== facing) as [number, number];
    // Clay is banded around the pot, so its bands stay level.
    if (surface !== "clay" && size[v]! > size[u]!) [u, v] = [v, u];
    for (let i = t; i < t + 3; i++) {
      uv[i * 2] = pos.getComponent(i, u) / tile;
      uv[i * 2 + 1] = pos.getComponent(i, v) / tile;
      at.fromBufferAttribute(pos, i);
      up.fromBufferAttribute(nor, i);
      if (toObject) {
        at.applyMatrix4(toObject);
        up.applyMatrix3(turn).normalize();
      }
      const k = Math.max(0, Math.min(1, at.y / reach));
      let shade = surface === "glow" ? 1 : FOOT_SHADE + (1 - FOOT_SHADE) * k * (2 - k);
      if (surface !== "glow" && up.y < -0.4) shade *= 0.72;
      const gap = neighbours.reduce((min, box) => Math.min(min, box.distanceToPoint(at)), CORNER_REACH);
      shade *= 1 - CORNER_SHADE * (1 - gap / CORNER_REACH);
      color.set([shade, shade, shade], i * 3);
    }
  }
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return out;
}

/** Width of a library object's ink edge, in metres. */
export const INK_WIDTH = 0.016;

/**
 * The ink edge of one part: its surface pushed out by `width` (drawn back faces only). Normals are averaged
 * where vertices meet, so hard corners stay closed.
 */
export function inkShell(geo: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const source = geo.index ? geo.toNonIndexed() : geo;
  const pos = source.getAttribute("position") as THREE.BufferAttribute;
  const nor = source.getAttribute("normal") as THREE.BufferAttribute;
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const normals = new Map<string, THREE.Vector3>();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    (normals.get(k) ?? normals.set(k, new THREE.Vector3()).get(k)!).add(n.fromBufferAttribute(nor, i));
  }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    n.copy(normals.get(key(i))!).normalize().multiplyScalar(width);
    out.set([pos.getX(i) + n.x, pos.getY(i) + n.y, pos.getZ(i) + n.z], i * 3);
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute("position", new THREE.BufferAttribute(out, 3));
  return shell;
}

/** How much of its own colour a library object gives off so it stays readable after dark. */
export const NIGHT_LIFT = 0.3;
export const isNightLighting = (lighting: string | undefined): boolean => /night|moon/i.test(lighting ?? "");
