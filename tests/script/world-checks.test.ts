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

const ana = (events: any[]) => (j: any) => {
  j.world.things.push({ id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-20, 0, 5], standing: true });
  j.world.events.push(...events.map(e => ({ thing: "ana", ...e })));
};
const carry = (change: (plank: any) => void, before: any[] = [], carried = true) => (j: any) => {
  const plank = { id: "plank", kind: "beam", size: [0.3, 0.1, 2], from: [-19.5, 0, 5], at: [-14.5, 0, 5], standing: true };
  change(plank);
  j.world.things.push(plank);
  j.world.events.push(...before);
  ana(carried ? [{ scene: "s1", atWord: 0, do: "cross", end: [-15, 0, 5], carry: "plank", seconds: 4.5 }] : [])(j);
};
test("people may work and carry", () => {
  expect(check(carry(() => {}))).toBe("");
  expect(check(ana([{ scene: "s1", atWord: 0, do: "work", job: "dig", at: [-19, 0, 5] }, { scene: "s2", atWord: 3, do: "work", job: "hammer", at: [-20, 1, 5.7] }]))).toBe("");
});
test("warns when someone would have to run", () => {
  expect(warn(ana([{ scene: "s1", atWord: 0, do: "cross", end: [3, 0, 5], seconds: 3.4 }]))).toMatch(/23\.0 m in 3\.4 s, which is 6\.8 m\/s; people walk at most 2\.2 m\/s here, so 7\.5 m fits/);
});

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
  ["too many cuts", j => { j.world.stops = [0, 1, 2, 3, 4, 5].map(atWord => ({ scene: "s1", atWord, look: "log", view: "act", cut: true })); }, /6 stops are cuts; at most 5/],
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
  ["a log at work", j => { j.world.events.push({ scene: "s2", atWord: 1, do: "work", thing: "log", job: "wipe" }); }, /only a person can work, not a log/],
  ["hammering six metres away", ana([{ scene: "s1", atWord: 0, do: "work", job: "hammer", at: [-14, 1, 5] }]), /6\.0 m from "ana"; to hammer it must be 0\.5 m to 0\.9 m away/],
  ["digging in the air", ana([{ scene: "s1", atWord: 0, do: "work", job: "dig", at: [-19, 1.5, 5] }]), /1\.5 m above the feet/],
  ["working while walking", ana([{ scene: "s1", atWord: 0, do: "cross", end: [-18, 0, 5] }, { scene: "s1", atWord: 2, do: "work", job: "wipe" }]), /still walking then/],
  ["walking off at work", ana([{ scene: "s1", atWord: 0, do: "work", job: "wipe" }, { scene: "s1", atWord: 2, do: "cross", end: [-18, 0, 5] }]), /still at work then/],
  ["a blink of a job", ana([{ scene: "s1", atWord: 0, do: "work", job: "wipe", seconds: 0.5 }]), /at least 1\.2 s/],
  ["person dropped in", ana([{ scene: "s1", atWord: 0, do: "drop" }]), /`standing` and let them `cross`/],
  ["person washed away", ana([{ scene: "s1", atWord: 0, do: "wash-away" }]), /never hurt/],
  ["plank too long", carry(p => { p.size = [0.3, 0.1, 4]; }), /too large to carry/],
  ["plank out of reach", carry(p => { p.from = [-17, 0, 5]; }), /"plank" lies 3\.0 m ahead/],
  ["plank set down too far away", carry(p => { p.at = [-10, 0, 5]; }), /"plank" is set down/],
  ["plank from nowhere", carry(p => { delete p.from; }), /needs `standing` and `from`/],
  ["plank already used", carry(() => {}, [{ scene: "s1", atWord: 0, do: "arrow", at: [0, 0, 0], end: [1, 0, 0] }, { scene: "s1", atWord: 0, do: "bend", thing: "plank" }]), /plank/],
  ["nobody carries it", carry(() => {}, [], false), /nobody carries it/],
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

test("the documented people example is sound", () => {
  const docs = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").split("- **Carrying:**")[1]!;
  const { things, events } = JSON.parse(docs.match(/```json\n([\s\S]*?)```/)![1]!);
  expect(check(j => { j.world.things.push(...things); j.world.events.push(...events.map((e: any) => (e.scene === "s2" ? { ...e, atWord: 3 } : e))); j.scenes[0].narration = Array(14).fill("one").join(" "); })).toBe("");
});

