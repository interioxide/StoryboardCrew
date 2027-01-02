/**
 * Realistic houses, built the way real ones are: walls with openings, windows set back in frames, planked doors and
 * roofs with real courses of tile, thatch, shingle or metal sheet. Pure shapes in metres, standing on y = 0 with the
 * front towards +z, merged by material so a whole house is a handful of draws. Drawn by `realistic/House.tsx`.
 */
import * as THREE from "three";

export const HOUSE_STYLES = ["nipa-hut", "wooden-house", "concrete-house", "bahay-na-bato", "mudbrick-house", "stone-house"] as const;
export type HouseStyle = (typeof HOUSE_STYLES)[number];
export const isHouse = (name: string): name is HouseStyle => (HOUSE_STYLES as readonly string[]).includes(name);

export type HousePattern =
  | "sawali" | "bamboo" | "thatch" | "tiles" | "shingles" | "sheet" | "boards" | "stucco" | "masonry" | "adobe" | "timber" | "iron" | "capiz" | "room" | "glass"
  | "cloth" | "linen" | "plaster" | "paint" | "enamel" | "steel" | "marble" | "leaf" | "clay" | "shade" | "pile" | "slats" | "paper"
  | "cactus" | "spine" | "rock" | "wax" | "crystal" | "blocks"
  | "carpaint" | "rubber" | "tint" | "lamp" | "tail" | "chrome" | "airframe" | "warpaint" | "cabin" | "ballast"
  | "hullwood" | "boatwood" | "foam" | "hullsteel" | "canvas" | "panel" | "leather" | "carpet" | "moquette" | "vinyl" | "strip" | "leds" | "armour" | "goldfoil" | "solar"
  | "petal" | "pumpkin" | "oldpaint" | "galvanised" | "globe" | "facade" | "curtain" | "roofing" | "decks" | "container";
export type HousePart = { pattern: HousePattern; color: string; geo: THREE.BufferGeometry };
export type HouseOptions = {
  style: HouseStyle;
  /** Width, height and depth over the roof. */
  size: readonly [number, number, number];
  color: string;
  roofColor?: string | undefined;
  seed?: number | undefined;
  /** Far-off houses leave out what cannot be seen. */
  far?: boolean | undefined;
};
export type House = { parts: HousePart[]; eave: number };
const CLEAR: readonly HousePattern[] = ["glass", "tint", "foam", "room"];
/** Clear parts have to be drawn from back to front, so what has any is drawn one by one. */
export const canCopy = (h: House): boolean => !h.parts.some(p => CLEAR.includes(p.pattern));

export const ROOF_COLOR: Record<HouseStyle, string> = {
  "nipa-hut": "#8D7650", "wooden-house": "#5E5A55", "concrete-house": "#8C5A45", "bahay-na-bato": "#8E5A47", "mudbrick-house": "#A98A64", "stone-house": "#8E6150",
};

