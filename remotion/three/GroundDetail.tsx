/** Draws what lies on natural ground, one draw for each kind of thing. */
import React from "react";
import * as THREE from "three";
import { BITS, type Bit, type Lying } from "../lib/groundDetail";
import type { Finish3d } from "../lib/finish";
import type { SurfaceMaterialKind } from "../lib/materials";
import { Copies, type Spot } from "./Copies";
import { made } from "./realistic/made";
import { boulder } from "./world/real/shapes";

const shape = (pos: number[], index: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};
/** A dry leaf about one unit long, lying on its edges with its tip curled up. */
function leaf(): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = [], n = 7;
  for (let i = 0; i <= n; i++) {
    const u = i / n, half = 0.3 * Math.sin(Math.PI * u ** 0.8) + 0.015, up = 0.05 + 0.3 * Math.max(0, u - 0.55) ** 1.4 + 0.05 * Math.sin(u * 9);
    pos.push(u - 0.5, up + 0.09 * Math.sin(Math.PI * u), -half, u - 0.5, up, 0, u - 0.5, up + 0.13 * Math.sin(Math.PI * u), half);
    if (i < n) for (const k of [0, 1]) { const a = i * 3 + k; index.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); }
  }
  return shape(pos, index);
}
/** A bent twig with one fork. */
function twig(): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = [];
  const stick = (pts: readonly (readonly [number, number, number])[], thick: number) => {
    const start = pos.length / 3;
    pts.forEach(([x, y, z], i) => { const r = thick * (1 - (0.6 * i) / pts.length); for (let k = 0; k < 5; k++) { const a = k * 1.2566; pos.push(x, y + r * Math.sin(a), z + r * Math.cos(a)); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) { const a = start + i * 5 + k, b = start + i * 5 + ((k + 1) % 5); index.push(a, a + 5, b, b, a + 5, b + 5); }
  };
  stick([[-0.5, 0.03, 0], [-0.2, 0.035, 0.05], [0.12, 0.03, -0.01], [0.5, 0.05, 0.07]], 0.028);
  stick([[-0.05, 0.035, 0.03], [0.1, 0.05, 0.14], [0.26, 0.07, 0.24]], 0.018);
  return shape(pos, index);
}
/** A ribbed shell, open side down. */
function shell(): THREE.BufferGeometry {
  const pos: number[] = [0, 0.04, -0.42], index: number[] = [], [turns, rings] = [22, 5];
  for (let r = 1; r <= rings; r++) for (let t = 0; t <= turns; t++) {
    const q = r / rings, a = (t / turns - 0.5) * 2.7, rib = 1 + 0.05 * Math.cos(t * Math.PI), out = 0.95 * q * (0.86 + 0.14 * Math.cos(a)) * rib;
    pos.push(Math.sin(a) * out * 0.62, 0.04 + 0.3 * Math.sin(Math.PI * Math.min(1, q * 0.94)) * rib, -0.42 + Math.cos(a) * out);
  }
  for (let t = 0; t < turns; t++) index.push(0, 1 + t, 2 + t);
  for (let r = 0; r < rings - 1; r++) for (let t = 0; t < turns; t++) { const a = 1 + r * (turns + 1) + t, b = a + turns + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  return shape(pos, index);
}
/** A low weed: narrow leaves spreading from one root. */
function weed(): THREE.BufferGeometry {
  const pos: number[] = [], index: number[] = [];
  for (let l = 0; l < 11; l++) {
    const a = l * 2.4, [c, s] = [Math.cos(a), Math.sin(a)], long = 0.5 + 0.35 * ((l * 0.618) % 1), high = 0.35 + 0.6 * ((l * 0.382) % 1), start = pos.length / 3;
    for (let i = 0; i <= 4; i++) { const u = i / 4, w = 0.075 * Math.sin(Math.PI * (0.15 + 0.85 * u)), y = high * u * (1.5 - 0.75 * u); pos.push(c * long * u - s * w, y, s * long * u + c * w, c * long * u + s * w, y, s * long * u - c * w); }
    for (let i = 0; i < 4; i++) { const k = start + i * 2; index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k, k + 2, k + 1, k + 2, k + 3, k + 1); }
  }
  // Lit from above on both faces, as grass is; a leaf seen from behind would turn black.
  const g = shape(pos, index);
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
const SHAPES: Record<Bit, () => THREE.BufferGeometry> = { leaf, twig, pebble: () => boulder("pebble"), stone: () => boulder("lying"), shell, weed };
const MADE_OF: Record<Bit, SurfaceMaterialKind> = { leaf: "foliage", twig: "bark", pebble: "stone", stone: "stone", shell: "ceramic", weed: "foliage" };
const ready = new Map<Bit, THREE.BufferGeometry>();
const shapeOf = (k: Bit) => { if (!ready.has(k)) ready.set(k, SHAPES[k]()); return ready.get(k)!; };

/** Where a thing lies now: the ground's height there, and 1 shown to 0 gone. */
export type Stands = (b: Lying) => { y: number; show: number };
const ON_FLAT: Stands = () => ({ y: 0, show: 1 });

/** `wet` 0 dry to 1 rained on. `stands` may change from frame to frame; without it all lie on flat ground. */
export const GroundDetail: React.FC<{ bits: readonly Lying[]; colours: Finish3d["ground_colours"]; wet: number; stands?: Stands }> = ({ bits, colours, wet, stands = ON_FLAT }) => {
  const kinds = React.useMemo(() => BITS.map(kind => ({ kind, own: bits.filter(b => b.kind === kind) })).filter(k => k.own.length > 0), [bits]);
  const spots = React.useMemo(() => kinds.map(({ kind, own }) => own.map((b): Spot => {
    const { y, show } = stands(b), stone = kind === "pebble" || kind === "stone", size = b.size * show;
    // Stones sit a little way into the ground.
    return { x: b.x, y: y + b.up * show + (stone ? size * 0.25 : 0), z: b.z, tall: size * (stone ? 0.55 + 0.3 * b.tone : 1), wide: size, turn: b.turn, tone: b.tone };
  })), [kinds, stands]);
  return <>{kinds.map(({ kind }, i) => (
    <Copies key={kind} geometry={shapeOf(kind)} spots={spots[i]!} tint>
      <meshStandardMaterial {...made(MADE_OF[kind])} color={new THREE.Color(colours[kind]).multiplyScalar(1 - 0.4 * wet)} roughness={0.9 - 0.45 * wet} side={kind === "weed" ? THREE.FrontSide : THREE.DoubleSide} envMapIntensity={0.5} />
    </Copies>
  ))}</>;
};
