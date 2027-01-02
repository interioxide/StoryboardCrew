/** How people carry what they hold: which hands it takes, and where those hands are. Pure. */
import type { ActorAction, CharacterSpec } from "../../../src/script/scriptJson.ts";
import type { PropKind, PropUse } from "./actions/core.ts";
import { bendsOf, graspOf } from "./grasp.ts";
import { settle, type Rig } from "./rig.ts";
import { arm, HANDS, holding, on, PHONE, type Arm, type HandShape, type Mark, type P3, type Spot, type Stance } from "./stance.ts";

type Look = NonNullable<CharacterSpec["appearance"]>;
export type Weapon = Exclude<NonNullable<Look["weaponOrProp"]>["style"], "none">;
export type Offhand = Exclude<NonNullable<Look["offhand"]>["style"], "none">;
/** Things that only the older `prop` field knows. */
export type OldProp = "money" | "chip" | "chart" | "megaphone" | "magnifying-glass" | "sign" | "bandage";
/** Things that only people in a crowd carry, told by the crowd's `gear` and `props`. */
export type CrowdProp = "flag" | "umbrella" | "rifle" | "sword" | "scutum";
export type HeldName = Weapon | Offhand | OldProp | CrowdProp;
export type Way =
  /** In one fist: pointing forward and down, hanging from the hand, upright on the ground, or shaken in the air. */
  | "low" | "hang" | "upright" | "shake" | "roll"
  /** On one open hand to be read, or as a screen is held. */
  | "read" | "screen" | "pen"
  /** A fist behind its middle, on the forearm, or at the hip with a hand on it. */
  | "shield" | "strap" | "hip"
  /** Both hands. */
  | "port" | "tray" | "strum" | "fiddle" | "flute" | "trumpet" | "drum";
export const WAY: Record<HeldName, Way> = {
  katana: "low", rapier: "low", kampilan: "low", kris: "low", dagger: "low", baton: "low", bolo: "low", sickle: "low", hammer: "low", wrench: "low", gavel: "low", "laser-tool": "low", "cola-bottle": "shake", scepter: "upright",
  pike: "upright", spear: "upright", staff: "upright", halberd: "upright", crozier: "upright", bow: "upright", matchlock: "port", musket: "port",
  scroll: "roll", book: "read", document: "read", clipboard: "read", tablet: "read", "hologram-pad": "read", astrolabe: "hang", smartphone: "screen", quill: "pen", lantern: "hang", briefcase: "hang", laptop: "tray",
  violin: "fiddle", lute: "strum", guitar: "strum", flute: "flute", trumpet: "trumpet", drum: "drum", tambourine: "shake",
  "round-shield": "shield", kalasag: "shield", "kite-shield": "strap", buckler: "shield", "holo-shield": "shield", torch: "shake", scabbard: "hip",
  money: "read", chip: "pen", chart: "read", megaphone: "shake", "magnifying-glass": "shake", sign: "upright", bandage: "pen",
  flag: "upright", umbrella: "shake", rifle: "port", sword: "low", scutum: "shield",
};
export const BOTH = new Set<Way>(["port", "tray", "strum", "fiddle", "flute", "trumpet", "drum"]);
/** Half as thick as each thing is where the hand goes round it, in metres. */
const ROUND: Partial<Record<HeldName, number>> = { rapier: 0.0125, kris: 0.0135, dagger: 0.0125, bolo: 0.0135, sickle: 0.0135, baton: 0.0155, hammer: 0.013, wrench: 0.01, gavel: 0.0095, "laser-tool": 0.0155, "cola-bottle": 0.0285, scepter: 0.011, pike: 0.0165, spear: 0.0145, staff: 0.0155, halberd: 0.0165, crozier: 0.0145, bow: 0.016, sign: 0.012, astrolabe: 0.004, lantern: 0.005, briefcase: 0.009, scroll: 0.0135, torch: 0.0155, tambourine: 0.0225, flag: 0.0155, umbrella: 0.0125, sword: 0.0135, megaphone: 0.0155, "magnifying-glass": 0.0105 };
export const roundOf = (n: HeldName): number => ROUND[n] ?? 0.0135;
/** The same for what an action brings, where a hand closes round it. */
export const FISTS: Partial<Record<PropKind, number>> = { tool: 0.0125, hammer: 0.0145, gavel: 0.0105, mic: 0.0135, flask: 0.0165, beaker: 0.0355, fan: 0.007, sword: 0.0135, bow: 0.0155, pole: 0.016, "bell-rope": 0.011, rope: 0.012, oar: 0.016, shovel: 0.016, sign: 0.014, seedlings: 0.017, cup: 0.0065, glass: 0.0055 };

