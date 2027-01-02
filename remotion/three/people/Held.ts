/** What people hold by the script: weapons, tools, papers, devices and instruments, at their real size and gripped where a hand would. */
import * as THREE from "three";
import { drumstick, PLACES, POLES, roundOf, violinBow, type Carrying, type Held, type HeldName } from "../../lib/people/held.ts";
import { basis, between, eyes, fist, flat, gripOf, HIGH, palmOf, pinch } from "../../lib/people/hold.ts";
import { bone } from "../../lib/people/rig.ts";
import { bar, wear, ball, box, group, lathe, mat, mesh, plate, rod, sheet, writing, type Moment, type Thing } from "./ActionProps.ts";

type Maker = (main: string | undefined, accent: string | undefined) => THREE.Object3D;
type V3 = readonly [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), FRONT = V(1, 0, 0), { PI, sin, cos, max, min } = Math;
const WOOD = "#7A5232", DARK = "#4E3422", STEEL = "#C3C8CC", IRON = "#55585B", BRASS = "#B08D46", GOLD = "#D0A23E", PAPER = "#EFE8D8", BLACK = "#1C1D1F", LEATHER = "#5A3A24";
/** Paper lets some light through, so its shaded side never goes dark brown. */
const paper = (c: string) => mat(c, 0.9, 0, { emissive: c, emissiveIntensity: 0.2 });
const steel = (c = STEEL) => mat(c, 0.22, 0.9), iron = (c = IRON) => mat(c, 0.42, 0.8), gold = (c = GOLD) => mat(c, 0.3, 0.85), wood = (c = WOOD) => mat(c, 0.6), glass = (c: string, opacity = 0.35) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.06, transparent: true, opacity, depthWrite: false });
const LIE: V3 = [0, 0, PI / 2], ACROSS: V3 = [PI / 2, 0, 0];
const ring = (r: number, t: number, m: THREE.Material, at?: V3, turn?: V3, arc = PI * 2) => mesh(new THREE.TorusGeometry(r, t, 10, 40, arc), m, at, turn);
const tube = (p: readonly V3[], r: number, m: THREE.Material, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(...q)), closed), p.length * 8, r, 10, closed), m);
const moved = (o: THREE.Object3D, at: V3, turn: V3 = [0, 0, 0]) => { o.position.set(...at); o.rotation.set(...turn); return o; };
/** A blade from y 0 up, seen flat in x; `bend` curves it and `wide` gives half its width at each height (0 to 1). */
const blade = (long: number, wide: (t: number) => number, bend: (t: number) => number, m: THREE.Material, thick = 0.0036) => {
  const n = 36, edge = (s: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [bend(t) + s * wide(t), t * long] as const; });
  return plate([...edge(1), ...edge(-1).reverse()], thick, m, 0.0012);
};
/** Cord wound round a handle. */
const wound = (r: number, from: number, to: number, c: string) => { const n = Math.round((to - from) / 0.009); return group(...Array.from({ length: n }, (_, i) => ring(r, 0.0035, mat(c, 0.85), [0, from + (i + 0.5) * ((to - from) / n), 0], [PI / 2 + 0.25 * (i % 2 ? 1 : -1), 0, 0]))); };
/** The hand is right behind the guard, however long the grip is. */
const sword = (o: { grip: number; gripColour: string; guard: THREE.Object3D; pommel: THREE.Object3D; blade: THREE.Object3D }) => { const top = Math.min(o.grip / 2, 0.055), low = top - o.grip; o.blade.position.y = top + 0.008; return group(rod(0.0125, 0.0125, o.grip, mat(o.gripColour, 0.75), [0, (top + low) / 2, 0]), wound(0.0115, low, top, o.gripColour), moved(o.guard, [0, top + 0.004, 0]), moved(o.pommel, [0, low - 0.008, 0]), o.blade); };
/** A pole that stands on the ground: the grip is `GRIP` metres above its foot. */
const GRIP = 1.16;
const pole = (long: number, r: number, m: THREE.Material, ...head: THREE.Object3D[]) => group(rod(r, r * 0.92, long, m, [0, long / 2 - GRIP, 0]), ...head.map(h => { h.position.y += long - GRIP; return h; }));
const leafHead = (long: number, wide: number, c?: string) => group(blade(long, t => wide * sin(min(1, 0.12 + t * 0.88) * PI) ** 0.8 * (1 - 0.35 * t) + 0.0005, () => 0, steel(c), 0.006), lathe([[0.016, -0.1], [0.018, -0.09], [0.011, 0.03]], iron()));
const screen = (h: number, w: number, c = "#26384A", glow = "#7FA6C8") => box(0.0012, h, w, mat(c, 0.12, 0.1, { emissive: glow, emissiveIntensity: 0.3 }), undefined, undefined, 0.0005);
const fire = () => { const m = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }); return group(mesh(new THREE.SphereGeometry(0.045, 20, 16), m("#E8722A", 0.75), [0, 0.05, 0]), mesh(new THREE.ConeGeometry(0.038, 0.15, 20), m("#F0902E", 0.75), [0, 0.12, 0]), mesh(new THREE.SphereGeometry(0.024, 16, 12), m("#F8D27A", 0.95), [0, 0.045, 0])); };
/** A body like a guitar's: `half` is its half width from the tail (0) to the neck (1). */
const bodyOf = (long: number, half: (t: number) => number, deep: number, m: THREE.Material) => { const n = 60, s = (k: number) => Array.from({ length: n + 1 }, (_, i) => [k * half(i / n), (i / n) * long] as const); return plate([...s(1), ...s(-1).reverse()], deep, m, 0.004); };
const waisted = (top: number, waist: number, low: number) => (t: number) => { const end = Math.sqrt(max(0, 1 - Math.abs(2 * t - 1) ** 5)); return end * (low + (top - low) * t - ((low + top) / 2 - waist) * Math.exp(-(((t - 0.58) / 0.13) ** 2))); };
/** Strings, frets and tuning pegs. Strings lie on +z. */
const necked = (body: number, neck: number, w: number, m: THREE.Material, top: number, strings: number) => group(box(w, neck, 0.018, m, [0, body + neck / 2, top - 0.006]), box(w * 1.35, 0.13, 0.014, m, [0, body + neck + 0.05, top - 0.014], [-0.2, 0, 0]), ...Array.from({ length: 10 }, (_, i) => box(w, 0.0015, 0.0015, steel(), [0, body + neck * (1 - 0.9 ** (i + 1) * 1.0) * 1.35, top + 0.0035])), ...Array.from({ length: strings }, (_, i) => rod(0.0006, 0.0006, body * 0.72 + neck, steel("#D9D5C8"), [(i / (strings - 1) - 0.5) * w * 0.8, body * 0.28 + (body * 0.72 + neck) / 2, top + 0.009])), ...Array.from({ length: strings }, (_, i) => rod(0.004, 0.004, 0.03, mat("#E8E0CC", 0.5), [(i % 2 ? 1 : -1) * w * 0.85, body + neck + 0.02 + 0.026 * Math.floor(i / 2), top - 0.016], LIE)), box(w * 1.3, 0.012, 0.01, mat(DARK, 0.6), [0, body * 0.28, top + 0.002]));
const musket = (long: number, lock: "flint" | "match", main = DARK, accent = BRASS) => {
  const x0 = -0.36, g = group(rod(0.0115, 0.0095, long * 0.7, iron(), [x0 + long * 0.645, 0.03, 0], LIE), box(long * 0.58, 0.038, 0.034, wood(main), [x0 + long * 0.51, 0.007, 0], undefined, 0.012), plate([[x0, -0.062], [x0 + 0.01, 0.03], [-0.1, 0.036], [0.08, 0.03], [0.08, -0.018], [-0.08, -0.03]], 0.028, wood(main), 0.006), box(0.012, 0.096, 0.036, gold(accent), [x0 - 0.002, -0.016, 0], undefined, 0.004));
  for (const k of [0.45, 0.68, 0.88]) g.add(rod(0.021, 0.021, 0.014, gold(accent), [x0 + long * k, 0.018, 0], LIE));
  g.add(ring(0.022, 0.0025, gold(accent), [0.03, -0.032, 0]), box(0.11, 0.028, 0.006, iron(), [0.06, 0.026, 0.018]), rod(0.004, 0.002, 0.014, gold(accent), [x0 + long * 0.97, 0.044, 0]));
  if (lock === "flint") g.add(box(0.012, 0.045, 0.008, iron(), [0.045, 0.055, 0.02], [0, 0, 0.5]), box(0.008, 0.03, 0.014, iron(), [0.085, 0.056, 0.02], [0, 0, -0.2])); else g.add(tube([[0.1, 0.03, 0.022], [0.07, 0.075, 0.022], [0.045, 0.07, 0.022]], 0.004, iron()), tube([[0.045, 0.07, 0.022], [0.02, 0.05, 0.03], [0.0, -0.02, 0.03], [-0.04, -0.06, 0.03]], 0.004, mat("#B9A27A", 0.9)));
  return g;
};
const shieldFace = (h: number, half: (t: number) => number, deep: number, curve: number, m: THREE.Material, rim: THREE.Material) => {
  // Its front is +y, up is +x; bowed from side to side.
  const n = 28, w = 14, P: number[] = [], T: number[] = []; for (const back of [0, 1]) for (let i = 0; i <= n; i++) for (let k = 0; k <= w; k++) { const t = i / n, z = (k / w) * 2 - 1, hw = half(t); P.push((0.5 - t) * h, curve * (1 - (z * hw) ** 2 / 0.06) * 0.25 - back * deep, z * hw); }
  const c = w + 1, off = (n + 1) * c; for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) { const a = i * c + k; T.push(a, a + 1, a + c, a + 1, a + c + 1, a + c, off + a, off + a + c, off + a + 1, off + a + 1, off + a + c, off + a + c + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(T); g.computeVertexNormals(); m.side = THREE.DoubleSide;
  const line: V3[] = []; for (let i = 0; i <= n; i++) line.push([P[(i * c + w) * 3]!, P[(i * c + w) * 3 + 1]!, P[(i * c + w) * 3 + 2]!]); for (let i = n; i >= 0; i--) line.push([P[i * c * 3]!, P[i * c * 3 + 1]!, P[i * c * 3 + 2]!]);
  return group(mesh(g, m), tube(line.filter((p, i) => !i || V(...p).distanceTo(V(...line[i - 1]!)) > 0.004), 0.007, rim, true));
};
const book = (c: string, trim: string) => group(...[1, -1].map(s => group(box(0.005, 0.21, 0.145, mat(c, 0.6), [-0.006, 0, 0.075 * s], [0, -0.16 * s, 0], 0.002), box(0.016, 0.2, 0.137, mat(PAPER, 0.9), [0.005, 0, 0.071 * s], [0, -0.16 * s, 0], 0.004), ...writing(9, 0.105, 0.018, 0.075, 0.0).map(l => { const g = group(l); g.position.set(0.0155, 0, 0.071 * s); g.rotation.y = -0.16 * s; return g; }))), rod(0.006, 0.006, 0.212, mat(trim, 0.5, 0.3), [-0.008, 0, 0]));
/** Held by its lower roller, near one end of it. */
const scroll = (c: string, trim: string) => group(moved(group(sheet(0.3, 0.2, paper(c), 0.012), ...[0.15, -0.15].flatMap(y => [rod(0.013, 0.013, 0.205, mat(c, 0.9), [0.004, y, 0], ACROSS), ...[1, -1].map(s => rod(0.006, 0.006, 0.03, wood(trim), [0.004, y, 0.115 * s], ACROSS)), ...[1, -1].map(s => ball(0.01, wood(trim), [0.004, y, 0.132 * s]))]), ...writing(10, 0.15, 0.022, 0.1, 0.0145)), [-0.004, 0.15, 0]));
const lantern = (c: string, glow: string) => group(ring(0.045, 0.003, iron(c), [0, -0.045, 0]), lathe([[0, -0.085], [0.02, -0.088], [0.062, -0.12], [0.066, -0.128], [0.05, -0.13]], iron(c)), ...[0, 1, 2, 3].map(i => rod(0.0035, 0.0035, 0.15, iron(c), [0.046 * cos(i * PI / 2 + PI / 4), -0.203, 0.046 * sin(i * PI / 2 + PI / 4)])), mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.146, 24, 1, true), glass("#F2E6C4", 0.28), [0, -0.203, 0]), rod(0.014, 0.013, 0.06, mat("#EFE6D0", 0.6), [0, -0.245, 0]), mesh(new THREE.SphereGeometry(0.011, 16, 12), new THREE.MeshBasicMaterial({ color: glow }), [0, -0.205, 0], [0, 0, 0]), lathe([[0, -0.3], [0.06, -0.3], [0.062, -0.285], [0.055, -0.277], [0, -0.277]], iron(c)));
const tablet = (c: string, glow: string) => group(box(0.008, 0.24, 0.17, mat(c, 0.3, 0.5), [-0.005, 0, 0], undefined, 0.004), ...[screen(0.222, 0.154, "#22323F", glow)], ...writing(6, 0.11, 0.024, 0.06, 0.0012, mat("#DCE8F0", 0.5)));

