/** Expressions as amounts of facial movements, and the face they give. Pure. */
import type { ActorExpression } from "../../../src/script/scriptJson.ts";
import { originsOf, type Body } from "./figure.ts";
import { addShape, type PeopleModel } from "./model.ts";

/** Movements by their name in the model; `eye-`, `eyebrows-` and `nose-` sides can be given together as `eyes-…`, `brows-…`, `nostrils-…`. */
export type Face = Readonly<Record<string, number>>;

export const EXPRESSIONS = {
  neutral: { "mouth-corner-puller": 0.2, "mouth-compression": 0.12, "eyes-slit": 0.08 },
  happy: { "mouth-corner-puller": 0.95, "mouth-part-later": 0.35, "eyes-slit": 0.32, "brows-extern-up": 0.15 },
  laughing: { "mouth-corner-puller": 1.05, "mouth-open": 0.62, "mouth-upward-retraction": 0.25, "eyes-slit": 0.75, "brows-up": 0.3 },
  surprised: { "brows-up": 0.95, "eyes-opened-up": 0.65, "mouth-open": 0.45 },
  shocked: { "brows-up": 1.1, "brows-inner-up": 0.35, "eyes-opened-up": 1, "mouth-open": 0.85, "nostrils-dilatation": 0.4 },
  worried: { "brows-inner-up": 1, "brows-down": 0.2, "eyes-opened-up": 0.2, "mouth-depression": 0.45, "mouth-compression": 0.25 },
  angry: { "brows-down": 1.1, "eyes-slit": 0.35, "nostrils-dilatation": 0.8, "nostrils-elevation": 0.35, "mouth-compression": 0.7, "mouth-depression": 0.4 },
  sad: { "brows-inner-up": 1.1, "eyes-slit": 0.3, "mouth-depression": 0.95, "mouth-elevation": 0.35 },
  thinking: { "brows-down": 0.4, "eyebrows-left-extern-up": 0.7, "eyes-slit": 0.3, "mouth-pursing": 0.35, "mouth-compression": 0.2 },
  determined: { "brows-down": 0.8, "eyes-slit": 0.28, "mouth-compression": 0.6, "mouth-corner-puller": 0.12, "nostrils-dilatation": 0.25 },
  curious: { "brows-up": 0.35, "eyebrows-right-up": 0.55, "eyes-opened-up": 0.35, "mouth-corner-puller": 0.3, "mouth-part-later": 0.2 },
  mind_blown: { "brows-up": 1.15, "eyes-opened-up": 1.1, "mouth-open": 1.05, "mouth-corner-puller": 0.35 },
  smug: { "mouth-corner-puller": 0.6, "mouth-compression": 0.35, "eyes-slit": 0.5, "eyebrows-left-extern-up": 0.75, "eyebrows-left-up": 0.35, "eyebrows-right-down": 0.3 },
  disgusted: { "brows-down": 0.75, "eyes-slit": 0.6, "nostrils-elevation": 1.1, "nose-compression": 0.4, "mouth-upward-retraction": 0.55, "mouth-depression": 0.6 },
  scared: { "brows-inner-up": 0.95, "brows-up": 0.45, "eyes-opened-up": 0.85, "mouth-retraction": 0.55, "mouth-part-later": 0.5, "neck-platysma": 0.4 },
  terrified: { "brows-inner-up": 1.1, "brows-up": 0.7, "eyes-opened-up": 1.15, "mouth-open": 0.7, "mouth-retraction": 0.4, "neck-platysma": 0.7, "nostrils-dilatation": 0.5 },
  crying: { "brows-inner-up": 1.15, "brows-down": 0.35, "eyes-slit": 0.85, "mouth-depression": 1.05, "mouth-open": 0.3, "mouth-retraction": 0.45, "nostrils-elevation": 0.3 },
  suspicious: { "brows-down": 0.6, "eyebrows-right-up": 0.45, "eyes-slit": 0.75, "mouth-compression": 0.45, "mouth-depression": 0.2 },
  sleepy: { "eyes-closure": 0.55, "brows-up": 0.3, "mouth-part-later": 0.3, "mouth-depression": 0.15 },
  excited: { "brows-up": 0.75, "eyes-opened-up": 0.55, "mouth-corner-puller": 1.05, "mouth-open": 0.55 },
  deadpan: { "eyes-closure": 0.22, "mouth-compression": 0.3, "mouth-depression": 0.12 },
  eyes_closed: { "eyes-closure": 1, "mouth-corner-puller": 0.15, "mouth-compression": 0.1 },
  dead: { "eyes-closure": 1, "mouth-open": 0.2, "mouth-depression": 0.15 },
  shouting: { "brows-down": 0.85, "eyes-slit": 0.25, "mouth-open": 0.95, "mouth-eversion": 0.3, "nostrils-dilatation": 0.8, "neck-platysma": 0.45 },
  grin: { "mouth-corner-puller": 1.1, "mouth-part-later": 0.75, "mouth-upward-retraction": 0.3, "eyes-slit": 0.4, "brows-extern-up": 0.3 },
} as const satisfies Record<ActorExpression, Face>;

const SIDED: [RegExp, string][] = [[/^eyes-/, "eye"], [/^brows-/, "eyebrows"], [/^nostrils-/, "nose"]];
/** Both sides named one by one. */
export function movements(face: Face): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (n: string, v: number) => { out[n] = (out[n] ?? 0) + v; };
  for (const [name, v] of Object.entries(face)) {
    const sided = SIDED.find(([re]) => re.test(name));
    if (sided) for (const s of ["left", "right"]) add(name.replace(sided[0], `${sided[1]}-${s}-`), v);
    else add(name, v);
  }
  return out;
}

export function blendFaces(a: Face, b: Face, k: number): Record<string, number> {
  const [x, y] = [movements(a), movements(b)], out: Record<string, number> = {};
  for (const n of new Set([...Object.keys(x), ...Object.keys(y)])) out[n] = (x[n] ?? 0) * (1 - k) + (y[n] ?? 0) * k;
  return out;
}

/** `shut` closes the eyes over whatever else they do. */
export function faceWith(face: Face, shut: number): Record<string, number> {
  const out = movements(face);
  for (const s of ["left", "right"]) {
    // Lids that are part shut already have less far to go.
    const shutAlready = out[`eye-${s}-closure`] ?? 0;
    if (shutAlready > 0.95) out[`eye-${s}-slit`] = out[`eye-${s}-opened-up`] = 0;
    for (const n of ["slit", "opened-up"]) out[`eye-${s}-${n}`] = (out[`eye-${s}-${n}`] ?? 0) * (1 - shut);
    out[`eye-${s}-closure`] = Math.max(out[`eye-${s}-closure`] ?? 0, shut);
  }
  return out;
}

/** The body's points with the face moved. */
export function movedFace(m: PeopleModel, body: Body, face: Face, out: Float32Array): Float32Array {
  out.set(body.points);
  for (const [name, v] of Object.entries(movements(face))) if (Math.abs(v) > 1e-3)
    for (const [o, w] of Object.entries(originsOf(body.figure))) addShape(m, out, `moves/${o}/${name}`, v * w);
  return out;
}
