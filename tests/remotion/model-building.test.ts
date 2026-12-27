import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { instanceBounds, union } from "../../remotion/lib/model/view.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues, peelErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const built = (name: string) => {
  const { example } = readReadyMade(name);
  const model = expandModelFile({ version: 1, models: { m: { use: name } } }).file!.models.m!;
  const assembly = assemble(model, modelValues(resolveSheet(example)));
  expect(assembly.errors).toEqual([]);
  return { model, assembly, sheet: resolveSheet(example) };
};
const at = (house: ReturnType<typeof built>, id: string) => house.assembly.instances.find(i => i.id === id)!.position;
const step = (...parts: string[]) => ({ parts, atPct: 0 });

describe.each([
  ["house-timber", ["lining", "frame", "sheathing", "cladding"], "studs", "timber"],
  ["house-block", ["lining", "frame", "insulation", "cladding"], "blocks", "concrete"],
])("%s", (name, inToOut, build, material) => {
  const house = built(name);

  it("stands its wall layers in their real order, inside to outside", () => {
    const depth = inToOut.map(id => at(house, id)[2]);
    expect(depth).toEqual([...depth].sort((a, b) => a - b));
  });

  it("follows the house type", () => {
    const frame = house.model.parts.find(p => p.id === "frame")!;
    expect(frame.options.build).toBe(build);
    expect(frame.material).toBe(material);
  });

  it("peels from the outside in, and refuses to take a support off first", () => {
    const layers = ["roof", "cladding", ...(name === "house-timber" ? ["sheathing"] : [])];
    expect(peelErrors(house.model, layers.map(id => step(id)))).toEqual([]);
    expect(peelErrors(house.model, [step("frame")])).toContain("the peel takes frame off while roof, which rests on it, is still there");
  });
});

describe("the office tower", () => {
  it("runs its lift up the building, not out through the side", () => {
    const tower = built("office-tower");
    const slide = tower.assembly.motion.lift!.slide;
    expect([slide[0], slide[2]]).toEqual([0, 0]);
    expect(slide[1]).toBeGreaterThan(0);
  });

  it("draws as many storeys as the sheet says, to the sheet's height", () => {
    const tower = built("office-tower");
    const floors = tower.assembly.instances.find(i => i.id === "floors")!;
    expect(floors.kind.shapes(floors.context)).toHaveLength(40);
    expect(tower.sheet.height!.value).toBe(160);
    const box = [floors, tower.assembly.instances.find(i => i.id === "columns")!].map(instanceBounds).reduce(union);
    expect(box.max[1] - box.min[1]).toBeCloseTo(160_000, 3);
  });
});
