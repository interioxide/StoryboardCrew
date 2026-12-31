/** Shapes of finished things. Those that can sag carry `aFlat`, where each point lay before it was bent. */
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pick } from "../../../lib/world/state";

const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => { if (!made.has(key)) made.set(key, make()); return made.get(key)!; };

/** A worn stone about one unit across from its middle, never the same for two names. */
export const boulder = (name: string): THREE.BufferGeometry => once(`boulder ${name}`, () => {
  const raw = new THREE.IcosahedronGeometry(1, 4);
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const g = mergeVertices(raw, 1e-4), p = g.getAttribute("position"), v = new THREE.Vector3();
  // Cut flat by a few planes and softened, as broken rock is.
  const cuts = Array.from({ length: 11 }, (_, i) => ({ n: new THREE.Vector3(pick(name, i) - 0.5, pick(name, i + 20) - 0.5, pick(name, i + 40) - 0.5).normalize(), d: 0.66 + 0.26 * pick(name, i + 60) }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const { n, d } of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over * 0.88); }
    v.multiplyScalar(1.12 + 0.03 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
});

/** Bends a shape lying along x, after keeping where its points were. `dip(x)` is how far down it goes there. */
export function bent(g: THREE.BufferGeometry, dip: (x: number) => number): THREE.BufferGeometry {
  const p = g.getAttribute("position");
  g.setAttribute("aFlat", p.clone());
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - dip(p.getX(i)));
  g.computeVertexNormals();
  return g;
}

/** A box from x0 to x1 with enough parts to bend smoothly; its underside is on y = 0. */
export function slab(x0: number, x1: number, h: number, w: number, y = 0): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, h, w, Math.max(1, Math.ceil((x1 - x0) / 0.6)), 1, 1);
  g.translate((x0 + x1) / 2, y + h / 2, 0);
  return g;
}

/** The bark of a trunk along x about its own middle, thinner to one end and never quite round. */
export function trunk(l: number, r: number, name: string): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.9, r, l, 26, Math.max(4, Math.ceil(l / 0.3)), true);
  g.rotateZ(Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], a = Math.atan2(z, y), s = pick(name, 3) * 9;
    const k = 1 + 0.035 * Math.sin(a * 3 + x * 0.9 + s) + 0.02 * Math.sin(a * 7 - x * 1.7) + 0.018 * Math.sin(x * 4.3 + a * 2 + s);
    p.setXYZ(i, x, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Splinters standing out of a broken end that faces +x, as wide as the trunk. */
export function splinters(r: number, name: string): THREE.BufferGeometry {
  const pos: number[] = [];
  const v = (x: number, y: number, z: number) => pos.push(x, y, z);
  for (let i = 0; i < 46; i++) {
    const [a, d] = [pick(name, i) * Math.PI * 2, r * 0.9 * Math.sqrt(pick(name, i + 60))], [y, z] = [Math.cos(a) * d, Math.sin(a) * d];
    const [w, long, tip] = [r * (0.09 + 0.13 * pick(name, i + 120)), r * (0.35 + 1.5 * pick(name, i + 180) ** 2), pick(name, i + 240) - 0.5];
    const base = [0, 1, 2, 3].map(k => [y + Math.cos(k * 1.57 + a) * w, z + Math.sin(k * 1.57 + a) * w * 0.6] as const);
    for (let k = 0; k < 4; k++) { const [p, q] = [base[k]!, base[(k + 1) % 4]!]; v(-0.1 * r, p[0], p[1]); v(-0.1 * r, q[0], q[1]); v(long, y + tip * w, z + tip * w); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Interlocking steel sheets along x from 0 to l and h high, folded in and out by `deep`. */
export const sheets = (l: number, h: number, deep = 0.2): THREE.BufferGeometry => once(`sheets ${l} ${h} ${deep}`, () => {
  const wave = 0.8, n = Math.max(1, Math.round(l / wave)), pitch = l / n;
  const line: [number, number][] = [];
  for (let i = 0; i < n; i++) for (const [u, d] of [[0, 0], [0.32, 0], [0.5, 1], [0.82, 1]] as const) line.push([(i + u) * pitch, d * deep]);
  line.push([l, 0]);
  const s = new THREE.Shape([...line.map(([x, z]) => new THREE.Vector2(x, z)), ...line.slice().reverse().map(([x, z]) => new THREE.Vector2(x, z + 0.035))]);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.scale(1, 1, -1);
  g.computeVertexNormals();
  return g;
});
