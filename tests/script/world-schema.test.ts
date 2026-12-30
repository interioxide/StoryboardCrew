import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { load } from "js-yaml";
import { StyleBibleSchema } from "../../src/config/styleBibleTypes.js";
import { JOBS, JOBS_AT, WORLD_ACTIONS, WORLD_VIEWS, THING_KINDS } from "../../remotion/lib/world/actions.js";
import { WorldSchema } from "../../src/script/worldSchema.js";

const EXAMPLE = {
  place: { kind: "river", width: 14, depth: 3, soil: 5 },
  things: [{ id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0.3, 0] }],
  events: [{ scene: "s1", atWord: 0, do: "drop", thing: "log" }],
  stops: [{ scene: "s1", atWord: 0, look: "log", view: "act" }],
};
const ok = (change: (w: any) => void) => { const w = structuredClone(EXAMPLE); change(w); return WorldSchema.safeParse(w).success; };

test("accepts the example, and one without stops", () => {
  expect(ok(() => {})).toBe(true);
  expect(ok(w => { delete w.stops; })).toBe(true);
});
test("a person may set some of their colours", () => {
  expect(ok(w => { w.things.push({ id: "ana", kind: "person", size: [0.6, 1.7, 0.6], at: [0, 0, 0], standing: true, wear: { hat: "#D94B2B" } }); })).toBe(true);
});
test.each(JOBS)("accepts the job %s", job => {
  expect(ok(w => { w.events.push({ scene: "s1", atWord: 0, do: "work", thing: "ana", job, ...(JOBS_AT.has(job) ? { at: [0, 1, 0] } : {}) }); })).toBe(true);
});
test.each<[string, (w: any) => void]>([
  ["unknown action", w => { w.events[0].do = "explode"; }],
  ["unknown kind", w => { w.things[0].kind = "castle"; }],
  ["unknown view", w => { w.stops[0].view = "selfie"; }],
  ["action without its thing", w => { delete w.events[0].thing; }],
  ["cross without an end", w => { w.events[0].do = "cross"; }],
  ["dig without a spot", w => { w.events = [{ scene: "s1", atWord: 0, do: "dig" }]; }],
  ["water that changes nothing", w => { w.events = [{ scene: "s1", atWord: 0, do: "water" }]; }],
  ["clothes on a log", w => { w.things[0].wear = { clothes: "#112233" }; }],
  ["a colour that is not one", w => { w.things[0] = { ...w.things[0], kind: "person", wear: { hat: "red" } }; }],
  ["work without a job", w => { w.events = [{ scene: "s1", atWord: 0, do: "work", thing: "log" }]; }],
  ["unknown job", w => { w.events = [{ scene: "s1", atWord: 0, do: "work", thing: "log", job: "dance" }]; }],
  ["hammering nowhere", w => { w.events = [{ scene: "s1", atWord: 0, do: "work", thing: "log", job: "hammer" }]; }],
  ["carrying while dropping", w => { w.events[0].carry = "log"; }],
  ["misspelt field", w => { w.events[0].second = 2; }],
])("rejects: %s", (_, change) => expect(ok(change)).toBe(false));

const doc = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").split("### Living worlds (`world`)")[1]!;
test("the documented example parses, and every name is documented", () => {
  WorldSchema.parse(JSON.parse(doc.match(/```json\n([\s\S]*?)```/)![1]!).world);
  for (const name of [...THING_KINDS, ...JOBS, ...WORLD_ACTIONS, ...WORLD_VIEWS]) expect(doc, name).toContain(`\`${name}\``);
});
test("a channel without the world block gets the same values as one with it", () => {
  const raw = load(readFileSync("channels/kahit-ano-tl/style_bible.yaml", "utf8")) as Record<string, unknown>;
  const { world: _world, ...without } = raw;
  expect(StyleBibleSchema.parse(without).world).toEqual(StyleBibleSchema.parse(raw).world);
});