test("a cut belongs near something that happens", () => {
  const cut = (atWord: number) => (j: any) => {
    j.scenes[1].narration = "five six seven eight nine ten eleven twelve thirteen";
    j.world.stops = [{ scene: "s2", atWord, look: "site", view: "reveal", cut: true }];
  };
  expect(warn(cut(1))).not.toMatch(/the cut to/);
  expect(warn(cut(8))).toMatch(/scene s2: the cut to "site" at \d+\.\d s is more than 1 s from anything that happens/);
});

test("every sentence needs something happening", () => {
  const say = (narration: string) => (j: any) => { j.scenes[1].narration = narration; j.world.events[1].seconds = 0.5; };
  expect(warn(say("five six. Seven eight nine ten eleven."))).toMatch(/scene s2: nothing in the world changes during "Seven eight nine ten eleven\."/);
  expect(warn(say("five six. Seven eight nine ten eleven."))).not.toMatch(/during "five six/);
});

/** A world with 3D people: ana, at work, reacts to the log. */
const reacting = (change: (react: any, j: any) => void = () => {}, before: any[] = []) => (j: any) => {
  j.characterStyle = "3d"; j.look = "realistic";
  j.scenes[1].narration = Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ");
  const react = { scene: "s2", atWord: 2, do: "react", thing: "ana", toward: "truck", expression: "shocked", seconds: 1.5 };
  ana(before)(j);
  change(react, j);
  j.world.events.push(react);
};
test("3D people may react, standing or at work", () => {
  expect(check(reacting())).toBe("");
  expect(check(reacting(() => {}, [{ scene: "s2", atWord: 0, do: "work", job: "dig", at: [-19, 0, 5], seconds: 6 }]))).toBe("");
});
test.each([
  ["a thing that is not there", (r: any) => { r.toward = "bridge"; }, [], /no "bridge" to react to/],
  ["themselves", (r: any) => { r.toward = "ana"; }, [], /cannot react to themselves/],
  ["a truck that reacts", (r: any) => { r.thing = "truck"; r.toward = "log"; }, [], /only a person can react/],
  ["2D people", (_: any, j: any) => { j.characterStyle = "2d"; }, [], /only 3D characters can react/],
  ["too short", (r: any) => { r.seconds = 0.5; }, [], /at least 1.2 s/],
  ["someone walking", () => {}, [{ scene: "s2", atWord: 0, do: "cross", end: [-15, 0, 5], seconds: 5 }], /walking then/],
  ["someone already reacting", () => {}, [{ scene: "s2", atWord: 1, do: "react", toward: "truck", expression: "sad", seconds: 3 }], /already reacting/],
  ["a job that ends with it", () => {}, [{ scene: "s2", atWord: 0, do: "work", job: "dig", at: [-19, 0, 5], seconds: 2.4 }], /must go on for at least/],
])("reacting: %s", (_, change, before, said) => expect(check(reacting(change as any, before))).toMatch(said));
test("gender and looks need 3D characters", () => {
  const set = (style: string | undefined) => check(j => { if (style) j.characterStyle = style; j.look = "realistic"; ana([])(j); j.world.things.at(-1).gender = "female"; });
  expect(set("3d")).toBe("");
  expect(set(undefined)).toMatch(/3d/i);
});
test("the documented world with 3D people validates", () => {
  const doc = [...readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").matchAll(/```json\n([\s\S]*?)```/g)].map(m => m[1]!).find(t => t.includes('"react"'))!, j = base(), { characterStyle, world } = JSON.parse(doc);
  Object.assign(j, { characterStyle, look: "realistic", world: { ...world, place: j.world.place, stops: [] }, scenes: [scene("s1", Array.from({ length: 30 }, (_, i) => `word${i}`).join(" ")), j.scenes[1]] });
  expect(worldErrors(parseScript(j), DEFAULT_STYLE_BIBLE)).toEqual([]);
});
test.each(["world-crew", "world-react", "living-world-crew"])("fixture %s validates", name => expect(worldErrors(parseScript(JSON.parse(readFileSync(`tests/fixtures/${name}/script.json`, "utf8"))), DEFAULT_STYLE_BIBLE)).toEqual([]));
