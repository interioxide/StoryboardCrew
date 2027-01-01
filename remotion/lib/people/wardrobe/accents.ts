/** Free shapes that a script pins on someone: thin plates of cloth or metal. Pure. */
import * as THREE from "three";
import type { CharacterSpec } from "../../../../src/script/scriptJson.js";
import type { Skin } from "../fit.ts";
import type { Skull } from "../hair.ts";
import { bone } from "../rig.ts";
import { solid, tied, type Fitting } from "./cut.ts";
import type { Fabric } from "./pieces.ts";
import { armAt, FRONT, held, joined, on, tieAt, V } from "./tools.ts";

export type Accent = NonNullable<NonNullable<CharacterSpec["appearance"]>["customAccents"]>[number];
type Place = { at: THREE.Vector3; out: THREE.Vector3; tie: { boneIndex: ArrayLike<number>; boneWeight: ArrayLike<number> } };
const TAU = Math.PI * 2, { cos, sin, PI } = Math;
/** The 2D figure is drawn in units of its own: one of them is this many metres. */
const UNIT = 0.42;

const PLACES: Record<Accent["anchor"], (f: Fitting, k: Skull, cloth: Skin) => Place> = {
  head: (_, k) => { const n = V(1, 0.5, 0).normalize(); return { at: n.clone().multiplyScalar(k.radius(n) + 0.03).add(k.middle), out: n, tie: held(bone("head")) }; },
  torso: (f, _, g) => onCloth(g, V(0.4, f.m.neck.y - 0.17, 0)),
  back: (f, _, g) => onCloth(g, V(-0.4, f.m.neck.y - 0.17, 0)),
  waist: (f, _, g) => onCloth(g, V(0.4, f.m.waist, 0)),
  "left-arm": (f, _, g) => onCloth(g, armAt(f.s, 1, f.m.arm * 0.22, V()).add(V(0.06, 0.03, -0.06))),
  "right-arm": (f, _, g) => onCloth(g, armAt(f.s, 0, f.m.arm * 0.22, V()).add(V(0.06, 0.03, 0.06))),
  "left-hand": f => onHand(f, 1), "right-hand": f => onHand(f, 0),
  "left-foot": f => onFoot(f, 1), "right-foot": f => onFoot(f, 0),
};
const onCloth = (g: Skin, p: THREE.Vector3): Place => { const h = on(g, p); return { at: h.at, out: h.out, tie: tieAt(g, h.i) }; };
const onHand = (f: Fitting, i: number): Place => { const h = f.s.rig.hands[i]!, s = i ? "L" : "R"; return { at: f.s.rig.head[bone(`finger3-1.${s}`)]!.clone().addScaledVector(h.palm, -0.022), out: h.palm.clone().negate(), tie: held(bone(`wrist.${s}`)) }; };
const onFoot = (f: Fitting, i: number): Place => { const s = i ? "L" : "R", a = f.s.rig.head[bone(`foot.${s}`)]!, t = f.s.rig.tail[bone(`toe1-1.${s}`)]!; return { at: a.clone().lerp(t, 0.5).setY(f.m.ankle * 0.85), out: V(0.5, 1, 0).normalize(), tie: held(bone(`foot.${s}`)) }; };

