import { expect, test } from "vitest";
import { fillStops } from "../../remotion/lib/world/autoStops.js";
import { aroundSpots, FORM_KINDS, landGround, outOfSight, type Form, type LandPlace } from "../../remotion/lib/world/land.js";
import { cameraPath } from "../../remotion/lib/world/path.js";
import { shaken } from "../../remotion/lib/world/shake.js";
import { worldCues, worldLoops } from "../../remotion/lib/world/sounds.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import { groundAt, onGround } from "../../remotion/lib/world/terrain.js";
import type { PlannedEvent, ThingPlan, WorldPlan } from "../../remotion/lib/world/types.js";
import { runOf, surfaceAt } from "../../remotion/lib/world/waves.js";
import { ev, LENS, stop, world } from "./world-fixture.js";

/** Sea floor at -20 to x -20, a long rise to a beach at about x 20, then ground at 6. */
const COAST: LandPlace = {
  kind: "land", size: [120, 80], base: -20,
  forms: [{ id: "rise", kind: "slope", at: [5, 0], size: [50, 10], height: 26 }],
  layers: [{ material: "sand", thick: 2 }, { material: "rock", thick: 10 }],
  water: [{ id: "sea", kind: "sea", level: 0 }], surfaces: [{ material: "sand" }], around: [],
};
const on = (place: LandPlace, events: PlannedEvent[], things: ThingPlan[] = []): WorldPlan => ({ ...world(events, [], things), place });
const WAVE = ev({ do: "wave", water: "sea", at: [-40, 0, 0], end: [45, 0, 0], height: 9, from: 0, to: 600 });
const crest = (p: WorldPlan, f: number) => { const w = worldAt(p, f).waves[0]!; return w.from[0] + w.crest * w.way[0]; };