const { sin, cos, max, PI } = Math, TAU = PI * 2;
const plus = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, square = (a: P3, to: P3): P3 => unit(plus(a, to, -dot(a, to)));
/**
 * Where a thing for two hands is on the body: its middle from a mark, and its own axes, for a right-handed person (forward, up, to the
 * right). The thing is put there and the hands go to it, so they are where it is played or held. `handed` names the axis that is turned
 * round for a left-handed person.
 */
export type Place = { on: Mark; at: P3; x: P3; y: P3; z: P3; handed: "x" | "z" };
const place = (on: Mark, at: P3, axes: { x?: P3; y?: P3; z?: P3 }): Place => {
  if (axes.y && axes.z) { const y = unit(axes.y), z = square(axes.z, y); return { on, at, x: cross(y, z), y, z, handed: "x" }; }
  const x = unit(axes.x!), y = square(axes.y!, x); return { on, at, x, y, z: cross(x, y), handed: "z" };
};
export const PLACES: Partial<Record<Way, Place>> = {
  strum: place("belly", [0.1, -0.09, 0.25], { y: [0.07, 0.34, -0.93], z: [1, 0.14, 0] }),
  fiddle: place("chin", [-0.045, -0.062, -0.05], { y: [0.72, 0.03, -0.68], z: [0.05, 1, 0.3] }),
  flute: place("mouth", [0.018 + 0.24 * 0.1, -0.012 - 0.24 * 0.13, 0.24 * 0.985], { x: [0.42, 0.9, 0], y: [0.1, -0.13, 0.985] }),
  trumpet: place("mouth", [0.004, -0.022, 0], { x: [1, -0.07, 0], y: [0, 1, 0] }),
  drum: place("belly", [0.235, -0.07, 0], { x: [1, -0.1, 0], y: [0.1, 1, 0] }),
  port: place("belly", [0.16, 0.0, 0.17], { x: [0.12, 0.72, -0.68], y: [0.1, 0.68, 0.72] }),
};
/** A point, or with `way` a direction, of a placed thing, on the body of a right-handed person. */
const world = (p: Place, v: P3, way = false): P3 => plus(plus(plus(way ? [0, 0, 0] : p.at, p.x, v[0]), p.y, v[1]), p.z, v[2]);
/** Marks that are a little to the side of the middle. */
const ASIDE: Partial<Record<Mark, number>> = { belly: 0.02, chest: 0.02 };
type Touch = Partial<Omit<Arm, "to" | "spot"> & Pick<Spot, "grip" | "hold" | "tip">>;
/** A hand on a placed thing: at `at`, its thumb's side towards `thumb` and its palm facing `palm`, all told on the thing. `main` is the right hand of a right-handed person. */
function hand(p: Place, main: boolean, at: P3, thumb: P3, palm: P3, more: Touch): Arm {
  const u = unit(world(p, thumb, true)), n = square(world(p, palm, true), u), f = main ? cross(n, u) : cross(u, n), side = main ? 1 : -1, out = (v: P3): P3 => [v[0], v[1], v[2] * side], w = world(p, at);
  return on(p.on, out(f), out(n), { off: [w[0], w[1], w[2] * side - (ASIDE[p.on] ?? 0)], ...more });
}
const grips = (to: P3, fingers: P3, palm: P3, more: Partial<Arm> = {}): Arm => arm(to, { elbow: [-0.7, -0.7, 0.5], fingers, palm, aim: 1, shape: HANDS.grip, ...more });
/** How a drumstick moves: where the hand and the tip are on the drum, for one side, and how far up. */
const STICK = 0.3;
const drumming = (t: number, side: number) => { const up = max(0, cos((t * 1.8 + (side > 0 ? 0 : 0.5)) * TAU)) ** 1.5, grip: P3 = [-0.15, 0.1 + 0.05 * up, 0.215 * side], tip: P3 = [0, 0.012 + 0.17 * up, 0.035 * side], way = unit(plus(tip, grip, -1)); return { grip: plus(tip, way, -STICK), way }; };
/** Where the bow of a violin crosses the strings, and how much of it is between there and the hand. */
const BOWED: P3 = [0, 0.135, 0.034], drawn = (t: number) => 0.33 + 0.2 * sin(t * 0.65 * TAU);

