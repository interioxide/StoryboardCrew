import { describe, expect, it } from "vitest";
import { expandModelFile, modelErrors } from "../../src/script/modelChecks.js";
import { readReadyMade, readyMadeNames } from "../../src/script/modelLibrary.js";
import { MachineSheetSchema } from "../../src/script/machineSheet.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const use = (entry: object) => expandModelFile({ version: 1, models: { m: entry } });
const check = (read: ReturnType<typeof use>, sheet: ReturnType<typeof readReadyMade>["example"]) => {
  const research = [...Object.values(sheet.values).map(v => v.source), sheet.wiring?.source].filter(Boolean).join(" ");
  return modelErrors([{ id: "s1", scene3d: { model: ModelViewSchema.parse({ name: "m" }) } }], read, { sheet }, research);
};

describe("ready-made models", () => {
  it.each(readyMadeNames())("%s validates with its example sheet", name => {
    expect(check(use({ use: name }), readReadyMade(name).example)).toEqual([]);
  });

  it("shows each video's own sizes from the same model", () => {
    const { example } = readReadyMade("shaft-drive");
    const bigger = MachineSheetSchema.parse(structuredClone(example));
    bigger.values.shaftLength!.value = 500;
    for (const sheet of [example, bigger]) expect(check(use({ use: "shaft-drive" }), sheet)).toEqual([]);
  });

  it("drops an optional part with its connections", () => {
    const read = use({ use: "shaft-drive", remove: ["wheel"] });
    expect(read.file!.models.m!.parts.map(p => p.id)).toEqual(["base", "case", "shaft"]);
    expect(read.file!.models.m!.connect).toHaveLength(2);
  });

  it("names the parts that depend on a removed one", () => {
    expect(use({ use: "shaft-drive", remove: ["case"] }).error).toContain("breaks it: shaft, wheel depend on what was removed");
    expect(use({ use: "tank-and-pipe", remove: ["tank"] }).error).toContain("pipe depend on what was removed");
  });

  it("removes only optional parts, and reports unknown names", () => {
    expect(use({ use: "shaft-drive", remove: ["gear"] }).error).toContain('no part "gear" to remove');
    expect(use({ use: "warp-drive" }).error).toContain('no ready-made model "warp-drive"');
  });

  it("takes added parts and changed options", () => {
    const read = use({
      use: "shaft-drive", options: { shaft: { axis: "x" } },
      add: { parts: [{ id: "cap", kind: "block", size: { length: "wheelWidth", height: "wheelWidth", width: "wheelWidth" } }], connect: [{ kind: "fixed", from: "base.left", to: "cap.right" }] },
    });
    expect(read.file!.models.m!.parts.map(p => p.id)).toContain("cap");
    expect(read.file!.models.m!.parts.find(p => p.id === "shaft")!.options).toEqual({ axis: "x" });
  });
});