/** Behind a shield: a bar for the fist, or two straps for the forearm. Its front is +y and up is +x. */
const straps = (c: string) => { const m = () => mat(c, 0.85), g = group(ring(0.05, 0.007, m(), [0, 0, 0], ACROSS), rod(0.011, 0.011, 0.13, m()), ...[0, 1, 2].map(() => rod(0.007, 0.007, 1, m()))); g.name = "straps"; return g; };

/** A flag on a pole that stands on the ground. Its cloth is made of strips, each hinged to the one before, so that it can wave. */
const FLAG = { strips: 7, wide: 0.13, high: 0.62 };
const flag = (c: string, pole: string) => {
  const g = group(rod(0.0165, 0.0145, 2.7, wood(pole), [0, 0.19, 0]), ball(0.026, gold(), [0, 1.555, 0])), cloth = mat(c, 0.85, 0, { side: THREE.DoubleSide }); let on: THREE.Object3D = g;
  for (let i = 0; i < FLAG.strips; i++) { const hinge = new THREE.Group(); hinge.name = "strip"; hinge.position.set(i ? -FLAG.wide : -0.014, i ? 0 : 1.18, 0); const p = mesh(new THREE.PlaneGeometry(FLAG.wide + 0.004, FLAG.high), cloth, [-FLAG.wide / 2, 0, 0]); hinge.add(p); on.add(hinge); on = hinge; }
  return g;
};
const waving = (o: THREE.Object3D, t: number) => { let i = 0; o.traverse(x => { if (x.name === "strip") { x.rotation.y = (i ? 0.42 : 0.3) * sin(t * 5.2 - i * 0.95) - (i ? 0 : 0.35); x.rotation.z = i ? 0 : 0.1; i++; } }); };
/** Eight panels over ribs, and a hooked handle. */
const umbrella = (c: string) => { const m = mat(c, 0.75, 0, { side: THREE.DoubleSide }); return group(rod(0.006, 0.006, 0.92, iron(), [0, 0.38, 0]), rod(0.0125, 0.0125, 0.12, wood(DARK), [0, 0, 0]), mesh(new THREE.ConeGeometry(0.52, 0.2, 8, 1, true), m, [0, 0.74, 0]), rod(0.004, 0.002, 0.06, iron(), [0, 0.865, 0])); };
/** A soldier's rifle of the last hundred years, held like a musket. */
const rifle = () => group(rod(0.0095, 0.0085, 0.5, iron(), [0.48, 0.03, 0], LIE), box(0.44, 0.042, 0.036, wood(DARK), [0.2, 0.01, 0], undefined, 0.012), plate([[-0.345, -0.13], [-0.335, -0.015], [-0.1, 0.026], [0.08, 0.03], [0.08, -0.02], [-0.08, -0.03]], 0.028, wood(DARK), 0.006), box(0.2, 0.032, 0.026, iron(), [0.06, 0.034, 0]), box(0.05, 0.1, 0.022, iron(), [0.115, -0.05, 0], [0, 0, 0.12]), ring(0.022, 0.0025, iron(), [0.03, -0.03, 0]), rod(0.004, 0.002, 0.018, iron(), [0.71, 0.047, 0]));
/** The tall curved shield of a Roman legion. */
const scutum = (c: string, a: string) => group(shieldFace(1.02, () => 0.33, 0.014, 0.5, wood(c), iron(a)), ball(0.085, iron("#B08D46"), [0, 0.125, 0], [1, 0.5, 1]), box(0.9, 0.006, 0.035, mat("#C9A24A", 0.5, 0.4), [0, 0.13, 0]), bar(0.16, LEATHER));

