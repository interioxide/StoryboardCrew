import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MachineSheetSchema } from "../../src/script/machineSheet.js";
import { modelErrors } from "../../src/script/modelChecks.js";
import { ModelFileSchema } from "../../src/script/modelFile.js";
import { ModelViewSchema, Scene3dSchema } from "../../src/script/scriptJson.js";

const doc = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8");
const example = (name: string) => {
  const found = doc.match(new RegExp("```json " + name.replace(".", "\\.") + "\\n([\\s\\S]*?)```"));
  if (!found) throw new Error(`SCRIPT_SYNTAX.md has no ${name} example`);
  return JSON.parse(found[1]!) as unknown;
};

describe("documented model examples", () => {
  it("validate together", () => {
    const file = ModelFileSchema.parse(example("model.json"));
    const sheet = MachineSheetSchema.parse(example("machine-sheet.json"));
    const research = Object.values(sheet.values).map(v => v.source ?? "").join(" ");
    const scenes = Object.keys(file.models).map(name => ({ id: name, scene3d: { model: ModelViewSchema.parse({ name }) } }));
    expect(modelErrors(scenes, { file }, { sheet }, research)).toEqual([]);
  });

  it("include a scene that validates against them", () => {
    const file = ModelFileSchema.parse(example("model.json"));
    const sheet = MachineSheetSchema.parse(example("machine-sheet.json"));
    const research = Object.values(sheet.values).map(v => v.source ?? "").join(" ");
    const scene = Scene3dSchema.parse(example("scene3d"));
    expect(modelErrors([{ id: "s1", scene3d: scene }], { file }, { sheet }, research)).toEqual([]);
  });
});
