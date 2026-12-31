/** A finished house, whole or in the pieces a wave leaves of it, and a finished wooden boat. */
import React from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { pick } from "../../../lib/world/state";
import type { P3, Piece, WorldStyle } from "../../../lib/world/types";
import { Surface, type Stuff } from "../finish";
import { useGeometry } from "../Ground";

type Look = { finish: WorldStyle["finish"]; clip: THREE.Plane[] };
const f2 = (n: number) => n.toFixed(2);

const Block: React.FC<{ at: P3; size: P3; colour: string; stuff: Stuff; seed: number; clip: THREE.Plane[]; turn?: P3 }> = ({ at, size, colour, stuff, seed, clip, turn = [0, 0, 0] }) => (
  <mesh position={at} rotation={turn} castShadow receiveShadow><boxGeometry args={size} /><Surface colour={colour} stuff={stuff} seed={seed} clip={clip} /></mesh>
);

/** Corrugated roofing, its ribs running down the slope (z). */
export function roofing(l: number, w: number, thick = 0.05): THREE.BufferGeometry {
  const n = Math.max(6, Math.round(l / 0.11)), pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) for (const z of [-w / 2, w / 2]) for (const s of [1, -1]) pos.push(l * (i / n - 0.5), (s * thick) / 2 + 0.028 * Math.sin((i / n) * l * 28), z);
  for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; index.push(a, a + 2, b, b, a + 2, b + 2, a + 1, b + 1, a + 3, b + 1, b + 3, a + 3, a, b, a + 1, b, b + 1, a + 1, a + 2, a + 3, b + 2, b + 2, a + 3, b + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}
