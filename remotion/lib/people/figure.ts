/** One person's body: gender, age, build and face mixed from the shapes of the human model. Pure. */
import { addShape, type PeopleModel } from "./model.ts";
import { bone } from "./rig.ts";
import { FACE_SHAPES, HERITAGES, type FaceShape, type Heritage } from "./settings.ts";

export const GENDERS = ["female", "male"] as const;
export type Gender = (typeof GENDERS)[number];
export type Age = "child" | "young" | "middle" | "elder";
export type Build = "slim" | "average" | "stocky" | "tall" | "short";
export { FACE_SHAPES, HERITAGES };
export type { FaceShape, Heritage };

export type Figure = {
  gender: Gender; age: Age; build: Build; heritage: Heritage;
  face?: FaceShape | undefined;
  /** Fine shapes, by name without `-decr` and `-incr` (or their like): -1 to 1. */
  features?: Readonly<Record<string, number>> | undefined;
  /** Metres. */
  height: number;
};

type Mix = Readonly<Record<string, number>>;
const AGE: Record<Age, Mix> = { child: { child: 1 }, young: { young: 1 }, middle: { young: 0.62, old: 0.38 }, elder: { young: 0.12, old: 0.88 } };
const ORIGIN: Record<Heritage, Mix> = {
  "southeast-asian": { asian: 0.72, african: 0.14, caucasian: 0.14 }, "east-asian": { asian: 1 }, "south-asian": { caucasian: 0.6, african: 0.2, asian: 0.2 },
  european: { caucasian: 1 }, "middle-eastern": { caucasian: 0.85, african: 0.15 }, african: { african: 1 }, american: { asian: 0.6, caucasian: 0.4 }, pacific: { asian: 0.5, african: 0.35, caucasian: 0.15 },
};
const BODY: Record<Build, Mix> = {
  // The model's own ends are mild, so these go past them.
  slim: { "averagemuscle-minweight": 1.25, "minmuscle-averageweight": 0.3 }, average: { "averagemuscle-averageweight": 1 },
  stocky: { "averagemuscle-maxweight": 2.5, "maxmuscle-averageweight": 0.25 }, tall: { "averagemuscle-averageweight": 1 }, short: { "averagemuscle-averageweight": 1 },
};
const FACE: Record<FaceShape, Mix> = {
  oval: { "head/head-oval": 0.8 }, round: { "head/head-round": 0.8 }, square: { "head/head-square": 0.7 }, long: { "head/head-rectangular": 0.75 },
  heart: { "head/head-invertedtriangular": 0.75 }, diamond: { "head/head-diamond": 0.7 },
};
const CHILD_HEAD = 0.17;
const ADULT: Record<Gender, number> = { female: 1.6, male: 1.7 };
export function usualHeight(gender: Gender, age: Age, build: Build): number {
  const grown = age === "child" ? 1.2 : ADULT[gender] - (age === "elder" ? 0.04 : 0);
  return grown * (build === "tall" ? 1.08 : build === "short" ? 0.92 : 1);
}

const ENDS: [string, string][] = [["decr", "incr"], ["down", "up"], ["in", "out"], ["concave", "convex"]];
/** The shape for a feature turned one way or the other. */
export function featureShapes(m: PeopleModel, name: string, value: number): [string, number][] {
  const sides = /^(cheek|eyes|ears)\//.test(name) ? ["l-", "r-"].map(s => name.replace("/", `/${s}`)) : [name];
  return sides.map(n => {
    const ends = ENDS.find(e => m.meta.shapes[`${n}-${e[0]}`]);
    if (!ends) throw new Error(`the people model has no feature "${name}"`);
    return [`${n}-${ends[value < 0 ? 0 : 1]}`, Math.abs(value)];
  });
}

/** The three starting faces, for movements that differ between them. */
export const originsOf = (f: Pick<Figure, "heritage">): Mix => ORIGIN[f.heritage];

