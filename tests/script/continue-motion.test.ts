import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { evaluateActor3d, TRAVEL_MODES } from "../../remotion/lib/actor3d.js";
import { clothSway } from "../../remotion/lib/clothSway.js";
import { joinedPose, sceneCamera, type SceneCameraInput } from "../../remotion/lib/sceneCamera.js";
import { withResolvedDressing } from "../../remotion/lib/stageCast.js";
import { loadChannel } from "../../src/config/channel.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { loadTemplates } from "../../src/config/templates.js";
import { alignWords } from "../../src/render/align.js";
import { buildPlan } from "../../src/render/plan.js";
import { carryOverCharacters, samePlace } from "../../src/script/carryOver.js";
import { checkScriptJson, sceneWarnings } from "../../src/script/checks.js";
import { checkEraAndTime } from "../../src/script/era.js";
import { CharacterSpecSchema, Scene3dSchema, ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";

const FPS = 30, D = 120;
const street = (extra: object = {}) => Scene3dSchema.parse({ ground: { kind: "sand" }, ...extra });
const market = (extra: object = {}) => Scene3dSchema.parse({ ground: { kind: "grass" }, ...extra });
const ann = (extra: object = {}) => CharacterSpecSchema.parse({ id: "ann", role: "citizen", ...extra });
const bob = (extra: object = {}) => CharacterSpecSchema.parse({ id: "bob", role: "worker", ...extra });
const sc = (characters: ReturnType<typeof ann>[], scene3d = street(), extra: object = {}) => ({ characters, durationSec: D / FPS, scene3d, ...extra });
const go = (...points: [number, number, number?][]) => ({ choreography: points.map(([atPct, x, z]) => ({ atPct, x, z: z ?? 2.2, mode: "walk" })) });
const at = (c: Parameters<typeof evaluateActor3d>[0], f: number) => evaluateActor3d(c, f, D, FPS);
/** The character on the two sides of a cut, as one function of frames from the cut. */
const across = (a: Parameters<typeof evaluateActor3d>[0], b: Parameters<typeof evaluateActor3d>[0]) => (f: number) => (f < 0 ? at(a, D + f) : at(b, f));
const walkRight = ann({ x: -3, ...go([0, -3], [1, 1]) });

// ── Clothes and held items ──
const dressed = ann({ prop: "briefcase", palette: { skin: "#AA8866" }, appearance: { upperClothing: { style: "coat", color: "#AA0000" }, weaponOrProp: { style: "book" } } });
const wear = (extra: object, first = dressed) => carryOverCharacters([{ characters: [first], durationSec: 4 }, { characters: [ann({ continues: true, ...extra })], durationSec: 4 }])[1]![0]!;

test("clothes and held items carry over, part by part", () => {
  expect(wear({})).toMatchObject({ prop: "briefcase", palette: { skin: "#AA8866" }, appearance: { upperClothing: { style: "coat" }, weaponOrProp: { style: "book" } } });
  expect(wear({ appearance: { headwear: { style: "beret" } } }).appearance).toMatchObject({ headwear: { style: "beret" }, upperClothing: { style: "coat", color: "#AA0000" } });
  const empty = wear({ appearance: { weaponOrProp: { style: "none" } } });
  expect(empty.prop).toBe("none");
  expect(empty.appearance).toMatchObject({ weaponOrProp: { style: "none" }, upperClothing: { style: "coat" } });
  // Set the older way: it must not be hidden by the carried appearance.
  expect(wear({ costume: "suit" }).appearance?.upperClothing).toBeUndefined();
  expect(wear({ prop: "scroll" })).toMatchObject({ prop: "scroll" });
  expect(wear({ prop: "scroll" }).appearance?.weaponOrProp).toBeUndefined();
});

test("an unmarked character doesn't keep clothes", () => {
  expect(wear({ continues: false }).appearance).toBeUndefined();
});

// ── Position ──
test("same place means the same ground, water, enclosure and backdrop", () => {
  expect(samePlace(street({ lighting: "day" }), street({ lighting: "night" }))).toBe(true);
  expect(samePlace(street(), market())).toBe(false);
});

test("someone standing stays put, facing the same way, unless the scene places them", () => {
  const first = sc([ann({ x: 2, z: 1, facing: "left" })]);
  const [, two] = carryOverCharacters([first, sc([ann({ continues: true })])]);
  expect(at(two![0]!, 0)).toMatchObject({ x: 2, z: 1, facing: "left" });
  expect(carryOverCharacters([first, sc([ann({ continues: true, x: -4 })])])[1]![0]!.x).toBe(-4);
  expect(carryOverCharacters([first, sc([ann({ continues: true, position: "right" })])])[1]![0]!.x).toBeUndefined();
  expect(carryOverCharacters([first, sc([ann({ continues: true })], market())])[1]![0]!.x).toBeUndefined();
  expect(carryOverCharacters([first, sc([ann({ continues: true })], street(), { transition: "time_sweep" })])[1]![0]!.x).toBeUndefined();
});

test("a pair pulled together for a hug stays where they were drawn", () => {
  const [, two] = carryOverCharacters([sc([ann({ x: -0.8, action: "hug" }), bob({ x: 0.8, action: "hug" })]), sc([ann({ continues: true }), bob({ continues: true })])]);
  expect(two![1]!.x! - two![0]!.x!).toBeLessThan(1.4);
});

test("someone moved aside for furniture stays aside", () => {
  const set = street({ dressing: [{ kind: "desk", pos: [2, 0, 1] }] });
  const [, two] = carryOverCharacters([sc([ann({ x: 2, z: 1 })], set), sc([ann({ continues: true })], set)]);
  expect(Math.hypot(two![0]!.x! - 2, two![0]!.z! - 1)).toBeGreaterThan(0.2);
});

test("slow motion at the end is counted", () => {
  const slow = carryOverCharacters([sc([walkRight], street({ slowmo: { atPct: 0.5, durationPct: 0.6, rate: 0.1 } })), sc([ann({ continues: true })])])[1]![0]!;
  expect(slow.x).toBeLessThan(0);
});

// ── Movement ──
test.each([
  ["keeps going", {}],
  ["has a waypoint", go([0.8, 5])],
])("a walk crosses the cut without a jump when the next scene %s", (_n, extra) => {
  const [[a], [b]] = carryOverCharacters([sc([walkRight]), sc([ann({ continues: true, ...extra })])]) as [[ReturnType<typeof ann>], [ReturnType<typeof ann>]];
  const p = across(a, b);
  const step = p(-1).x - p(-2).x;
  expect(step).toBeGreaterThan(0.02);
  for (let f = -2; f < 4; f++) {
    expect(p(f + 1).x - p(f).x).toBeCloseTo(step, 2);
    expect(p(f + 1).stridePhase - p(f).stridePhase).toBeCloseTo(5.2 / FPS, 5);
    expect(p(f)).toMatchObject({ moveMode: "walk", facing: "right" });
    expect(p(f).turn).toBeCloseTo(p(-3).turn, 5);
  }
  // Under a dissolve both pictures show the same spot.
  for (let f = 0; f < 5; f++) expect(at(a, D + f).x).toBeCloseTo(at(b, f).x, 1);
  expect(p(40)).toEqual(p(40));
});

test("runners with no waypoints keep running the same way", () => {
  const [[a], [b]] = carryOverCharacters([sc([ann({ x: -4, action: "running", facing: "right" })]), sc([ann({ continues: true })])]) as any;
  const p = across(a, b);
  for (let f = -3; f < 6; f++) expect((p(f + 1).x - p(f).x) * FPS).toBeCloseTo(2.5, 1);
  expect(p(1)).toMatchObject({ moveMode: "sprint", facing: "right" });
});

test("travel passes through three scenes", () => {
  const all = carryOverCharacters([sc([ann({ x: -8, ...go([0, -8], [1, -6]) })]), sc([ann({ continues: true })]), sc([ann({ continues: true })])]);
  const p = across(all[1]![0]!, all[2]![0]!);
  for (let f = -3; f < 4; f++) expect((p(f + 1).x - p(f).x) * FPS).toBeCloseTo(0.5, 1);
  expect(all[2]![0]!.carry!.clockSec).toBe(8);
});

test("a waypoint is reached without overshooting", () => {
  const b = carryOverCharacters([sc([walkRight]), sc([ann({ continues: true, ...go([0.5, 1.3]) })])])[1]![0]!;
  for (let f = 0; f < D; f++) expect(at(b, f).x).toBeLessThanOrEqual(1.3001);
  expect(at(b, D - 1).x).toBeCloseTo(1.3);
});

test("a new action slows them to a stop within half a second", () => {
  const b = carryOverCharacters([sc([walkRight]), sc([ann({ continues: true, action: "hug" })])])[1]![0]!;
  expect(at(b, 1).x).toBeGreaterThan(at(b, 0).x);
  expect(at(b, 16).x).toBeCloseTo(at(b, 100).x, 3);
  expect(at(b, 30).moveMode).toBe("stand");
});

test("a scene-set spot with no waypoints stands them there", () => {
  const [[a], [b]] = carryOverCharacters([sc([walkRight]), sc([ann({ continues: true, x: 4 })])]) as any;
  expect(at(b, 60)).toMatchObject({ x: 4, moveMode: "stand" });
  expect(a.flowsOut).toBeUndefined();
});

test("they stop before the edge of the stage", () => {
  const b = carryOverCharacters([sc([ann({ x: 4, ...go([0, 4], [1, 9]) })]), sc([ann({ continues: true })])])[1]![0]!;
  let last = at(b, 0).x;
  for (let f = 1; f < D; f++) { const x = at(b, f).x; expect(x).toBeGreaterThanOrEqual(last); expect(x).toBeLessThanOrEqual(11); last = x; }
});

test("someone who arrived before the end isn't travelling", () => {
  const b = carryOverCharacters([sc([ann({ x: -3, ...go([0, -3], [0.6, 1]) })]), sc([ann({ continues: true })])])[1]![0]!;
  expect(b.carry!.move).toBeUndefined();
  expect(b.x).toBeCloseTo(1);
});

test("cloth keeps swaying through the cut", () => {
  const [[a], [b]] = carryOverCharacters([sc([walkRight]), sc([ann({ continues: true })])]) as any;
  const sway = (c: any, frame: number) => clothSway(c, { frame, durationFrames: D, fps: FPS, strength: 1, indoors: false, seed: "ann" });
  expect(Math.abs(sway(b, 0) - sway(a, D))).toBeLessThan(0.01);
});

test("without continues nothing changes", () => {
  const plain = ann({ ...go([0.2, 3], [0.7, -2]) });
  const [one] = carryOverCharacters([sc([plain]), sc([ann()])]);
  expect(one![0]).toBe(plain);
});

// ── Entering a new place ──
const FORMATS = [{ width: 1080, height: 1920, fps: FPS }, { width: 1920, height: 1080, fps: FPS }];
const screenX = (c: any, scene3d: ReturnType<typeof street>, view: (typeof FORMATS)[number], cast = [c]) => {
  const { pose } = sceneCamera({ ...withResolvedDressing(scene3d, cast), durationFrames: D, ...view }, 0);
  const st = at(c, 0);
  const f = [pose.lookAt[0] - pose.pos[0], pose.lookAt[1] - pose.pos[1], pose.lookAt[2] - pose.pos[2]];
  const flat = Math.hypot(f[0]!, f[2]!), dx = st.x - pose.pos[0], dz = st.z - pose.pos[2];
  const depth = (dx * f[0]! + dz * f[2]!) / flat;
  return (dx * -f[2]! + dz * f[0]!) / flat / (depth * Math.tan((pose.fov * Math.PI) / 360) * (view.width / view.height));
};

test.each(FORMATS)("walking into a new place starts inside the matching side ($width wide)", view => {
  for (const [first, side] of [[walkRight, -1], [ann({ x: 3, ...go([0, 3], [1, -1]) }), 1]] as const) {
    const b = carryOverCharacters([sc([first]), sc([ann({ continues: true })], market())], view)[1]![0]!;
    const x = screenX(b, market(), view) * side;
    expect(x).toBeGreaterThan(0.2);
    expect(x).toBeLessThan(0.75);
    expect(Math.sign(at(b, 5).x - at(b, 0).x)).toBe(-side);
    expect(TRAVEL_MODES.has(at(b, 0).moveMode)).toBe(true);
  }
});

test("walking toward the camera starts further back and keeps coming", () => {
  const b = carryOverCharacters([sc([ann({ x: 0, z: -3, ...go([0, 0, -3], [1, 0, 1]) })]), sc([ann({ continues: true })], market())])[1]![0]!;
  expect(b.z).toBeLessThan(2.2);
  expect(at(b, 20).z).toBeGreaterThan(at(b, 0).z);
});

test.each(FORMATS)("a chase keeps its order and distance ($width wide)", view => {
  const first = sc([ann({ x: -4, ...go([0, -4], [1, 0]) }), bob({ x: -6, ...go([0, -6], [1, -2]) })]);
  const [, two] = carryOverCharacters([first, sc([ann({ continues: true }), bob({ continues: true })], market())], view);
  expect(at(two![0]!, 30).x - at(two![1]!, 30).x).toBeCloseTo(2, 1);
});

// ── Unbroken shots ──
const dir = "tests/fixtures/video-ok";
const script = (a: object, b: object, c?: object) => {
  const j = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  [a, b, c].forEach((x, i) => { if (x) { delete j.scenes[i].transition; delete j.scenes[i].geoMap; Object.assign(j.scenes[i], x); } });
  return j;
};
const plan = (j: unknown) => {
  const parsed = ScriptJsonSchema.parse(j);
  return buildPlan(parsed, DEFAULT_STYLE, parsed.scenes.map(s => ({ id: s.id, audioSeconds: 4, words: alignWords(s.narration, [], 4000).words })) as any, null);
};
const set = (camera: string, extra: object = {}) => ({ ground: { kind: "sand" }, camera, shot: "MS", ...extra });
const person = { id: "ann", role: "citizen", x: 0 };
const on = { id: "ann", role: "citizen", continues: true };

test("a joined scene has no transition, and no sound at the join", () => {
  const p = plan(script({ scene3d: set("dolly-in"), characters: [person] }, { scene3d: set("orbit-left"), characters: [on], continuesShot: true }));
  const s = p.scenes[1]!;
  expect(s).toMatchObject({ continuesShot: true });
  expect(s.transition).toBeUndefined();
  expect(p.sfx.filter(c => Math.abs(c.frame - s.startFrame) <= 2 && /whoosh|swish|zoom|impact|riser/.test(c.name))).toEqual([]);
  const open = plan(script({ scene3d: set("dolly-in"), characters: [person] }, { scene3d: set("orbit-left"), characters: [on] }));
  expect(open.scenes[1]!.transition).toBe("quick_dissolve");
});

test("the camera has no jump at a join, over three joined scenes", () => {
  const p = plan(script({ scene3d: set("dolly-in"), characters: [person] }, { scene3d: set("orbit-left"), characters: [on], continuesShot: true }, { scene3d: set("crane-up"), characters: [on], continuesShot: true }));
  const cam = (i: number): SceneCameraInput => ({ scene3d: p.scenes[i]!.scene3d!, characters: p.scenes[i]!.characters, durationFrames: p.scenes[i]!.durationFrames, fps: FPS, width: 1080, height: 1920, sceneId: p.scenes[i]!.id });
  const pose = (i: number, f: number) => {
    const own = sceneCamera(cam(i), f).pose;
    return i ? joinedPose(cam(i - 1), own, f, p.scenes[i]!.durationFrames, FPS) : own;
  };
  for (const i of [1, 2]) {
    const n = p.scenes[i - 1]!.durationFrames;
    const track = [...[3, 2, 1].map(k => pose(i - 1, n - k)), ...Array.from({ length: 40 }, (_, f) => pose(i, f))];
    for (let k = 1; k < track.length - 1; k++) {
      const [a, b, c] = [track[k - 1]!, track[k]!, track[k + 1]!];
      for (let v = 0; v < 3; v++) {
        expect(Math.abs(b.pos[v]! - a.pos[v]!)).toBeLessThan(0.75);
        // Speed never changes suddenly.
        expect(Math.abs(c.pos[v]! - 2 * b.pos[v]! + a.pos[v]!)).toBeLessThan(0.06);
        expect(Math.abs(c.lookAt[v]! - 2 * b.lookAt[v]! + a.lookAt[v]!)).toBeLessThan(0.06);
      }
      expect(Math.abs(b.fov - a.fov)).toBeLessThan(1.2);
    }
  }
});

const errors = (j: unknown) =>
  checkScriptJson(j, { channel: loadChannel("channels/wizzy-en/channel.json"), templates: loadTemplates(), scriptMd: { ...parseScriptMd(readFileSync(`${dir}/script.md`, "utf8")), status: "approved" } });
const joinErrors = (j: unknown) => errors(j).filter(e => /continuesShot/.test(e));
const joined = { scene3d: set("orbit-left"), characters: [on], continuesShot: true };
const opening = { scene3d: set("dolly-in"), characters: [person] };

test("impossible joins fail", () => {
  expect(joinErrors(script(opening, joined))).toEqual([]);
  expect(joinErrors(script({ ...opening, continuesShot: true }, joined))).toHaveLength(1);
  expect(joinErrors(script(opening, { ...joined, transition: "dissolve" }))).toHaveLength(1);
  expect(joinErrors(script(opening, { ...joined, scene3d: set("orbit-left", { ground: { kind: "grass" } }) }))[0]).toMatch(/different place/);
  expect(joinErrors(script({ characters: [person], scene3d: undefined }, joined))[0]).toMatch(/3D scene/);
});

test("things that pop at a join are named", () => {
  const pops = (a: object, b: object) => sceneWarnings(script(a, b)).filter(w => /at the join/.test(w)).join("\n");
  expect(pops(opening, joined)).toBe("");
  expect(pops({ ...opening, characters: [person, { id: "bob", role: "worker", x: 2 }] }, joined)).toMatch(/"bob" leaving/);
  expect(pops(opening, { ...joined, characters: [person] })).toMatch(/"ann" isn't marked continues/);
  expect(pops(opening, { ...joined, characters: [{ ...on, costume: "suit" }] })).toMatch(/clothes/);
  expect(pops(opening, { ...joined, scene3d: set("orbit-left", { lighting: "night" }) })).toMatch(/different lighting/);
  expect(pops(opening, { ...joined, scene3d: set("orbit-left", { props: [{ type: "desk", x: 1, z: 0 }] }) })).toMatch(/different props/);
});

test("joined scenes count as one shot", () => {
  const long = (join: boolean) => sceneWarnings(script({ ...opening, narration: "word ".repeat(22) }, { ...joined, continuesShot: join, narration: "word ".repeat(22) })).filter(w => /shot 0 runs/.test(w));
  expect(long(false)).toEqual([]);
  expect(long(true)).toHaveLength(1);
});

test("jumps, reversed directions and the edge of the stage are flagged", () => {
  const w = (a: object, b: object) => sceneWarnings(script({ scene3d: set("dolly-in"), characters: [a] }, { scene3d: set("dolly-in"), characters: [b], narration: "word ".repeat(22) })).join("\n");
  const walker = { ...person, x: -3, ...go([0, -3], [1, 2]) };
  expect(w({ ...person, x: 3 }, { ...on, x: -3 })).toMatch(/jumps to another spot.*x 3\.0/);
  expect(w({ ...person, x: 3 }, { ...on, x: 2.6 })).not.toMatch(/jumps/);
  expect(w(walker, { ...on, ...go([0.8, -5]) })).toMatch(/turns back/);
  expect(w(walker, on)).toMatch(/edge of the stage/);
  expect(w(walker, { ...on, ...go([0.8, 5]) })).not.toMatch(/turns back|edge|jumps/);
});

test("a carried item from the wrong era fails", () => {
  const held = { ...person, appearance: { weaponOrProp: { style: "smartphone" } } };
  const j = script({ scene3d: set("dolly-in", { era: "modern" }), characters: [held] }, { scene3d: set("dolly-in", { era: "medieval" }), characters: [on] });
  expect(checkEraAndTime(ScriptJsonSchema.parse(j)).join("\n")).toMatch(/smartphone/);
});

test("a document held only for a close-up isn't carried", () => {
  const p = plan(script({ scene3d: set("dolly-in", { docReveal: { kind: "letter", style: "push-read", holder: "ann", title: "HELLO", lines: [{ text: "HELLO" }] } }), characters: [person] }, { scene3d: set("dolly-in"), characters: [on] }));
  expect(p.scenes[0]!.characters[0]!.prop).toBe("document");
  expect(p.scenes[1]!.characters[0]!.prop).toBe("none");
});