/** The three-sided top of an end wall, `thick` along x. */
export function gable(thick: number, up: number, w: number): THREE.BufferGeometry {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, up)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** Front, back, two ends, two halves of the roof: the order of `houseParts`. */
export const RealHousePiece: React.FC<{ piece: Piece; index: number; id: string; height: number } & Look> = ({ piece, index, id, height, finish, clip }) => {
  const [l, h, w] = piece.size, seed = pick(id, index + 3), tone = new THREE.Color(finish.plaster).multiplyScalar(0.86 + 0.2 * pick(id, 40)).getStyle();
  const wall = { colour: tone, stuff: "concrete" as const, seed, clip }, trim = { colour: finish.timber, stuff: "timber" as const, seed, clip };
  const up = height * 0.38;
  const shape = useGeometry(() => (index > 3 ? roofing(l, w) : gable(l, up - 0.06, w)), `${id}${index}${f2(l)}${f2(h)}${f2(w)}${f2(up)}`);
  if (index > 3) return <group position={piece.at} rotation={piece.turn}>
    <mesh geometry={shape} castShadow receiveShadow><Surface colour={finish.roof} stuff="paint" seed={seed} clip={clip} /></mesh>
    {/* Rafters, seen under the eaves and when the roof comes off. */}
    {Array.from({ length: 5 }, (_, i) => <Block key={i} at={[l * (i / 4 - 0.5) * 0.94, -0.1, 0]} size={[0.08, 0.13, w * 0.96]} {...trim} />)}
    <Block at={[0, -0.05, (index === 4 ? 1 : -1) * (w / 2 - 0.02)]} size={[l, 0.16, 0.04]} {...trim} />
  </group>;
  if (index > 1) return <group position={piece.at} rotation={piece.turn}>
    <Block at={[0, 0, 0]} size={[l, h, w]} {...wall} />
    <mesh geometry={shape} position={[0, h / 2, 0]} castShadow receiveShadow><Surface {...wall} /></mesh>
    <Opening at={[(index === 2 ? 1 : -1) * (l / 2), h * 0.08, 0]} wide={w * 0.24} tall={h * 0.36} turn={index === 2 ? Math.PI / 2 : -Math.PI / 2} finish={finish} clip={clip} seed={seed} />
    <Block at={[0, -h / 2 + 0.14, 0]} size={[l + 0.05, 0.28, w + 0.05]} colour={finish.concrete} stuff="concrete" seed={seed} clip={clip} />
  </group>;
  const out = index === 0 ? 1 : -1, face = out * (w / 2);
  return <group position={piece.at} rotation={piece.turn}>
    <Block at={[0, 0, 0]} size={[l, h, w]} {...wall} />
    <Block at={[0, -h / 2 + 0.14, 0]} size={[l + 0.05, 0.28, w + 0.05]} colour={finish.concrete} stuff="concrete" seed={seed} clip={clip} />
    {(index === 0 ? [-0.31, 0.31] : [-0.28, 0.1]).map(x => <Opening key={x} at={[l * x, h * 0.08, face]} wide={l * 0.17} tall={h * 0.36} turn={index === 0 ? 0 : Math.PI} finish={finish} clip={clip} seed={seed} />)}
    {index === 0 && <>
      <Block at={[0, -h * 0.11, face + 0.01]} size={[l * 0.2, h * 0.76, 0.06]} {...trim} />
      <Block at={[0, -h * 0.11, face + 0.035]} size={[l * 0.17, h * 0.72, 0.05]} colour={finish.hull} stuff="paint" seed={seed} clip={clip} />
      <Block at={[l * 0.06, -h * 0.12, face + 0.075]} size={[0.05, 0.05, 0.05]} colour={finish.steel} stuff="steel" seed={seed} clip={clip} />
      <Block at={[0, -h / 2 + 0.08, face + 0.4]} size={[l * 0.3, 0.16, 0.8]} colour={finish.concrete} stuff="concrete" seed={seed} clip={clip} />
    </>}
  </group>;
};
/** A window with its frame, bars and a sill, looking along +z before it is turned. */
const Opening: React.FC<{ at: P3; wide: number; tall: number; turn: number; seed: number } & Look> = ({ at, wide, tall, turn, seed, finish, clip }) => {
  const trim = { colour: finish.timber, stuff: "timber" as const, seed, clip };
  return <group position={at} rotation={[0, turn, 0]}>
    <mesh position={[0, 0, 0.012]}><boxGeometry args={[wide, tall, 0.02]} /><meshStandardMaterial color={finish.glass} roughness={0.12} metalness={0.1} envMapIntensity={1.4} clippingPlanes={clip} /></mesh>
    {[-1, 1].map(s => <React.Fragment key={s}><Block at={[(s * wide) / 2, 0, 0.03]} size={[0.07, tall + 0.07, 0.07]} {...trim} /><Block at={[0, (s * tall) / 2, 0.03]} size={[wide + 0.07, 0.07, 0.07]} {...trim} /></React.Fragment>)}
    <Block at={[0, 0, 0.03]} size={[0.04, tall, 0.04]} {...trim} /><Block at={[0, tall * 0.12, 0.03]} size={[wide, 0.035, 0.04]} {...trim} />
    <Block at={[0, -tall / 2 - 0.06, 0.07]} size={[wide + 0.22, 0.06, 0.16]} colour={finish.concrete} stuff="concrete" seed={seed} clip={clip} />
  </group>;
};