export type V = readonly [number, number, number];
export const v = (a: V) => new THREE.Vector3(...a);
export const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  return `#${c.multiplyScalar(k).getHexString()}`;
};
export const random = (seed: number) => {
  let a = (seed * 2654435761 + 12345) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Collects faces for one material. `laid`: metres along and up the face; `tone`: how light this piece is. */
export class Faces {
  at: number[] = []; normal: number[] = []; laid: number[] = []; tone: number[] = []; index: number[] = [];
  vertex(p: THREE.Vector3, n: THREE.Vector3, a: number, b: number, tone: number): number {
    this.at.push(p.x, p.y, p.z); this.normal.push(n.x, n.y, n.z); this.laid.push(a, b); this.tone.push(tone);
    return this.tone.length - 1;
  }
  /** Corners go round the face, seen from outside, against the clock. */
  quad(c: readonly THREE.Vector3[], laid: readonly (readonly [number, number])[], tone = 1): void {
    // Summed round the edge, so a face whose two corners meet still gets its direction.
    const n = c.reduce((sum, p, i) => sum.add(new THREE.Vector3().crossVectors(p, c[(i + 1) % c.length]!)), new THREE.Vector3()).normalize();
    const [first] = c.map((p, i) => this.vertex(p, n, laid[i]![0], laid[i]![1], tone));
    for (let i = 1; i + 1 < c.length; i++) this.index.push(first!, first! + i, first! + i + 1);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("aLaid", new THREE.Float32BufferAttribute(this.laid, 2));
    g.setAttribute("aTone", new THREE.Float32BufferAttribute(this.tone, 1));
    g.setIndex(this.index);
    return g;
  }
}

export type Mat = readonly [HousePattern, string];
/** A flat wall standing on `from`, running along `x`, facing `out`. */
export type Wall = { from: THREE.Vector3; x: THREE.Vector3; out: THREE.Vector3; w: number; h: number };
export type Hole = { x: number; y: number; w: number; h: number };
const UP = new THREE.Vector3(0, 1, 0);

export class Builder {
  faces = new Map<string, Faces>();
  constructor(readonly rand: () => number, readonly far: boolean) {}
  on([pattern, color]: Mat): Faces {
    const key = `${pattern}|${color}`;
    let f = this.faces.get(key);
    if (!f) this.faces.set(key, (f = new Faces()));
    return f;
  }
  /** A squared piece. The pattern runs along its longest side. */
  box(m: Mat, size: V, mid: V, turn: V = [0, 0, 0], base?: THREE.Matrix4, tone = 0.88 + 0.24 * this.rand()): void {
    const to = new THREE.Matrix4().compose(v(mid), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
    if (base) to.premultiply(base);
    const long = size.indexOf(Math.max(...size));
    const start = this.rand() * 9;
    const f = this.on(m);
    for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
      const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
      const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
        const p = [0, 0, 0];
        p[axis] = (s * size[axis]!) / 2; p[a] = (i * s * size[a]!) / 2; p[b] = (j * size[b]!) / 2;
        const l: [number, number] = [p[a]! + start, p[b]! + start];
        return { p: v(p as unknown as V).applyMatrix4(to), l: (b === long ? [l[1], l[0]] : l) as [number, number] };
      });
      f.quad(corners.map(c => c.p), corners.map(c => c.l), tone);
    }
  }
  /** A round pole between two points. */
  pole(m: Mat, a: V, b: V, r: number, thin = 1): void {
    const [p, q] = [v(a), v(b)];
    const along = new THREE.Vector3().subVectors(q, p);
    const len = along.length();
    along.normalize();
    const side = Math.abs(along.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP.clone();
    const u = new THREE.Vector3().crossVectors(along, side).normalize();
    const w = new THREE.Vector3().crossVectors(along, u);
    const f = this.on(m);
    const [n, start, tone] = [this.far ? 5 : 9, this.rand() * 9, 0.86 + 0.28 * this.rand()];
    const ring = Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      const o = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t));
      return [f.vertex(p.clone().addScaledVector(o, r), o, start, t * r, tone), f.vertex(q.clone().addScaledVector(o, r * thin), o, start + len, t * r, tone)] as const;
    });
    for (let i = 0; i < n; i++) f.index.push(ring[i]![0], ring[i + 1]![0], ring[i]![1], ring[i + 1]![0], ring[i + 1]![1], ring[i]![1]);
    for (const [c, r1, d] of [[p, r, -1], [q, r * thin, 1]] as const) {
      const cap = Array.from({ length: n }, (_, i) => {
        const t = (d * i * Math.PI * 2) / n;
        return c.clone().addScaledVector(u, Math.cos(t) * r1).addScaledVector(w, Math.sin(t) * r1);
      });
      f.quad(cap, cap.map((_, i) => [start + i * 0.01, 0]), tone * 0.8);
    }
  }
  /** The wall's face round its openings, and the sides of each opening. */
  wall(m: Mat, { from, x, out, w, h }: Wall, holes: readonly Hole[], deep: number): void {
    const f = this.on(m);
    const at = (a: number, b: number, back = 0) => from.clone().addScaledVector(x, a).addScaledVector(UP, b).addScaledVector(out, -back);
    const cuts = (all: number[], end: number) => [...new Set([0, end, ...all])].filter(n => n >= 0 && n <= end).sort((a, b) => a - b);
    const xs = cuts(holes.flatMap(o => [o.x, o.x + o.w]), w);
    const ys = cuts(holes.flatMap(o => [o.y, o.y + o.h]), h);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const [x0, x1, y0, y1] = [xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!];
      const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
      if (holes.some(o => mx > o.x && mx < o.x + o.w && my > o.y && my < o.y + o.h)) continue;
      f.quad([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    }
    for (const o of holes) {
      const [x0, x1, y0, y1] = [o.x, o.x + o.w, o.y, o.y + o.h];
      f.quad([at(x0, y0), at(x0, y1), at(x0, y1, deep), at(x0, y0, deep)].reverse(), [[0, y0], [0, y1], [deep, y1], [deep, y0]].reverse() as [number, number][], 0.8);
      f.quad([at(x1, y0), at(x1, y1), at(x1, y1, deep), at(x1, y0, deep)], [[0, y0], [0, y1], [deep, y1], [deep, y0]], 0.8);
      f.quad([at(x0, y1), at(x1, y1), at(x1, y1, deep), at(x0, y1, deep)].reverse(), [[x0, 0], [x1, 0], [x1, deep], [x0, deep]].reverse() as [number, number][], 0.6);
      f.quad([at(x0, y0), at(x1, y0), at(x1, y0, deep), at(x0, y0, deep)], [[x0, 0], [x1, 0], [x1, deep], [x0, deep]], 1);
    }
  }
  /** What is seen through an opening: a dim or lamplit room. `laid` runs 0 to 1 across it. */
  room(wall: Wall, o: Hole, back: number, m: Mat = ["room", "#FFFFFF"]): void {
    const at = (a: number, b: number) => wall.from.clone().addScaledVector(wall.x, a).addScaledVector(UP, b).addScaledVector(wall.out, -back);
    const [x0, x1, y0, y1] = [o.x, o.x + o.w, o.y, o.y + o.h];
    const laid = m[0] === "room" ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    this.on(m).quad([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], laid as [number, number][], m[0] === "room" ? this.rand() : 1);
  }
  /**
   * One side of a roof, from its eave (`a` to `b`, seen from outside left to right) up to its ridge (`d` to `c`).
   * `courses` overlap like the real thing; `wave` curves them; `ragged` frays their lower edge.
   */
  slope(m: Mat, [a, b, c, d]: readonly [V, V, V, V], o: { courses: number; thick: number; wave?: { every: number; tall: number }; ragged?: number }): void {
    const [A, B, C, D] = [v(a), v(b), v(c), v(d)];
    const x = B.clone().sub(A);
    const wide = x.length();
    x.normalize();
    const up = D.clone().sub(A);
    up.addScaledVector(x, -up.dot(x));
    const long = up.length();
    up.normalize();
    const out = new THREE.Vector3().crossVectors(x, up).normalize();
    const [left, right] = [D.clone().sub(A).dot(x), C.clone().sub(A).dot(x)];
    const wave = this.far ? undefined : o.wave;
    const courses = this.far ? Math.min(o.courses, 3) : o.courses;
    const n = wave ? Math.ceil((wide / wave.every) * 8) : o.ragged ? Math.ceil(wide / (this.far ? 0.3 : 0.022)) : 1;
    const f = this.on(m);
    const lift = (p: number) => (wave ? wave.tall * Math.abs(Math.sin((p / wave.every) * Math.PI)) ** 0.75 : 0);
    const put = (p: number, t: number, high: number) => {
      const q = Math.min(Math.max(p, left * t), wide + (right - wide) * t);
      return A.clone().addScaledVector(x, q).addScaledVector(up, t * long).addScaledVector(out, high);
    };
    for (let i = 0; i < courses; i++) {
      const [t0, t1] = [i / courses, Math.min(1, (i + 1.12) / courses)];
      const step = o.thick * (o.ragged ? 1 : 0.6);
      const tone = 0.92 + 0.16 * this.rand();
      const rows = Array.from({ length: n + 1 }, (_, j) => {
        const p = (j / n) * wide;
        const fray = o.ragged ? (this.rand() ** 1.5 * o.ragged) / long : 0;
        const e = wave ? wave.every / 40 : 0.01;
        const normal = out.clone().addScaledVector(x, wave ? -(lift(p + e) - lift(p - e)) / (2 * e) : 0).normalize();
        const low = put(p, t0 - fray, step + lift(p) + (o.ragged ? (this.rand() - 0.5) * 0.03 : 0));
        const foot = put(p, t0 - fray * 1.1, -0.01 + (i ? 0 : lift(p) * 0.6));
        const sink = o.ragged && i === 0 ? 0.05 : 0;
        low.y -= sink;
        return [
          f.vertex(low, normal, p, (t0 - fray) * long, tone), f.vertex(put(p, t1, lift(p)), normal, p, t1 * long, tone),
          f.vertex(low, up.clone().negate(), p, t0 * long, tone * (o.ragged ? 0.8 : 0.62)), f.vertex(foot, up.clone().negate(), p, t0 * long - 0.05, tone * 0.45),
        ] as const;
      });
      for (let j = 0; j < n; j++) {
        const [p, q] = [rows[j]!, rows[j + 1]!];
        f.index.push(p[0], q[0], q[1], p[0], q[1], p[1], p[3], q[3], q[2], p[3], q[2], p[2]);
      }
    }
    // The underside, seen from below at the eaves.
    const under = this.on(["timber", "#5A4634"]);
    const low = [A, B, C, D].map(p => p.clone().addScaledVector(out, -0.02));
    under.quad([low[3]!, low[2]!, low[1]!, low[0]!], [[0, long], [wide, long], [wide, 0], [0, 0]], 0.5);
  }
}

