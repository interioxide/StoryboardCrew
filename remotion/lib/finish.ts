/** The cinematic finish: its settings, and the film grade worked out for a lighting mood. Pure, so checks and tests can read it. */
import type { Bit } from "./groundDetail.ts";

export const FINISHES = ["cinematic", "standard"] as const;
export type VideoFinish = (typeof FINISHES)[number];

export const GRADE_MOODS = ["day", "golden", "night", "dramatic", "noir", "overcast", "candlelit", "storm", "clinical", "sunset"] as const;
export type GradeMood = (typeof GRADE_MOODS)[number];

/** Tints give a colour to the dark, middle and bright areas; a grey tint changes nothing. */
export type Grade = { contrast: number; saturation: number; lift: number; strength: number; shadows: string; mids: string; highlights: string };

export const DEFAULT_GRADES: Record<GradeMood, Grade> = {
  day: { contrast: 0.26, saturation: 1.04, lift: 0, strength: 0.32, shadows: "#6E7E92", mids: "#83817C", highlights: "#8E8674" },
  golden: { contrast: 0.28, saturation: 1.08, lift: 0, strength: 0.6, shadows: "#6A7890", mids: "#8C8070", highlights: "#998262" },
  sunset: { contrast: 0.3, saturation: 1.1, lift: 0, strength: 0.65, shadows: "#6B7096", mids: "#90796E", highlights: "#9E7C5E" },
  night: { contrast: 0.22, saturation: 1.02, lift: 0.01, strength: 0.6, shadows: "#627499", mids: "#78808E", highlights: "#8E8470" },
  dramatic: { contrast: 0.36, saturation: 0.98, lift: 0, strength: 0.6, shadows: "#647896", mids: "#847F7A", highlights: "#968466" },
  noir: { contrast: 0.4, saturation: 0.62, lift: 0, strength: 0.4, shadows: "#6E7A8A", mids: "#7F8080", highlights: "#878279" },
  candlelit: { contrast: 0.26, saturation: 1.04, lift: 0.01, strength: 0.6, shadows: "#6C7488", mids: "#8C7C6A", highlights: "#9A8060" },
  overcast: { contrast: 0.2, saturation: 0.96, lift: 0, strength: 0.4, shadows: "#707E8E", mids: "#7E8182", highlights: "#86837E" },
  storm: { contrast: 0.3, saturation: 0.86, lift: 0, strength: 0.5, shadows: "#66798A", mids: "#788284", highlights: "#84847C" },
  clinical: { contrast: 0.18, saturation: 0.98, lift: 0, strength: 0.35, shadows: "#74808A", mids: "#7E8282", highlights: "#80827F" },
};

/** Everything the finish draws with, from the channel's `finish_3d`. */
export type Finish3d = {
  glow_strength: number; glow_reach: number; reflection_scale: number; reflection_strength: number;
  beam_strength: number; ground_detail: number; ground_colours: Record<Bit, string>; grades: Record<GradeMood, Grade>;
};
export const DEFAULT_FINISH_3D: Finish3d = {
  glow_strength: 0.35, glow_reach: 0.4, reflection_scale: 0.5, reflection_strength: 0.85, beam_strength: 0.3, ground_detail: 0.6,
  ground_colours: { leaf: "#8A6B3F", twig: "#6B5540", pebble: "#8F8A80", stone: "#8A8780", shell: "#E6D6C0", weed: "#7B8A45" }, grades: DEFAULT_GRADES,
};

