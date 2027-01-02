/** Hats, helmets, crowns and scarves. Each sits on the head that wears it, whatever its size. Pure. */
import * as THREE from "three";
import { normalsOf } from "../figure.ts";
import { grow, rimmed, type Garment, type Shape, type Skin } from "../fit.ts";
import { chance, type Skull } from "../hair.ts";
import { bone } from "../rig.ts";
import { laid, tied } from "./cut.ts";
import type { Age, Fabric, Piece } from "./pieces.ts";
import { held, joined, marksOf, smooth, UP, V } from "./tools.ts";

const { sin, cos, PI, max, min, abs, hypot } = Math, TAU = PI * 2;
export type HatColours = { main: string; trim: string; crest: string; /** The script names a crest. */ crested: boolean; age: Age };
type Section = readonly (readonly [number, number])[];
const GOLD = "#D0A23E", STEEL = "#A9AFB4", DARK = "#1E1F22";
const metal = (colour: string): Fabric => ({ colour, kind: "metal" }), leather = (colour: string): Fabric => ({ colour, kind: "leather" });
/** Degrees from the front, 0 to 180, for a share of the way round. */
const aside = (turn: number) => 180 - abs(((turn * 360) % 360) - 180);

class Hat {
  readonly head = held(bone("head")); readonly pieces: Piece[] = [];
  readonly eye: number; readonly front: number; readonly side: number;
  constructor(readonly s: Shape, readonly k: Skull, /** Clothes round the neck that a hood or scarf lies on. */ readonly worn: readonly Skin[] = []) {
    this.eye = k.eye.y; const d = V(0.1, 0.03, 0).normalize(), z = V(0, 0.03, 0.08).normalize();
    this.front = k.radius(d) * d.x; this.side = k.radius(z) * z.z;
  }
  add(name: string, fabric: Fabric, skin: Skin & { hem?: Float32Array }) { this.pieces.push({ form: "solid", name, fabric, skin, ...(skin.hem ? { hem: skin.hem } : {}) }); }
  /** Goes round the head with a section that may change on the way: metres out from the head and up from `y`. The section runs from the lower edge outwards and up. */
  round(y: number, section: (turn: number) => Section, { n = 72, tilt = 0.06, from = 0, to = 1 } = {}): Skin & { hem: Float32Array } {
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt), points: number[] = [], tris: number[] = [], hem: number[] = [], whole = to - from >= 1, rows = whole ? n : Math.round(n * (to - from)) + 1; let wide = 0;
    for (let r = 0; r < rows; r++) {
      const turn = from + r / n, a = turn * TAU, sec = section(((turn % 1) + 1) % 1); wide = sec.length; let run = 0;
      sec.forEach(([out, h], c) => {
        const R = max(0.0004, this.front + out), Z = R > this.front ? this.side + out : R * (this.side / this.front); if (c) run += hypot(out - sec[c - 1]![0], h - sec[c - 1]![1]);
        const p = V(R * cos(a), h, -Z * sin(a)).applyQuaternion(q); points.push(p.x + this.k.middle.x, p.y + y, p.z); hem.push(run);
      });
    }
    for (let r = 0; r < (whole ? rows : rows - 1); r++) for (let c = 0; c + 1 < wide; c++) { const [a, b] = [r * wide + c, ((r + 1) % rows) * wide + c]; tris.push(a, b, a + 1, a + 1, b, b + 1); }
    return { ...this.surface(points, tris), hem: new Float32Array(hem) };
  }
  surface(points: number[], tris: number[]): Skin {
    const p = new Float32Array(points), t = new Uint32Array(tris), n = points.length / 3, bi = new Uint8Array(n * 4).fill(0), bw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { bi[i * 4] = bone("head"); bw[i * 4] = 1; }
    return { points: p, tris: t, normals: normalsOf(p, t, n), boneIndex: bi, boneWeight: bw };
  }
  /** Cloth or metal that follows the head down to an edge: `low` is metres above the eyes, `lift` metres off the skin (`t` is 0 on top, 1 at the edge). */
  cap(low: (turn: number) => number, lift: (turn: number, t: number) => number, thick = 0.003, n = 96, rows = 26): Skin & { hem: Float32Array } {
    const points: number[] = [], tris: number[] = [], hem: number[] = [], { k } = this;
    const at = (a: number, e: number, l: number) => { const d = V(cos(e) * cos(a), sin(e), -cos(e) * sin(a)); return d.multiplyScalar(k.radius(d) + l).add(k.middle); };
    for (let i = 0; i < n; i++) {
      const turn = i / n, a = turn * TAU, y = this.eye + low(turn); let [lo, hi] = [-1.35, 1.55]; for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (at(a, m, lift(turn, 1)).y > y) hi = m; else lo = m; }
      const end = hi, edge = at(a, end, lift(turn, 1)), into = at(a, end, lift(turn, 1) - thick), deep = at(a, end + 0.12, lift(turn, 1) - thick);
      const line = [deep, into, edge, ...Array.from({ length: rows }, (_, r) => { const t = 1 - (r + 1) / rows; return at(a, end + (PI / 2 - end) * (1 - t), lift(turn, t)); })]; let run = 0;
      line.forEach((p, c) => { if (c > 2) run += p.distanceTo(line[c - 1]!); points.push(p.x, p.y, p.z); hem.push(run); });
    }
    const w = rows + 3; for (let i = 0; i < n; i++) for (let c = 0; c + 1 < w; c++) { const [a, b] = [i * w + c, ((i + 1) % n) * w + c]; tris.push(a, b, a + 1, a + 1, b, b + 1); }
    return { ...this.surface(points, tris), hem: new Float32Array(hem) };
  }
  /** A place on the head: degrees from the front to the left, metres above the eyes, metres off the skin. */
  on(degrees: number, up: number, lift: number): { at: THREE.Vector3; out: THREE.Vector3 } {
    const a = (degrees / 180) * PI; let [lo, hi] = [-1.3, 1.5]; const dir = (e: number) => V(cos(e) * cos(a), sin(e), -cos(e) * sin(a)); for (let j = 0; j < 20; j++) { const m = (lo + hi) / 2, d = dir(m); if (this.k.middle.y + d.y * (this.k.radius(d) + lift) > this.eye + up) hi = m; else lo = m; }
    const d = dir(hi); return { at: d.clone().multiplyScalar(this.k.radius(d) + lift).add(this.k.middle), out: d };
  }
  ball(at: THREE.Vector3, r: number, s: readonly [number, number, number] = [1, 1, 1], n = 16): Skin { return tied(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(...s).translate(at.x, at.y, at.z), this.head); }
  tube(path: THREE.Vector3[], r: number, n = 40, sides = 8): Skin { return tied(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), n, r, sides), this.head); }
  /** A flat shape of some thickness: x forwards, y up, standing at `at` and turned about the upright. */
  plate(shape: readonly (readonly [number, number])[], thick: number, at: THREE.Vector3, turn = 0, lean = 0, bevel = 0.001): Skin {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 });
    return tied(g.translate(0, 0, -thick / 2).rotateZ(lean).rotateY(turn).translate(at.x, at.y, at.z), this.head);
  }
  /** A plume or a leaf: a strip along a path, widest in the middle, its barbs cut and bent. */
  feather(path: THREE.Vector3[], wide: number, face: THREE.Vector3, droop = 0.35, id = 0): Skin {
    const c = new THREE.CatmullRomCurve3(path), n = 44, points: number[] = [], tris: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = c.getPoint(t), along = c.getTangent(t), side = V().crossVectors(along, face).normalize(), up = V().crossVectors(side, along).normalize(), w = wide * smooth(0, 0.22, t) * (1 - 0.75 * smooth(0.6, 1, t)) * (0.84 + 0.16 * chance(i, 40 + id));
      for (const s of [-1, -0.5, 0, 0.5, 1]) { const o = p.clone().addScaledVector(side, s * w).addScaledVector(up, -droop * w * s * s + (s ? 0 : 0.0015)).addScaledVector(along, abs(s) * w * 0.7); points.push(o.x, o.y, o.z); }
      if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 5 + k, b = a + 5; tris.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    return this.surface(points, tris);
  }
  /** Cloth of the same kind round the neck and on the shoulders, open at the face. */
  neck(name: string, fabric: Fabric, down: number, ease: number, high = 0) {
    const m = marksOf(this.s), chin = this.eye - 0.118 + high, mid = this.k.middle.x;
    const g = grow(this.s, { fine: true, inside: p => min(p.y - (m.neck.y - down + (p.x > m.neck.x ? 0 : 0.01)), p.arm > 0.35 ? down * 0.75 - p.along : 1, (p.x > mid + 0.02 ? chin - 0.3 * max(0, p.x - mid - 0.05) : this.eye - 0.055) - p.y), ease: p => ease + 0.01 * smooth(m.neck.y, m.neck.y + 0.05, p.y), smooth: 26, gap: 0.006, folds: p => 0.0035 * sin(p.y * 105 + Math.atan2(p.z, p.x - m.neck.x) * 3) * smooth(m.neck.y - down, m.neck.y, p.y) });
    this.pieces.push({ form: "fitted", name, fabric, skin: rimmed(this.worn.reduce<Garment>((a, w) => laid(a, w, 0.004), g), 0.0026) });
  }
  chinCord(colour: string, from = 82, lift = 0.008) {
    const ears = [from, -from].map(d => this.on(d, 0.045, lift).at), chin = V(this.k.eye.x - 0.022, this.eye - 0.128, 0);
    this.add("chin cord", { colour, kind: "cotton" }, joined([-1, 1].map(s => { const a = ears[s < 0 ? 0 : 1]!, j = this.on(s * -76, -0.06, 0.006).at; return this.tube([a, j, V(chin.x - 0.01, chin.y + 0.012, j.z * 0.45), chin], 0.0021, 30, 6); }))); return chin;
  }
}

