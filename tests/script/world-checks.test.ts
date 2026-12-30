import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { chosenStops, worldErrors, worldWarnings } from "../../src/script/worldChecks.js";
import { parseScript } from "../scriptHelpers.js";

const scene = (id: string, narration: string) => ({ id, role: id === "s1" ? "hook" : "body", narration, template: "did-you-know", pose: "talking", onScreenText: [], templateProps: { text: "x" } });
const base = () => ({
  ...JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8")), format: "short-9x16", ending: "payoff",
  scenes: [scene("s1", "one two three four"), scene("s2", "five six seven eight")],
  world: {
    place: { kind: "river", width: 14, depth: 3, soil: 5 },
    things: [
      { id: "log", kind: "log", size: [18, 0.6, 0.6], at: [0, 0, 0] },
      { id: "truck", kind: "truck", size: [6, 3, 2.4], at: [-16, 0, 0], standing: true },
    ] as any[],
    events: [
      { scene: "s1", atWord: 0, do: "drop", thing: "log" },
      { scene: "s2", atWord: 0, do: "cross", thing: "truck", over: "log", end: [16, 0, 0], seconds: 1 },
    ] as any[],
    stops: [] as any[],
  },
}) as any;
const check = (change: (j: any) => void = () => {}) => { const j = base(); change(j); return worldErrors(parseScript(j), DEFAULT_STYLE_BIBLE).join("\n"); };
const warn = (change: (j: any) => void = () => {}) => { const j = base(); change(j); return worldWarnings(parseScript(j), DEFAULT_STYLE_BIBLE).join("\n"); };

test("a sound world has no errors or warnings", () => { expect(check()).toBe(""); expect(warn()).toBe(""); });

test.each<[string, (j: any) => void, RegExp]>([
  ["unknown thing", j => { j.world.events[0].thing = "lgo"; }, /no "lgo"; known things: log, truck/],
  ["unknown scene", j => { j.world.events[0].scene = "s9"; }, /no scene "s9"; scenes: s1, s2/],
  ["word past the end", j => { j.world.events[0].atWord = 9; }, /scene s1 has 4 words/],
  ["two things with one id", j => { j.world.things.push({ ...j.world.things[0] }); }, /two things are called "log"/],
  ["a thing named like a place", j => { j.world.things[0].id = "bed"; }, /"bed" is the name of a place/],
  ["crossing what has not arrived", j => { j.world.events.shift(); }, /"truck" crosses "log", which has not arrived yet/],
  ["wrong order on one word", j => { j.world.events = [{ ...j.world.events[1], scene: "s1" }, j.world.events[0]]; }, /has not arrived yet/],
  ["used after it is removed", j => { j.world.events.splice(1, 0, { scene: "s1", atWord: 2, do: "remove", thing: "log" }); }, /"log", which is gone by then/],
  ["crossing what is broken", j => { j.world.events.splice(1, 0, { scene: "s1", atWord: 2, do: "collapse", thing: "log" }); }, /"log", which is broken by then/],
  ["arriving twice", j => { j.world.events.push({ scene: "s2", atWord: 2, do: "drop", thing: "log" }); }, /"log" is already there/],
  ["pumping something that is no box", j => { j.world.events.push({ scene: "s2", atWord: 2, do: "pump-out", thing: "log" }); }, /only a wall-box/],
  ["stop looking at nothing", j => { j.world.stops = [{ scene: "s1", atWord: 0, look: "moon", view: "act" }]; }, /cannot look at "moon"/],
  ["too many cuts", j => { j.world.stops = [0, 1, 2].map(atWord => ({ scene: "s1", atWord, look: "log", view: "act", cut: true })); }, /3 stops are cuts; at most 2/],
  ["scene3d too", j => { j.scenes[1].scene3d = { lighting: "day", camera: "dolly-in", props: [], setPieces: [], ground: { kind: "grass" } }; }, /scene s2: remove `scene3d`/],
  ["transition too", j => { j.scenes[1].transition = "dissolve"; }, /scene s2: remove `transition`/],
  ["outro scene", j => { j.scenes[1].role = "outro"; }, /has no outro scene/],
  ["16:9", j => { j.format = "landscape-16x9"; }, /9:16 videos only/],
  ["full overlays", j => { j.overlays = "full"; }, /shows only captions/],
  ["no payoff ending", j => { delete j.ending; }, /"ending": "payoff"/],
  ["geoMap too", j => { j.scenes[1].geoMap = { to: { lat: 14, lon: 121, zoom: 6 } }; }, /scene s2: remove `geoMap`/],
  ["one shot over two scenes", j => { j.scenes[1].continuesShot = true; }, /scene s2: remove `continuesShot`/],
  ["stops too close", j => { j.world.stops = [0, 1].map(atWord => ({ scene: "s1", atWord, look: "log", view: "act" })); }, /world stops 1 and 2 are 0\.4 s apart; the camera needs at least 0\.8 s/],
  ["two stops on one word", j => { j.world.stops = [1, 1].map(atWord => ({ scene: "s1", atWord, look: "log", view: "act" })); }, /0\.0 s apart/],
  ["used while still arriving", j => { j.world.events[1] = { ...j.world.events[1], scene: "s1", atWord: 1 }; }, /"log" is still arriving/],
  ["deck gone under a rider", j => { j.world.events[1].end = [0, 0, 0]; j.world.events.push({ scene: "s2", atWord: 3, do: "remove", thing: "log" }); }, /"truck" is still on it/],
  ["bending a truck", j => { j.world.events.push({ scene: "s2", atWord: 1, do: "bend", thing: "truck" }); }, /a truck cannot bend/],
  ["filling no hole", j => { j.world.events.push({ scene: "s2", atWord: 1, do: "fill", at: [0, 0, 0] }); }, /no hole there to fill/],
  ["camera through a thing", j => { j.world.things.push({ id: "wall", kind: "pier", size: [60, 60, 40], at: [0, -9, 25], standing: true }); }, /passes through "wall"/],
])("error: %s", (_, change, message) => expect(check(change)).toMatch(message));

test("warns about a scene without a change, a long still stretch and a thing never seen", () => {
  expect(warn(j => { j.world.events.pop(); })).toMatch(/scene s2: nothing in the world changes/);
  expect(warn(j => { j.scenes[1].narration = "word ".repeat(16).trim(); })).toMatch(/nothing changes for \d\.\d s/);
  expect(warn(j => { j.world.things.push({ id: "bench", kind: "bench", size: [2, 0.5, 0.6], at: [9, 0, 4] }); })).toMatch(/"bench" never arrives/);
});
test("lists the camera stops it chose, with reasons", () => {
  const lines = chosenStops(parseScript(base()), DEFAULT_STYLE_BIBLE);
  expect(lines[0]).toMatch(/^world camera: 0\.0 s, scene s1, act of log \(it arrives\)$/);
});
test("a script without a world is left alone", () => {
  expect(check(j => { delete j.world; j.format = "landscape-16x9"; })).toBe("");
});