/** The arm that holds it, and for two-handed things the one that helps. `t` is the time in seconds. */
export function armsFor(h: Pick<Held, "way" | "name">, t: number): { hand: Arm; other?: Arm } {
  const beat = (hz: number, shift = 0) => sin((t * hz + shift) * TAU), up = (hz: number, shift = 0) => max(0, beat(hz, shift)), round = roundOf(h.name), p = PLACES[h.way]!;
  switch (h.way) {
    // Forward, down and a little outwards, clear of a skirt or armour.
    case "low": return { hand: grips([0.2, -0.925, 0.2], [-0.32, -0.94, 0.05], [0.42, 0, -0.9], { elbow: [-1, -0.25, 0.4], round }) };
    case "hang": return { hand: grips([0.04, -0.98, 0.17], [0, -1, 0], [0, 0, -1], { elbow: [-1, -0.2, 0.4], round }) };
    case "upright": return { hand: grips([0.44, -0.46, 0.26], [0.95, 0, -0.3], [-0.3, 0, -0.95], { round }) };
    case "shake": return { hand: grips([0.5, -0.3, 0.2], [0.95, 0.16, -0.25], [-0.25, 0, -0.97], { round }) };
    case "roll": return { hand: grips([0.5, -0.5, -0.02], [0.96, 0.25, -0.1], [-0.25, 0.95, -0.05], { round }) };
    case "read": return { hand: grips([0.5, -0.48, -0.08], [0.78, 0.2, -0.55], [-0.42, 0.9, 0], { shape: [0.25, 0.08, 0.08, 0.08, 0.1, 0.1] }) };
    // Its back on the fingers, which come round the far edge; the thumb is on the near one.
    case "screen": return { hand: grips([0.52, -0.3, 0.02], [0.25, 0.12, -0.96], [-0.86, 0.48, -0.16], { bends: PHONE.bends }) };
    case "pen": return { hand: grips([0.46, -0.5, 0.04], [0.75, -0.3, -0.55], [-0.15, -0.75, -0.6], { shape: [0.5, 0.5, 0.58, 0.7, 0.75, 0] }) };
    case "shield": return { hand: grips([0.46, -0.46, 0.1], [1, 0.04, 0.1], [0.1, 0, -1], { elbow: [-0.5, -0.9, 0.5], round: 0.014 }) };
    case "strap": return { hand: grips([0.44, -0.4, -0.06], [0.42, 0.3, -0.85], [-0.85, 0, -0.45], { elbow: [-0.2, -0.9, 0.7], round: 0.011 }) };
    case "hip": return { hand: on("waist", [0.75, -0.6, -0.2], [0, -0.1, -1], { off: [0.05, -0.06, 0.085], with: 0.5, elbow: [-0.9, 0.1, 0.8], shape: [0.35, 0.45, 0.5, 0.55, 0.6, 0] }) };
    // Over the small of the stock behind the lock, the first finger along it; the other hand under the wood.
    case "port": return { hand: hand(p, true, [-0.05, 0.003, 0], [1, 0, 0], [0, -0.7, -0.7], { grip: 0.02, round: 0.021, lift: [1, 0, 0, 0], elbow: [-0.7, -0.4, 0.8] }), other: hand(p, false, [0.36, 0.007, 0], [1, 0, 0], [0, 0.85, -0.5], { grip: 0.018, round: 0.0195, elbow: [-0.1, -0.9, 0.7] }) };
    case "tray": { const a = (): Arm => grips([0.52, -0.56, -0.04], [0.95, 0.05, -0.3], [0, 1, -0.1], { shape: [0.3, 0.1, 0.1, 0.1, 0.12, 0.1] }); return { hand: a(), other: a() }; }
    // Fingertips over the strings beside the sound hole; the other hand round the neck from below, its fingers on the strings.
    case "strum": { const lute = h.name === "lute", top = lute ? 0.006 : 0.052, at = lute ? 0.55 : 0.66; return { hand: hand(p, true, [0.005 + 0.036 * beat(1.9), lute ? 0.2 : 0.225, top + 0.01], [-0.6, 0.8, 0], [0, 0.1, -1], { tip: 1, shape: [0.5, 0.3, 0.33, 0.38, 0.45, 0.1], elbow: [-0.35, 0.05, 1] }), other: hand(p, false, [0, at, top - 0.004], [0, 1, 0], [-0.9, 0, -0.42], { grip: 0.0185, round: 0.019, lift: [0.5 * up(0.45), 0.4 * up(0.45, 0.5), 0.5 * up(0.3, 0.2), 0.6], elbow: [-0.1, -1, 0.5] }) }; }
    // The bow lies across the fingers of a hand that hangs over it.
    case "fiddle": return { hand: hand(p, true, plus(BOWED, [drawn(t), 0, 0.011]), [-1, 0, 0], [0, 0.25, -1], { hold: [0.137, 0.021], shape: [0.42, 0.26, 0.3, 0.33, 0.3, 0.15], elbow: [-0.2, -0.35, 1] }), other: hand(p, false, [0, 0.425, 0.012], [0, 1, 0], [-1, 0, 0.1], { grip: 0.014, round: 0.016, lift: [0.2, 0.7 * up(1.3), 0.7 * up(0.9, 0.5), 0.7], elbow: [0.2, -1, -0.1] }) };
    // The near hand comes round it from the far side, the other one from the player's side.
    case "flute": return { hand: hand(p, true, [0, 0.14, 0], [0, -1, 0], [-0.1, 0, 1], { grip: 0.0095, round: 0.0125, lift: [0.6 * up(1.7), 0.6 * up(1.1, 0.3), 0.6 * up(1.4, 0.6), 0.3], elbow: [-0.2, -0.9, 0.6] }), other: hand(p, false, [0, -0.04, 0], [0, -1, 0], [-0.1, 0, -1], { grip: 0.0095, round: 0.0125, lift: [0.6 * up(1.2, 0.2), 0.6 * up(1.6, 0.7), 0.5 * up(0.9), 0.3], elbow: [0.3, -1, 0.3] }) };
    // One hand round the valves; three fingers of the other on top of them.
    case "trumpet": return { hand: hand(p, true, [0.213, 0.05 - 0.007 * up(2.1), 0], [-1, 0, 0], [0, -0.7, -0.7], { tip: 2, shape: [0.35, 0.46 + 0.05 * up(1.6, 0.4), 0.46, 0.46 + 0.05 * up(1.3, 0.1), 0.5, 0], elbow: [-0.2, -0.8, 0.8] }), other: hand(p, false, [0.213, -0.018, 0], [0, 1, 0], [-0.1, 0, 1], { grip: 0.014, round: 0.024, elbow: [-0.1, -0.9, 0.6] }) };
    case "drum": { const a = (main: boolean) => { const d = drumming(t, main ? 1 : -1); return hand(p, main, d.grip, d.way, [0, -1, main ? -0.25 : 0.25], { grip: 0.0068, round: 0.0068, elbow: [-0.7, -0.3, 0.9] }); }; return { hand: a(true), other: a(false) }; }
  }
}
/** The bow of a violin from its frog to its tip, and the sticks of a drum, told on the thing they play. */
export const violinBow = (t: number): { at: P3; way: P3; hair: P3 } => ({ at: plus(BOWED, [drawn(t), 0, 0.011]), way: [-1, 0, 0], hair: [0, 0, -1] });
export const drumstick = (t: number, main: boolean): { at: P3; way: P3 } => { const d = drumming(t, main ? 1 : -1); return { at: d.grip, way: d.way }; };