test.each(FORM_KINDS)("a %s has no jumps, also where forms overlap", kind => {
  const form: Form = { id: "a", kind, at: [0, 0], size: [20, 16], height: kind === "channel" || kind === "basin" ? -5 : 5, turn: 30 };
  const place = { ...COAST, base: 0, forms: [form, { id: "b", kind: "hill", at: [6, 4], size: [14, 14], height: 3 } as Form] };
  for (let z = -30; z <= 30; z += 5) for (let x = -40; x < 40; x += 0.1) expect(Math.abs(landGround(place, x + 0.1, z) - landGround(place, x, z))).toBeLessThan(kind === "cliff" ? 2 : 0.5);
});
test("a lift stays, and along a break only one side of it moves", () => {
  const p = on(COAST, [ev({ do: "lift", at: [-40, -20, 0], radius: 15, height: 4, broken: 0, from: 0, to: 30 })]);
  const { pits } = worldAt(p, 800), rise = (x: number) => groundAt(COAST, pits, x, 0) - groundAt(COAST, [], x, 0);
  expect(rise(-39)).toBeGreaterThan(3);
  expect(rise(-43)).toBeLessThan(0.3);
  expect(rise(0)).toBeCloseTo(0);
});
test("a wave is faster and lower over deep water", () => {
  const p = on(COAST, [WAVE]), run = runOf(COAST, WAVE);
  expect(run.shore).toBeGreaterThan(0.2);
  const at = (x: number) => { for (let f = 0; f < 600; f++) if (crest(p, f) >= x) return f; return 600; };
  expect(at(-20) - at(-30)).toBeLessThan(at(15) - at(5));
  const tall = (x: number) => surfaceAt(p, worldAt(p, at(x)), crest(p, at(x)), 0);
  expect(tall(-20)).toBeLessThan(2.5);
  expect(tall(17)).toBeGreaterThan(tall(-20) * 2);
});
test("a wave stops where it was sent, then drains away", () => {
  const p = on(COAST, [WAVE]);
  for (let f = 0; f < 900; f += 10) expect(surfaceAt(p, worldAt(p, f), 52, 0)).toBeLessThanOrEqual(groundAt(COAST, [], 52, 0));
  expect(worldAt(p, 601).waves).toEqual([]);
  expect(surfaceAt(p, worldAt(p, 700), 0, 0)).toBeCloseTo(0, 0);
});
test("a wave reaches the shore on the word it is given", () => {
  for (const ashore of [200, 350, 500]) {
    const p = on(COAST, [{ ...WAVE, ashore }]), x = crest(p, ashore);
    expect(Math.abs(groundAt(COAST, [], x, 0))).toBeLessThan(0.8);
  }
});
test("a wave keeps low and out at sea until the word on which it reaches shallow water", () => {
  const early = on(COAST, [{ ...WAVE, ashore: 500 }]), late = on(COAST, [{ ...WAVE, shallows: 400, ashore: 500 }]);
  expect(crest(late, 300)).toBeLessThan(crest(early, 300) - 3);
  const depth = (f: number) => -groundAt(COAST, [], crest(late, f), 0);
  expect(depth(380)).toBeGreaterThan(5);
  expect(depth(420)).toBeLessThan(7);
  expect(Math.abs(depth(500))).toBeLessThan(0.8);
  for (let f = 1; f < 600; f++) expect(crest(late, f)).toBeGreaterThanOrEqual(crest(late, f - 1));
});
test("a trough draws the sea back from the beach first", () => {
  const lowest = (lead: "crest" | "trough") => Math.min(...Array.from({ length: 60 }, (_, i) => surfaceAt(on(COAST, []), worldAt(on(COAST, [{ ...WAVE, lead }]), i * 10), 12, 0)).filter(Number.isFinite));
  const dry = Array.from({ length: 600 }, (_, f) => surfaceAt(on(COAST, []), worldAt(on(COAST, [{ ...WAVE, lead: "trough" }]), f), 16, 0) <= groundAt(COAST, [], 16, 0));
  expect(lowest("trough")).toBeLessThan(lowest("crest") - 0.3);
  expect(dry.some(Boolean)).toBe(true);
});
test("dry land has no water anywhere", () => {
  const p = on({ ...COAST, base: 0, forms: [], water: [] }, []);
  expect(surfaceAt(p, worldAt(p, 0), 0, 0)).toBe(-Infinity);
});
test("a boat floats, and never leans over far", () => {
  const p = on(COAST, [{ ...WAVE, lead: "trough" }], [{ id: "boat", kind: "boat", size: [5, 2.6, 2], at: [14, 0, 0], standing: true }]);
  for (let f = 0; f < 700; f += 5) {
    const s = worldAt(p, f), b = s.things[0]!;
    expect(b.at[1]).toBeGreaterThan(groundAt(COAST, s.pits, b.at[0], b.at[2]) - 0.6);
    for (const lean of b.tilt ?? []) expect(Math.abs(lean)).toBeLessThanOrEqual(0.6);
  }
});
test("what a wave takes along stays behind it, lies on the ground when it has gone, and is left there", () => {
  const house: ThingPlan = { id: "house", kind: "house", size: [5.5, 4.6, 5], at: [27, 5.6, 0], standing: true };
  const p = on(COAST, [WAVE, ev({ do: "collapse", thing: "house", from: 440, to: 470 }), ev({ do: "wash-away", thing: "house", from: 470, to: 580 })], [house]);
  for (const f of [500, 540, 580, 700, 890]) for (const q of worldAt(p, f).things[0]!.pieces!) expect(q.at[0]).toBeLessThan(43);
  const s = worldAt(p, 890), left = s.things[0]!;
  expect(left.scale).toBe(1);
  for (const q of left.pieces!) expect(q.at[1] - groundAt(COAST, s.pits, q.at[0], q.at[2])).toBeLessThan(0.5);
});
test("a shake dies away, stays within the style's limit and is the same drawn in any order", () => {
  const p = on(COAST, [ev({ do: "shake", amount: 1, from: 30, to: 120 })]);
  const off = (f: number) => shaken(p, worldAt(p, f), f), size = (f: number) => Math.hypot(...off(f).ground);
  const later = off(60);
  expect(off(10).ground.every(v => v === 0)).toBe(true);
  expect(size(125)).toBe(0);
  for (let f = 30; f < 120; f++) expect(Math.max(...off(f).ground.map(Math.abs))).toBeLessThanOrEqual(p.style.shake.ground_m);
  expect(off(60)).toEqual(later);
});
test("the camera stays above a passing wave", () => {
  const p = { ...on(COAST, [WAVE]), stops: [stop({ frame: 0, look: "wave", view: "act" }), stop({ frame: 300, look: "sea", view: "result" }), stop({ frame: 600, look: "site", view: "reveal" })] };
  const at = cameraPath(p, LENS);
  for (let f = 0; f < 800; f += 5) { const [x, y, z] = at(f).pos, s = worldAt(p, f); expect(y).toBeGreaterThan(Math.max(surfaceAt(p, s, x, z), groundAt(COAST, s.pits, x, z))); }
});
test("two bodies of water keep their own levels, each inside its own area", () => {
  const p = on({ ...COAST, base: -4, forms: [], water: [
    { id: "low", kind: "lake", level: -2, area: { at: [-30, 0], size: [20, 40] } }, { id: "high", kind: "lake", level: 1, area: { at: [30, 0], size: [20, 40] } }] },
  [ev({ do: "water", water: "low", level: 1, from: 0, to: 30 })]);
  const s = worldAt(p, 60);
  expect(surfaceAt(p, s, -30, 0)).toBeCloseTo(-1);
  expect(surfaceAt(p, s, 30, 0)).toBeCloseTo(1);
  expect(surfaceAt(p, s, 0, 0)).toBe(-Infinity);
});
test("digging goes through the loose layers and stops at the rock", () => {
  const p = on(COAST, [ev({ do: "dig", at: [45, 6, 0], radius: 4, depth: 20, from: 0, to: 30 })]);
  const depth = landGround(COAST, 45, 0) - groundAt(COAST, worldAt(p, 60).pits, 45, 0);
  expect(depth).toBeGreaterThan(1);
  expect(depth).toBeLessThanOrEqual(2.01);
});

