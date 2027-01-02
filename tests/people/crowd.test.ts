import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { crowdOf, type CrowdScene } from "../../remotion/lib/people/crowd.js";
import { detailOf, kindsFor, MOST_PEOPLE, mostIn } from "../../remotion/lib/people/crowdSize.js";
import { DEFAULT_PEOPLE_3D } from "../../remotion/lib/people/settings.js";
import { simplify } from "../../remotion/lib/people/simple.js";
import { itemOf } from "../../remotion/lib/people/wardrobe/items.js";
import { CrowdFigure, CrowdMade } from "../../remotion/three/people/CrowdFigure.js";
import { CROWD_BEHAVIORS, CROWD_PEOPLE, ScriptJsonSchema, type CrowdSpec } from "../../src/script/scriptJson.js";
import { makeBody, Models, type CrowdBody } from "../../remotion/three/people/CrowdBody.js";
import { pack, unpack } from "../../remotion/lib/people/pack.js";
import { bodyName } from "../../remotion/three/people/CrowdBody.js";
import { detailOf as detail, planCrowds } from "../../remotion/lib/people/crowdSize.js";
import { stagePeople } from "../../src/people/crowds.js";
import { model } from "./shared.js";

const scene = (more: Partial<CrowdScene> = {}): CrowdScene => ({ era: "modern", heritage: "varied", frames: 120, fps: 30, kinds: 6, ...more });
const crowd = (c: Partial<CrowdSpec>, s: Partial<CrowdScene> = {}) => crowdOf({ pos: [0, 0], ...c } as CrowdSpec, 0, scene(s));
const genders = (c: ReturnType<typeof crowd>) => new Set(c.members.map(m => c.kinds[m.kind]!.spec.gender));

describe("who is in a 3D crowd", () => {
  it.each(CROWD_BEHAVIORS)("has no two neighbours alike: %s", behavior => {
    const cols = 6, c = crowd({ behavior, rows: 4, cols }), moves = (m: (typeof c.members)[number]) => JSON.stringify([m.kind, m.size, m.beats]);
    expect(c.members).toHaveLength(24);
    c.members.forEach((m, i) => {
      for (const j of [i % cols ? i - 1 : -1, i - cols]) if (j >= 0) { expect(c.members[j]!.kind).not.toBe(m.kind); expect(moves(c.members[j]!)).not.toBe(moves(m)); }
    });
  });
  it("mixes women and men, or has only those that are asked for", () => {
    expect(CROWD_PEOPLE).toEqual(["mixed", "women", "men"]);
    expect(genders(crowd({}))).toEqual(new Set(["male", "female"]));
    expect(genders(crowd({ people: "women" }))).toEqual(new Set(["female"]));
    expect(genders(crowd({ people: "men" }))).toEqual(new Set(["male"]));
    expect(genders(crowd({ behavior: "battle" }, { era: "medieval" }))).toEqual(new Set(["male"]));
    expect(genders(crowd({ behavior: "battle", people: "mixed" }, { era: "medieval" }))).toEqual(new Set(["male", "female"]));
  });
  it("is the same every time", () => expect(crowd({ behavior: "stroll", moveTo: [3, 1] })).toEqual(crowd({ behavior: "stroll", moveTo: [3, 1] })));
  it("carries what its army or its script says", () => {
    const has = (c: ReturnType<typeof crowd>) => new Set(c.kinds.flatMap(k => [...k.holds.map(h => h.name), ...(k.placard ? ["placard"] : [])]));
    expect([...has(crowd({ wardrobe: { clothing: "armor-roman", shield: "scutum", gear: "spear" } }, { era: "ancient" }))].sort()).toEqual(["scutum", "spear"]);
    expect(has(crowd({ behavior: "battle" }, { era: "vintage" }))).toEqual(new Set(["rifle"]));
    expect(has(crowd({ behavior: "battle" }, { era: "early-modern" }))).toEqual(new Set(["musket"]));
    expect(has(crowd({ behavior: "archery" }, { era: "medieval" }))).toEqual(new Set(["bow"]));
    expect(has(crowd({ behavior: "protest", props: "signs", rows: 4 }))).toContain("placard");
    expect(has(crowd({ props: "none" })).size).toBe(0);
  });
  it.each(["ancient", "medieval", "renaissance", "early-modern", "vintage"] as const)("dresses nobody in what was not there yet: %s", era => {
    const starts = { ancient: 900, medieval: 1450, renaissance: 1700, "early-modern": 1900, vintage: 1980 }[era];
    for (const places of [["philippines"], ["europe"], ["china"]] as const) for (const k of crowd({ rows: 4 }, { era, places, kinds: 10 }).kinds) {
      const a = k.spec.appearance!; for (const [slot, name] of [["headwear", a.headwear?.style], ["footwear", a.footwear?.style], ["upper", a.upperClothing?.style]] as const) { const i = name && itemOf(slot as "headwear", name); if (i) expect(`${name} ${i.from <= starts}`).toBe(`${name} true`); }
    }
  });
  it("looks where the script says, and sits on the seats that are there", () => {
    expect(crowd({ lookAt: [4, -2] }).members[0]!.track.look.some(l => Array.isArray(l) && l[0] === 4 && l[2] === -2)).toBe(true);
    expect(crowd({ behavior: "sit" }).members[0]!.seat).toEqual({ top: 0.75, drawn: true });
    expect(crowd({ behavior: "sit" }, { seat: () => 0.6 }).members[0]!.seat).toEqual({ top: 0.6, drawn: false });
  });
  it("cheers at its time, not all at once", () => {
    const c = crowd({ cheerAtPct: 0.5 }), at = c.members.map(m => m.cheers!); expect(Math.min(...at)).toBeGreaterThanOrEqual(2); expect(new Set(at).size).toBeGreaterThan(10);
  });
});

