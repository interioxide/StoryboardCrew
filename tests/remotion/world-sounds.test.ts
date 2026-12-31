import { expect, test } from "vitest";
import { THING_KINDS } from "../../remotion/lib/world/actions.js";
import { cueVolume, levelAt, LOOPS, SOUNDS, soundFiles, worldCues, worldLoops, type SoundCue } from "../../remotion/lib/world/sounds.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import type { P3, PlannedEvent, ThingPlan, WorldPlan } from "../../remotion/lib/world/types.js";

const THINGS: ThingPlan[] = [
  { id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0, 0] },
  { id: "deck", kind: "deck", size: [18, 0.6, 3], at: [0, 0, 0], standing: true },
  { id: "post", kind: "beam", size: [0.3, 1, 0.3], at: [-12, 0, 4], standing: true },
  { id: "stones", kind: "stones", size: [3, 2, 3], at: [0, -3, 0] },
  { id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-13, 0, 0], standing: true },
  { id: "truck", kind: "truck", size: [7, 3, 2.4], at: [-20, 0, 0], standing: true },
];
const world = (events: Partial<PlannedEvent>[], things = THINGS): WorldPlan => ({
  place: { kind: "river", width: 14, depth: 3, soil: 5 }, things, stops: [], fps: 30, durationFrames: 300, style: DEFAULT_STYLE_BIBLE.world, draft: false,
  events: events.map(e => ({ do: "drop", scene: "a", from: 30, to: 60, ...e })),
});
const near = (): { pos: P3 } => ({ pos: [0, 2, 5] });
const cues = (events: Partial<PlannedEvent>[]) => worldCues(world(events), near);
const kinds = (c: SoundCue[]) => c.map(x => x.name.replace(/^world-|-\d$/g, ""));

test("a blow sounds on contact, each a little different, and as what it strikes", () => {
  const hits = cues([{ do: "work", thing: "ana", job: "hammer", at: [-12, 1, 4], from: 30, to: 30 + 108 }]);
  expect(kinds(hits)).toEqual(["hammer-wood", "hammer-wood", "hammer-wood", "hammer-wood"]);
  expect(new Set(hits.map(h => h.name)).size).toBe(4);
  expect(hits[0]!.frame).toBeGreaterThan(40);
});
test("wood snaps first and splashes when it reaches the river", () => {
  const c = cues([{ do: "drop", thing: "log", from: 0, to: 30 }, { do: "collapse", thing: "log", from: 100, to: 130 }]);
  expect(kinds(c)).toEqual(["land-wood", "snap-wood", "land-wood", "splash"]);
  expect(c.map(x => x.frame)).toEqual([21, 100, 121, 121]);
});
test("steps sound as feet come down, on what is under them", () => {
  const c = cues([{ do: "cross", thing: "ana", over: ["deck"], end: [-4, 0, 0], from: 30, to: 210 }]);
  const names = kinds(c);
  expect(names[0]).toBe("step-soil");
  expect(names.at(-1)).toBe("step-stone");
  expect(c.length).toBeGreaterThan(8);
  c.slice(1).forEach((x, i) => { expect(x.frame).toBeGreaterThan(c[i]!.frame); expect(x.name).not.toBe(c[i]!.name); });
});
test("two of the same at once are one, and what is far away is quieter but not lost", () => {
  const twice = cues([{ do: "crane-in", thing: "deck" }, { do: "crane-in", thing: "deck" }]);
  expect(kinds(twice)).toEqual(["winch", "land-stone"]);
  const p = world([{ thing: "log" }]);
  const [close, far] = [worldCues(p, near)[0]!.volume, worldCues(p, () => ({ pos: [0, 90, 90] }))[0]!.volume];
  expect(far).toBeCloseTo(close * p.style.sound.far_least, 2);
});
test("a sound is not kept going past what makes it, and fades out", () => {
  const [pour] = cues([{ do: "pour", thing: "deck", from: 0, to: 30 }]);
  expect(pour!.seconds).toBeCloseTo(1.3);
  expect(cueVolume(0, 39, 0.5)).toBe(0.5);
  expect(cueVolume(39, 39, 0.5)).toBe(0);
});
test("a worker's own hole is not heard twice", () => {
  const work: Partial<PlannedEvent> = { do: "work", thing: "ana", job: "dig", at: [-12, 0, 0], from: 0, to: 120 };
  expect(cues([work, { do: "dig", at: [-12, 0, 0], radius: 0.8, from: 30, to: 120 }])).toEqual(cues([work]));
  expect(kinds(cues([{ do: "dig", at: [0, -3, 0], from: 0, to: 60 }]))).toContain("shovel");
});
test("rain and engines come and go smoothly, and a flood takes over from the river", () => {
  const p = world([{ do: "rain", amount: 1, from: 60, to: 90 }, { do: "rain", amount: 0, from: 150, to: 180 }, { do: "water", speed: 4, from: 60, to: 90 }, { do: "cross", thing: "truck", end: [20, 0, 0], from: 90, to: 180 }]);
  const loops = new Map(worldLoops(p, near).map(l => [l.name, l]));
  const at = (name: string, f: number) => { const l = loops.get(`world-${name}`)!; return f < l.from || f >= l.to ? 0 : levelAt(l.levels, f); };
  expect([...loops.keys()].sort()).toEqual(["world-engine", "world-flood", "world-rain", "world-river"]);
  expect([at("rain", 30), at("rain", 200)]).toEqual([0, 0]);
  expect(at("rain", 120)).toBeCloseTo(p.style.sound.levels.rain, 2);
  expect(at("river", 200)).toBeLessThan(at("river", 30) / 2);
  expect(at("flood", 200)).toBeGreaterThan(0.3);
  expect(at("engine", 60)).toBe(0);
  expect(at("engine", 135)).toBeGreaterThan(0.2);
  for (const { from, to, levels } of loops.values()) for (let f = from + 1; f < to; f++) expect(Math.abs(levelAt(levels, f) - levelAt(levels, f - 1))).toBeLessThan(0.1);
});
test("every kind of thing can be dropped, broken and built without a missing sound", () => {
  for (const kind of THING_KINDS.filter(k => k !== "person")) {
    const p = world((["drop", "crane-in", "stack", "pour", "bend", "crack", "collapse", "wash-away"] as const).map((d, i) => ({ do: d, thing: "x", from: i * 30, to: i * 30 + 30 })), [{ id: "x", kind, size: [4, 1, 1], at: [0, 0, 0] }]);
    const c = worldCues(p, near);
    expect(new Set(c.map(x => x.frame)).size).toBeGreaterThan(8);
    for (const n of kinds(c)) expect(SOUNDS).toHaveProperty([n]);
  }
  expect(Object.keys(LOOPS)).toEqual(["river", "flood", "rain", "engine", "wheels", "sea", "surge"]);
  expect(soundFiles([{ name: "pop" }, { name: "world-rain" }, { name: "world-rain" }])).toEqual(["world-rain"]);
});
