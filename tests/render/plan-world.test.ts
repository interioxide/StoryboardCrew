import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { buildPlan } from "../../src/render/plan.js";
import { planWorld } from "../../src/render/planWorld.js";
import { WorldSchema } from "../../src/script/worldSchema.js";
import { parseScript } from "../scriptHelpers.js";
import { words } from "./helpers.js";

const raw = () => JSON.parse(readFileSync("tests/fixtures/living-world/script.json", "utf8"));
const plan = (change: (j: any) => void = () => {}) => {
  const j = raw(); change(j);
  const script = parseScript(j);
  const audio = script.scenes.map(s => { const w = words(s.narration); return { id: s.id, audioSeconds: w.length * 0.3, words: w }; });
  return buildPlan(script, DEFAULT_STYLE, audio, null, {}, "Channel", DEFAULT_STYLE_BIBLE);
};
const spec = WorldSchema.parse({
  place: { kind: "river", width: 14, depth: 3, soil: 5 },
  things: [{ id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0, 0] }],
  events: [{ scene: "b", atWord: 2, do: "drop", thing: "log" }, { scene: "b", atWord: 99, do: "remove", thing: "log", seconds: 2 }],
});
const scenes = (w: { startMs: number }[]) => [{ id: "a", startFrame: 0, durationFrames: 50, words: [] }, { id: "b", startFrame: 50, durationFrames: 40, words: w }];

test("events start on their word, counted from the start of the video", () => {
  const p = planWorld(spec, scenes([0, 300, 600].map(startMs => ({ startMs }))), DEFAULT_STYLE_BIBLE.world, 30);
  expect(p.events[0]).toMatchObject({ from: 68, to: 68 + 27 });
  expect(p.events[1]).toMatchObject({ from: 68, to: 128 }); // past the last word, and running on past its scene
  expect(p.durationFrames).toBe(90);
});
test("a scene with no word timings starts its events at once", () => {
  expect(planWorld(spec, scenes([]), DEFAULT_STYLE_BIBLE.world, 30).events.map(e => e.from)).toEqual([50, 50]);
});
test("a camera watches someone at work from close by", () => {
  const p = planWorld(WorldSchema.parse({ ...spec, things: [{ id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-12, 0, 0], standing: true }], events: [{ scene: "a", atWord: 0, do: "work", thing: "ana", job: "hammer", at: [-11.3, 1, 0], seconds: 2.2 }] }), scenes([]), DEFAULT_STYLE_BIBLE.world, 30);
  expect(p.stops.filter(s => s.look === "ana").map(s => s.view)).toEqual(["act"]);
});
test("a world video has no transitions, cut sounds or follow badge", () => {
  const p = plan();
  expect(p.world?.draft).toBe(false);
  expect(p.scenes.some(s => s.transition)).toBe(false);
  expect(p.followBadge).toBeUndefined();
  expect(p.sfx.some(c => c.name === "pop")).toBe(false);
  expect(plan(j => { delete j.world; }).world).toBeUndefined();
});
test("sounds sit on what lands and breaks, and a quiet scene stays quiet", () => {
  const p = plan();
  const [log] = p.world!.events;
  const landing = Math.round(log!.from + (log!.to - log!.from) * 0.7) - DEFAULT_STYLE_BIBLE.audio.sfx_sync_lead_frames;
  expect(p.sfx).toContainEqual(expect.objectContaining({ name: "world-land-wood-1", frame: landing }));
  expect(p.loops!.map(l => l.name)).toContain("world-river");
  expect(plan(j => { delete j.world; }).loops).toBeUndefined();
  const s1 = p.scenes[0]!.durationFrames;
  expect(plan(j => { j.scenes[0].sfx = false; }).sfx.filter(c => c.frame < s1 - 10)).toEqual([]);
});

test("captions carry the meaning of marked words, and only in a world video", () => {
  const s2 = plan().scenes.find(s => s.id === "s2")!;
  const at = s2.words.findIndex(w => w.text.includes("nabali"));
  expect(s2.wordMeanings).toEqual({ [at]: "danger" });
  expect(plan().scenes.find(s => s.id === "s3")!.wordMeanings).toEqual({ 4: "key", 5: "key" });
  const ordinary = plan(j => { delete j.world; });
  expect(ordinary.scenes.every(s => s.wordMeanings === undefined)).toBe(true);
});