/** One maker for every name: a name without one does not compile. */
export const HELD: Record<HeldName, Maker> = {
  katana: (c, a) => sword({ grip: 0.25, gripColour: c ?? "#22252B", guard: rod(0.038, 0.038, 0.006, gold(a ?? "#8C7440")), pommel: rod(0.014, 0.015, 0.014, gold(a ?? "#8C7440")), blade: blade(0.71, t => 0.0155 * (t > 0.95 ? max(0.02, (1 - t) / 0.05) : 1), t => -0.03 * sin(t * PI * 0.5) ** 2, steel()) }),
  rapier: (c, a) => sword({ grip: 0.1, gripColour: c ?? DARK, guard: group(rod(0.005, 0.005, 0.2, steel(a), [0, 0, 0], LIE), ring(0.045, 0.004, steel(a), [0, 0.012, 0], ACROSS), tube([[0.045, 0.01, 0], [0.06, -0.05, 0], [0.012, -0.115, 0]], 0.004, steel(a)), lathe([[0.008, 0.016], [0.035, 0.01], [0.045, 0.0]], steel(a))), pommel: ball(0.016, steel(a)), blade: blade(1.02, t => 0.0095 * (1 - 0.75 * t) + 0.0004, () => 0, steel()) }),
  kampilan: (c, a) => sword({ grip: 0.17, gripColour: c ?? WOOD, guard: box(0.1, 0.018, 0.03, wood(a ?? DARK)), pommel: plate([[-0.012, 0.02], [0.012, 0.02], [0.05, -0.045], [0.03, -0.035], [0.0, -0.01], [-0.03, -0.035], [-0.05, -0.045]], 0.018, wood(c ?? WOOD), 0.003), blade: blade(0.74, t => (0.014 + 0.018 * t) * (t > 0.94 ? 0.35 + 0.65 * ((1 - t) / 0.06) : 1), t => 0.006 * t, steel()) }),
  kris: (c, a) => sword({ grip: 0.12, gripColour: c ?? DARK, guard: plate([[-0.065, 0.0], [-0.03, -0.012], [0.03, -0.012], [0.045, 0.004], [0.02, 0.012], [-0.03, 0.014]], 0.012, gold(a), 0.002), pommel: ball(0.02, gold(a), [0.012, -0.006, 0], [1.3, 0.9, 0.7]), blade: blade(0.52, t => 0.021 * (1 - t) ** 0.7 + 0.002 + 0.012 * Math.exp(-t * 14), t => 0.013 * sin(t * PI * 7) * (1 - 0.5 * t), steel()) }),
  dagger: (c, a) => sword({ grip: 0.1, gripColour: c ?? LEATHER, guard: box(0.085, 0.01, 0.014, steel(a ?? IRON)), pommel: ball(0.014, steel(a ?? IRON)), blade: blade(0.21, t => 0.0135 * (1 - t ** 1.6) + 0.0004, () => 0, steel()) }),
  bolo: (c, a) => sword({ grip: 0.13, gripColour: c ?? WOOD, guard: rod(0.0165, 0.0165, 0.016, gold(a ?? BRASS)), pommel: ball(0.0175, wood(c ?? WOOD), [0.006, 0, 0], [1.1, 1, 0.9]), blade: blade(0.37, t => 0.015 + 0.02 * sin(min(1, t * 1.15) * PI * 0.72) * (t > 0.86 ? ((1 - t) / 0.14) ** 0.6 : 1) - (t > 0.97 ? 0.012 : 0), t => 0.006 * t, steel("#AEB3B6")) }),
  sickle: (c, a) => { const g = group(rod(0.014, 0.0125, 0.14, wood(c ?? WOOD)), rod(0.015, 0.015, 0.016, iron(a), [0, 0.075, 0])), n = 30, R = 0.125, w = (t: number) => 0.016 * (1 - t) ** 0.6 + 0.001, p = (s: number) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, an = -PI * 0.5 + t * PI * 1.25; return [R * cos(an) + 0.0 + s * w(t) * cos(an), R + 0.085 + R * sin(an) + s * w(t) * sin(an)] as const; }); g.add(plate([...p(1), ...p(-1).reverse()], 0.003, steel("#AEB3B6"), 0.0008)); return g; },
  baton: (c, a) => group(rod(0.014, 0.0155, 0.54, mat(c ?? BLACK, 0.45), [0, 0.2, 0]), ring(0.0155, 0.003, mat(a ?? "#3A3B3D", 0.6), [0, 0.06, 0], ACROSS), ball(0.0155, mat(c ?? BLACK, 0.45), [0, 0.47, 0]), ...[-0.04, -0.02, 0, 0.02, 0.04].map(y => ring(0.0145, 0.002, mat(a ?? "#3A3B3D", 0.7), [0, y, 0], ACROSS))),
  hammer: (c, a) => group(rod(0.0135, 0.0115, 0.3, wood(c ?? "#A9793F"), [0, 0.08, 0]), box(0.05, 0.026, 0.026, steel(a ?? "#8E9499"), [0.022, 0.235, 0]), rod(0.0165, 0.0165, 0.026, steel(a ?? "#8E9499"), [0.056, 0.235, 0], LIE), ...[1, -1].map(s => tube([[-0.002, 0.236, 0.005 * s], [-0.04, 0.236, 0.008 * s], [-0.075, 0.215, 0.011 * s]], 0.0055, steel(a ?? "#8E9499")))),
  wrench: (c) => group(box(0.02, 0.2, 0.008, steel(c ?? "#A5ABB0"), [0, 0.04, 0], undefined, 0.004), ...[0.155, -0.075].map((y, i) => mesh(new THREE.TorusGeometry(i ? 0.014 : 0.018, i ? 0.006 : 0.0085, 10, 28, i ? PI * 2 : PI * 1.5), steel(c ?? "#A5ABB0"), [0, y, 0], [0, 0, i ? 0 : PI * 0.75]))),
  gavel: (c, a) => { const head = lathe([[0, -0.045], [0.026, -0.045], [0.028, -0.036], [0.022, -0.028], [0.022, 0.028], [0.028, 0.036], [0.026, 0.045], [0, 0.045]], wood(c ?? "#6A3F24")); head.add(ring(0.0225, 0.002, gold(a), [0, 0, 0], ACROSS)); return group(rod(0.0105, 0.008, 0.23, wood(c ?? "#6A3F24"), [0, 0.06, 0]), ball(0.0135, wood(c ?? "#6A3F24"), [0, -0.055, 0]), moved(head, [0, 0.175, 0], LIE)); },
  "laser-tool": (c, a) => group(rod(0.016, 0.014, 0.17, mat(c ?? "#5A646E", 0.35, 0.6), [0, 0.03, 0]), rod(0.019, 0.013, 0.035, mat(BLACK, 0.4, 0.4), [0, 0.13, 0]), rod(0.006, 0.006, 0.02, new THREE.MeshBasicMaterial({ color: a ?? "#6FD0E8" }), [0, 0.152, 0]), box(0.005, 0.03, 0.01, mat(a ?? "#6FD0E8", 0.4, 0.1, { emissive: a ?? "#6FD0E8", emissiveIntensity: 0.3 }), [0.0155, 0.06, 0])),
  "cola-bottle": (c, a) => { const t = document.createElement("canvas"); t.width = 512; t.height = 128; const x = t.getContext("2d")!; x.fillStyle = a ?? "#C8201E"; x.fillRect(0, 0, 512, 128); x.fillStyle = "#FFFFFF"; x.font = "italic 700 62px 'Brush Script MT','Snell Roundhand',cursive"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("Coca-Cola", 128, 66); x.fillText("Coca-Cola", 384, 66); const map = new THREE.CanvasTexture(t); map.colorSpace = THREE.SRGBColorSpace; return group(lathe([[0, -0.1], [0.027, -0.1], [0.029, -0.09], [0.026, -0.05], [0.029, -0.01], [0.0285, 0.02], [0.02, 0.055], [0.0125, 0.085], [0.012, 0.11], [0.014, 0.112], [0.0135, 0.122]], glass("#BFD8C8", 0.4)), lathe([[0, -0.095], [0.0255, -0.095], [0.0245, -0.05], [0.027, -0.01], [0.0265, 0.02], [0.018, 0.052], [0, 0.052]], mat(c ?? "#3A1A10", 0.15)), mesh(new THREE.CylinderGeometry(0.0297, 0.0297, 0.034, 32, 1, true), mat("#FFFFFF", 0.5, 0, { map }), [0, 0.004, 0]), rod(0.0145, 0.0145, 0.008, mat(a ?? "#C8201E", 0.35, 0.5), [0, 0.126, 0])); },
  pike: (c, a) => pole(3.0, 0.0165, wood(c ?? "#8A6A44"), leafHead(0.2, 0.021, a)),
  spear: (c, a) => pole(2.0, 0.0145, wood(c ?? WOOD), leafHead(0.25, 0.03, a)),
  staff: (c, a) => pole(1.62, 0.0155, wood(c ?? WOOD), rod(0.0175, 0.0175, 0.05, gold(a ?? BRASS), [0, -0.03, 0]), ball(0.02, gold(a ?? BRASS), [0, 0.002, 0])),
  halberd: (c, a) => pole(1.95, 0.0165, wood(c ?? DARK), leafHead(0.3, 0.02, a), moved(plate([[0.01, -0.1], [0.07, -0.075], [0.15, -0.13], [0.175, -0.02], [0.15, 0.07], [0.07, 0.02], [0.01, 0.045]], 0.006, steel(a), 0.002), [0, -0.02, 0]), moved(plate([[-0.01, -0.03], [-0.12, 0.015], [-0.01, 0.03]], 0.008, steel(a), 0.002), [0, -0.05, 0]), rod(0.021, 0.021, 0.22, iron(), [0, -0.07, 0])),
  crozier: (c, a) => pole(1.5, 0.0145, gold(c ?? GOLD), tube(Array.from({ length: 30 }, (_, i): V3 => { const t = i / 29, an = PI - t * PI * 2.6, r = 0.085 * (1 - 0.72 * t); return [0.085 + r * cos(an), 0.13 + r * sin(an) + 0.0, 0]; }), 0.0105, gold(c ?? GOLD)), rod(0.0145, 0.0105, 0.14, gold(c ?? GOLD), [0, 0.065, 0]), lathe([[0.014, -0.03], [0.032, -0.012], [0.032, 0.012], [0.014, 0.03]], gold(a ?? "#8C6A2A"))),
  scepter: (c, a) => group(rod(0.0105, 0.009, 0.72, gold(c ?? GOLD), [0, 0.16, 0]), ...[-0.18, 0.06, 0.42].map(y => lathe([[0.009, -0.014], [0.017, 0], [0.009, 0.014]], gold(c ?? GOLD), [0, y, 0])), ball(0.034, mat(a ?? "#8C1F2B", 0.12, 0.2), [0, 0.555, 0]), ...[0, 1, 2].map(i => ring(0.035, 0.003, gold(c ?? GOLD), [0, 0.555, 0], [0, (i * PI) / 3, 0])), plate([[-0.006, 0], [0.006, 0], [0.006, 0.016], [0.02, 0.016], [0.02, 0.028], [0.006, 0.028], [0.006, 0.048], [-0.006, 0.048], [-0.006, 0.028], [-0.02, 0.028], [-0.02, 0.016], [-0.006, 0.016]], 0.006, gold(c ?? GOLD), 0.001).translateY(0.588)),
  bow: (c, a) => group(tube([[-0.13, 0.74, 0], [-0.14, 0.66, 0], [-0.06, 0.45, 0], [0.0, 0.16, 0], [0.0, 0, 0], [0.0, -0.16, 0], [-0.06, -0.45, 0], [-0.14, -0.66, 0], [-0.13, -0.74, 0]], 0.0115, wood(c ?? WOOD)), rod(0.016, 0.016, 0.12, mat(a ?? LEATHER, 0.8)), rod(0.0014, 0.0014, 1.34, mat("#E8E0CC", 0.8), [-0.14, 0, 0])),
  musket: (c, a) => musket(1.45, "flint", c, a), matchlock: (c, a) => musket(1.3, "match", c, a),
  scroll: (c, a) => scroll(c ?? "#E9DDBD", a ?? DARK), book: (c, a) => book(c ?? "#6A2F2A", a ?? GOLD),
  document: (c, a) => group(sheet(0.297, 0.21, paper(c ?? PAPER), 0.006), ...writing(13, 0.15, 0.017, 0.085, 0.0075), box(0.0006, 0.007, 0.09, mat(a ?? "#2F3B4A", 0.8), [0.0075, 0.118, 0], undefined, 0.0002)),
  clipboard: (c, a) => group(box(0.005, 0.32, 0.23, wood(c ?? "#8A6238"), [-0.005, 0, 0]), box(0.0016, 0.285, 0.205, mat("#F4F2EC", 0.9), [-0.001, -0.012, 0]), ...writing(12, 0.16, 0.019, 0.09, 0.0008), box(0.012, 0.024, 0.09, steel(a ?? "#B5BABE"), [0.002, 0.148, 0]), rod(0.0035, 0.0035, 0.13, mat("#20427A", 0.4), [0.004, 0.02, 0.1], [0.1, 0, 0])),
  tablet: (c, a) => tablet(c ?? BLACK, a ?? "#7FA6C8"),
  "hologram-pad": (c, a) => { const glow = a ?? "#6FC6DC", m = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }); return group(box(0.01, 0.17, 0.12, mat(c ?? "#3A424A", 0.3, 0.6), [-0.006, 0, 0]), ring(0.045, 0.002, mat(glow, 0.4, 0, { emissive: glow, emissiveIntensity: 0.4 }), [0, 0, 0], [0, PI / 2, 0]), mesh(new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshBasicMaterial({ color: glow, wireframe: true, transparent: true, opacity: 0.6 }), [0.1, 0, 0]), mesh(new THREE.ConeGeometry(0.05, 0.085, 28, 1, true), m, [0.045, 0, 0], [0, 0, PI / 2])); },
  smartphone: (c, a) => group(box(0.0085, 0.15, 0.072, mat(c ?? BLACK, 0.25, 0.4), [-0.006, 0.02, 0], undefined, 0.004), moved(screen(0.139, 0.065, "#26384A", a ?? "#7FA6C8"), [-0.0008, 0.02, 0]), ...[0.05, 0.03].map(y => box(0.002, 0.013, 0.013, mat("#0E0F10", 0.1, 0.5), [-0.0112, y + 0.03, 0.018]))),
  laptop: (c, a) => group(box(0.235, 0.014, 0.33, mat(c ?? "#A9AEB3", 0.35, 0.6), [0, 0.007, 0], undefined, 0.005), box(0.1, 0.0015, 0.28, mat("#2A2C2F", 0.7), [0.045, 0.0146, 0]), box(0.06, 0.001, 0.1, mat("#8E9398", 0.4, 0.5), [-0.06, 0.0145, 0]), moved(group(box(0.008, 0.22, 0.33, mat(c ?? "#A9AEB3", 0.35, 0.6), [0, 0.11, 0]), moved(screen(0.198, 0.308, "#223140", a ?? "#7FA6C8"), [-0.0046, 0.112, 0])), [0.115, 0.012, 0], [0, 0, -0.28])),
  astrolabe: (c, a) => group(ring(0.016, 0.003, gold(c ?? BRASS), [0, -0.014, 0]), rod(0.078, 0.078, 0.008, gold(c ?? BRASS), [0, -0.11, 0], ACROSS), ring(0.074, 0.006, gold(a ?? "#8C6A2A"), [0, -0.11, 0.004]), ...[0.05, 0.03].map(r => ring(r, 0.0018, gold(a ?? "#8C6A2A"), [0, -0.1, 0.006])), ...Array.from({ length: 24 }, (_, i) => box(0.001, 0.007, 0.001, mat(DARK), [0.066 * sin(i * PI / 12), -0.11 + 0.066 * cos(i * PI / 12), 0.0046], [0, 0, -i * PI / 12])), box(0.01, 0.146, 0.003, gold(c ?? BRASS), [0, -0.11, 0.0095], [0, 0, 0.7]), ball(0.006, gold(a ?? "#8C6A2A"), [0, -0.11, 0.011])),
  quill: (c, a) => { const g = group(rod(0.0022, 0.0014, 0.24, mat("#E9E2CF", 0.6), [0, 0.06, 0]), rod(0.0003, 0.0022, 0.016, mat(a ?? BLACK, 0.5), [0, -0.066, 0])); g.add(plate(Array.from({ length: 41 }, (_, i) => { const t = i / 20, up = t <= 1 ? t : 2 - t, s = t <= 1 ? 1 : -1; return [s * 0.016 * sin(min(1, up * 1.02) * PI) ** 0.6 * (0.9 + 0.1 * cos(up * 60)) + 0.01 * up * up, 0.02 + up * 0.18] as const; }), 0.0006, mat(c ?? "#F2EDE0", 0.9), 0.0002)); return g; },
  lantern: (c, a) => lantern(c ?? "#3A3B3D", a ?? "#FFD890"),
  briefcase: (c, a) => group(tube([[0.055, -0.045, 0], [0.05, -0.006, 0], [0, 0, 0], [-0.05, -0.006, 0], [-0.055, -0.045, 0]], 0.008, mat(c ?? LEATHER, 0.55)), box(0.42, 0.3, 0.1, mat(c ?? LEATHER, 0.55), [0, -0.195, 0], undefined, 0.016), box(0.424, 0.006, 0.104, mat("#2A1B12", 0.7), [0, -0.12, 0]), ...[1, -1].flatMap(s => [box(0.035, 0.03, 0.006, gold(a), [0.13 * s, -0.115, 0.052]), box(0.035, 0.03, 0.006, gold(a), [0.13 * s, -0.115, -0.052])])),
  violin: (c, a) => group(bodyOf(0.355, waisted(0.083, 0.055, 0.104), 0.032, wood(c ?? "#8A4522")), necked(0.355, 0.14, 0.024, wood(a ?? "#2A1B14"), 0.02, 4), ...[1, -1].map(s => tube([[0.03 * s, 0.2, 0.0205], [0.036 * s, 0.17, 0.0205], [0.028 * s, 0.14, 0.0205]], 0.0016, mat(BLACK))), ball(0.018, mat(BLACK, 0.5), [0.03, 0.02, 0.022], [1.5, 1, 0.4])),
  guitar: (c, a) => group(bodyOf(0.48, waisted(0.14, 0.115, 0.19), 0.095, wood(c ?? "#B9803F")), rod(0.048, 0.048, 0.003, mat("#1A120C", 0.9), [0, 0.3, 0.0525], ACROSS), ring(0.052, 0.003, wood(a ?? DARK), [0, 0.3, 0.053]), necked(0.48, 0.33, 0.05, wood(a ?? DARK), 0.052, 6)),
  lute: (c, a) => { const belly = mesh(new THREE.SphereGeometry(1, 36, 20, 0, PI * 2, PI / 2, PI / 2), wood(c ?? "#A06A34"), [0, 0.22, 0], [PI / 2 + PI, 0, 0]); belly.scale.set(0.155, 0.13, 0.225); belly.rotation.set(PI / 2, 0, 0); return group(belly, plate(Array.from({ length: 49 }, (_, i) => { const an = (i / 48) * PI * 2; return [0.155 * sin(an) * (1 - 0.12 * cos(an)), 0.22 - 0.225 * cos(an)] as const; }), 0.004, wood("#D2A868"), 0.001), rod(0.036, 0.036, 0.002, mat(DARK, 0.9), [0, 0.28, 0.004], ACROSS), ring(0.037, 0.003, wood(a ?? DARK), [0, 0.28, 0.0045]), necked(0.43, 0.24, 0.05, wood(a ?? DARK), 0.006, 6)); },
  flute: (c, a) => group(rod(0.0095, 0.0095, 0.62, c ? wood(c) : steel("#C9CDD0")), ...[0.02, 0.05, 0.08, 0.13, 0.16, 0.19, 0.22].map(y => rod(0.0065, 0.0065, 0.003, c ? mat(BLACK) : steel(a), [0.0102, y, 0], LIE)), box(0.006, 0.02, 0.014, c ? wood(c) : steel(a), [0.0095, -0.24, 0]), ...[-0.17, -0.02].map(y => rod(0.0112, 0.0112, 0.014, gold(a), [0, y, 0]))),
  trumpet: (c, a) => { const m = gold(c ?? GOLD), t = (p: readonly V3[]) => tube(p, 0.0058, m), bell = lathe([[0.006, 0], [0.0075, -0.08], [0.012, -0.13], [0.024, -0.165], [0.045, -0.187], [0.061, -0.195]], m, [0.3, 0.018, 0]); bell.rotation.z = PI / 2; return group(lathe([[0.0035, 0.03], [0.006, 0.006], [0.0125, 0]], steel(a), [0, 0.018, 0]).rotateZ(-PI / 2), t([[0.02, 0.018, 0], [0.1, 0.018, 0], [0.3, 0.018, 0.0]]), t([[0.36, 0.018, 0.004], [0.4, 0.0, 0.004], [0.37, -0.045, 0.004], [0.1, -0.045, 0.004], [0.07, -0.015, 0.004], [0.1, 0.016, 0.004]]), ...[0, 1, 2].flatMap(i => [rod(0.0095, 0.0095, 0.085, m, [0.19 + i * 0.023, -0.015, 0]), rod(0.003, 0.003, 0.02, steel(a), [0.19 + i * 0.023, 0.036, 0]), rod(0.007, 0.007, 0.003, mat("#F0EBDD", 0.3), [0.19 + i * 0.023, 0.046, 0])]), bell); },
  drum: (c, a) => group(rod(0.16, 0.16, 0.2, mat(c ?? "#8C2F2B", 0.5), [0, -0.1, 0]), rod(0.157, 0.157, 0.204, mat("#EFE6D0", 0.8), [0, -0.1, 0]), ...[-0.008, -0.192].map(y => ring(0.162, 0.009, gold(a), [0, y, 0], ACROSS)), ...Array.from({ length: 12 }, (_, i) => { const p = (k: number, y: number): V3 => [0.164 * cos(k * PI / 12), y, 0.164 * sin(k * PI / 12)]; return tube([p(i * 2, -0.016), p(i * 2 + 0.5, -0.1), p(i * 2 + 1, -0.184)], 0.0022, mat("#E9DFC8", 0.9)); })),
  tambourine: (c, a) => group(moved(group(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.045, 44, 1, true), (() => { const m = wood(c ?? "#A06A34"); m.side = THREE.DoubleSide; return m; })()), rod(0.113, 0.113, 0.002, mat("#EFE6D0", 0.8), [0, 0.021, 0]), ...Array.from({ length: 7 }, (_, i) => group(...[0.005, -0.005].map(y => rod(0.019, 0.019, 0.0015, gold(a), [0.116 * cos(i * 0.9), y - 0.002, 0.116 * sin(i * 0.9)]))))), [0, 0.115, 0], [0, 0, PI / 2])),
  "round-shield": (c, a) => group(lathe([[0, 0.05], [0.14, 0.044], [0.3, 0.02], [0.37, 0], [0.37, -0.01], [0.3, 0.01], [0, 0.04]], wood(c ?? "#8C3A30")), ring(0.37, 0.012, iron(a), [0, -0.003, 0], ACROSS), ball(0.075, iron(a), [0, 0.045, 0], [1, 0.55, 1]), ...Array.from({ length: 12 }, (_, i) => ball(0.01, iron(a), [cos(i * PI / 6) * 0.335, 0.016, sin(i * PI / 6) * 0.335])), bar(0.16, LEATHER)),
  kalasag: (c, a) => group(shieldFace(1.15, t => 0.16 * (1 - 0.18 * sin(t * PI)) * (t < 0.06 || t > 0.94 ? 0.72 : 1), 0.018, 0.06, wood(c ?? "#7A4A2A"), wood(a ?? DARK)), ...[-0.34, 0, 0.34].map(x => box(0.022, 0.012, 0.25, mat(a ?? "#B9935A", 0.85), [x, 0.018, 0])), ...[-0.34, 0.34].flatMap(x => [1, -1].map(s => ball(0.014, mat(a ?? "#B9935A", 0.8), [x, 0.022, 0.07 * s]))), bar(0.15, DARK, HIGH)),
  "kite-shield": (c, a) => group(shieldFace(0.95, t => (t < 0.3 ? 0.27 * Math.sqrt(max(0, 1 - ((0.3 - t) / 0.3) ** 2)) : 0.27 * (1 - ((t - 0.3) / 0.7) ** 1.7)) + 0.002, 0.014, 0.08, wood(c ?? "#2F4A78"), iron(a)), box(0.6, 0.006, 0.05, mat(a ?? "#E6DCC0", 0.6), [0.06, 0.021, 0]), box(0.05, 0.006, 0.36, mat(a ?? "#E6DCC0", 0.6), [0.17, 0.016, 0]), straps(LEATHER)),
  buckler: (c, a) => group(lathe([[0, 0.03], [0.08, 0.026], [0.145, 0.006], [0.15, 0], [0.145, -0.004], [0, 0.02]], steel(c ?? "#9EA4A9")), ring(0.15, 0.006, steel(a), undefined, ACROSS), ball(0.045, steel(a ?? "#B5BABE"), [0, 0.028, 0], [1, 0.7, 1]), bar(0.14, LEATHER)),
  "holo-shield": (c, a) => { const glow = c ?? "#6FC6DC"; return group(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.004, 6), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.26, depthWrite: false })), ...[0.34, 0.22, 0.1].map(r => mesh(new THREE.TorusGeometry(r, 0.0035, 8, 6), mat(a ?? glow, 0.4, 0, { emissive: a ?? glow, emissiveIntensity: 0.45 }), [0, 0.002, 0], [PI / 2, 0, PI / 6])), rod(0.04, 0.045, 0.02, mat("#3A424A", 0.3, 0.6), [0, -0.012, 0]), bar(0.14, "#3A424A")); },
  torch: (c, a) => group(rod(0.013, 0.018, 0.42, wood(c ?? WOOD), [0, 0.1, 0]), rod(0.02, 0.029, 0.075, mat(a ?? "#8C7A5E", 0.95), [0, 0.335, 0]), moved(fire(), [0, 0.36, 0])),
  scabbard: (c, a) => group(box(0.03, 0.72, 0.014, mat(c ?? "#2A211C", 0.5), [0, -0.36, 0], undefined, 0.006), box(0.034, 0.04, 0.018, gold(a), [0, -0.02, 0]), box(0.032, 0.06, 0.017, gold(a), [0, -0.69, 0]), box(0.033, 0.014, 0.017, gold(a), [0, -0.2, 0])),
  money: () => group(...[0, 1, 2].map(i => box(0.004, 0.066, 0.156, mat(["#9DB08C", "#A9BA98", "#93A883"][i]!, 0.9), [i * 0.0045, 0.006 * i, 0.004 * i], [0.05 * i, 0, 0])), box(0.016, 0.068, 0.025, mat("#E8DFC6", 0.9), [0.005, 0.006, 0.004])),
  chip: () => group(box(0.005, 0.045, 0.045, mat("#22282C", 0.4)), box(0.0015, 0.024, 0.024, steel("#9EA4A9"), [0.003, 0, 0]), ...Array.from({ length: 28 }, (_, i) => { const k = (i % 7) * 0.0058 - 0.0174, s = Math.floor(i / 7); return box(0.001, s < 2 ? 0.006 : 0.002, s < 2 ? 0.002 : 0.006, gold(), s < 2 ? [0, s ? 0.025 : -0.025, k] : [0, k, s === 2 ? 0.025 : -0.025]); })),
  chart: () => group(box(0.004, 0.24, 0.32, mat("#F4F1E8", 0.9)), ...[0.05, 0.09, 0.07, 0.13, 0.16].map((h, i) => box(0.003, h, 0.034, mat(["#4A78A0", "#4A78A0", "#4A78A0", "#4A78A0", "#C86A3A"][i]!, 0.7), [0.002, -0.09 + h / 2, 0.11 - i * 0.055])), box(0.003, 0.002, 0.28, mat("#3A3A3A"), [0.002, -0.091, 0])),
  megaphone: () => { const horn = group(lathe([[0.022, 0], [0.03, 0.08], [0.06, 0.2], [0.095, 0.26], [0.1, 0.262]], mat("#E8E4DA", 0.5), [0, 0.0, 0]), rod(0.026, 0.024, 0.05, mat("#C8352C", 0.5), [0, -0.02, 0])); return group(moved(horn, [-0.05, 0.092, 0], [0, 0, -PI / 2]), box(0.032, 0.13, 0.027, mat("#2A2C2F", 0.6), [0, 0.0, 0], undefined, 0.012)); },
  "magnifying-glass": () => group(rod(0.011, 0.0095, 0.12, mat(DARK, 0.5)), rod(0.006, 0.006, 0.02, gold(BRASS), [0, 0.068, 0]), ring(0.045, 0.005, gold(BRASS), [0, 0.122, 0], [0, PI / 2, 0]), rod(0.044, 0.044, 0.004, glass("#DDEBF0", 0.3), [0, 0.122, 0], LIE)),
  flag: (c, a) => flag(c ?? "#9E2F2A", a ?? WOOD), umbrella: c => umbrella(c ?? "#2A2D34"), rifle: () => rifle(), scutum: (c, a) => scutum(c ?? "#8C2A26", a ?? "#8C7A48"),
  sword: (c, a) => sword({ grip: 0.13, gripColour: c ?? DARK, guard: box(0.03, 0.014, 0.12, gold(a ?? BRASS), undefined, [0, PI / 2, 0]), pommel: ball(0.018, gold(a ?? BRASS)), blade: blade(0.66, t => 0.019 * (t > 0.82 ? max(0.02, (1 - t) / 0.18) : 1), () => 0, steel()) }),
  sign: () => group(rod(0.012, 0.012, 1.5, wood(), [0, 0.75 - GRIP + 0.4, 0]), box(0.012, 0.36, 0.5, mat("#F0EBDD", 0.85), [0.014, 0.95, 0], undefined, 0.006), ...writing(3, 0.36, 0.08, 1.03, 0.021, mat("#2E3236", 0.8))),
  bandage: () => group(rod(0.024, 0.024, 0.05, mat("#F0EADC", 0.95)), ring(0.012, 0.004, mat("#DAD2C0", 0.95), [0, 0.025, 0], ACROSS), box(0.002, 0.048, 0.05, mat("#F0EADC", 0.95), [0.022, 0, 0.022])),
};
const bowOf = () => group(rod(0.0035, 0.0035, 0.72, wood("#6A3A22"), [0, 0.3, 0]), box(0.006, 0.66, 0.0015, mat("#F0EBDD", 0.8), [0, 0.3, 0.011]), box(0.012, 0.045, 0.02, mat(BLACK, 0.4), [0, -0.01, 0.006])), stick = () => group(rod(0.007, 0.0055, 0.38, wood("#B98A52"), [0, 0.12, 0]), ball(0.009, wood("#B98A52"), [0, 0.31, 0], [1, 1.4, 1]));