const wallsOf = (w: number, d: number, y: number, h: number): Record<"front" | "back" | "left" | "right", Wall> => ({
  front: { from: v([-w / 2, y, d / 2]), x: v([1, 0, 0]), out: v([0, 0, 1]), w, h },
  back: { from: v([w / 2, y, -d / 2]), x: v([-1, 0, 0]), out: v([0, 0, -1]), w, h },
  right: { from: v([w / 2, y, d / 2]), x: v([0, 0, -1]), out: v([1, 0, 0]), w: d, h },
  left: { from: v([-w / 2, y, -d / 2]), x: v([0, 0, 1]), out: v([-1, 0, 0]), w: d, h },
});
/** Places pieces on a wall: x along it, y up it, z out of it. */
export const onWall = (wall: Wall) => new THREE.Matrix4().makeBasis(wall.x, UP, wall.out).setPosition(wall.from);

type WindowLook = { frame: string; bars: readonly [number, number]; shutters?: string | undefined; grille?: boolean; sill: Mat; hood?: Mat | undefined; deep: number };
function glazed(b: Builder, wall: Wall, o: Hole, look: WindowLook): void {
  const to = onWall(wall);
  const [cx, cy] = [o.x + o.w / 2, o.y + o.h / 2];
  const wood: Mat = ["timber", look.frame];
  const back = look.deep * 0.6;
  b.room(wall, o, look.deep * 0.98);
  b.room(wall, o, back + 0.005, ["glass", "#9FB2BC"]);
  const r = 0.05;
  for (const s of [-1, 1]) {
    b.box(wood, [r, o.h, 0.06], [cx + s * (o.w / 2 - r / 2), cy, -back], undefined, to);
    b.box(wood, [o.w, r, 0.06], [cx, cy + s * (o.h / 2 - r / 2), -back], undefined, to);
  }
  if (!b.far) {
    const [nx, ny] = look.bars;
    for (let i = 1; i < nx; i++) b.box(wood, [i * 2 === nx ? 0.05 : 0.024, o.h - r, 0.04], [o.x + (o.w * i) / nx, cy, -back], undefined, to);
    for (let i = 1; i < ny; i++) b.box(wood, [o.w - r, 0.024, 0.036], [cx, o.y + (o.h * i) / ny, -back], undefined, to);
  }
  b.box(look.sill, [o.w + 0.16, 0.06, 0.14], [cx, o.y - 0.03, 0.03], [0.06, 0, 0], to);
  if (look.hood) b.box(look.hood, [o.w + 0.3, 0.07, 0.4], [cx, o.y + o.h + 0.12, 0.19], [0.03, 0, 0], to);
  if (look.shutters) for (const s of [-1, 1]) {
    const [w, mid] = [o.w / 2, cx + s * (o.w * 0.75 + 0.05)];
    const m: Mat = ["timber", look.shutters];
    // Folded back against the wall, never quite flat.
    const leaf = to.clone().multiply(new THREE.Matrix4().makeTranslation(mid, cy, 0.045)).multiply(new THREE.Matrix4().makeRotationY(-s * 0.09));
    if (b.far) { b.box(m, [w, o.h, 0.04], [0, 0, 0], undefined, leaf); continue; }
    for (const e of [-1, 1]) {
      b.box(m, [0.055, o.h, 0.045], [e * (w / 2 - 0.028), 0, 0], undefined, leaf);
      b.box(m, [w, 0.06, 0.045], [0, e * (o.h / 2 - 0.03), 0], undefined, leaf);
    }
    const slats = Math.round((o.h - 0.12) / 0.062);
    for (let i = 0; i < slats; i++) b.box(m, [w - 0.1, 0.066, 0.012], [0, -o.h / 2 + 0.06 + ((i + 0.5) * (o.h - 0.12)) / slats, 0], [-0.6, 0, 0], leaf);
  }
  if (look.grille && !b.far) {
    const iron: Mat = ["iron", "#2E3236"];
    const n = Math.max(3, Math.round(o.w / 0.13));
    for (let i = 0; i <= n; i++) b.box(iron, [0.014, o.h, 0.014], [o.x + (o.w * i) / n, cy, 0.035], undefined, to);
    for (const y of [0.08, 0.5, 0.92]) b.box(iron, [o.w + 0.04, 0.02, 0.012], [cx, o.y + o.h * y, 0.045], undefined, to);
  }
}
function door(b: Builder, wall: Wall, o: Hole, color: string, frame: string, deep: number, iron = true): void {
  const to = onWall(wall);
  const cx = o.x + o.w / 2;
  const [m, f]: [Mat, Mat] = [["timber", color], ["timber", frame]];
  const z = -deep * 0.65;
  const n = b.far ? 1 : Math.max(3, Math.round(o.w / 0.17));
  for (let i = 0; i < n; i++) b.box(m, [o.w / n - 0.006, o.h, 0.05], [o.x + ((i + 0.5) * o.w) / n, o.y + o.h / 2, z], undefined, to);
  for (const s of [-1, 1]) b.box(f, [0.08, o.h + 0.08, 0.07], [cx + s * (o.w / 2 + 0.03), o.y + o.h / 2 + 0.04, 0.012], undefined, to);
  b.box(f, [o.w + 0.22, 0.09, 0.09], [cx, o.y + o.h + 0.045, 0.02], undefined, to);
  if (b.far) return;
  for (const y of [0.14, 0.5, 0.86]) b.box(m, [o.w * 0.94, 0.1, 0.03], [cx, o.y + o.h * y, z + 0.035], undefined, to, 0.85);
  if (iron) {
    b.box(["iron", "#3A3835"], [0.035, 0.16, 0.012], [o.x + o.w * 0.87, o.y + o.h * 0.47, z + 0.055], undefined, to);
    b.pole(["iron", "#6E6250"], v([o.x + o.w * 0.87, o.y + o.h * 0.5, z + 0.06]).applyMatrix4(to).toArray() as unknown as V, v([o.x + o.w * 0.87, o.y + o.h * 0.5, z + 0.11]).applyMatrix4(to).toArray() as unknown as V, 0.026);
  }
}
const hole = (wall: Wall, at: number, y: number, w: number, h: number): Hole => ({ x: wall.w * at - w / 2, y, w, h });