/** Actions that leave the arms free for whatever someone holds. */
const CALM = new Set<ActorAction>(["standing", "holding", "hold_prop", "nod", "head_shake", "lean", "sigh", "big_laugh", "double_take", "running", "sneak", "march", "limp", "ride_mount", "sit_idle", "seated_slumped", "seated_perch", "seated_lounge", "sit_shocked", "sit_laugh", "interact"] as ActorAction[]);
const GONE = new Set<ActorAction>(["crawl", "swim_stroke", "climb_ladder", "falling", "collapse", "faceplant", "trip_fall", "dive_cover", "faint", "tumble", "carried", "push_cart", "pulling", "row", "ride_moto", "steer_wheel", "lying", "sleeping", "dance", "clap", "pray", "celebrating", "surrender", "hide_under", "sit_sleep", "sleep_desk", "facepalm", "cover_ears", "cover_eyes", "handcuffed"] as ActorAction[]);
/** Props of an action that someone's own thing takes the place of. */
const SAME: Partial<Record<PropKind, readonly HeldName[]>> = {
  sword: ["sword", "katana", "rapier", "kampilan", "kris", "dagger", "baton", "bolo", "sickle", "staff", "spear", "halberd", "pike"], gun: ["musket", "matchlock", "rifle"], shield: ["scutum", "round-shield", "kalasag", "kite-shield", "buckler", "holo-shield"], bow: ["bow"], hammer: ["hammer"], gavel: ["gavel"], tool: ["hammer", "wrench"],
};
export const ownFor = (kind: PropKind, held: readonly HeldName[]): HeldName | undefined => SAME[kind]?.map(n => (held.includes(n) ? n : undefined)).find(Boolean);

