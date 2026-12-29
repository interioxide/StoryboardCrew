import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planModel } from "../../src/render/planModel.js";
import { expandModelFile, modelErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const { example } = readReadyMade("aerial-shell");
const read = expandModelFile({ version: 1, models: { f: { use: "aerial-shell" }, dam: { use: "gravity-dam" } } });
const open = [{ item: "open" }];
const shots = [{ look: "site" }];
const check = (model: Record<string, unknown>) => modelErrors(
  [{ id: "s1", scene3d: { model: ModelViewSchema.parse({ name: "f", ...model }) } }], read, { sheet: example }, "",
).filter(e => e.startsWith("scene s1")).join("\n");

describe("the fireworks view in a script", () => {
  it("accepts the documented example", () => {
    const docs = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8");
    const json = docs.slice(docs.indexOf("**An aerial firework.**")).match(/```json\n([\s\S]*?)```/)![1]!;
    expect(check(JSON.parse(json).model)).toBe("");
  });
  it.each([
    [{ name: "dam", fireworks: { shots } }, "has no `fireworks` block"],
    [{ fireworks: { shots: [{ look: "charge" }] } }, 'add { "item": "open" }'],
    [{ fireworks: { shots: [{ look: "site", join: true }] } }, "none before it to join"],
    [{ fireworks: { show: open, shots }, cut: { parts: ["casing"] } }, "remove cut"],
    [{ fireworks: { shots }, dimensions: [{ value: "shell" }] }, "shows labels only"],
    [{ fireworks: { show: open, shots: [{ look: "pattern" }] } }, "only a ring or heart"],
    [{ fireworks: { show: [{ item: "bleach" }], shots } }, 'add "blue"'],
  ])("refuses %j", (model, message) => expect(check(model)).toContain(message));
  it("knows only its own places, moves, patterns and colours", () => {
    const ok = (fireworks: object) => ModelViewSchema.safeParse({ name: "f", fireworks: { shots, ...fireworks } }).success;
    expect(ok({})).toBe(true);
    expect(ok({ shots: [{ look: "moon" }] })).toBe(false);
    expect(ok({ shots: [{ look: "sky", move: "teleport" }] })).toBe(false);
    expect(ok({ pattern: "cube" })).toBe(false);
    expect(ok({ colours: ["beige"] })).toBe(false);
  });
  it("turns words into moments, and leaves an untimed event untimed", () => {
    const view = ModelViewSchema.parse({ name: "f", fireworks: {
      show: [{ item: "open" }, { item: "lift", atWord: 0 }, { item: "burst", atWord: 2 }],
      bursts: [{ atWord: 1 }], shots: [{ look: "sky", atWord: 2, join: true }, { look: "mortar" }],
    } });
    const words = [0, 1000, 2000].map(startMs => ({ startMs }));
    const { fireworks: f } = planModel(view, read.file!, example, words, 120, 30, false);
    expect(f!.show[0]!.atPct).toBeUndefined();
    expect(f!.show[1]!.atPct).toBeCloseTo(0, 1);
    expect(f!.show[2]!.atPct).toBeCloseTo(0.5, 1);
    expect(f!.bursts[0]!.atPct).toBeCloseTo(0.25, 1);
    expect(f!.shots.map(s => s.look)).toEqual(["mortar", "sky"]);
  });
});