/** Two slopes with their ridge along x (`across` false) or towards the viewer. `gable`: what fills the ends. */
function gableRoof(b: Builder, roof: Mat, gable: Mat, trim: string, o: { w: number; d: number; wallW: number; wallD: number; eave: number; top: number; courses: number; thick: number; wave?: { every: number; tall: number }; ragged?: number }): void {
  const drop = ((o.top - o.eave) * (o.d - o.wallD)) / o.d;
  const low = o.eave - drop * 0.9;
  const [x, z] = [o.w / 2, o.d / 2];
  const cover = { courses: o.courses, thick: o.thick, ...(o.wave ? { wave: o.wave } : {}), ...(o.ragged ? { ragged: o.ragged } : {}) };
  b.slope(roof, [[-x, low, z], [x, low, z], [x, o.top, 0], [-x, o.top, 0]], cover);
  b.slope(roof, [[x, low, -z], [-x, low, -z], [-x, o.top, 0], [x, o.top, 0]], cover);
  const f = b.on(gable);
  const [gx, gz] = [o.wallW / 2, o.wallD / 2];
  const peak = o.eave + ((o.top - low) * gz) / z - 0.03;
  for (const s of [-1, 1]) f.quad([v([s * gx, o.eave, s * gz]), v([s * gx, o.eave, -s * gz]), v([s * gx, peak, 0])], [[0, o.eave], [2 * gz, o.eave], [gz, peak]]);
  const [rise, run] = [o.top - low, z];
  const [long, lean] = [Math.hypot(rise, run), Math.atan2(rise, run)];
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.box(["timber", trim], [0.05, 0.16, long + 0.04], [s * (x - 0.01), low + rise / 2 - 0.02, (e * run) / 2], [e * lean, 0, 0]);
  for (const e of [-1, 1]) b.box(["timber", trim], [o.w - 0.04, 0.13, 0.035], [0, low - 0.045, e * (z - 0.03)]);
  if (!b.far && !o.ragged) for (const e of [-1, 1]) for (let i = 0, n = Math.round(o.w / 0.5); i <= n; i++)
    b.box(["timber", trim], [0.06, 0.09, (o.d - o.wallD) / 2 + 0.1], [-x + 0.08 + (i * (o.w - 0.16)) / n, o.eave - drop / 2 - 0.09, e * (gz + (o.d - o.wallD) / 4)], [e * lean, 0, 0], undefined, 0.7);
}
/** Round ridge tiles, each a little over the next. */
function ridge(b: Builder, m: Mat, w: number, y: number, r: number, each: number): void {
  const n = b.far ? 1 : Math.max(1, Math.round(w / each));
  for (let i = 0; i < n; i++) b.pole(m, [-w / 2 + (i * w) / n, y, 0], [-w / 2 + ((i + 1.1) * w) / n, y + 0.004, 0], r * 1.08, 0.9);
}
function chimney(b: Builder, m: Mat, at: V, w: number, h: number): void {
  b.box(m, [w, h, w * 0.85], [at[0], at[1] + h / 2, at[2]], undefined, undefined, 0.95);
  b.box(m, [w + 0.1, 0.09, w * 0.85 + 0.1], [at[0], at[1] + h - 0.16, at[2]], undefined, undefined, 0.85);
  b.box(m, [w + 0.06, 0.06, w * 0.85 + 0.06], [at[0], at[1] + h, at[2]], undefined, undefined, 0.8);
  for (const s of [-1, 1]) b.pole(["stucco", "#A2654A"], [at[0] + s * w * 0.2, at[1] + h, at[2]], [at[0] + s * w * 0.2, at[1] + h + 0.2, at[2]], w * 0.13, 0.85);
}
function rails(b: Builder, m: Mat, from: V, to: V, tall: number, every: number, thick: number): void {
  const [p, q] = [v(from), v(to)];
  const n = Math.max(1, Math.round(p.distanceTo(q) / every));
  const turn = Math.atan2(-(q.z - p.z), q.x - p.x);
  const mid = p.clone().lerp(q, 0.5);
  for (const y of [tall, tall * 0.16]) b.box(m, [p.distanceTo(q), 0.05, 0.05], [mid.x, p.y + y, mid.z], [0, turn, 0]);
  if (!b.far) for (let i = 1; i < n; i++) { const at = p.clone().lerp(q, i / n); b.box(m, [thick, tall * 0.84, thick], [at.x, p.y + tall * 0.58, at.z], [0, turn, 0]); }
}