describe("how many and how fine", () => {
  const block = { pos: [0, 0], rows: 8, cols: 14 } as CrowdSpec;
  it("keeps the largest crowd within its limit and small blocks whole", () => {
    const all = [...Array(5).fill(block), { ...block, rows: 1, cols: 3 }] as CrowdSpec[], limit = mostIn(all), n = all.reduce((k, c) => k + Math.min(c.rows! * c.cols!, limit), 0);
    expect(n).toBeLessThanOrEqual(MOST_PEOPLE); expect(n).toBeGreaterThan(MOST_PEOPLE - 6); expect(limit).toBeGreaterThan(3);
    expect(mostIn([block])).toBe(Infinity);
  });
  it("is finer when fewer, with at least five kinds of people", () => {
    expect(detailOf([{ ...block, rows: 1, cols: 4 }])).toBeLessThan(detailOf([block])); for (const n of [1, 2, 6]) expect(kindsFor(Array.from({ length: n }, (_, i) => ({ ...block, wardrobe: { capeColor: `#00000${i}` } })))).toBeGreaterThanOrEqual(5);
  });
  it("draws close points together and keeps the two sides of thin things", () => {
    const p = [0, 0, 0, 0.001, 0, 0, 0.05, 0, 0, 0, 0.05, 0, 0, 0, 0, 0.05, 0, 0, 0, 0.05, 0], up = [0, 0, 1], down = [0, 0, -1], n = [...up, ...up, ...up, ...up, ...down, ...down, ...down], s = simplify(p, n, [0, 2, 3, 1, 2, 3, 4, 6, 5], () => 0.01);
    expect(s.count).toBe(6); expect(s.tris).toHaveLength(6);
  });
});

describe("a crowd as one object", () => {
  const plan = crowd({ behavior: "march", rows: 2, cols: 3, moveTo: [0, 3], wardrobe: { clothing: "armor-roman", gear: "spear", shield: "scutum", cape: "long" } }, { era: "ancient", kinds: 2 });
  // Through a file and back, as in a render.
  const models = new Models(model), figure = new CrowdFigure(plan, new CrowdMade([plan], k => unpack(pack(makeBody(models, k, DEFAULT_PEOPLE_3D, "ancient", 1)).buffer as ArrayBuffer) as CrowdBody, 1), DEFAULT_PEOPLE_3D, 120, 30), g = figure.mesh.geometry, cam = [0, 2, 8] as const;
  const shot = () => [Float32Array.from(figure.mesh.skeleton.boneMatrices!), Float32Array.from(g.getAttribute("position").array)];
  it("depends on nothing but the frame", () => {
    figure.set(30, cam); const a = shot(); figure.set(90, cam); const b = shot(); figure.set(30, cam); expect(shot()).toEqual(a); expect(b).not.toEqual(a);
  });
  it("is made of far fewer points than main people, all of them finite", () => {
    expect(figure.points / 6).toBeLessThan(45000); figure.set(60, cam); for (const a of shot()) expect(a.every(Number.isFinite)).toBe(true);
  });
});

it("is made ready before a render, for 3D videos only", () => {
  const dir = mkdtempSync(join(tmpdir(), "crowd-")), crowds = [{ pos: [0, 0], rows: 1, cols: 2, people: "women" }] as CrowdSpec[], scene = { id: "s", characters: [], scene3d: { era: "modern", crowd: crowds } };
  const plan = (characterStyle: string) => ({ look: "realistic", characterStyle, scenes: [scene] }) as unknown as Parameters<typeof stagePeople>[0];
  try {
    stagePeople(plan("2d"), dir); expect(readdirSync(dir)).toEqual([]);
    stagePeople(plan("3d"), dir);
    // The names that the page asks for, whatever the length of the scene.
    const asked = planCrowds(crowds, { era: "modern", places: [], heritage: "varied", frames: 77, fps: 30, skins: ["#885522"], hairs: [] }).flatMap(c => c.kinds).map(k => `${bodyName(k, DEFAULT_PEOPLE_3D, "modern", detail(crowds))}.bin`);
    expect(readdirSync(join(dir, "models", "crowd")).sort()).toEqual([...new Set(asked)].sort());
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
it("is a valid script", () => {
  const s = JSON.parse(readFileSync("tests/fixtures/people-crowd/script.json", "utf8")); expect(ScriptJsonSchema.safeParse(s).success).toBe(true);
  s.scenes[0].scene3d.crowd[0].people = "cats"; expect(ScriptJsonSchema.safeParse(s).success).toBe(false);
});
it("has an example in the docs that is valid", () => {
  const doc = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8"), json = /```json\n("crowd": \[[\s\S]*?\n\])\n```/.exec(doc)![1]!, s = JSON.parse(readFileSync("tests/fixtures/people-crowd/script.json", "utf8"));
  s.scenes[0].scene3d.crowd = JSON.parse(`{${json}}`).crowd; const r = ScriptJsonSchema.safeParse(s); expect(r.success ? [] : r.error.issues).toEqual([]);
});
