import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planModel } from "../../src/render/planModel.js";
import { expandModelFile, modelErrors, modelWarnings } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const { example } = readReadyMade("stratovolcano");
const read = expandModelFile({ version: 1, models: { v: { use: "stratovolcano" }, dam: { use: "gravity-dam" } } });
const open = [{ item: "open" }];
const shots = [{ look: "mountain" }];
const check = (model: Record<string, unknown>) => modelErrors(
  [{ id: "s1", scene3d: { model: ModelViewSchema.parse({ name: "v", ...model }) } }], read, { sheet: example }, "",
).filter(e => e.startsWith("scene s1")).join("\n");

describe("the volcano view in a script", () => {
  it("accepts the documented example", () => {
    const docs = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8");
    const json = docs.slice(docs.indexOf("**A volcano in its landscape.**")).match(/```json\n([\s\S]*?)```/)![1]!;
    expect(check(JSON.parse(json).model)).toBe("");
  });
  it.each([
    [{ name: "dam", volcano: { shots } }, "needs a stratovolcano"],
    [{ volcano: { shots: [{ look: "zone" }] } }, 'add { "item": "open" }'],
    [{ volcano: { shots: [{ look: "mountain", join: true }] } }, "none before it to join"],
    [{ volcano: { show: open, shots }, cut: { parts: ["skin"] } }, "remove cut"],
    [{ volcano: { shots }, labels: [{ part: "chamber", text: "Magma" }] }, "prints nothing"],
    [{ volcano: { show: [{ item: "gas" }, { item: "trap" }], shots } }, "do not go together"],
  ])("refuses %j", (model, message) => expect(check(model)).toContain(message));
  it("knows only its own places, moves and events", () => {
    expect(ModelViewSchema.safeParse({ name: "v", volcano: { shots: [{ look: "moon" }] } }).success).toBe(false);
    expect(ModelViewSchema.safeParse({ name: "v", volcano: { shots: [{ look: "mountain", move: "teleport" }] } }).success).toBe(false);
  });
  it("warns when runny magma is shown exploding", () => {
    const scene = [{ id: "s1", narration: "a b", scene3d: { model: ModelViewSchema.parse({ name: "v", volcano: { show: [{ item: "erupt" }], shots } }) } }];
    expect(modelWarnings(scene, read, 3, { silica: 0.5, gas: 0.005 }).length).toBe(1);
    expect(modelWarnings(scene, read, 3, { silica: 0.62, gas: 0.04 })).toEqual([]);
  });
  it("turns words into moments, in order", () => {
    const view = ModelViewSchema.parse({ name: "v", volcano: {
      show: [{ item: "open", atPct: 0.25 }, { item: "steam" }, { item: "magma", atWord: 1, untilWord: 2 }],
      shots: [{ look: "zone", move: "descend", atWord: 2, join: true }, { look: "mountain" }],
    } });
    const words = [0, 1000, 2000].map(startMs => ({ startMs }));
    const { volcano } = planModel(view, read.file!, example, words, 120, 30, false);
    expect(volcano!.show[0]!.atPct).toBeCloseTo(0.25, 1);
    expect(volcano!.show[1]!.atPct).toBeFalsy();
    expect(volcano!.show[2]!.untilPct).toBeCloseTo(0.5, 1);
    expect(volcano!.shots.map(s => s.look)).toEqual(["mountain", "zone"]);
    expect(volcano!.shots[1]!.atPct).toBeCloseTo(0.5, 1);
  });
});