/** The skin of a boat from stern to bow: `from` and `to` are shares of the way up its side. */
function hull(l: number, h: number, w: number, from: number, to: number, grow = 0): THREE.BufferGeometry {
  const n = 34, m = 7, pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = l * (u - 0.5), bow = Math.max(0, (u - 0.45) / 0.55), stern = Math.max(0, 0.22 - u) / 0.22;
    const half = (w / 2) * (1 - bow ** 2.2) * (1 - 0.18 * stern ** 2), rim = h * (0.56 + 0.26 * bow ** 2 + 0.06 * stern), keel = h * 0.42 * bow ** 3.2 + h * 0.05 * stern;
    for (const s of [-1, 1]) for (let j = 0; j <= m; j++) { const v = from + ((to - from) * j) / m; pos.push(x + l * 0.05 * bow * v, keel + (rim - keel) * v, s * (Math.max(0.012, half * Math.sin(Math.min(1, 0.12 + 0.88 * v ** 0.62) * 1.5708)) + grow)); }
  }
  const row = 2 * (m + 1);
  for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) for (let j = 0; j < m; j++) {
    const a = i * row + k * (m + 1) + j, b = a + row;
    if (k) index.push(a, b, a + 1, a + 1, b, b + 1); else index.push(a, a + 1, b, a + 1, b + 1, b);
  }
  if (from === 0) for (let i = 0; i < n; i++) { const a = i * row, b = a + m + 1; index.push(a, a + row, b, b, a + row, b + row); }
  // The flat board across the stern.
  for (let j = 0; j < m; j++) index.push(j, j + m + 1, j + 1, j + 1, j + m + 1, j + m + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** The floor boards inside, following the sides. */
function floor(l: number, h: number, w: number): THREE.BufferGeometry {
  const s = new THREE.Shape(), n = 24, half = (u: number) => (w / 2) * 0.93 * (1 - Math.max(0, (u - 0.45) / 0.55) ** 2.2) * (1 - 0.18 * (Math.max(0, 0.22 - u) / 0.22) ** 2);
  for (let i = 0; i <= n; i++) s[i ? "lineTo" : "moveTo"](l * (i / n - 0.5) * 0.98, half(i / n));
  for (let i = n; i >= 0; i--) s.lineTo(l * (i / n - 0.5) * 0.98, -half(i / n));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, h * 0.4, 0);
  return g;
}

/** Bow toward +x, resting on y = 0. */
export const RealBoat: React.FC<{ size: P3; seed?: number } & Look> = ({ size: [l, h, w], seed = 0.4, finish, clip }) => {
  const id = `boat ${f2(l)} ${f2(h)} ${f2(w)}`;
  const [low, high, rail, deck] = [useGeometry(() => hull(l, h, w, 0, 0.52), `${id}a`), useGeometry(() => hull(l, h, w, 0.52, 0.94), `${id}b`), useGeometry(() => hull(l, h, w, 0.9, 1, 0.03), `${id}c`), useGeometry(() => floor(l, h, w), `${id}d`)];
  const c = { seed, clip }, white = new THREE.Color(finish.foam).multiplyScalar(0.92).getStyle(), cab = { x: -l * 0.2, l: l * 0.27, w: w * 0.6, h: h * 0.42 };
  return <>
    <mesh geometry={low} castShadow receiveShadow><Surface colour={finish.roof} stuff="paint" {...c} /></mesh>
    <mesh geometry={high} castShadow receiveShadow><Surface colour={finish.hull} stuff="paint" {...c} /></mesh>
    <mesh geometry={rail} castShadow receiveShadow><Surface colour={white} stuff="paint" {...c} /></mesh>
    <mesh geometry={deck} castShadow receiveShadow><Surface colour={finish.timber} stuff="timber" {...c} /></mesh>
    <Block at={[cab.x, h * 0.42 + cab.h / 2, 0]} size={[cab.l, cab.h, cab.w]} colour={white} stuff="paint" {...c} />
    <Block at={[cab.x + l * 0.01, h * 0.42 + cab.h + 0.04, 0]} size={[cab.l * 1.22, 0.07, cab.w * 1.16]} colour={finish.hull} stuff="paint" {...c} />
    {[-1, 1].map(s => <mesh key={s} position={[cab.x, h * 0.42 + cab.h * 0.64, s * (cab.w / 2 + 0.006)]}><boxGeometry args={[cab.l * 0.66, cab.h * 0.36, 0.012]} /><meshStandardMaterial color={finish.glass} roughness={0.12} envMapIntensity={1.4} clippingPlanes={clip} /></mesh>)}
    <mesh position={[cab.x + cab.l / 2 + 0.006, h * 0.42 + cab.h * 0.64, 0]}><boxGeometry args={[0.012, cab.h * 0.38, cab.w * 0.78]} /><meshStandardMaterial color={finish.glass} roughness={0.12} envMapIntensity={1.4} clippingPlanes={clip} /></mesh>
    <mesh position={[l * 0.1, h * 0.42 + h * 0.3, 0]} castShadow><cylinderGeometry args={[0.025, 0.04, h * 0.62, 10]} /><Surface colour={finish.timber} stuff="timber" {...c} /></mesh>
    {[-0.38, 0.02, 0.24].map(u => <Block key={u} at={[l * u, h * 0.5, 0]} size={[l * 0.045, 0.05, w * (u > 0.2 ? 0.7 : 0.86)]} colour={finish.timber} stuff="timber" {...c} />)}
    {[0, 1, 2].map(i => <mesh key={i} position={[l * 0.13 + i * 0.03, h * 0.44 + i * 0.045, w * 0.14]} rotation={[Math.PI / 2, 0, 0.3 * i]} castShadow><torusGeometry args={[0.2 - i * 0.02, 0.028, 8, 20]} /><Surface colour={finish.dry_grass} stuff="cloth" {...c} /></mesh>)}
  </>;
};