const DRAW: Record<HouseStyle, (b: Builder, w: number, h: number, d: number, color: string, roof: string) => number> = {
  /** Bamboo house on stilts: woven walls, propped-open windows, thick palm thatch hipped on all four sides. */
  "nipa-hut": (b, w, h, d, color, roof) => {
    const [bw, bd, floor, eave] = [w * 0.74, d * 0.7, h * 0.2, h * 0.58];
    const pole: Mat = ["bamboo", "#A98F58"];
    const walls = wallsOf(bw, bd, floor, eave - floor);
    const tall = eave - floor;
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.pole(["timber", "#6B5540"], [x * (bw / 2 - 0.05), 0, z * (bd / 2 - 0.05)], [x * (bw / 2 - 0.05), floor, z * (bd / 2 - 0.05)], 0.065, 0.92);
    // Split-bamboo floor on its beams.
    for (const z of [-1, 1]) b.pole(pole, [-bw / 2 - 0.16, floor - 0.09, z * (bd / 2)], [bw / 2 + 0.16, floor - 0.09, z * (bd / 2)], 0.05);
    const slats = b.far ? 4 : Math.round((bd + 0.2) / 0.07);
    for (let i = 0; i < slats; i++) b.box(pole, [bw + 0.24, 0.025, (bd + 0.2) / slats - 0.008], [0, floor - 0.02, -(bd + 0.2) / 2 + ((i + 0.5) * (bd + 0.2)) / slats]);
    const way = hole(walls.front, 0.28, 0, Math.min(0.72, bw * 0.28), tall * 0.86);
    const win = [
      [walls.front, hole(walls.front, 0.72, tall * 0.36, bw * 0.3, tall * 0.4)], [walls.right, hole(walls.right, 0.5, tall * 0.36, bd * 0.4, tall * 0.4)],
      [walls.left, hole(walls.left, 0.5, tall * 0.36, bd * 0.4, tall * 0.4)],
    ] as const;
    for (const wall of Object.values(walls)) b.wall(["sawali", color], wall, [...win.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === walls.front ? [way] : [])], 0.06);
    for (const [wall, o] of win) {
      const to = onWall(wall);
      b.room(wall, o, 0.06);
      const [cx, top] = [o.x + o.w / 2, o.y + o.h];
      // The shutter hangs from the top and is held out by a stick.
      const open = 0.95;
      const flap = to.clone().multiply(new THREE.Matrix4().makeTranslation(cx, top + 0.02, 0.05)).multiply(new THREE.Matrix4().makeRotationX(-open));
      b.box(["sawali", shade(color, 0.86)], [o.w + 0.06, o.h, 0.018], [0, -o.h / 2, 0], undefined, flap, 0.95);
      for (const s of [-1, 1]) b.box(pole, [0.04, o.h, 0.035], [s * (o.w / 2 + 0.02), -o.h / 2, 0.012], undefined, flap);
      for (const y of [0.02, 0.98]) b.box(pole, [o.w + 0.1, 0.04, 0.035], [0, -o.h * y, 0.014], undefined, flap);
      const tip = v([cx + o.w * 0.3, top - Math.cos(open) * o.h * 0.9, 0.05 + Math.sin(open) * o.h * 0.9]).applyMatrix4(to);
      b.pole(pole, v([cx + o.w * 0.3, o.y + 0.02, 0.03]).applyMatrix4(to).toArray() as unknown as V, tip.toArray() as unknown as V, 0.014);
      if (!b.far) for (let i = 1; i < 5; i++) b.box(pole, [0.022, o.h, 0.022], [o.x + (o.w * i) / 5, o.y + o.h / 2, -0.03], undefined, to);
      for (const y of [o.y, top]) b.box(pole, [o.w + 0.16, 0.05, 0.05], [cx, y, 0.02], undefined, to);
    }
    // Corner posts and the split bamboo that holds the matting.
    for (const wall of Object.values(walls)) {
      const to = onWall(wall);
      for (const x of [0, wall.w / 2, wall.w]) if (wall !== walls.front || x !== wall.w / 2) b.box(pole, [0.07, tall, 0.06], [x, tall / 2, 0.015], undefined, to);
      for (const y of [0.02, 0.98]) b.box(pole, [wall.w + 0.06, 0.05, 0.05], [wall.w / 2, tall * y, 0.02], undefined, to);
    }
    b.room(walls.front, way, 0.06);
    const f = onWall(walls.front);
    for (const s of [0, 1]) b.box(pole, [0.06, way.h, 0.06], [way.x + s * way.w, way.h / 2, 0.02], undefined, f);
    b.box(pole, [way.w + 0.1, 0.06, 0.06], [way.x + way.w / 2, way.h, 0.02], undefined, f);
    // Ladder to the door.
    const lx = -bw / 2 + way.x + way.w / 2;
    const out = floor * 0.75;
    for (const s of [-1, 1]) b.pole(pole, [lx + s * way.w * 0.42, 0, bd / 2 + 0.12 + out], [lx + s * way.w * 0.42, floor + 0.5, bd / 2 + 0.12 - out * 0.5 / floor * 0.2], 0.032);
    for (let i = 1, n = Math.max(3, Math.round(floor / 0.2)); i <= n; i++) b.pole(pole, [lx - way.w * 0.46, (floor * i) / (n + 0.4), bd / 2 + 0.12 + out * (1 - i / (n + 0.4))], [lx + way.w * 0.46, (floor * i) / (n + 0.4), bd / 2 + 0.12 + out * (1 - i / (n + 0.4))], 0.024);
    const [x, z, low, top, r] = [w / 2, d / 2, eave - h * 0.07, h * 0.97, w * 0.17];
    const cover = { courses: 11, thick: 0.05, ragged: 0.075 };
    const m: Mat = ["thatch", roof];
    b.slope(m, [[-x, low, z], [x, low, z], [r, top, 0], [-r, top, 0]], cover);
    b.slope(m, [[x, low, -z], [-x, low, -z], [-r, top, 0], [r, top, 0]], cover);
    b.slope(m, [[x, low, z], [x, low, -z], [r, top, 0], [r, top, 0]], cover);
    b.slope(m, [[-x, low, -z], [-x, low, z], [-r, top, 0], [-r, top, 0]], cover);
    // The ridge is tied down with crossed bamboo.
    b.pole(["thatch", shade(roof, 0.8)], [-r - 0.16, top + 0.02, 0], [r + 0.16, top + 0.02, 0], 0.1);
    for (let i = 0, n = b.far ? 0 : 4; i < n; i++) for (const s of [-1, 1]) b.pole(pole, [-r + (2 * r * i) / (n - 1) - 0.03, top - 0.22, s * 0.24], [-r + (2 * r * i) / (n - 1) + 0.03, top + 0.2, -s * 0.07], 0.018);
    return eave;
  },
  /** Painted weatherboards, shuttered sash windows, a railed porch and a shingle roof. */
  "wooden-house": (b, w, h, d, color, roof) => {
    const [bw, bd, base, eave] = [w * 0.86, d * 0.74, h * 0.08, h * 0.6];
    const tall = eave - base;
    const trim = "#E4DED0";
    const walls = wallsOf(bw, bd, base, tall);
    b.box(["masonry", "#8D877C"], [bw + 0.06, base, bd + 0.06], [0, base / 2, 0], undefined, undefined, 1);
    const way = hole(walls.front, 0.5, 0, Math.min(0.9, bw * 0.22), tall * 0.84);
    const [ww, wh, wy] = [bw * 0.15, tall * 0.44, tall * 0.36];
    const look: WindowLook = { frame: trim, bars: [2, 4], shutters: "#4E6355", sill: ["timber", trim], deep: 0.12 };
    const win = [[walls.front, 0.185], [walls.front, 0.815], [walls.left, 0.32], [walls.left, 0.7], [walls.right, 0.32], [walls.right, 0.7], [walls.back, 0.3], [walls.back, 0.7]].map(([on, at]) => [on as Wall, hole(on as Wall, at as number, wy, ww, wh)] as const);
    for (const wall of Object.values(walls)) {
      b.wall(["boards", color], wall, [...win.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === walls.front ? [way] : [])], 0.12);
      const to = onWall(wall);
      for (const x of [0.05, wall.w - 0.05]) b.box(["timber", trim], [0.12, tall, 0.035], [x, tall / 2, 0.018], undefined, to);
      b.box(["timber", trim], [wall.w, 0.12, 0.035], [wall.w / 2, tall - 0.06, 0.02], undefined, to);
    }
    for (const [wall, o] of win) {
      glazed(b, wall, o, look);
      const to = onWall(wall);
      b.box(["timber", trim], [o.w + 0.2, 0.09, 0.05], [o.x + o.w / 2, o.y + o.h + 0.05, 0.03], undefined, to);
    }
    door(b, walls.front, way, "#6E3B2C", trim, 0.12);
    gableRoof(b, ["shingles", roof], ["boards", color], trim, { w, d: d * 0.92, wallW: bw, wallD: bd, eave, top: h * 0.95, courses: b.far ? 1 : 11, thick: 0.03 });
    ridge(b, ["shingles", shade(roof, 0.85)], w, h * 0.955, 0.05, 0.3);
    chimney(b, ["masonry", "#8A4B3A"], [bw * 0.27, eave, -bd * 0.18], w * 0.1, h * 0.43);
    // Porch.
    const [pw, pd, z] = [bw * 0.52, d * 0.2, bd / 2];
    for (let i = 0, n = b.far ? 1 : Math.round(pw / 0.13); i < n; i++) b.box(["timber", "#7F7466"], [pw / n - 0.008, 0.05, pd], [-pw / 2 + ((i + 0.5) * pw) / n, base - 0.025, z + pd / 2]);
    b.box(["timber", trim], [pw, base - 0.05, 0.04], [0, (base - 0.05) / 2, z + pd - 0.05], undefined, undefined, 0.8);
    b.box(["timber", "#7F7466"], [way.w * 1.5, base * 0.5, 0.3], [0, base * 0.25, z + pd + 0.12]);
    const proof = eave - tall * 0.05;
    for (const s of [-1, 1]) {
      b.box(["timber", trim], [0.1, proof - base - 0.12, 0.1], [s * (pw / 2 - 0.06), base + (proof - base - 0.12) / 2, z + pd - 0.08]);
      rails(b, ["timber", trim], [s * (pw / 2 - 0.06), base, z + pd - 0.08], [s * way.w * 0.75, base, z + pd - 0.08], tall * 0.38, 0.12, 0.03);
      rails(b, ["timber", trim], [s * (pw / 2 - 0.06), base, z + 0.03], [s * (pw / 2 - 0.06), base, z + pd - 0.08], tall * 0.38, 0.12, 0.03);
    }
    b.box(["timber", trim], [pw + 0.02, 0.12, 0.1], [0, proof - 0.14, z + pd - 0.08]);
    b.slope(["shingles", roof], [[-pw / 2 - 0.12, proof - 0.1, z + pd + 0.1], [pw / 2 + 0.12, proof - 0.1, z + pd + 0.1], [pw / 2 + 0.12, proof + 0.2, z - 0.02], [-pw / 2 - 0.12, proof + 0.2, z - 0.02]], { courses: 4, thick: 0.03 });
    return eave;
  },
  /** Plastered block walls, window grilles, concrete hoods and a rusting metal-sheet roof. */
  "concrete-house": (b, w, h, d, color, roof) => {
    const [bw, bd, base, eave] = [w * 0.86, d * 0.8, h * 0.05, h * 0.7];
    const tall = eave - base;
    const cement: Mat = ["stucco", "#A8A49A"];
    const walls = wallsOf(bw, bd, base, tall);
    b.box(cement, [bw + 0.1, base, bd + 0.1], [0, base / 2, 0], undefined, undefined, 0.85);
    const way = hole(walls.front, 0.3, 0, Math.min(0.9, bw * 0.21), tall * 0.8);
    const [wh, wy] = [tall * 0.4, tall * 0.4];
    const look: WindowLook = { frame: "#D9D5CA", bars: [3, 2], grille: true, sill: cement, hood: cement, deep: 0.15 };
    const win = [[walls.front, 0.7, bw * 0.3], [walls.left, 0.5, bd * 0.3], [walls.right, 0.5, bd * 0.3], [walls.back, 0.5, bw * 0.2]].map(([on, at, ww]) => [on as Wall, hole(on as Wall, at as number, wy, ww as number, wh)] as const);
    for (const wall of Object.values(walls)) {
      b.wall(["stucco", color], wall, [...win.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === walls.front ? [way] : [])], 0.15);
      // A darker painted band keeps splashes off the wall.
      const to = onWall(wall);
      const holes = wall === walls.front ? [[0, way.x - 0.08], [way.x + way.w + 0.08, wall.w]] : [[0, wall.w]];
      for (const [p, q] of holes) b.box(["stucco", shade(color, 0.55)], [q! - p! + (wall === walls.front ? 0 : 0.02), tall * 0.2, 0.02], [(p! + q!) / 2, tall * 0.1, 0.008], undefined, to, 1);
    }
    for (const [wall, o] of win) glazed(b, wall, o, look);
    door(b, walls.front, way, "#5F4632", "#D9D5CA", 0.15);
    b.box(cement, [way.w + 0.5, 0.08, 0.55], [-bw / 2 + way.x + way.w / 2, base + way.h + 0.22, bd / 2 + 0.26]);
    b.box(cement, [way.w + 0.4, base * 0.8, 0.45], [-bw / 2 + way.x + way.w / 2, base * 0.4, bd / 2 + 0.24]);
    gableRoof(b, ["sheet", roof], ["stucco", color], "#6A5B4C", { w, d, wallW: bw, wallD: bd, eave, top: h * 0.985, courses: 2, thick: 0.018, wave: { every: 0.085, tall: 0.024 } });
    b.pole(["sheet", shade(roof, 0.9)], [-w / 2, h * 0.985, 0], [w / 2, h * 0.985, 0], 0.055);
    // Gutter, downpipe, meter.
    const low = eave - ((h * 0.985 - eave) * (d - bd) * 0.9) / d;
    b.pole(["iron", "#8E918F"], [-w / 2, low - 0.05, d / 2 + 0.03], [w / 2, low - 0.07, d / 2 + 0.03], 0.045);
    b.pole(["iron", "#8E918F"], [bw / 2 - 0.08, 0, bd / 2 + 0.06], [bw / 2 - 0.08, low - 0.25, bd / 2 + 0.06], 0.032);
    b.pole(["iron", "#8E918F"], [bw / 2 - 0.08, low - 0.25, bd / 2 + 0.06], [bw / 2 - 0.08, low - 0.07, d / 2 + 0.03], 0.032);
    b.box(["iron", "#777B7C"], [0.18, 0.24, 0.1], [-bw / 2 + way.x + way.w + 0.32, base + tall * 0.68, bd / 2 + 0.05]);
    return eave;
  },
  /** Stone below, timber above, with sliding capiz-shell windows, balusters and a tiled roof. */
  "bahay-na-bato": (b, w, h, d, color, roof) => {
    const [bw, bd, mid, eave] = [w * 0.82, d * 0.78, h * 0.37, h * 0.71];
    const dark = "#5B3D2A";
    const [uw, ud] = [bw + 0.24, bd + 0.24];
    const low = wallsOf(bw, bd, 0, mid);
    const up = wallsOf(uw, ud, mid, eave - mid);
    const way = hole(low.front, 0.5, 0, Math.min(1.25, bw * 0.28), mid * 0.86);
    const lower = [[low.front, 0.17], [low.front, 0.83], [low.left, 0.5], [low.right, 0.5]].map(([on, at]) => [on as Wall, hole(on as Wall, at as number, mid * 0.36, bw * 0.13, mid * 0.42)] as const);
    for (const wall of Object.values(low)) {
      b.wall(["masonry", color], wall, [...lower.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === low.front ? [way] : [])], 0.2);
      b.box(["masonry", shade(color, 0.82)], [wall.w + 0.08, 0.2, 0.05], [wall.w / 2, 0.1, 0.02], undefined, onWall(wall), 1);
    }
    for (const [wall, o] of lower) glazed(b, wall, o, { frame: dark, bars: [2, 2], grille: true, sill: ["masonry", shade(color, 1.1)], deep: 0.2 });
    door(b, low.front, way, "#6A4429", shade(dark, 0.9), 0.2);
    b.box(["masonry", shade(color, 0.9)], [way.w + 0.5, 0.1, 0.4], [0, 0.05, bd / 2 + 0.2]);
    // Floor beams carry the upper storey out over the street.
    for (const s of [-1, 1]) b.box(["timber", dark], [uw + 0.1, 0.16, 0.12], [0, mid - 0.02, s * (ud / 2)]);
    for (const s of [-1, 1]) b.box(["timber", dark], [0.12, 0.16, ud + 0.1], [s * (uw / 2), mid - 0.02, 0]);
    if (!b.far) for (let i = 0, n = Math.round(uw / 0.45); i <= n; i++) b.box(["timber", dark], [0.09, 0.12, 0.3], [-uw / 2 + 0.08 + (i * (uw - 0.16)) / n, mid - 0.14, bd / 2 + 0.1]);
    const tall = eave - mid;
    for (const wall of Object.values(up)) {
      const to = onWall(wall);
      const bays = wall.w > uw * 0.9 ? 3 : 2;
      const open = Array.from({ length: bays }, (_, i) => hole(wall, (i + 0.5) / bays, tall * 0.34, wall.w / bays - 0.2, tall * 0.5));
      const small = open.map(o => ({ ...o, y: tall * 0.08, h: tall * 0.2 }));
      b.wall(["boards", "#7A5438"], wall, [...open, ...small], 0.1);
      for (const o of open) {
        b.room(wall, o, 0.08, ["capiz", "#E6DDC4"]);
        const [nx, ny] = b.far ? [2, 2] : [Math.round(o.w / 0.13), Math.round(o.h / 0.13)];
        for (let i = 0; i <= nx; i++) b.box(["timber", dark], [i === Math.round(nx / 2) ? 0.06 : 0.018, o.h, 0.03], [o.x + (o.w * i) / nx, o.y + o.h / 2, -0.065], undefined, to);
        for (let i = 0; i <= ny; i++) b.box(["timber", dark], [o.w, 0.018, 0.03], [o.x + o.w / 2, o.y + (o.h * i) / ny, -0.065], undefined, to);
        b.box(["timber", dark], [o.w + 0.14, 0.07, 0.14], [o.x + o.w / 2, o.y - 0.03, 0.03], undefined, to);
        b.box(["timber", dark], [o.w + 0.14, 0.06, 0.1], [o.x + o.w / 2, o.y + o.h + 0.03, 0.02], undefined, to);
      }
      for (const o of small) {
        b.room(wall, o, 0.1);
        for (let i = 1, n = b.far ? 3 : Math.round(o.w / 0.1); i < n; i++) b.pole(["timber", dark], v([o.x + (o.w * i) / n, o.y, -0.03]).applyMatrix4(to).toArray() as unknown as V, v([o.x + (o.w * i) / n, o.y + o.h, -0.03]).applyMatrix4(to).toArray() as unknown as V, 0.022, 0.8);
      }
      for (let i = 0; i <= bays; i++) b.box(["timber", dark], [0.12, tall, 0.06], [(wall.w * i) / bays, tall / 2, 0.02], undefined, to);
    }
    const [x, z, foot, top, r] = [w / 2, d / 2, eave - h * 0.03, h * 0.975, w * 0.2];
    const cover = { courses: 9, thick: 0.03, wave: { every: 0.19, tall: 0.05 } };
    const m: Mat = ["tiles", roof];
    b.slope(m, [[-x, foot, z], [x, foot, z], [r, top, 0], [-r, top, 0]], cover);
    b.slope(m, [[x, foot, -z], [-x, foot, -z], [-r, top, 0], [r, top, 0]], cover);
    b.slope(m, [[x, foot, z], [x, foot, -z], [r, top, 0], [r, top, 0]], cover);
    b.slope(m, [[-x, foot, -z], [-x, foot, z], [-r, top, 0], [-r, top, 0]], cover);
    const cap: Mat = ["tiles", shade(roof, 0.9)];
    ridge(b, cap, 2 * r + 0.1, top + 0.03, 0.085, 0.3);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0, n = b.far ? 1 : 9; i < n; i++) {
      const at = (t: number): V => [sx * (x + (r - x) * t), foot + (top - foot) * t + 0.05, sz * z * (1 - t)];
      b.pole(cap, at(i / n), at((i + 1.1) / n), 0.075, 0.88);
    }
    for (const s of [-1, 1]) { b.box(["timber", dark], [w - 0.06, 0.14, 0.04], [0, foot - 0.05, s * (z - 0.04)]); b.box(["timber", dark], [0.04, 0.14, d - 0.06], [s * (x - 0.04), foot - 0.05, 0]); }
    return eave;
  },
  /** Thick sun-dried earth walls, small deep windows, a flat roof on round beams. */
  "mudbrick-house": (b, w, h, d, color) => {
    const [bw, bd, roof] = [w * 0.94, d * 0.94, h * 0.86];
    const m: Mat = ["adobe", color];
    const wood: Mat = ["timber", "#6E5236"];
    const walls = wallsOf(bw, bd, 0, h * 0.97);
    const way = hole(walls.front, 0.36, 0, Math.min(0.85, bw * 0.25), roof * 0.72);
    const win = [[walls.front, 0.76, 0.17], [walls.left, 0.5, 0.17], [walls.right, 0.3, 0.17], [walls.right, 0.7, 0.17]].map(([on, at, ww]) => [on as Wall, hole(on as Wall, at as number, roof * 0.46, bw * (ww as number), roof * 0.26)] as const);
    for (const wall of Object.values(walls)) {
      b.wall(m, wall, [...win.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === walls.front ? [way] : [])], 0.24);
      // The foot of the wall is thicker, the top worn round.
      b.box(["adobe", shade(color, 0.92)], [wall.w + 0.06, h * 0.07, 0.1], [wall.w / 2, h * 0.035, 0.02], [0.1, 0, 0], onWall(wall), 1);
    }
    for (const s of [-1, 1]) { b.pole(m, [-bw / 2, h * 0.965, s * (bd / 2 - 0.09)], [bw / 2, h * 0.965, s * (bd / 2 - 0.09)], 0.1); b.pole(m, [s * (bw / 2 - 0.09), h * 0.965, -bd / 2], [s * (bw / 2 - 0.09), h * 0.965, bd / 2], 0.1); }
    b.box(m, [bw - 0.2, 0.05, bd - 0.2], [0, roof, 0], undefined, undefined, 0.85);
    for (let i = 0, n = Math.max(4, Math.round(bw / 0.5)); i < n; i++) { const x = -bw / 2 + ((i + 0.5) * bw) / n; b.pole(wood, [x, roof - 0.1, bd / 2 - 0.1], [x + 0.02, roof - 0.12, bd / 2 + 0.22], 0.055, 0.95); }
    for (const [wall, o] of win) {
      const to = onWall(wall);
      b.room(wall, o, 0.22);
      b.box(wood, [o.w + 0.3, 0.1, 0.06], [o.x + o.w / 2, o.y + o.h + 0.05, 0.005], undefined, to);
      if (!b.far) for (let i = 1; i < 5; i++) { b.box(wood, [0.028, o.h, 0.028], [o.x + (o.w * i) / 5, o.y + o.h / 2, -0.1], undefined, to); if (i < 4) b.box(wood, [o.w, 0.028, 0.02], [o.x + o.w / 2, o.y + (o.h * i) / 4, -0.1], undefined, to); }
    }
    door(b, walls.front, way, "#7B5535", "#6E5236", 0.24, false);
    b.box(["masonry", "#A39680"], [way.w + 0.4, 0.08, 0.36], [-bw / 2 + way.x + way.w / 2, 0.04, bd / 2 + 0.16]);
    return h * 2;
  },
  /** Coursed stone with bigger corner stones, a tiled roof and a chimney. */
  "stone-house": (b, w, h, d, color, roof) => {
    const [bw, bd, eave] = [w * 0.88, d * 0.82, h * 0.6];
    const walls = wallsOf(bw, bd, 0, eave);
    const m: Mat = ["masonry", color];
    const big: Mat = ["stucco", shade(color, 1.12)];
    const way = hole(walls.front, 0.5, 0, Math.min(0.85, bw * 0.24), eave * 0.8);
    const [ww, wh, wy] = [bw * 0.16, eave * 0.38, eave * 0.4];
    const win = [[walls.front, 0.2], [walls.front, 0.8], [walls.left, 0.5], [walls.right, 0.5], [walls.back, 0.5]].map(([on, at]) => [on as Wall, hole(on as Wall, at as number, wy, ww, wh)] as const);
    for (const wall of Object.values(walls)) {
      const to = onWall(wall);
      b.wall(m, wall, [...win.filter(([on]) => on === wall).map(([, o]) => o), ...(wall === walls.front ? [way] : [])], 0.2);
      if (!b.far) for (let i = 0, n = Math.round(eave / 0.2); i < n; i++) for (const s of [0, 1]) {
        const long = (i + s + (wall.out.z ? 0 : 1)) % 2 ? 0.34 : 0.2;
        b.box(big, [long, eave / n - 0.014, 0.05], [s ? wall.w - long / 2 + 0.018 : long / 2 - 0.018, ((i + 0.5) * eave) / n, -0.003], undefined, to);
      }
    }
    for (const [wall, o] of win) {
      glazed(b, wall, o, { frame: "#5A4634", bars: [2, 3], sill: big, deep: 0.2, shutters: wall === walls.front ? "#5D6B5C" : undefined });
      b.box(big, [o.w + 0.24, 0.13, 0.05], [o.x + o.w / 2, o.y + o.h + 0.065, 0.005], undefined, onWall(wall));
    }
    door(b, walls.front, way, "#6B4A30", "#5A4634", 0.2);
    b.box(big, [way.w + 0.34, 0.16, 0.06], [bw / 2, way.h + 0.14, 0.01], undefined, onWall(walls.front));
    b.box(big, [way.w + 0.3, 0.08, 0.34], [0, 0.04, bd / 2 + 0.16]);
    gableRoof(b, ["tiles", roof], m, "#5A4634", { w, d, wallW: bw, wallD: bd, eave, top: h * 0.95, courses: 8, thick: 0.028, wave: { every: 0.17, tall: 0.045 } });
    ridge(b, ["tiles", shade(roof, 0.9)], w, h * 0.965, 0.075, 0.28);
    chimney(b, m, [bw * 0.3, eave, -bd * 0.2], w * 0.12, h * 0.42);
    return eave;
  },
};

export function buildHouse({ style, size: [w, h, d], color, roofColor, seed = 0, far = false }: HouseOptions): House {
  const b = new Builder(random(seed + 1), far);
  const eave = DRAW[style](b, w, h, d, color, roofColor ?? ROOF_COLOR[style]);
  return { eave, parts: [...b.faces].map(([key, f]) => ({ pattern: key.split("|")[0] as HousePattern, color: key.split("|")[1]!, geo: f.geometry() })) };
}