export type Held = { name: HeldName; way: Way; hand: 0 | 1; color?: string | undefined; accent?: string | undefined; scale: number };
const OLD: Partial<Record<CharacterSpec["prop"], HeldName>> = { briefcase: "briefcase", document: "document", gavel: "gavel", crozier: "crozier", scroll: "scroll", scepter: "scepter", money: "money", chip: "chip", chart: "chart", megaphone: "megaphone", "magnifying-glass": "magnifying-glass", sign: "sign", bandage: "bandage" };
/** Everything someone has in their hands by the script, the main thing first. */
export function heldBy(spec: CharacterSpec): Held[] {
  const a = spec.appearance, hand: 0 | 1 = a?.weaponHand === "left" ? 1 : 0, out: Held[] = [], main = a?.weaponOrProp && a.weaponOrProp.style !== "none" ? a.weaponOrProp : undefined, old = OLD[spec.prop ?? "none"];
  // The hand that shoots is for the string, so the other one carries the bow.
  const away = main?.style === "bow" && (a?.offhand?.style ?? "none") === "none";
  if (main) out.push({ name: main.style as Weapon, way: WAY[main.style as Weapon], hand: away ? (hand ? 0 : 1) : hand, color: main.color, accent: main.accentColor, scale: main.scale ?? 1 });
  else if (old) out.push({ name: old, way: WAY[old], hand, scale: 1 });
  const off = a?.offhand && a.offhand.style !== "none" ? a.offhand : undefined;
  if (off && !(out[0] && BOTH.has(out[0].way))) out.push({ name: off.style as Offhand, way: WAY[off.style as Offhand], hand: hand ? 0 : 1, color: off.color, accent: off.trimColor, scale: 1 });
  return out;
}
/** How much of each thing is there during an action (0 or 1), and how much its own way of holding moves the arm. */
export function heldIn(h: Held, action: ActorAction, left: boolean, uses: readonly PropUse[], family: string): { there: number; own: number } {
  if (family === "resting" || GONE.has(action)) return { there: h.way === "hip" ? 1 : 0, own: 0 };
  const acting = left ? 1 : 0, taken = uses.some(u => u.by === "both" || ownFor(u.kind, [h.name]) !== undefined || (BOTH.has(h.way) && typeof u.by !== "object") || (u.by === "hand" && acting === h.hand) || (u.by === "other" && acting !== h.hand));
  if (taken) return { there: h.way === "hip" ? 1 : 0, own: 0 };
  if (CALM.has(action)) return { there: 1, own: 1 };
  // Both hands stay on what needs both; anything else goes along in the fist.
  if (BOTH.has(h.way)) return family === "gesture" || family === "standing" ? { there: 1, own: 1 } : { there: 0, own: 0 };
  if (h.way === "shield" || h.way === "strap" || h.way === "hip") return { there: 1, own: family === "fighting" ? 0 : 1 };
  return family === "gesture" || family === "standing" || family === "fighting" ? { there: 1, own: family === "fighting" || acting === h.hand ? 0 : 1 } : { there: 0, own: 0 };
}
/** What a fist stays closed round while the arm does something else. */
export const closedRound = (h: Held): number | undefined => (["low", "hang", "upright", "shake", "roll", "shield"].includes(h.way) ? (h.way === "shield" ? 0.014 : roundOf(h.name)) : undefined);
/** The fingers on a handle of this radius, whatever the arm does. */
export const closing = (r: Rig, a: Arm, i: 0 | 1, radius: number, w: number): Arm => { const from = a.bends ?? bendsOf(a.shape), to = graspOf(r, i, radius); return { ...a, bends: from.map((v, n) => v + (to[n]! - v) * w) }; };
/** Weapons on a pole are thrust, not swung. */
export const POLES: ReadonlySet<HeldName> = new Set<HeldName>(["spear", "pike", "halberd", "staff"]);
/** One hand at the hip and the other ahead of it, both on the shaft; `two` is false when the other one has a shield. In time with a sword swing. */
function thrust(r: Rig, s: Stance, name: HeldName, acting: 0 | 1, e: number, two: boolean): Stance {
  const t = e % 1.6, ease = (k: number) => { const c = max(0, Math.min(1, k)); return c * c * (3 - 2 * c); }, k = ease((t - 0.4) / 0.18) * (1 - ease((t - 1) / 0.6)), side = acting ? -1 : 1, radius = roundOf(name);
  const near: P3 = [0.02 + 0.3 * k, 1.0 + 0.08 * k, 0.19], far: P3 = [near[0] + 0.42, near[1] + 0.07, 0.06], way = plus(far, near, -1);
  const a = holding("root", near, radius, way, [0.3, -1, 0], { elbow: [-1, -0.1, 0.6] }), b = two ? holding("root", [far[0], far[1], -far[2]], radius, [way[0], way[1], -way[2]], [0, -0.25, -1], { elbow: [-0.2, -1, 0.5] }) : s.arms[acting ? 0 : 1];
  return settle(r, { ...s, chest: [side * (-0.45 + 0.2 * k), 0.08 + 0.14 * k, 0], head: [0, 0.05, 0], arms: acting ? [b, a] : [a, b] });
}
/** Hands that close on what an action brings, or on someone's own thing in its place. */
export function closedOn(r: Rig, s: Stance, uses: readonly PropUse[], left: boolean, e: number, there = 1, names: readonly HeldName[] = []): Stance {
  const arms = [s.arms[0], s.arms[1]] as [Arm, Arm], acting: 0 | 1 = left ? 1 : 0;
  for (const u of uses) {
    // A shield on straps is worn on a forearm that lies across the body.
    if (u.kind === "shield" && names.some(n => WAY[n] === "strap")) { const i = u.by === "other" ? 1 - acting : acting, { round = 0.011, ...worn } = armsFor({ name: "kite-shield", way: "strap" }, 0).hand; arms[i] = closing(r, { ...worn, to: [0.5, -0.3, -0.06] }, i as 0 | 1, round, 1); continue; }
    const long = u.kind === "sword" ? ownFor(u.kind, names) : undefined;
    if (long && POLES.has(long)) { const t = thrust(r, s, long, acting, e, !names.some(n => WAY[n] === "shield" || WAY[n] === "strap")); s = { ...s, ...t }; arms[0] = t.arms[0]; arms[1] = t.arms[1]; continue; }
    if (FISTS[u.kind] === undefined || typeof u.by === "object" || (u.when && !u.when(e))) continue;
    const own = u.kind === "bow" ? undefined : ownFor(u.kind, names);
    for (const i of u.by === "both" ? [0, 1] as const : [(u.by === "hand" ? acting : 1 - acting) as 0 | 1]) arms[i] = closing(r, arms[i], i, own ? roundOf(own) : FISTS[u.kind]!, max(0, Math.min(1, there)));
  }
  return { ...s, arms };
}
export type Carrying = { item: Held; there: number; calm: boolean };
export type Arms = Stance["arms"];