test("a video with no written stops still shows the lift, the wave and where it arrives", () => {
  const lift = ev({ do: "lift", at: [-40, -20, 0], radius: 15, height: 4, from: 0, to: 40 }), wave = { ...WAVE, from: 150, to: 600, ashore: 420 };
  const plan = on(COAST, [lift, wave]), { stops, missed } = fillStops(plan);
  expect(missed).toEqual([]);
  expect(stops.map(s => [s.frame, s.look])).toEqual(expect.arrayContaining([[0, "site"], [150, "wave"], [420, "wave"]]));
  expect(stops.at(-1)!.view).toBe("reveal");
  const camera = cameraPath({ ...plan, stops }, LENS);
  for (let f = 0; f < plan.durationFrames; f += 5) { const { pos } = camera(f); expect(pos[1]).toBeGreaterThan(surfaceAt(plan, worldAt(plan, f), pos[0], pos[2])); }
});
test("nothing tall stands between the camera and what it shows", () => {
  const place: LandPlace = { ...COAST, base: 0, forms: [], water: [], surfaces: [{ material: "grass" }], around: [{ kind: "trees", density: 1 }, { kind: "mountains", density: 1 }] };
  const all = aroundSpots(place, []), low = { pos: [0, 2, 30], lookAt: [0, 1, -30] } as const, high = { pos: [0, 90, 30], lookAt: [0, 60, -30] } as const;
  const kept = outOfSight(all, [low]);
  expect(kept.length).toBeLessThan(all.length);
  for (const s of kept) if (s.kind === "trees" && s.at[2] < 30 && s.at[2] > -20) expect(Math.abs(s.at[0])).toBeGreaterThan(1);
  expect(kept.filter(s => s.kind === "mountains")).toEqual(all.filter(s => s.kind === "mountains"));
  expect(outOfSight(all, [high])).toEqual(all);
});
test("the foot of a far mountain meets the ground all round", () => {
  const place: LandPlace = { ...COAST, base: 0, water: [], around: [{ kind: "mountains", density: 1 }], forms: [
    { id: "back", kind: "slope", at: [0, -90], size: [40, 10], height: 26, turn: -90 }, { id: "right", kind: "slope", at: [50, 0], size: [26, 10], height: 13 }] };
  const all = aroundSpots(place);
  expect(all.length).toBeGreaterThan(5);
  for (const { at: [x, y, z], tall } of all) for (let a = 0; a < 6.28; a += 0.2) expect(y).toBeLessThan(landGround(place, x + Math.cos(a) * tall * 1.15, z + Math.sin(a) * tall * 1.15));
});
test("a boulder goes down with the ground that is dug from under it, and the rest stay", () => {
  const place: LandPlace = { ...COAST, base: 0, forms: [], water: [], layers: [{ material: "gravel", thick: 12 }, { material: "rock", thick: 10 }], around: [{ kind: "rocks", density: 1, at: [0, 0], size: [40, 40] }, { kind: "mountains", density: 0.5 }] };
  const all = aroundSpots(place), near = all.find(s => s.kind === "rocks")!;
  const pits = worldAt(on(place, [ev({ do: "scour", at: near.at, radius: 3, depth: 4, from: 0, to: 30 })]), 60).pits, now = onGround(place, pits, all);
  expect(near.at[1] - now[all.indexOf(near)]!.at[1]).toBeCloseTo(4);
  all.forEach((s, i) => { if (s.kind === "mountains" || Math.hypot(s.at[0] - near.at[0], s.at[2] - near.at[2]) > 8) expect(now[i]).toEqual(s); });
  expect(onGround(place, [], all)).toBe(all);
});
test("a wave roars louder as it nears and crashes on the shore; an earthquake rumbles once", () => {
  const beach = () => ({ pos: [22, 10, 6] as [number, number, number] });
  const wave = { ...WAVE, ashore: 420 }, plan = on(COAST, [ev({ do: "shake", from: 0, to: 90 }), ev({ do: "lift", at: [-40, -20, 0], radius: 15, height: 4, from: 10, to: 60 }), wave]);
  const cues = worldCues(plan, beach), named = (n: string) => cues.filter(c => c.name.startsWith(`world-${n}`));
  expect(named("rumble")).toHaveLength(1);
  expect(named("wave-crash")).toHaveLength(1);
  expect(Math.abs(named("wave-crash")[0]!.frame - 420)).toBeLessThan(4);
  const loops = worldLoops(plan, beach), surge = loops.find(l => l.name === "world-surge")!;
  expect(loops.some(l => l.name === "world-sea")).toBe(true);
  const [loudest] = [...surge.levels].sort((a, b) => b[1] - a[1]);
  expect(loudest![0]).toBeGreaterThan(300);
});
test("a dry place far from any sea has neither sound", () => {
  const plan = on({ ...COAST, base: 0, forms: [], water: [] }, []);
  expect(worldLoops(plan, () => ({ pos: [0, 3, 5] }))).toEqual([]);
});
