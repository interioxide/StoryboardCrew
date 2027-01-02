import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { itemOf } from "../../remotion/lib/people/wardrobe/items.js";
import { crewOf, storyYear } from "../../src/people/crew.js";
import { WorldSchema } from "../../src/script/worldSchema.js";

const COLOURS = DEFAULT_STYLE_BIBLE.world.worker.colours;
const who = (id: string, more: object = {}) => ({ id, kind: "person", size: [0.6, 1.7, 0.6], at: [-14, 0, 2], standing: true, ...more });
const at = (people: object[], more: object = {}) => WorldSchema.parse({ place: { kind: "river", width: 14, depth: 3, soil: 5 }, things: people, events: [{ scene: "s1", atWord: 0, do: "rain", amount: 0 }], stops: [], ...more });
const crew = (people: object[], more: object = {}, topic = "How a bridge is built") => [...crewOf(at(people, more), { topic, narration: "They build a bridge." }, COLOURS).values()];
const worn = (p: ReturnType<typeof crew>[number]) => (["headwear", "upperClothing", "lowerClothing", "footwear", "outerwear"] as const).flatMap(k => { const s = p.appearance?.[k]?.style; return s && s !== "none" ? [{ slot: k, name: s }] : []; });

test.each([["ana", "ben", "carlo"], ["a", "b", "c"], ["w1", "w2", "w3"], ["digger", "boss", "helper"]])("three workers with only their heights differ, and are women and men (%s, %s, %s)", (...ids) => {
  const c = crew(ids.map(id => who(id)));
  expect(new Set(c.map(p => p.gender))).toEqual(new Set(["female", "male"]));
  for (const pick of [(p: (typeof c)[number]) => p.build, (p: (typeof c)[number]) => p.appearance!.facialFeatures!.faceShape, (p: (typeof c)[number]) => p.appearance!.hairStyle!.style]) expect(new Set(c.map(pick)).size).toBe(3);
  expect(crew(ids.map(id => who(id)))).toEqual(c);
});
test("what the script says stays, and the rest of the crew balances it", () => {
  const [a, b] = crew([who("a", { gender: "male", age: "elder", build: "slim", appearance: { facialFeatures: { faceShape: "square", facialHair: "full-beard" } } }), who("b")]);
  expect(a).toMatchObject({ gender: "male", age: "elder", build: "slim", appearance: { facialFeatures: { faceShape: "square", facialHair: "full-beard" } } });
  expect(b!.gender).toBe("female");
});
test("today they wear a hard hat and a vest in their own colours", () => {
  const [a] = crew([who("a", { wear: { clothes: "#112233", hat: "#445566" } })]);
  expect(a!.appearance).toMatchObject({ headwear: { style: "hard-hat", color: "#445566" }, outerwear: { style: "safety-vest", color: "#112233" } });
});
test.each([[1890, "year"], [1890, "topic"], [1600, "year"], [1930, "year"]] as const)("in %i, known from the %s, nobody wears what was not made yet", (year, where) => {
  for (const p of crew(["a", "b", "c"].map(id => who(id)), where === "year" ? { year } : {}, where === "topic" ? `The bridge of ${year}` : undefined)) {
    const w = worn(p);
    for (const k of ["upperClothing", "footwear"]) expect(w.some(x => x.slot === k), `${p.id} ${k}`).toBe(true);
    for (const x of w) expect(itemOf(x.slot, x.name)!.from ?? -9999, x.name).toBeLessThanOrEqual(year);
    expect(w.some(x => x.name === "hard-hat")).toBe(year >= 1919);
    expect(w.some(x => x.name === "safety-vest")).toBe(false);
  }
});
test("another trade keeps its own clothes", () => {
  const [a] = crew([who("a", { appearance: { upperClothing: { style: "lab-coat", color: "#FFFFFF" } } })]);
  expect(a!.appearance!.upperClothing!.style).toBe("lab-coat");
  expect(a!.appearance!.headwear?.style).not.toBe("hard-hat");
  expect(a!.appearance!.lowerClothing).toBeDefined();
});
test("the year: as written, else the earliest in the topic, else today", () => {
  expect([storyYear({ year: 1700 }, "From 1850 to 1900"), storyYear({}, "From 1900 back to 1850"), storyYear({}, "Bridges")]).toEqual([1700, 1850, 2020]);
});
test.each(["living-world", "world-worker", "world-tsunami", "world-finish"])("%s: a world from before 3D people still reads", name => {
  expect(WorldSchema.safeParse(JSON.parse(readFileSync(`tests/fixtures/${name}/script.json`, "utf8")).world).success).toBe(true);
});