const even = (v: number) => () => v;
const dome = (high: number, out: number, n = 14, power = 2.3): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (PI / 2); return [(out + 0.1) * cos(a) ** (2 / power) - 0.1, high * sin(a) ** (2 / power)]; });

type Make = (h: Hat, c: HatColours) => void;
/** Short hair lies about a centimetre high under a closed hat. */
const HAIR = 0.012;
const plainHelmet = (h: Hat, c: HatColours, lift = 0.02, low: (t: number) => number = even(0.045)) => h.add("helmet", metal(c.main), h.cap(low, (_, t) => lift + 0.012 * (1 - t) ** 2, 0.004));
/** Loose cloth wound round: ridges that climb on the way round. */
const winding = (rows: number, climb: number, deep: number) => (turn: number, t: number) => { const v = t * rows + climb * sin(turn * TAU + 0.6) + 0.35 * sin(turn * TAU * 2 + 1); return deep * abs(sin(v * PI)) ** 0.6; };

export const HEADWEAR: Record<string, Make> = {
  morion: (h, c) => {
    const y = h.eye + 0.07, dip = (t: number) => 0.055 * cos(t * TAU) ** 2 - 0.022;
    h.add("helmet", metal(c.main), h.round(y, t => [[0.006, 0.0], [0.05 + 0.02 * cos(t * TAU) ** 2, dip(t) + 0.0005], [0.052 + 0.02 * cos(t * TAU) ** 2, dip(t) + 0.003], [0.012, 0.006], ...dome(0.125, 0.012, 14, 2).map(([o, u]): [number, number] => [o, u + 0.008])]));
    h.add("comb", metal(c.trim === c.main ? c.main : c.trim), h.plate(Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * PI; return [0.118 * cos(a), i % 40 ? 0.045 + 0.145 * sin(a) ** 0.8 : 0.03] as const; }), 0.005, V(h.k.middle.x, y, 0), 0, 0, 0.0018));
    h.add("rivets", metal(GOLD), joined(Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; return h.ball(V(h.k.middle.x + (h.front + 0.0135) * cos(a), y + 0.02 + 0.06 * cos(a) * 0.1, -(h.side + 0.0135) * sin(a)), 0.0042); })));
    h.chinCord("#4A3220");
  },
  kabuto: (h, c) => {
    h.add("bowl", metal(c.main), h.cap(t => 0.052 - 0.03 * smooth(70, 110, aside(t)), (t, r) => 0.022 + 0.012 * (1 - r) ** 2 + 0.0032 * abs(sin(t * 16 * PI)) * smooth(0, 0.25, r)));
    h.add("peak", metal(c.main), h.round(h.eye + 0.062, t => { const w = 0.05 * smooth(75, 30, aside(t)); return [[0.018, 0], [0.02 + w, -0.008 - w * 0.25], [0.021 + w, -0.005 - w * 0.25], [0.02, 0.004]]; }, { from: -0.24, to: 0.24, tilt: 0 }));
    // Neck guard: four laced rows, turned out at the temples.
    for (let r = 0; r < 4; r++) h.add(`neck guard ${r}`, { colour: c.main, kind: "metal", second: c.trim, plates: 0.021 }, h.round(h.eye + 0.02 - r * 0.026, () => [[0.02 + r * 0.014, -0.026], [0.026 + r * 0.014, -0.027], [0.02 + r * 0.011, 0.006]], { from: 0.215, to: 0.785, tilt: 0 }));
    h.add("turned plates", { colour: c.trim, kind: "leather" }, joined([1, -1].map(s => { const p = h.on(s * 68, 0.03, 0.03).at; return h.plate([[-0.02, -0.018], [0.022, -0.02], [0.03, 0.022], [-0.014, 0.024]], 0.003, p, s * 1.15 + (s > 0 ? 0 : PI)); })));
    const f = h.on(0, 0.085, 0.032).at, horn = Array.from({ length: 22 }, (_, i): [number, number] => { const t = i / 21; return [0.012 + 0.075 * sin(t * 1.9), 0.17 * t]; });
    h.add("crest", metal(c.crest), joined([h.ball(f, 0.017, [0.4, 1, 1]), ...[1, -1].map(s => h.plate([...horn, ...[...horn].reverse().map(([x, y], i): [number, number] => [x - 0.011 - 0.013 * sin((i / 21) * PI), y])].map(([x, y]) => [x * s, y] as const), 0.0022, f, PI / 2, 0))]));
    h.add("tip", metal(GOLD), h.ball(h.on(0, 0.3, 0.035).at, 0.01, [1, 0.6, 1])); h.chinCord(c.crest, 78, 0.02);
  },
  salakot: (h, c) => {
    const y = h.eye + 0.058, high = 0.125, shape = Array.from({ length: 20 }, (_, i): [number, number] => { const t = 1 - i / 19; return [-h.front + 0.006 + 0.236 * t, high * (1 - t ** 1.55) - 0.03 * t ** 4]; });
    const top = shape[0]![1]; h.add("salakot", { colour: c.main, kind: "cane" }, h.round(y, () => [[0.0, 0.045], [shape[0]![0] - 0.004, top - 0.004], ...shape], { tilt: 0.1 }));
    h.add("salakot rim", leather("#5B3A20"), h.round(y, () => [[shape[0]![0] - 0.006, top - 0.007], [shape[0]![0] + 0.005, top - 0.005], [shape[0]![0] + 0.006, top + 0.004], [shape[0]![0] - 0.006, top + 0.007]], { tilt: 0.1 }));
    h.add("salakot tip", metal(c.trim), h.round(y, () => [[0.034, high - 0.012], [0.03, high - 0.001], [0.014, high + 0.006], [0.007, high + 0.013], [0.0095, high + 0.021], [0.005, high + 0.03], [0, high + 0.044]].map(([r, u]) => [r! - h.front, u!] as const), { tilt: 0.1, n: 28 })); h.chinCord("#6B4A2C");
  },
  "conical-hat": (h, c) => {
    const y = h.eye + 0.046, R = 0.215, high = 0.165; h.add("hat", { colour: c.main, kind: "straw" }, h.round(y, () => [[0, 0.055], [R - h.front - 0.005, -0.004], [R - h.front, -0.001], ...Array.from({ length: 16 }, (_, i): [number, number] => { const t = 1 - (i + 1) / 16; return [R * t - h.front, 0.002 + high * (1 - t) ** 0.96]; })], { tilt: 0.08 }));
    h.add("rim", { colour: c.trim, kind: "cane" }, h.round(y, () => [[R - h.front - 0.005, -0.006], [R - h.front + 0.003, -0.003], [R - h.front + 0.002, 0.003], [R - h.front - 0.006, 0.005]], { tilt: 0.08 })); h.chinCord(c.crested ? c.crest : "#8C6A45");
  },
  jingasa: (h, c) => {
    const y = h.eye + 0.05, R = 0.2; h.add("hat", { colour: c.main, kind: "plastic" }, h.round(y, () => [[0, 0.03], [R - h.front - 0.003, -0.012], [R - h.front, -0.009], ...Array.from({ length: 14 }, (_, i): [number, number] => { const t = 1 - (i + 1) / 14; return [R * t - h.front, -0.006 + 0.105 * (1 - t ** 1.3)]; })], { tilt: 0.05 }));
    h.add("rim", metal(c.trim), h.round(y, () => [[R - h.front - 0.004, -0.013], [R - h.front + 0.002, -0.01], [R - h.front - 0.002, -0.004]], { tilt: 0.05 })); const f = V(h.k.middle.x + 0.118, y + 0.071, 0), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(0.46, 0.89, 0).normalize());
    h.add("mark", metal(c.crested ? c.crest : GOLD), joined([tied(new THREE.TorusGeometry(0.021, 0.0022, 8, 32).applyQuaternion(q).translate(f.x, f.y, f.z), h.head), ...[0, 1, 2].map(i => { const a = (i / 3) * TAU, p = V(0.0095 * cos(a), 0.0095 * sin(a), 0).applyQuaternion(q).add(f); return tied(new THREE.SphereGeometry(0.0078, 12, 8).scale(1, 1, 0.25).applyQuaternion(q).translate(p.x, p.y, p.z), h.head); })])); h.chinCord(c.trim);
  },
  headband: (h, c) => {
    h.add("headband", { colour: c.main, kind: "cotton", second: c.trim, ...(c.trim !== c.main ? { bands: [0.017, 0.35] as const } : {}) }, h.round(h.eye + 0.062, t => { const o = HAIR * smooth(40, 80, aside(t)) + 0.002; return [[o, -0.017], [o + 0.004, -0.0165], [o + 0.0052, 0], [o + 0.004, 0.0165], [o, 0.017]]; }, { tilt: 0.1 }));
    const b = h.on(180, 0.035, 0.022).at; h.add("knot", { colour: c.main, kind: "cotton" }, joined([h.ball(b, 0.014, [0.8, 0.8, 1.1]), ...[1, -1].map(s => h.feather([b, b.clone().add(V(-0.02, -0.04, 0.02 * s)), b.clone().add(V(-0.016, -0.11, 0.032 * s))], 0.014, V(-1, 0, 0), 0.1, s + 2))]));
  },
  putong: (h, c) => {
    h.add("putong", { colour: c.main, kind: "cotton", second: c.trim, checks: 0.022 }, h.round(h.eye + 0.078, t => { const o = 0.008 + HAIR * smooth(40, 80, aside(t)), w = (r: number) => 0.0042 * abs(sin((r * 3 + t * 1.5) * PI)); return Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * PI; return [o + 0.017 * sin(a) + w(i / 12), -0.032 * cos(a) + 0.007 * sin(t * TAU + 1)]; }); }, { tilt: 0.1 }));
    const k = h.on(104, 0.07, 0.038).at; h.add("tail", { colour: c.main, kind: "cotton", second: c.trim, checks: 0.022 }, joined([h.ball(k, 0.019, [1, 0.85, 0.8]), h.feather([k, k.clone().add(V(-0.004, -0.05, -0.014)), k.clone().add(V(-0.008, -0.15, -0.006))], 0.026, V(0, 0, -1), 0.1, 3), h.feather([k, k.clone().add(V(-0.012, 0.03, -0.022)), k.clone().add(V(-0.03, 0.055, -0.03))], 0.022, V(0, 0, -1), 0.1, 4)]));
  },
  turban: (h, c) => {
    const wind = winding(5, 0.5, 0.009), fabric: Fabric = { colour: c.main, kind: "cotton" };
    h.add("cap", { colour: c.trim, kind: "felt" }, h.cap(even(0.1), () => 0.045, 0.003));
    h.add("turban", fabric, h.cap(t => 0.052 - 0.024 * smooth(50, 105, aside(t)) + 0.006 * sin(t * TAU), (t, r) => 0.02 + 0.045 * sin(PI * min(1, 0.12 + (1 - r) * 1.1)) ** 0.8 - 0.03 * smooth(0.25, 0, r) + wind(t, r) * smooth(0.06, 0.25, r), 0.004, 128, 40));
    if (c.crested) { const f = h.on(0, 0.105, 0.072).at; h.add("jewel", metal(GOLD), joined([h.ball(f, 0.016, [0.5, 1.25, 1]), h.ball(f.clone().add(V(0.003, 0.026, 0)), 0.006)])); h.add("stone", { colour: c.crest, kind: "horn" }, h.ball(f.clone().add(V(0.006, 0, 0)), 0.0095, [0.6, 1.2, 1])); h.add("plume", { colour: "#F3EFE4", kind: "fur" }, h.feather([f.clone().add(V(0, 0.02, 0)), f.clone().add(V(-0.01, 0.07, 0)), f.clone().add(V(-0.045, 0.115, 0))], 0.011, V(0, 0, 1))); }
  },
  crown: (h, c) => {
    const y = h.eye + 0.082, o = HAIR + 0.006; h.add("crown", metal(c.main), h.round(y, t => { const p = (t * 8) % 1, top = 0.03 + 0.046 * max(0, 1 - abs(p - 0.5) * 2) ** 1.5 + 0.008 * smooth(0.14, 0, min(p, 1 - p)); return [[o + 0.0005, -0.004], [o + 0.0045, -0.005], [o + 0.006, 0], [o + 0.004, 0.004], [o + 0.0045, 0.02], [o + 0.006, 0.0235], [o + 0.005, 0.027], [o + 0.012 * (top / 0.07), top], [o + 0.012 * (top / 0.07) - 0.0026, top], [o + 0.001, 0.024], [o, 0]]; }, { n: 160, tilt: 0.05 }));
    const pin = (t: number, u: number, out: number) => { const a = t * TAU; return V(h.k.middle.x + (h.front + out) * cos(a), y + u, -(h.side + out) * sin(a)); };
    h.add("points", metal(c.main), joined(Array.from({ length: 8 }, (_, i) => h.ball(pin((i + 0.5) / 8, 0.081, o + 0.0125), 0.0062)))); h.add("stones", { colour: c.trim, kind: "horn" }, joined(Array.from({ length: 8 }, (_, i) => h.ball(pin(i / 8, 0.013, o + 0.0055), 0.0062, [0.9, 1.1, 0.9]))));
    h.add("pearls", { colour: "#F1EBDD", kind: "horn" }, joined(Array.from({ length: 24 }, (_, i) => h.ball(pin((i + 0.5) / 24, 0.0135, o + 0.005), 0.0026, undefined, 8))));
  },
  tiara: (h, c) => {
    const y = h.eye + 0.094, o = HAIR + 0.004; h.add("tiara", metal(c.main), h.round(y, t => { const a = aside(t) / 90, rise = 0.008 + 0.04 * max(0, 1 - a) ** 1.3 * (0.72 + 0.28 * abs(cos(t * TAU * 7))); return [[o, 0], [o + 0.0035, 0], [o + 0.004, 0.003], [o + 0.0028, 0.006], [o + 0.002 - rise * 0.1, rise], [o - rise * 0.1, rise], [o, 0.004]]; }, { from: -0.27, to: 0.27, n: 220, tilt: 0.2 }));
    h.add("stones", { colour: c.trim, kind: "horn" }, joined([0, 0.055, -0.055, 0.11, -0.11].map(t => { const a = t * TAU; return h.ball(V(h.k.middle.x + (h.front + o + 0.004) * cos(a) - 0.002, y + 0.012 + 0.012 * (1 - abs(t) * 7) + h.front * cos(a) * 0.2, -(h.side + o + 0.003) * sin(a)), t ? 0.0042 : 0.0065, [0.7, 1.3, 1]); })));
  },
  mitre: (h, c) => {
    const y = h.eye + 0.066, o = HAIR, face = (t: number) => abs(cos(t * TAU)), body = (lift: number, from: number, to: (t: number) => number) => h.round(y, t => { const high = to(t), out = (u: number) => o + lift - 0.0 + 0.012 * sin(min(1, u / 0.14) * PI) - (u / 0.25) * (0.095 * face(t) ** 1.5); return [[o - 0.002, from], ...Array.from({ length: 12 }, (_, i): [number, number] => { const u = from + ((high - from) * i) / 11; return [out(u), u]; }), [out(high) - 0.003, high]]; }, { n: 120, tilt: 0.05 });
    const peak = (t: number) => 0.075 + 0.165 * smooth(0.02, 1, face(t)); h.add("mitre", { colour: c.main, kind: "silk" }, body(0.002, -0.002, peak)); h.add("band", { colour: c.trim, kind: "silk", second: GOLD, border: 0.006 }, body(0.0045, -0.004, () => 0.032));
    h.add("gold edge", metal(GOLD), h.round(y, t => { const u = peak(t), x = o + 0.0045 - (u / 0.25) * (0.095 * face(t) ** 1.5) + 0.012 * sin(min(1, u / 0.14) * PI); return [[x - 0.004, u - 0.009], [x + 0.0005, u - 0.008], [x + 0.0005, u + 0.002], [x - 0.006, u + 0.002]]; }, { n: 120, tilt: 0.05 }));
    h.add("upright", { colour: c.trim, kind: "silk" }, joined([1].map(() => h.round(y, t => { const a = smooth(0.032, 0.024, t > 0.5 ? 1 - t : t); return Array.from({ length: 11 }, (_, i): [number, number] => { const u = 0.03 + (peak(t) - 0.03) * (i / 10); return [o + 0.0005 + 0.004 * a + 0.012 * sin(min(1, u / 0.14) * PI) - (u / 0.25) * (0.095 * face(t) ** 1.5), u]; }); }, { from: -0.032, to: 0.032, n: 220, tilt: 0.05 }))));
    const b = h.on(180, 0.03, 0.025).at; h.add("ribbons", { colour: c.main, kind: "silk", second: c.trim, border: 0.006 }, joined([1, -1].map(s => h.feather([b.clone().add(V(0, 0.01, 0.026 * s)), b.clone().add(V(-0.022, -0.1, 0.03 * s)), b.clone().add(V(-0.03, -0.2, 0.034 * s))], 0.017, V(-1, 0, 0), 0.04, s + 5))));
  },
  hood: (h, c) => {
    const f: Fabric = { colour: c.main, kind: "wool" }; h.neck("hood cape", f, 0.17, 0.018);
    h.add("hood", f, h.cap(t => { const a = aside(t); return a < 62 ? 0.088 - 0.02 * smooth(20, 62, a) : 0.068 - 0.2 * smooth(62, 82, a); }, (t, r) => 0.028 + 0.016 * sin(r * PI) + 0.03 * smooth(120, 180, aside(t)) * smooth(0.2, 0.6, r) * smooth(1.05, 0.75, r) + 0.0035 * sin(r * 16 + aside(t) * 0.05), 0.004, 120));
    if (c.trim !== c.main) h.add("hood edge", { colour: c.trim, kind: "wool" }, h.cap(t => { const a = aside(t); return a < 62 ? 0.088 - 0.02 * smooth(20, 62, a) : 0.068 - 0.2 * smooth(62, 82, a); }, (t, r) => 0.0295 + 0.016 * sin(r * PI) - (aside(t) > 84 ? 0.02 : 0) - 0.05 * smooth(0.95, 0.88, r), 0.005, 120, 50));
  },
  tricorne: (h, c) => {
    const y = h.eye + 0.068, up = (t: number) => { const a = (t * 3 + 0.5) % 1; return sin(a * PI); };
    h.add("hat", { colour: c.main, kind: "felt" }, h.round(y, t => { const u = 1 - up(t), w = 0.046 + 0.072 * u ** 1.4, r = 0.078 * (1 - u) ** 0.7 + 0.018; return [[0.004, 0.001], [0.004 + w * 0.6, r * 0.22 - 0.002], [0.006 + w, r - 0.002], [0.008 + w, r], [0.006 + w - 0.003, r + 0.002], [0.007 + w * 0.6, r * 0.24 + 0.003], [0.012, 0.007], ...dome(0.096, 0.012, 10, 2.9).map(([o, v]): [number, number] => [o, v + 0.008])]; }, { n: 144, tilt: 0.05 }));
    h.add("braid", { colour: c.trim, kind: "silk" }, h.round(y, t => { const u = 1 - up(t), w = 0.046 + 0.072 * u ** 1.4, r = 0.078 * (1 - u) ** 0.7 + 0.018; return [[0.001 + w, r - 0.009], [0.0085 + w, r - 0.008], [0.01 + w, r + 0.001], [0.006 + w, r + 0.0035], [w, r - 0.006]]; }, { n: 144, tilt: 0.05 }));
    const k = V(h.k.middle.x + h.front * 0.55, y + 0.062, -h.side - 0.066); h.add("cockade", { colour: c.crest, kind: "silk" }, joined([h.ball(k, 0.018, [1, 1, 0.3]), h.ball(k.clone().add(V(0, 0, -0.005)), 0.006)]));
  },
  "top-hat": (h, c) => {
    const y = h.eye + 0.07; h.add("hat", { colour: c.main, kind: "silk" }, h.round(y, t => { const curl = 0.016 * sin(t * TAU) ** 2; return [[0.004, 0], [0.045, curl * 0.5 - 0.002], [0.054, curl], [0.055, curl + 0.0025], [0.045, curl * 0.5 + 0.002], [0.01, 0.004], [0.008, 0.01], [0.004, 0.06], [0.009, 0.145], [0.0095, 0.1485], [0.006, 0.15], [-0.05, 0.151], [-h.front, 0.151]]; }, { tilt: 0.06 }));
    h.add("ribbon", { colour: c.trim, kind: "silk" }, h.round(y, () => [[0.006, 0.004], [0.0105, 0.005], [0.0085, 0.036], [0.004, 0.037]], { tilt: 0.06 }));
  },
  beret: (h, c) => {
    h.add("beret", { colour: c.main, kind: "wool" }, h.round(h.eye + 0.074, t => { const left = -sin(t * TAU), back = -cos(t * TAU), w = 0.034 + 0.02 * left + 0.016 * back, d = -0.016 * left - 0.006 * back; return [[HAIR - 0.004, -0.008], [HAIR, -0.008], [HAIR + 0.001, 0.008], [HAIR + w * 0.6, 0.014 + d], [HAIR + w, 0.026 + d], [HAIR + w - 0.006, 0.043 + d * 0.7], [HAIR + w - 0.03, 0.055 + d * 0.4 + 0.003 * sin(t * TAU * 5)], [-0.04, 0.063], [-0.08, 0.0655], [-h.front, 0.066]]; }, { tilt: 0.12 }));
    h.add("band", leather(c.trim), h.round(h.eye + 0.074, () => [[HAIR - 0.002, -0.011], [HAIR + 0.0025, -0.01], [HAIR + 0.003, 0.004], [HAIR, 0.006]], { tilt: 0.12 })); h.add("stalk", { colour: c.main, kind: "wool" }, h.ball(V(h.k.middle.x - 0.008, h.eye + 0.142, 0), 0.004, [1, 2.2, 1]));
    if (c.crested) h.add("badge", metal(c.crest), h.ball(h.on(-32, 0.094, 0.032).at, 0.013, [0.5, 1.2, 1]));
  },
  cap: (h, c) => {
    const f: Fabric = { colour: c.main, kind: "cotton" }; h.add("cap", f, h.cap(t => 0.066 - 0.022 * smooth(60, 150, aside(t)), (t, r) => 0.016 + 0.014 * sin(PI * (1 - r) * 0.8) + 0.0016 * smooth(0.05, 0.02, abs(((t * 6 + 0.5) % 1) - 0.5) / 6) * (1 - r)));
    h.add("peak", { colour: c.trim, kind: "cotton" }, h.round(h.eye + 0.074, t => { const w = 0.072 * sin(PI * (0.5 - min(0.5, aside(t) / 124))) ** 0.55, arch = -0.022 * (aside(t) / 60) ** 2; return [[0.012, arch], [0.018 + w * 0.5, arch - w * 0.1], [0.018 + w, arch - w * 0.3], [0.019 + w, arch - w * 0.3 + 0.0025], [0.018 + w * 0.5, arch - w * 0.1 + 0.0042], [0.014, arch + 0.005]]; }, { from: -0.17, to: 0.17, n: 160, tilt: 0 }));
    h.add("button", f, h.ball(h.on(0, 0.3, 0.032).at, 0.007, [1, 0.5, 1])); if (c.crested) h.add("badge", { colour: c.crest, kind: "silk" }, h.ball(h.on(0, 0.108, 0.027).at, 0.017, [0.25, 1, 1.25]));
  },
  helmet: (h, c) => {
    if (c.age === "ancient") {
      plainHelmet(h, c, 0.018, t => 0.052 - 0.075 * smooth(85, 120, aside(t)));
      h.add("neck guard", metal(c.main), h.round(h.eye - 0.02, t => { const w = 0.055 * smooth(95, 150, aside(t)); return [[0.016, 0], [0.02 + w, -0.02 - w * 0.2], [0.021 + w, -0.017 - w * 0.2], [0.02, 0.006]]; }, { from: 0.27, to: 0.73, tilt: 0 }));
      h.add("brow", metal(c.trim), h.round(h.eye + 0.062, () => [[0.016, -0.006], [0.028, -0.007], [0.031, 0], [0.026, 0.007], [0.018, 0.006]], { from: -0.25, to: 0.25, tilt: 0.02 }));
      h.add("cheek guards", metal(c.main), joined([1, -1].map(s => { const p = h.on(s * 74, 0.03, 0.018).at; return h.plate([[-0.026, 0.012], [0.024, 0.012], [0.03, -0.03], [0.016, -0.055], [0.036, -0.09], [0.012, -0.118], [-0.016, -0.09], [-0.022, -0.04]], 0.0028, p, s > 0 ? 0.28 : -0.28, 0); })));
      if (c.crested) { const ridge = Array.from({ length: 49 }, (_, i) => { const a = -0.35 + (i / 48) * 2.55, d = V(cos(a), sin(a), 0), r = h.k.radius(d) + 0.03; return { d, r }; }), pts = [...ridge.map(({ d, r }, i) => [d.x * (r + 0.062 + 0.006 * chance(i, 7)), d.y * (r + 0.062 + 0.006 * chance(i, 7))] as const).reverse(), ...ridge.map(({ d, r }) => [d.x * r, d.y * r] as const)]; h.add("crest", { colour: c.crest, kind: "fur" }, h.plate(pts, 0.022, h.k.middle, 0, 0, 0.004)); h.add("crest holder", metal(c.trim), h.tube(ridge.filter((_, i) => i % 6 === 0).map(({ d, r }) => d.clone().multiplyScalar(r - 0.002).add(h.k.middle)), 0.007)); }
    } else if (c.age === "medieval") {
      h.add("bowl", metal(c.main), h.cap(even(0.05), (_, r) => 0.018 + 0.04 * (1 - r) ** 2.2));
      h.add("band", metal(c.trim), h.round(h.eye + 0.06, () => [[0.016, -0.011], [0.0215, -0.011], [0.0225, 0.01], [0.017, 0.011]], { tilt: 0 })); const n = h.on(0, 0.05, 0.021).at; h.add("nose guard", metal(c.trim), h.plate([[-0.0025, 0.01], [0.0025, 0.01], [0.009, -0.035], [0.0125, -0.066], [0.0085, -0.07], [0.004, -0.035]], 0.02, n.add(V(0.001, 0, 0))));
      h.neck("mail", { colour: "#7E8388", kind: "metal", plates: 0.009, second: "#4B4F53" }, 0.09, 0.012); h.add("mail sides", { colour: "#7E8388", kind: "metal", plates: 0.009, second: "#4B4F53" }, h.cap(t => { const a = aside(t); return a < 66 ? 0.052 : 0.052 - 0.18 * smooth(66, 80, a); }, () => 0.0135, 0.002, 120));
    } else if (c.age === "renaissance" || c.age === "early-modern") {
      plainHelmet(h, c, 0.018, t => 0.055 - 0.055 * smooth(85, 120, aside(t))); h.add("comb", metal(c.main), h.plate([...Array.from({ length: 31 }, (_, i) => { const a = 0.15 + (i / 30) * 2.5, d = V(cos(a), sin(a), 0), r = h.k.radius(d) + 0.03 + 0.03 * sin((i / 30) * PI); return [d.x * r, d.y * r] as const; }), [-0.05, 0.05] as const, [0.07, 0.06] as const], 0.004, h.k.middle));
      h.add("peak", metal(c.trim), h.round(h.eye + 0.062, t => { const w = 0.045 * smooth(85, 20, aside(t)); return [[0.016, 0], [0.02 + w, 0.004], [0.021 + w, 0.0065], [0.02, 0.006]]; }, { from: -0.24, to: 0.24, tilt: 0 })); h.chinCord("#4A3220");
    } else {
      h.add("helmet", { colour: c.main, kind: "plastic" }, h.cap(t => 0.05 - 0.052 * smooth(48, 88, aside(t)) + 0.018 * smooth(125, 175, aside(t)), (t, r) => 0.026 + 0.01 * (1 - r) ** 1.5 + 0.012 * smooth(0.82, 1, r) * (0.5 + 0.5 * smooth(70, 20, aside(t))), 0.005));
      h.add("band", { colour: c.trim, kind: "cotton" }, h.round(h.eye + 0.084, () => [[0.0275, -0.009], [0.031, -0.008], [0.029, 0.009], [0.0255, 0.01]], { tilt: 0.02 })); h.chinCord("#4B4636", 80, 0.014);
    }
  },
  "chinese-general-helmet": (h, c) => {
    h.add("bowl", metal(c.main), h.cap(even(0.052), (t, r) => 0.02 + 0.05 * (1 - r) ** 2.4 + 0.0025 * abs(sin(t * 8 * PI)) * smooth(0.05, 0.3, r)));
    h.add("brow", metal(c.trim), h.round(h.eye + 0.062, t => { const w = 0.012 * smooth(50, 0, aside(t)); return [[0.018, -0.012], [0.026, -0.012], [0.028, 0], [0.024, 0.014 + w], [0.019, 0.014 + w]]; }, { tilt: 0 }));
    h.add("neck flaps", { colour: c.main, kind: "leather", second: c.trim, plates: 0.022 }, h.cap(t => { const a = aside(t); return a < 66 ? 0.05 : 0.05 - 0.19 * smooth(66, 84, a); }, (_, r) => 0.016 + 0.014 * r ** 3, 0.005, 120));
    const top = h.on(0, 0.4, 0.07).at; h.add("spike", metal(c.trim), joined([h.ball(top.clone().add(V(0, 0.008, 0)), 0.013), tied(new THREE.CylinderGeometry(0.002, 0.006, 0.07, 14).translate(top.x, top.y + 0.045, top.z), h.head)]));
    h.add("plume", { colour: c.crest, kind: "fur" }, joined(Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU, b = top.clone().add(V(0, 0.07, 0)); return h.feather([b, b.clone().add(V(0.018 * cos(a) - 0.008, 0.012, 0.018 * sin(a))), b.clone().add(V(0.03 * cos(a) - 0.02, -0.06, 0.03 * sin(a)))], 0.014, V(cos(a), 0.5, sin(a)), 0.2, i); })));
  },
  "wide-brim": (h, c) => {
    const y = h.eye + 0.068; h.add("hat", { colour: c.main, kind: "felt" }, h.round(y, t => { const w = 0.006 * sin(t * TAU * 2 + 0.5) + 0.01 * sin(t * TAU) ** 2, pinch = 0.02 * smooth(45, 0, aside(t)); return [[0.004, 0], [0.09, w - 0.005], [0.093, w - 0.003], [0.09, w - 0.0015], [0.011, 0.004], [0.009, 0.012], [0.004, 0.05], [-0.006 - pinch * 0.5, 0.09], [-0.02 - pinch, 0.1], [-0.05 - pinch, 0.099], [-0.08, 0.089], [-h.front, 0.087]]; }, { tilt: 0.05 }));
    h.add("ribbon", { colour: c.trim, kind: "silk" }, h.round(y, () => [[0.008, 0.005], [0.0125, 0.006], [0.0095, 0.03], [0.005, 0.031]], { tilt: 0.05 }));
  },
  gat: (h, c) => {
    const y = h.eye + 0.078; h.add("gat", { colour: c.main, kind: "horn" }, h.round(y, () => [[0.004, 0], [0.108, -0.008], [0.11, -0.006], [0.108, -0.0045], [0.004, 0.0035], [-0.008, 0.01], [-0.014, 0.088], [-0.0155, 0.0905], [-0.018, 0.0915], [-0.06, 0.092], [-h.front, 0.092]], { tilt: 0.02 }));
    h.add("headband", { colour: "#17181B", kind: "horn" }, h.cap(even(0.045), (_, r) => 0.0125 - 0.02 * smooth(0.72, 0.6, r), 0.001)); h.add("join", { colour: c.trim, kind: "silk" }, h.round(y, () => [[-0.006, 0.004], [0.0055, 0.0045], [0.005, 0.009], [-0.007, 0.0105]], { tilt: 0.02 }));
    // A cord of beads goes under the chin and hangs on the chest.
    const chin = h.chinCord(c.trim), beads = [1, -1].flatMap(s => Array.from({ length: 13 }, (_, i) => { const t = i / 12, j = h.on(s * 76, -0.06, 0.009).at; return h.ball(V(chin.x - 0.01 + (j.x - chin.x) * (1 - t) ** 1.6, j.y + (chin.y - j.y) * t, j.z * (1 - t) + 0.006 * s), 0.0042, [1, 1.4, 1], 8); }));
    h.add("beads", { colour: c.crested ? c.crest : "#C7893F", kind: "horn" }, joined([...beads, ...Array.from({ length: 7 }, (_, i) => h.ball(chin.clone().add(V(0.012 + 0.002 * i, -0.01 - i * 0.012, 0)), 0.0045, [1, 1.35, 1], 8))]));
  },
  "feathered-hat": (h, c) => {
    const y = h.eye + 0.068; h.add("hat", { colour: c.main, kind: "felt" }, h.round(y, t => { const left = max(0, -sin(t * TAU)) ** 2 * smooth(150, 90, aside(t)), w = 0.088 - 0.034 * left, u = 0.07 * left + 0.008 * sin(t * TAU * 2 + 1); return [[0.004, 0], [w * 0.6, u * 0.3 - 0.003], [w, u - 0.003], [w + 0.002, u], [w * 0.6, u * 0.3 + 0.002], [0.011, 0.005], [0.006, 0.05], [-0.006, 0.078], [-0.03, 0.088], [-h.front, 0.09]]; }, { n: 120, tilt: 0.05 }));
    h.add("band", { colour: c.trim, kind: "silk" }, h.round(y, () => [[0.008, 0.006], [0.0125, 0.007], [0.0095, 0.028], [0.005, 0.029]], { tilt: 0.05 })); const b = V(h.k.middle.x + 0.035, y + 0.028, -h.side - 0.012);
    h.add("plume", { colour: c.crest, kind: "fur" }, joined([h.feather([b, b.clone().add(V(-0.03, 0.075, -0.012)), b.clone().add(V(-0.13, 0.095, 0.01)), b.clone().add(V(-0.225, 0.03, 0.035))], 0.036, V(0.1, 0.9, -0.6), 0.6, 1), h.feather([b, b.clone().add(V(-0.045, 0.05, -0.022)), b.clone().add(V(-0.13, 0.055, -0.012)), b.clone().add(V(-0.19, -0.005, 0.005))], 0.03, V(0, 0.6, -0.9), 0.6, 2)])); h.add("clasp", metal(GOLD), h.ball(b, 0.01));
  },
  "laurel-wreath": (h, c) => {
    const leaves = [1, -1].flatMap(s => Array.from({ length: 16 }, (_, i) => [0, 1, 2].map(j => { const p = h.on(s * (172 - i * 10.6), 0.052 + 0.0008 * i, HAIR + 0.005), q = h.on(s * (172 - i * 10.6 - 9), 0.052 + (j - 1) * 0.02, HAIR + 0.016 + 0.004 * chance(i, j)), mid = p.at.clone().lerp(q.at, 0.5).addScaledVector(q.out, 0.004); return h.feather([p.at, mid, q.at], 0.0095, q.out, 0.25, i); })).flat());
    h.add("wreath", { colour: c.main, kind: /^#(d|e|f|c)/i.test(c.main) ? "metal" : "plant" }, joined(leaves)); h.add("stem", { colour: c.trim, kind: "plant" }, h.tube(Array.from({ length: 25 }, (_, i) => h.on(-176 + i * 14.66, 0.053, HAIR + 0.005).at), 0.0024, 90)); if (c.crested) h.add("berries", { colour: c.crest, kind: "plastic" }, joined([-60, -35, 35, 60].map(d => h.ball(h.on(d, 0.07, HAIR + 0.018).at, 0.005))));
  },
  "visor-helmet": (h, c) => {
    const low = (t: number) => -0.135 + 0.02 * smooth(140, 180, aside(t)), lift = (t: number, r: number) => 0.046 + 0.008 * sin(r * PI) - 0.018 * smooth(0.8, 1, r) * smooth(40, 90, aside(t));
    const face = (t: number, r: number) => smooth(78, 62, aside(t)) * smooth(0.36, 0.44, r) * smooth(0.86, 0.79, r);
    h.add("helmet", { colour: c.main, kind: "plastic" }, h.cap(low, (t, r) => lift(t, r) - 0.016 * face(t, r), 0.006, 128, 44)); h.add("visor", { colour: c.trim, kind: "horn" }, h.cap(low, (t, r) => lift(t, r) - 0.004 - 0.03 * (1 - face(t, r)), 0.002, 128, 44));
  },
  "cyber-visor": (h, c) => {
    h.add("visor", { colour: c.main, kind: "plastic" }, h.round(h.eye - 0.002, t => { const o = 0.022 + 0.006 * smooth(50, 0, aside(t)), w = 0.021 - 0.008 * smooth(45, 80, aside(t)); return [[o - 0.006, -w], [o, -w], [o + 0.004, 0], [o, w], [o - 0.006, w]]; }, { from: -0.28, to: 0.28, tilt: 0 }));
    h.add("light", { colour: c.crested ? c.crest : "#46D7F2", kind: "plastic", glow: 1.1 }, h.round(h.eye - 0.001, t => { const o = 0.0265 + 0.006 * smooth(50, 0, aside(t)); return [[o - 0.001, -0.0045], [o + 0.0006, -0.0035], [o + 0.0006, 0.0035], [o - 0.001, 0.0045]]; }, { from: -0.19, to: 0.19, tilt: 0 }));
  },
  headscarf: (h, c) => {
    const f: Fabric = { colour: c.main, kind: "cotton", ...(c.trim !== c.main ? { second: c.trim, border: 0.016 } : {}) };
    h.add("headscarf", f, h.cap(t => { const a = aside(t); return a < 58 ? 0.084 - 0.018 * smooth(15, 58, a) : 0.066 - 0.17 * smooth(58, 80, a) - 0.09 * smooth(125, 180, a); }, (t, r) => 0.017 + 0.02 * smooth(110, 180, aside(t)) * r + 0.0028 * sin(r * 20 + aside(t) * 0.07) * smooth(0.1, 0.4, r), 0.003, 120));
    const chin = V(h.k.eye.x - 0.03, h.eye - 0.122, 0), sides = [1, -1].map(s => h.feather([h.on(s * 78, -0.05, 0.012).at, h.on(s * 62, -0.1, 0.01).at, chin], 0.02, V(0.3, -0.6, -s * 0.8), 0.1, s + 7)); h.add("knot", { colour: c.main, kind: "cotton" }, joined([...sides, h.ball(chin, 0.013, [0.9, 0.8, 1.1]), ...[1, -1].map(s => h.feather([chin, chin.clone().add(V(0.014, -0.03, 0.016 * s)), chin.clone().add(V(0.016, -0.075, 0.03 * s))], 0.015, V(1, 0, 0), 0.1, s + 9))]));
  },
  hijab: (h, c) => {
    const f: Fabric = { colour: c.main, kind: "cotton" }; h.add("under cap", { colour: c.trim, kind: "cotton" }, h.cap(t => { const a = aside(t); return a < 60 ? 0.068 - 0.012 * smooth(20, 60, a) : 0.056 - 0.17 * smooth(60, 80, a); }, () => 0.0085, 0.002, 120));
    h.add("hijab", f, h.cap(t => { const a = aside(t); return a < 62 ? 0.077 - 0.018 * smooth(20, 62, a) : 0.059 - 0.185 * smooth(62, 82, a); }, (t, r) => 0.017 + 0.012 * smooth(100, 180, aside(t)) * sin(r * PI) + 0.0026 * sin(r * 22 + aside(t) * 0.06) * smooth(0.1, 0.4, r), 0.003, 120)); h.neck("hijab drape", f, 0.16, 0.016, 0.006);
  },
  "santa-hat": (h, c) => {
    const y = h.eye + 0.072, lean = (u: number) => u * u; const pts: number[] = [], tris: number[] = [], n = 48, rows = 26, path = (u: number) => V(h.k.middle.x - 0.015 * u - 0.125 * lean(u), y + 0.15 * sin(min(1, u * 1.15) * 1.75), -0.02 * u - 0.1 * lean(u));
    for (let r = 0; r <= rows; r++) { const u = r / rows, R = (1 - u ** 1.25) * 1 + 0.02, p = path(u); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = 1 + 0.035 * sin(a * 4 + u * 9) * smooth(0, 0.4, u); pts.push(p.x + (h.front + 0.013) * R * w * cos(a), p.y + 0.014 * sin(a * 2 + u * 5) * u, p.z - (h.side + 0.013) * R * w * sin(a)); } }
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const [a, b] = [r * n + i, r * n + ((i + 1) % n)]; tris.push(a, b, a + n, b, b + n, a + n); } h.add("hat", { colour: c.main, kind: "wool" }, h.surface(pts, tris));
    h.add("fur", { colour: c.trim, kind: "fur" }, joined([h.round(y, () => Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * PI; return [0.006 + 0.022 * sin(a), -0.024 * cos(a)]; }), { tilt: 0.06 }), h.ball(path(1).add(V(-0.01, -0.012, -0.008)), 0.028, [1, 1, 1], 24)]));
  },
  "hard-hat": (h, c) => {
    const f: Fabric = { colour: c.main, kind: "plastic" }; h.add("hard hat", f, h.cap(even(0.072), (t, r) => 0.027 + 0.014 * sin((1 - r) * PI * 0.5) + 0.006 * smooth(0.13, 0.1, abs(Math.sin(t * TAU)) * (1 - r) + (1 - abs(cos(t * TAU))) * r * 0.2) * smooth(1, 0.8, r), 0.004, 144));
    h.add("rim", f, h.round(h.eye + 0.076, t => { const w = 0.012 + 0.042 * smooth(80, 15, aside(t)); return [[0.022, -0.001], [0.027 + w, -0.005 - w * 0.12], [0.029 + w, -0.003 - w * 0.12], [0.027 + w * 0.6, 0.0005], [0.029, 0.006]]; }, { tilt: 0.02 }));
    h.add("harness", { colour: "#33363A", kind: "plastic" }, h.round(h.eye + 0.068, () => [[0.004, -0.014], [0.0075, -0.014], [0.0085, 0.01], [0.005, 0.012]], { tilt: 0.06 })); h.chinCord("#3A3C40", 82, 0.012);
    if (c.crested) h.add("sign", { colour: c.crest, kind: "plastic" }, h.ball(h.on(0, 0.118, 0.041).at, 0.016, [0.25, 0.9, 1.1]));
  },
  "police-cap": (h, c) => {
    const y = h.eye + 0.07; h.add("cap", { colour: c.main, kind: "wool" }, h.round(y, t => { const u = 0.02 * smooth(90, 0, aside(t)); return [[HAIR - 0.002, 0.026], [HAIR + 0.006, 0.027], [0.03 + u * 0.5, 0.045 + u], [0.041, 0.056 + u], [0.041, 0.06 + u], [0.03, 0.065 + u * 0.9], [-0.03, 0.069 + u * 0.4], [-h.front, 0.07]]; }, { tilt: 0.06 }));
    h.add("band", { colour: c.trim, kind: "wool" }, h.round(y, () => [[HAIR - 0.006, -0.006], [HAIR + 0.003, -0.006], [HAIR + 0.004, 0.028], [HAIR - 0.002, 0.03]], { tilt: 0.06 })); h.add("peak", { colour: DARK, kind: "horn" }, h.round(y + 0.004, t => { const w = 0.05 * sin(PI * (0.5 - min(0.5, aside(t) / 136))) ** 0.7, a = -0.01 * (aside(t) / 60) ** 2; return [[HAIR, a - 0.002], [HAIR + 0.004 + w, a - w * 0.62 - 0.002], [HAIR + 0.005 + w, a - w * 0.62], [HAIR + 0.003, a + 0.003]]; }, { from: -0.18, to: 0.18, n: 160, tilt: 0.04 }));
    h.add("braid", metal(c.crest), joined([h.round(y, () => [[HAIR + 0.003, 0.001], [HAIR + 0.007, 0.002], [HAIR + 0.0068, 0.007], [HAIR + 0.003, 0.008]], { from: -0.2, to: 0.2, tilt: 0.06 }), ...[0.2, -0.2].map(t => h.ball(V(h.k.middle.x + (h.front + HAIR + 0.006) * cos(t * TAU), y + 0.006, -(h.side + HAIR + 0.006) * sin(t * TAU)), 0.006))]));
    const b = V(h.k.middle.x + h.front + 0.036, y + 0.046, 0); h.add("badge", metal(c.crest), joined([h.plate(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU + PI / 2, r = i % 2 ? 0.011 : 0.02; return [r * cos(a), r * sin(a)] as const; }), 0.002, b, PI / 2, 0), h.ball(b.clone().add(V(0.002, 0, 0)), 0.008, [0.5, 1, 1])]));
  },
  "surgical-cap": (h, c) => { h.add("cap", { colour: c.main, kind: "cotton" }, h.cap(t => 0.066 - 0.09 * smooth(80, 130, aside(t)), (t, r) => 0.0125 + 0.018 * sin((1 - r) * PI * 0.75) + 0.0018 * sin(t * TAU * 24) * smooth(0.6, 0.95, r))); h.add("band", { colour: c.trim, kind: "cotton" }, h.cap(t => 0.064 - 0.09 * smooth(80, 130, aside(t)), (_, r) => 0.0135 - 0.06 * smooth(0.9, 0.8, r), 0.002, 96, 60)); },
};
export function headwear(s: Shape, k: Skull, style: string, c: HatColours, worn: readonly Skin[] = []): Piece[] { const h = new Hat(s, k, worn); HEADWEAR[style]?.(h, c); return h.pieces; }
/** What each hat is made in when a script gives no colour: itself, its trim, its crest. */
export const HAT_COLOURS: Record<string, readonly [string, string, string]> = {
  morion: [STEEL, STEEL, "#B23A34"], kabuto: ["#2B2D33", "#8C2F2B", GOLD], salakot: ["#C2A066", "#B9A27A", GOLD], "conical-hat": ["#D8BC82", "#A37E4A", "#8C6A45"], jingasa: ["#1F2024", GOLD, GOLD], headband: ["#B23A34", "#B23A34", GOLD], putong: ["#9E2F2A", "#E0B64C", GOLD], turban: ["#EFE8D8", "#8C2F2B", "#B3262E"], crown: [GOLD, "#A3242E", "#A3242E"], tiara: ["#DDE2E8", "#9CC7E4", "#9CC7E4"], mitre: ["#F2ECDD", "#B8923A", GOLD], hood: ["#5B4A3A", "#5B4A3A", GOLD], tricorne: ["#22211F", "#C9A24A", "#B23A34"], "top-hat": ["#1B1B1E", "#2D2D33", GOLD], beret: ["#2E3F5C", "#1E1F22", GOLD], cap: ["#2F4C78", "#2F4C78", "#F2F0EA"], helmet: [STEEL, "#8C7A48", "#A8282B"], "chinese-general-helmet": ["#8D9298", GOLD, "#B3262E"], "wide-brim": ["#6B4C33", "#2C221B", GOLD], gat: ["#191A1D", "#2B2C31", "#C7893F"], "feathered-hat": ["#3A2A22", "#8C2F2B", "#F1E8D6"], "laurel-wreath": ["#5E7F3C", "#6A5A34", "#8A2B2B"], "visor-helmet": ["#EDEFF1", "#3A3018", GOLD], "cyber-visor": ["#26282D", "#26282D", "#46D7F2"], headscarf: ["#A84A3C", "#A84A3C", GOLD], hijab: ["#54708A", "#3D5266", GOLD], "santa-hat": ["#B5222A", "#F6F3EC", "#F6F3EC"], "hard-hat": ["#F0B92B", "#F0B92B", "#2A5DA8"], "police-cap": ["#1F2A44", "#151B2C", GOLD], "surgical-cap": ["#3F8F8B", "#37807C", "#3F8F8B"],
};