const box = (l: number, h: number, w: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(l, h, w); g.translate(x, y, z); return g.toNonIndexed(); };
/** A whole house in three parts for the distance, one unit tall: walls, roof, and openings. */
export function farHouse(): { walls: THREE.BufferGeometry; roof: THREE.BufferGeometry; holes: THREE.BufferGeometry } {
  const [l, w, wall, up] = [1.25, 1.05, 0.62, 0.38], ends = [-1, 1].map(s => { const g = gable(0.04, up, w); g.translate(s * (l / 2 - 0.02), wall, 0); g.deleteAttribute("uv"); return g.index ? g.toNonIndexed() : g; });
  const body = box(l, wall + 0.3, w, 0, wall / 2 - 0.15, 0); body.deleteAttribute("uv");
  const slope = Math.atan2(up, w / 2), long = Math.hypot(up, w / 2) * 1.2;
  const roof = [1, -1].map(s => { const g = roofing(l * 1.12, long, 0.02); g.rotateX(s * slope); g.translate(0, wall + up * 0.48, (s * w * 1.08) / 4); return g; });
  const holes = [box(0.2, 0.44, 0.02, 0, 0.22, w / 2), ...[-0.4, 0.4].map(x => box(0.2, 0.2, 0.02, x, 0.34, w / 2)), ...[-0.3, 0.2].map(x => box(0.2, 0.2, 0.02, x, 0.34, -w / 2)), ...[-1, 1].map(s => box(0.02, 0.2, 0.24, (s * l) / 2, 0.34, 0))];
  return { walls: mergeGeometries([body, ...ends])!, roof: mergeGeometries(roof)!, holes: mergeGeometries(holes)! };
}
/** A block of flats, one unit tall. */
export function farBuilding(): { walls: THREE.BufferGeometry; holes: THREE.BufferGeometry } {
  const w = 0.42, holes: THREE.BufferGeometry[] = [], ledges: THREE.BufferGeometry[] = [];
  for (let f = 0; f < 9; f++) {
    const y = 0.07 + f * 0.1;
    ledges.push(box(w + 0.02, 0.008, w + 0.02, 0, y + 0.062, 0));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const o = (i - 1.5) * 0.1; holes.push(box(0.066, 0.055, 0.006, o, y + 0.02, (s * w) / 2), box(0.006, 0.055, 0.066, (s * w) / 2, y + 0.02, o)); }
  }
  return { walls: mergeGeometries([box(w, 1.05, w, 0, 0.475, 0), box(w * 0.4, 0.06, w * 0.35, 0.05, 1.02, 0), ...ledges])!, holes: mergeGeometries(holes)! };
}