export type Body = {
  /** Points at rest, for someone STATURE tall standing on y = 0. */
  points: Float32Array;
  normals: Float32Array;
  /** Real height over STATURE. */
  scale: number;
  figure: Figure;
};
/** Every body is worked out at this height, then scaled. */
export const STATURE = 1.75;

export function normalsOf(points: Float32Array, tris: ArrayLike<number>, count: number, out = new Float32Array(count * 3)): Float32Array {
  out.fill(0);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t]! * 3, tris[t + 1]! * 3, tris[t + 2]! * 3];
    const [ux, uy, uz] = [points[b]! - points[a]!, points[b + 1]! - points[a + 1]!, points[b + 2]! - points[a + 2]!];
    const [vx, vy, vz] = [points[c]! - points[a]!, points[c + 1]! - points[a + 1]!, points[c + 2]! - points[a + 2]!];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const i of [a, b, c]) { out[i]! += nx; out[i + 1]! += ny; out[i + 2]! += nz; }
  }
  for (let i = 0; i < count * 3; i += 3) {
    const l = Math.hypot(out[i]!, out[i + 1]!, out[i + 2]!) || 1;
    out[i]! /= l; out[i + 1]! /= l; out[i + 2]! /= l;
  }
  return out;
}

/** `closed` is how firmly the lips rest together. */
export function shapeBody(m: PeopleModel, f: Figure, closed = 0.32): Body {
  const points = new Float32Array(m.rest);
  for (const [a, wa] of Object.entries(AGE[f.age])) {
    for (const [o, wo] of Object.entries(ORIGIN[f.heritage])) addShape(m, points, `macrodetails/${o}-${f.gender}-${a}`, wa * wo);
    for (const [b, wb] of Object.entries(BODY[f.build])) addShape(m, points, `macrodetails/universal-${f.gender}-${a}-${b}`, wa * wb);
  }
  for (const [s, w] of Object.entries(f.face ? FACE[f.face] : {})) addShape(m, points, s, w);
  for (const [name, v] of Object.entries(f.features ?? {})) for (const [s, w] of featureShapes(m, name, v)) addShape(m, points, s, w);
  // The model rests with its lips a little apart.
  for (const [o, w] of Object.entries(ORIGIN[f.heritage])) addShape(m, points, `moves/${o}/mouth-part-later`, -closed * w);
  if (f.age === "child") {
    // A child's head is large for the body.
    const h = bone("head"), part = (i: number) => { let w = 0; for (let k = 0; k < 4; k++) if (m.boneIndex[i * 4 + k] === h) w += m.boneWeight[i * 4 + k]!; return w; }, n = m.meta.parts.body!.to, neck = [0, 0, 0];
    let many = 0; for (let i = 0; i < n; i++) { const w = part(i); if (w > 0.4 && w < 0.6) { for (let c = 0; c < 3; c++) neck[c]! += points[i * 3 + c]!; many++; } }
    const known = Math.max(...Object.values(m.meta.parts).map(p => p.to));
    // The marks for joints and eyes have no bone of their own.
    for (let i = 0; i < points.length / 3; i++) { const w = i < known ? part(i) : points[i * 3 + 1]! > neck[1]! / many + 0.02 ? 1 : 0; if (w) for (let c = 0; c < 3; c++) points[i * 3 + c]! += (points[i * 3 + c]! - neck[c]! / many) * CHILD_HEAD * w; }
  }
  const { from, to } = m.meta.parts.body!;
  let [low, high] = [Infinity, -Infinity];
  for (let i = from; i < to; i++) { const y = points[i * 3 + 1]!; low = Math.min(low, y); high = Math.max(high, y); }
  const k = STATURE / (high - low);
  for (let i = 0; i < points.length; i += 3) { points[i]! *= k; points[i + 1] = (points[i + 1]! - low) * k; points[i + 2]! *= k; }
  return { points, normals: normalsOf(points, m.tris, to), scale: f.height / STATURE, figure: f };
}