/** Where a point of the body in its rest pose is now. */
const on = (m: Moment, b: number, p: THREE.Vector3) => p.clone().sub(m.rig.head[b]!).applyQuaternion(m.pose.turn[b]!).add(m.pose.at[b]!);
const face = (o: THREE.Object3D, x: THREE.Vector3, y: THREE.Vector3) => o.quaternion.copy(basis(x, y));
/** Along `y`, with its face (+z) towards `z`. */
const along = (o: THREE.Object3D, y: THREE.Vector3, z: THREE.Vector3) => { const a = y.clone().normalize(), c = z.clone().addScaledVector(a, -z.dot(a)).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(a, c), a, c)); };
type Extra = { bow?: THREE.Object3D; sticks?: THREE.Object3D[]; sling?: THREE.Mesh };
/** A strap that carries an instrument, over the clothes: a soft band that is laid anew for every frame. */
const BANDS = 56;
const sling = (c: string) => { const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(BANDS * 6), 3), up = new THREE.BufferAttribute(new Float32Array(BANDS * 6), 3); g.setAttribute("position", at); g.setAttribute("normal", up); g.setIndex(Array.from({ length: BANDS - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat()); const o = new THREE.Mesh(g, mat(c, 0.85, 0, { side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
function lay(o: THREE.Mesh, through: THREE.Vector3[], middle: (p: THREE.Vector3) => THREE.Vector3, wide: number) {
  const c = new THREE.CatmullRomCurve3(through, false, "centripetal"), at = o.geometry.getAttribute("position"), n = o.geometry.getAttribute("normal");
  for (let i = 0; i < BANDS; i++) { const k = i / (BANDS - 1), p = c.getPoint(k), along = c.getTangent(k), side = V(0, 0, 0).crossVectors(along, p.clone().sub(middle(p))).normalize().multiplyScalar(wide / 2), out = V(0, 0, 0).crossVectors(side, along).normalize(); for (const s of [0, 1]) { const q = p.clone().addScaledVector(side, s ? 1 : -1); at.setXYZ(2 * i + s, q.x, q.y, q.z); n.setXYZ(2 * i + s, out.x, out.y, out.z); } }
  at.needsUpdate = n.needsUpdate = true;
}
/** Over the far shoulder and across the back for a guitar, round the neck for a drum. */
function hang(o: THREE.Mesh, held: THREE.Object3D, m: Moment, drum: boolean, s: number, k: number) {
  const { shoulder, chest, waist, nape } = m.rig.marks, b = chest.bone, top = shoulder.at.y, P = (x: number, y: number, z: number, at = b) => on(m, at, V(x, y, z * s)), inHeld = (x: number, y: number, z: number) => V(x * k, y * k, z * k).applyQuaternion(held.quaternion).add(held.position), side = Math.abs(shoulder.at.z);
  const over = (z: number) => P(0.012, top + 0.056, z * side), front = chest.at.x + 0.022;
  const way = drum ? [inHeld(-0.1, -0.008, 0.13 * s), P(front, chest.at.y + 0.02, 0.1), over(0.52), P(nape.at.x - 0.05, top + 0.06, 0), over(-0.52), P(front, chest.at.y + 0.02, -0.1), inHeld(-0.1, -0.008, -0.13 * s)]
    : [inHeld(0, 0.47, 0), P(front - 0.004, chest.at.y + 0.03, -0.125), over(-0.62), P(-0.085, top + 0.02, -0.09), P(-0.142, top - 0.08, -0.05), P(-0.135, waist.at.y + 0.2, 0.06), P(-0.06, waist.at.y + 0.08, Math.abs(waist.at.z) + 0.02, waist.bone), inHeld(0, 0.0, 0)];
  const core = on(m, b, V(0.01, top - 0.12, 0)); lay(o, way, p => V(core.x, Math.min(p.y, core.y), core.z), drum ? 0.026 : 0.034);
}
/** Where something told on a placed thing is, once that thing is set. */
const told = (o: THREE.Object3D, v: readonly number[]) => V(v[0]!, v[1]!, v[2]!).applyQuaternion(o.quaternion).add(o.position), toldWay = (o: THREE.Object3D, v: readonly number[]) => V(v[0]!, v[1]!, v[2]!).applyQuaternion(o.quaternion);

function put(o: THREE.Object3D, h: Held, m: Moment, calm: boolean, extra: Extra): void {
  const i = h.hand, p = palmOf(m.rig, m.pose, i), round = roundOf(h.name), chest = m.pose.turn[bone("spine02")]!, forward = FRONT.clone().applyQuaternion(chest).setY(0).normalize(), lay = PLACES[h.way];
  if (lay) {
    // Fixed to the body, where the hands reach for it; the other way round for someone left-handed.
    const k = m.rig.marks[lay.on as keyof typeof m.rig.marks], s = i ? -1 : 1, q = m.pose.turn[k.bone]!, dir = (v: readonly [number, number, number]) => V(v[0], v[1], v[2] * s);
    const x = dir(lay.x), y = dir(lay.y), z = dir(lay.z); if (i) (lay.handed === "x" ? x : z).negate();
    o.position.copy(on(m, k.bone, V(k.at.x + lay.at[0], k.at.y + lay.at[1], lay.at[2] * s))); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).premultiply(q);
    // What is told for a right-handed player is turned round in the same way.
    const own = (v: readonly [number, number, number]) => (i ? (lay.handed === "x" ? [-v[0], v[1], v[2]] : [v[0], v[1], -v[2]]) : v);
    if (extra.bow) { const b = violinBow(m.t); extra.bow.position.copy(told(o, own(b.at))); along(extra.bow, toldWay(o, own(b.way)), toldWay(o, own(b.hair))); }
    if (extra.sling) hang(extra.sling, o, m, h.way === "drum", s, h.scale);
    extra.sticks?.forEach((stick, n) => { const d = drumstick(m.t, n === i), at = gripOf(m.rig, m.pose, n, roundOf("drum") * 0.5); stick.position.copy(calm ? told(o, own(d.at)) : at); face(stick, UP, toldWay(o, own(d.way))); });
    return;
  }
  switch (h.way) {
    case "low": case "shake": { const f = fist(m.rig, m.pose, i, round); o.position.copy(f.at); o.quaternion.copy(f.turn); if (h.name === "tambourine") o.rotateX(0.22 * sin(m.t * 15)); if (h.name === "megaphone") face(o, p.fingers, p.up);
      // Held so that its middle is over the head.
      if (h.name === "umbrella") face(o, forward, eyes(m.rig, m.pose).at.add(V(0, 0.42, 0)).sub(f.at).normalize()); return; }
    // The roller lies in the fist; the page rises from it to the eyes.
    case "roll": { const at = gripOf(m.rig, m.pose, i, round), z = p.up.clone().multiplyScalar(i ? 1 : -1), to = eyes(m.rig, m.pose).at.sub(at), x = to.addScaledVector(z, -to.dot(z)).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V(0, 0, 0).crossVectors(z, x), z)); o.position.copy(at).addScaledVector(p.up, -0.055); return; }
    case "hang": { const d = p.up.clone().setY(0); if (d.lengthSq() < 0.05) d.copy(forward); d.normalize(); o.position.copy(gripOf(m.rig, m.pose, i, round)); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, UP, V(0, 0, 0).crossVectors(d, UP))); o.rotateZ(0.03 * sin(m.t * 3.1)); return; }
    case "upright": {
      const f = fist(m.rig, m.pose, i, round); o.position.copy(f.at); if (!calm) { o.quaternion.copy(f.turn); return; }
      // A bow is turned so that its string is beside the arm, not in it. Poles stand on the ground.
      const tall = ["scepter", "sign", "bow"].includes(h.name); face(o, h.name === "bow" ? forward.clone().multiplyScalar(0.55).addScaledVector(p.palm, -0.85) : forward, p.up);
      if (h.name === "flag") waving(o, m.t);
      if (!tall) { const up = GRIP * h.scale; o.position.addScaledVector(p.up, (up - o.position.y) / max(0.5, p.up.y)); } return;
    }
    case "read": { const f = flat(m.rig, m.pose, i), e = eyes(m.rig, m.pose).at, to = e.sub(f.at).normalize(), side = V(0, 0, 1).applyQuaternion(chest), y = V(0, 0, 0).crossVectors(side, to.clone().addScaledVector(side, -to.dot(side))).normalize(), x = V(0, 0, 0).crossVectors(y, side).normalize(); if (y.y < 0) y.negate(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V(0, 0, 0).crossVectors(x, y))); const size = { document: 0.05, clipboard: 0.06, tablet: 0.04, book: 0.03, chart: 0.05 }[h.name as string] ?? 0.0; o.position.copy(f.at).addScaledVector(p.palm, 0.006).addScaledVector(y, size).addScaledVector(side, (i ? 1 : -1) * size * 0.9); return; }
    case "screen": { const k = p.long / 0.113; o.position.copy(p.wrist).addScaledVector(p.fingers, 0.106 * k).addScaledVector(p.palm, 0.034 * k).addScaledVector(p.up, 0.03); o.quaternion.copy(basis(p.palm, p.up)); return; }
    case "pen": { const f = pinch(m.rig, m.pose, i); o.position.copy(f.at); o.quaternion.copy(f.turn); return; }
    // The fist is round the bar behind the middle of the shield, the knuckles to its back.
    case "shield": case "strap": wear(o, i, { ...m }, h.way === "strap", h.name === "kalasag" ? HIGH : 0); return;
    case "hip": { const b = bone("root"), side = i ? -1 : 1, at = on(m, b, V(0.07, m.rig.marks.waist.at.y - 0.015, side * (Math.abs(m.rig.marks.waist.at.z) + 0.14))); o.position.copy(at); o.quaternion.copy(m.pose.turn[b]!); o.rotateZ(-0.62); return; }
    case "tray": { const b = between(m.rig, m.pose); o.position.copy(b.at).add(V(0, 0.022, 0)).addScaledVector(forward, 0.03); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(forward, UP, V(0, 0, 0).crossVectors(forward, UP))); return; }
  }
}