export type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export const luma = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The grade as the shader takes it: each tint as a multiplier that keeps brightness. */
export type GradeNumbers = { contrast: number; saturation: number; lift: number; strength: number; shadows: Rgb; mids: Rgb; highlights: Rgb };
export function gradeNumbers(g: Grade): GradeNumbers {
  const tint = (hex: string): Rgb => { const c = rgb(hex), l = Math.max(1e-3, luma(c)); return [c[0] / l, c[1] / l, c[2] / l]; };
  return { contrast: g.contrast, saturation: g.saturation, lift: g.lift, strength: g.strength, shadows: tint(g.shadows), mids: tint(g.mids), highlights: tint(g.highlights) };
}
export function mixGrades(a: GradeNumbers, b: GradeNumbers, t: number): GradeNumbers {
  const k = Math.max(0, Math.min(1, t)), n = (x: number, y: number) => x + (y - x) * k;
  const c = (x: Rgb, y: Rgb): Rgb => [n(x[0], y[0]), n(x[1], y[1]), n(x[2], y[2])];
  return { contrast: n(a.contrast, b.contrast), saturation: n(a.saturation, b.saturation), lift: n(a.lift, b.lift), strength: n(a.strength, b.strength), shadows: c(a.shadows, b.shadows), mids: c(a.mids, b.mids), highlights: c(a.highlights, b.highlights) };
}
/** A scene's grade, partway from one mood to the next. Eased as `blendLightMood` eases the light. */
export function sceneGrade(grades: Record<GradeMood, Grade>, from: GradeMood, to?: GradeMood, t = 0): GradeNumbers {
  const a = gradeNumbers(grades[from]);
  if (!to || to === from || t <= 0) return a;
  const k = Math.min(1, t);
  return mixGrades(a, gradeNumbers(grades[to]), k * k * (3 - 2 * k));
}
/** The grade under an open sky: `low` 0 high sun to 1 sunset, `rain` 0 to 1. */
export const skyGrade = (grades: Record<GradeMood, Grade>, low: number, rain: number): GradeNumbers =>
  mixGrades(mixGrades(gradeNumbers(grades.day), gradeNumbers(grades.golden), low), gradeNumbers(grades.storm), rain * 0.75);

const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** One pixel through the grade, exactly as `GRADE_GLSL` does it. Display values, 0 to 1. */
export function gradePixel(c: Rgb, g: GradeNumbers): Rgb {
  const curve = c.map(v => { const x = Math.max(0, Math.min(1, v)); return x + (x * x * (3 - 2 * x) - x) * g.contrast; }) as Rgb;
  const lifted = curve.map(v => v + g.lift * (1 - v) * v * 4) as Rgb;
  const l = luma(lifted), ends = smooth(0, 0.14, l) * smooth(1, 0.86, l);
  const [s, h] = [(1 - l) * (1 - l), l * l], m = 1 - s - h;
  const tinted = lifted.map((v, i) => v * (1 + (g.shadows[i]! * s + g.mids[i]! * m + g.highlights[i]! * h - 1) * g.strength * ends)) as Rgb;
  const grey = luma(tinted);
  return tinted.map(v => Math.max(0, Math.min(1, grey + (v - grey) * g.saturation))) as Rgb;
}
export const GRADE_GLSL = /* glsl */ `
  uniform float gContrast, gSaturation, gLift, gStrength; uniform vec3 gShadows, gMids, gHighlights;
  vec3 grade(vec3 c){
    const vec3 Y = vec3(0.2126, 0.7152, 0.0722); c = clamp(c, 0.0, 1.0);
    c = mix(c, c * c * (3.0 - 2.0 * c), gContrast); c += gLift * (1.0 - c) * c * 4.0;
    float l = dot(c, Y), ends = smoothstep(0.0, 0.14, l) * (1.0 - smoothstep(0.86, 1.0, l)), s = (1.0 - l) * (1.0 - l), h = l * l;
    c *= 1.0 + (gShadows * s + gMids * (1.0 - s - h) + gHighlights * h - 1.0) * gStrength * ends;
    return clamp(mix(vec3(dot(c, Y)), c, gSaturation), 0.0, 1.0);
  }`;

/** Effects whose glow comes on suddenly and lights the whole picture. */
export const FLASHING = ["explosion", "firework-burst", "lightning", "mushroom-cloud", "muzzle-flash"] as const;
/** Frames at which a cinematic scene flashes, for the photosensitivity limit. */
export function glowFlashes(scene: { startFrame: number; durationFrames: number; vfx?: readonly { kind: string; atPct?: number | undefined }[] | undefined }): number[] {
  return (scene.vfx ?? []).filter(v => (FLASHING as readonly string[]).includes(v.kind)).map(v => scene.startFrame + Math.round((v.atPct ?? 0) * scene.durationFrames)).sort((a, b) => a - b);
}