/** The outline of each shape within -1 to 1, as 2D people have it. */
const RING = (n: number, r: (i: number) => number = () => 1, from = PI / 2): [number, number][] => Array.from({ length: n }, (_, i) => [cos(from + (i / n) * TAU) * r(i), sin(from + (i / n) * TAU) * r(i)]);
const wavy = (f: (x: number) => number): [number, number][] => { const x = Array.from({ length: 33 }, (_, i) => i / 16 - 1); return [...x.map((v): [number, number] => [v, 0.3 + f(v)]), ...x.reverse().map((v): [number, number] => [v, -0.3 + f(v)])]; };
export const OUTLINES: Record<Exclude<Accent["shape"], "path">, [number, number][]> = {
  rect: [[-1, 1], [1, 1], [1, -1], [-1, -1]], strip: [[-1, 1], [1, 1], [1, -1], [-1, -1]], polygon: RING(6),
  circle: RING(44), oval: RING(44), ring: RING(44), triangle: [[0, 1], [1, -1], [-1, -1]], trapezoid: [[-0.62, 1], [0.62, 1], [1, -1], [-1, -1]], diamond: RING(4),
  pentagon: RING(5), hexagon: RING(6), octagon: RING(8, () => 1, PI / 8), star: RING(10, i => (i % 2 ? 0.44 : 1)),
  crescent: [...Array.from({ length: 25 }, (_, i): [number, number] => { const a = 0.9 + (i / 24) * (TAU - 1.8); return [cos(a), sin(a)]; }), ...Array.from({ length: 23 }, (_, i): [number, number] => { const a = TAU - 1.15 - (i / 22) * (TAU - 2.3); return [0.38 + 0.74 * cos(a), 0.85 * sin(a)]; })],
  arc: [...Array.from({ length: 25 }, (_, i): [number, number] => [cos((i / 24) * PI), 2 * sin((i / 24) * PI) - 1]), ...Array.from({ length: 25 }, (_, i): [number, number] => [cos(PI - (i / 24) * PI) * 0.7, 1.4 * sin(PI - (i / 24) * PI) - 1])],
  teardrop: Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [0.82 * sin(a) * sin(a / 2) ** 1.4, cos(a)]; }), shield: [[-0.9, 1], [0, 0.86], [0.9, 1], [0.95, 0.05], [0.66, -0.55], [0, -1], [-0.66, -0.55], [-0.95, 0.05]],
  leaf: Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [0.55 * sin(a) * Math.abs(sin(a)) ** 0.3, cos(a)]; }), flame: [[0, -1], [0.55, -0.82], [0.8, -0.3], [0.62, 0.2], [0.4, 0.0], [0.28, 0.5], [0.02, 1], [-0.08, 0.5], [-0.42, 0.15], [-0.5, -0.1], [-0.78, -0.35], [-0.55, -0.82]],
  wave: wavy(x => 0.5 * sin(x * PI * 1.5)), zigzag: wavy(x => 0.9 * Math.abs((((x + 1) * 2) % 1) - 0.5) - 0.2), arrow: [[-1, 0.35], [0.2, 0.35], [0.2, 0.9], [1, 0], [0.2, -0.9], [0.2, -0.35], [-1, -0.35]],
  cross: [[-0.28, 1], [0.28, 1], [0.28, 0.28], [1, 0.28], [1, -0.28], [0.28, -0.28], [0.28, -1], [-0.28, -1], [-0.28, -0.28], [-1, -0.28], [-1, 0.28], [-0.28, 0.28]],
};
/** Safe path commands in units of the 2D figure: M, L, Q, C and Z. */
function drawn(path: string, side: number): THREE.Shape {
  const s = new THREE.Shape(), words = path.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []; let i = 0, cmd = "M"; const n = () => Number(words[i++]) * UNIT, x = () => n() * side;
  while (i < words.length) { if (/[a-z]/i.test(words[i]!)) { cmd = words[i++]!.toUpperCase(); if (cmd === "Z") { s.closePath(); continue; } } const before = i; if (cmd === "M") { s.moveTo(x(), n()); cmd = "L"; } else if (cmd === "L") s.lineTo(x(), n()); else if (cmd === "Q") s.quadraticCurveTo(x(), n(), x(), n()); else if (cmd === "C") s.bezierCurveTo(x(), n(), x(), n(), x(), n()); if (i === before) i++; }
  return s;
}
function shapeOf(c: Accent, w: number, h: number, side: number): THREE.Shape {
  if (c.shape === "path" && c.path) return drawn(c.path, side);
  if (c.shape === "polygon" && c.points?.length) return new THREE.Shape(c.points.map(([x, y]) => new THREE.Vector2(x * side * UNIT, y * UNIT)));
  const s = new THREE.Shape(OUTLINES[c.shape === "path" ? "rect" : c.shape].map(([x, y]) => new THREE.Vector2((x * side * w) / 2, (y * h) / 2)));
  if (c.shape === "ring") s.holes.push(new THREE.Path(RING(44).reverse().map(([x, y]) => new THREE.Vector2(x * w * 0.34, y * h * 0.34))));
  return s;
}
const PATTERN: Record<NonNullable<Accent["pattern"]>, Partial<Fabric>> = { none: {}, "stripes-h": { bands: [0.02, 0.5] }, "stripes-v": { stripe: 0.022 }, plaid: { checks: 0.03 }, dots: { sprigs: 0.02 }, chevron: { bands: [0.016, 0.5] }, scales: { plates: 0.013 }, "gradient-v": { bands: [0.5, 0.5] } };

export function accents(f: Fitting, k: Skull, cloth: Skin, list: readonly Accent[]): void {
  for (const c of list) {
    const base = PLACES[c.anchor](f, k, cloth), q = new THREE.Quaternion().setFromRotationMatrix((() => { const z = base.out.clone().normalize(), x = V(0, 1, 0).cross(z); if (x.lengthSq() < 0.05) x.copy(FRONT).cross(z); x.normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z); })());
    const [w, h] = c.size.map(v => v * UNIT) as [number, number], parts: Skin[] = [];
    for (let i = 0; i < (c.repeat?.count ?? 1); i++) for (const side of c.mirrorX ? [1, -1] : [1]) {
      const x = ((c.offset?.[0] ?? 0) + i * (c.repeat?.stepX ?? 0)) * side * UNIT, y = ((c.offset?.[1] ?? 0) + i * (c.repeat?.stepY ?? 0)) * UNIT, turn = ((c.rotZ ?? 0) + i * (c.repeat?.stepRotZ ?? 0)) * side;
      parts.push(tied(new THREE.ExtrudeGeometry(shapeOf(c, w, h, side), { depth: 0.0025, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 20 }).rotateZ(turn).translate(x, y, c.zLayer === "behind" ? -0.03 : 0.004).applyQuaternion(q).translate(base.at.x, base.at.y, base.at.z), base.tie));
    }
    f.pieces.push(solid(`accent ${c.shape}`, { colour: c.emissive ?? c.color, kind: c.emissive ? "plastic" : "cotton", ...(c.emissive ? { glow: 0.8 } : {}), ...(c.fill2 ? { second: c.fill2, ...PATTERN[c.pattern ?? "none"] } : {}) }, joined(parts)));
  }
}
