/** Marks of feeling: which signs there are round a head, where, and what the skin does. Pure. */
import type { CharacterSpec } from "../../../src/script/scriptJson.ts";

export type CharacterFx = NonNullable<CharacterSpec["fx"]>;
/** What an effect does to the skin itself, each 0 to 1. */
export type Mood = { blush: number; flush: number; shade: number; shadeColour: string };
export const CALM: Mood = { blush: 0, flush: 0, shade: 0, shadeColour: "#000000" };
const { max, min, sin, PI, exp } = Math, clamp = (v: number) => max(0, min(1, v)), ease = (v: number) => { const c = clamp(v); return c * c * (3 - 2 * c); };

/** Where a sign is, in metres from the middle of the head as the camera sees it: to the right, up and nearer. */
export type Sign = { at: readonly [number, number, number]; size: readonly [number, number]; turn?: number; opacity?: number; picture: Picture; colour?: string };
export type Picture = "?" | "!" | "Z" | "bulb" | "spark" | "anger" | "shock" | "line" | "eighth" | "beamed" | "puff" | "glow";
/** How far whatever is on a head reaches from its middle: up, and out to the side. */
export type Crown = { top: number; wide: number };

/** The signs of an effect `t` seconds after it came. Pure. `eyes` are the eyes as the camera sees them, from the middle of the head. */
export function signsOf(fx: CharacterFx, t: number, crown: Crown, eyes: readonly (readonly [number, number])[], room: Room = { side: 9, top: 9 }): Sign[] {
  return within(drawnFor(fx, t, crown, eyes), fx, crown, room);
}
/** Metres from the middle of the head to the sides and the top of the picture. */
export type Room = { side: number; top: number };
const LOW = new Set<CharacterFx>(["steam_ears", "eye_glint", "rage_glow"]), SPREAD = new Set<CharacterFx>(["sparkles", "gloom_lines", "shock_lines"]);
/** Keeps signs inside the picture: from above the head to beside it, and from beside a wide hat to under its brim, always nearer than either. */
function within(signs: Sign[], fx: CharacterFx, crown: Crown, room: Room): Sign[] {
  if (LOW.has(fx)) return signs;
  return signs.map(s => {
    const [w, h] = [s.size[0] / 2, s.size[1] / 2]; let [x, y] = s.at; const d = x < 0 ? -1 : 1;
    if (s.picture === "shock") { const k = min(1, room.side / w); return { ...s, size: [s.size[0] * k, s.size[1] * k] as const, at: [0, min(y, room.top - h * k), s.at[2]] as const }; }
    if (SPREAD.has(fx)) return { ...s, at: [max(-room.side + w, min(room.side - w, x)), min(y, room.top - h), s.at[2]] as const };
    const k = fx === "question_mark" || fx === "lightbulb" ? ease((y + h - room.top) / 0.06) : 0; x += (d * (crown.wide + 0.02 + w) - x) * k; y += (0.05 - y) * k;
    const j = ease((Math.abs(x) + w - room.side) / 0.05), under = max(0.1 + w, min(room.side - w, Math.abs(x))); x += (d * under - x) * j; if (crown.wide > 0.14) y += (min(y, -0.03 - h * 0.4) - y) * j;
    return { ...s, at: [x, min(y, room.top - h), s.at[2]] as const };
  });
}
function drawnFor(fx: CharacterFx, t: number, crown: Crown, eyes: readonly (readonly [number, number])[]): Sign[] {
  const pop = ease(t / 0.18) * (1 + 0.16 * sin(min(1, t / 0.36) * PI) * exp(-t * 3)), bob = 0.006 * sin(t * 7.5), near = crown.wide + 0.03, over = crown.top + 0.03, aside = crown.wide + 0.02;
  const one = (picture: Picture, x: number, y: number, size: number, more: Partial<Sign> = {}): Sign => ({ picture, at: [x, y, near], size: [size * pop, size * pop], ...more });
  switch (fx) {
    case "question_mark": return [one("?", 0, over + 0.11 + bob, 0.21, { colour: "#F7F4EC" })];
    case "exclamation": return [one("!", aside + 0.06, 0.08 + bob, 0.21, { colour: "#EF4444", turn: -0.14 })];
    case "lightbulb": return [one("bulb", 0, over + 0.11 + bob, 0.2 * (1 + 0.05 * sin(t * 8.4)))];
    case "sparkles": return ([[-0.13, 0.05, 0.11], [0.12, 0.08, 0.085], [0.01, 0.14, 0.065]] as const).map(([x, y, s], i) => one("spark", x * (1 + crown.wide), over + y, s * (0.88 + 0.18 * sin(t * 9 + i * 2.1))));
    case "anger_vein": case "rage_purple": return [one("anger", aside + 0.035, max(0.06, min(crown.top, 0.11)), 0.1 * (1 + 0.13 * sin(t * 13.5)))];
    case "shock_lines": return [{ picture: "shock", at: [0, over + 0.1, near], size: [(0.5 + crown.wide) * pop * (1 + 0.05 * sin(t * 13)), 0.27 * pop] }];
    case "gloom_lines": return [-2, -1, 0, 1, 2].map(i => ({ picture: "line" as const, at: [i * 0.045, over + 0.065 - 0.02 * (Math.abs(i) % 2), near] as const, size: [0.007, 0.1 * ease((t - 0.05 * (i + 2)) / 0.2)] as const, opacity: 0.85 }));
    case "musical_notes": return ([["eighth", "#FFE14D", 0, 1, 0.1], ["beamed", "#F6B94D", 0.34, -1, 0.115], ["eighth", "#F7F4EC", 0.67, 1, 0.09]] as const).map(([picture, colour, phase, d, s], i) => { const c = (t * 0.55 + phase) % 1; return { picture, colour, at: [d * (aside + 0.03 + 0.07 * c) + 0.025 * sin(c * 2 * PI + i), -0.03 + c * 0.38, near] as const, size: [s, s] as const, turn: 0.18 * sin(t * 3.6 + i * 2), opacity: min(1, c / 0.15, (1 - c) / 0.22) * ease(t / 0.2) }; });
    case "zzz": return ([["#E0F2FE", 0, 0.085], ["#BAE6FD", 0.34, 0.105], ["#F7F4EC", 0.68, 0.125]] as const).map(([colour, phase, s], i) => { const c = (t * 0.42 + phase) % 1; return { picture: "Z" as const, colour, at: [aside + 0.02 + 0.09 * c + 0.02 * sin(c * 2 * PI + i), 0.08 + 0.33 * c, near] as const, size: [s * (0.65 + 0.55 * c), s * (0.65 + 0.55 * c)] as const, turn: 0.14 * sin(c * 2 * PI + i) - 0.12, opacity: min(1, c / 0.16, (1 - c) / 0.25) * ease(t / 0.2) }; });
    case "steam_ears": return [0, 1, 2, 3, 4, 5].map(i => { const d = i % 2 ? -1 : 1, c = (t * 1.35 + i / 6) % 1, s = 0.05 + 0.13 * c; return { picture: "puff" as const, at: [d * (0.095 + 0.2 * c), 0.0 + 0.09 * c, 0.02 + 0.01 * i] as const, size: [s, s] as const, turn: i, opacity: 0.9 * min(1, c / 0.12, (1 - c) / 0.55) * ease(t / 0.15) }; });
    case "eye_glint": { const k = exp(-(((t % 1.8) - 0.28) ** 2) / 0.016); return eyes.slice(0, 1).map(([x, y]) => ({ picture: "spark" as const, at: [x + 0.008, y + 0.008, 0.13] as const, size: [0.012 + 0.07 * k, 0.012 + 0.07 * k] as const, turn: 0.5 * k, opacity: 0.35 + 0.65 * k })); }
    case "rage_glow": return eyes.map(([x, y]) => ({ picture: "glow" as const, colour: "#FF2A20", at: [x, y, 0.115] as const, size: [0.056 * (1 + 0.1 * sin(t * 19)), 0.044 * (1 + 0.1 * sin(t * 19))] as const, opacity: 0.85 * ease(t / 0.25) }));
    default: return [];
  }
}
/** One cheek: how far down it is wet, and the two tears on it, each with how far down it has run and its size; 0 is the lid and 1 the jaw. */
export type Cheek = { film: number; drops: readonly (readonly [number, number])[] };
/** Crying, `t` seconds after it began. `red` is how far eyes and nose have reddened. Pure. */
export type Tears = { red: number; cheeks: readonly [Cheek, Cheek] };
const TEAR = 2.9;
/** A tear swells on the lid, slips, clings for a moment and then runs. */
function tearRun(c: number): number { return c < 0.16 ? 0 : c < 0.38 ? 0.3 * ease((c - 0.16) / 0.22) : c < 0.52 ? 0.3 + 0.05 * ((c - 0.38) / 0.14) : 0.35 + 0.65 * clamp((c - 0.52) / 0.4) ** 1.5; }
/** Drops down one side of the face, from `begins`, each taking `slow` times as long as a tear. */
function runs(t: number, begins: number, slow: number): Cheek {
  const s = (t - begins) / (TEAR * slow); if (s <= 0) return { film: 0, drops: [[0, 0], [0, 0]] };
  return { film: s >= 1 ? 1 : tearRun(s), drops: [0, 0.55].map(late => { const u = s - late, c = u - Math.floor(u); return u <= 0 ? [0, 0] as const : [tearRun(c), ease(c / 0.16) * (1 - ease((c - 0.9) / 0.1)) * (late ? 0.78 : 1)] as const; }) };
}
export const tearsAt = (t: number): Tears => ({ red: ease(t / 1.6), cheeks: [runs(t, 0.1, 1), runs(t, 0.75, 1.17)] });
/** Sweating, `t` seconds after it began: how far the beads have come out, and what runs from each temple. Pure. */
export type Sweat = { beads: number; temples: readonly [Cheek, Cheek] };
export const sweatAt = (t: number): Sweat => ({ beads: ease(t / 1.3), temples: [runs(t, 0.5, 1.25), runs(t, 1.3, 1.5)] });
/** What an effect does to the skin, eased in. */
export function moodOf(fx: string | undefined, t: number): Mood {
  const k = ease(t / 0.45);
  if (fx === "blush") return { ...CALM, blush: k };
  if (fx === "face_flush") return { ...CALM, blush: 0.6 * k, flush: 0.75 * k * (0.85 + 0.15 * sin(t * 8.4)) };
  if (fx === "rage_purple") return { ...CALM, flush: 0.3 * k, shade: 0.62 * k, shadeColour: "#4A1A6E" };
  if (fx === "rage_glow") return { ...CALM, shade: 0.6 * k, shadeColour: "#120C10" };
  if (fx === "anger_vein" || fx === "steam_ears") return { ...CALM, flush: 0.28 * k };
  if (fx === "gloom_lines") return { ...CALM, shade: 0.42 * k, shadeColour: "#2C3A55" };
  return CALM;
}