/** Something of one's own in place of a prop that an action brings: the same grip, another object. */
export const ownThing = (h: Held): THREE.Object3D => { const o = HELD[h.name](h.color, h.accent); o.userData.own = true; o.userData.round = roundOf(h.name); o.userData.pole = POLES.has(h.name); o.userData.strap = h.way === "strap"; o.userData.above = h.name === "kalasag" ? HIGH : 0; return o; };
export class HeldThings {
  readonly root = new THREE.Group();
  private made = new Map<string, { o: THREE.Object3D; extra: Extra }>();
  constructor(private silhouette = false) { this.root.name = "held"; }
  set(all: readonly Carrying[], now: Omit<Moment, "skin">) {
    const shown = new Set<string>();
    for (const c of all) {
      if (c.there < 0.02) continue;
      const key = `${c.item.name}${c.item.hand}`; let t = this.made.get(key);
      if (!t) {
        t = { o: HELD[c.item.name](c.item.color, c.item.accent), extra: c.item.way === "fiddle" ? { bow: bowOf() } : c.item.way === "drum" ? { sticks: [stick(), stick()], sling: sling("#E4DAC2") } : c.item.way === "strum" ? { sling: sling("#5A3B26") } : {} };
        this.root.add(t.o, ...(t.extra.bow ? [t.extra.bow] : []), ...(t.extra.sticks ?? []), ...(t.extra.sling ? [t.extra.sling] : []));
        if (this.silhouette) this.root.traverse(x => { if (x instanceof THREE.Mesh) (x.material as THREE.MeshStandardMaterial).color.set("#101114"); });
        this.made.set(key, t);
      }
      put(t.o, c.item, { ...now, skin: "" }, c.calm, t.extra); t.o.scale.setScalar(c.item.scale * c.there); for (const x of [t.extra.bow, ...(t.extra.sticks ?? [])]) x?.scale.setScalar(c.there); shown.add(key);
    }
    for (const [k, t] of this.made) for (const x of [t.o, t.extra.bow, t.extra.sling, ...(t.extra.sticks ?? [])]) if (x) x.visible = shown.has(k);
  }
  dispose() { this.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); const m = o.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.dispose(); } }); }
}
