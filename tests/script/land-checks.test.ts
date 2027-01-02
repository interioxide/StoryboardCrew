import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import { worldErrors, worldWarnings } from "../../src/script/worldChecks.js";
import { parseScript } from "../scriptHelpers.js";

const sample = () => JSON.parse(readFileSync("tests/fixtures/world-tsunami/script.json", "utf8"));
const check = (change: (w: any) => void) => { const j = sample(); change(j.world); return worldErrors(parseScript(j), DEFAULT_STYLE_BIBLE).join("\n"); };
const wave = (w: any) => w.events.find((e: any) => e.do === "wave");

test("the tsunami sample passes without a warning", () => {
  expect(check(() => {})).toBe("");
  expect(worldWarnings(parseScript(sample()), DEFAULT_STYLE_BIBLE)).toEqual([]);
});
test.each<[string, (w: any) => void, RegExp]>([
  ["two parts with one name", w => { w.place.forms[1].id = "rise"; }, /two parts are called "rise"/],
  ["a part named like a thing", w => { w.place.forms[1].id = "boat"; }, /"boat" is also the name of a thing/],
  ["a channel that goes up", w => { w.place.forms.find((f: any) => f.kind === "channel").height = 3; }, /goes down; give it a negative height/],
  ["water that is not there", w => { wave(w).water = "lake"; }, /there is no water "lake"; there is sea/],
  ["two waters and none named", w => { w.place.water.push({ id: "lake", kind: "lake", level: 0 }); delete wave(w).water; }, /say which `water`: sea, lake/],
  ["a wave on dry land", w => { w.place.water = []; }, /this place has no water/],
  ["a wave that starts on land", w => { wave(w).at = [60, 0, 0]; }, /a wave starts in water, but the ground there is at/],
  ["a house in the air", w => { w.things.find((t: any) => t.id === "house-1").at[1] = 12; }, /"house-1" hangs in the air at 12.*the ground there is at/],
  ["a man who stays", w => { w.events = w.events.filter((e: any) => e.thing !== "man"); }, /it reaches "man".*people are never hurt.*at least \d+ m further that way/],
  ["a river with a wave", w => { w.place = { kind: "river", width: 14, depth: 3, soil: 5 }; }, /a river cannot have a wave/],
])("says what is wrong: %s", (_, change, message) => expect(check(change)).toMatch(message));
