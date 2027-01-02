import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { boreAt, borePoint, PUSH_END, soilRemoved } from "../../remotion/lib/model/tbm.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const sheet = resolveSheet(readReadyMade("tunnel-boring-machine").example);
const model = expandModelFile({ version: 1, models: { m: { use: "tunnel-boring-machine" } } }).file!.models.m!;
const assembly = assemble(model, modelValues(sheet));
const x = (part: string) => assembly.instances.find(i => i.part === part)!.position[0];

describe("tunnel boring machine", () => {
  it("runs from the face to the tail in its real order", () => {
    const order = ["face", "tools", "cutterhead", "screw", "shield", "erector", "jacks", "lining", "gear"];
    const faceToTail = order.filter(p => p !== "screw" && p !== "shield").map(x);
    expect(faceToTail.slice(0, 4)).toEqual([...faceToTail.slice(0, 4)].sort((a, b) => b - a));
    expect(x("jacks")).toBeGreaterThan(x("gear"));
    expect(x("shield")).toBeGreaterThan(x("jacks"));
  });

  it("builds one ring for each ring width it advances", () => {
    for (const cycles of [1, 2, 3]) expect(boreAt(cycles)).toMatchObject({ advance: cycles, rings: cycles });
  });

  it("stands still while a ring is built", () => {
    const at = [PUSH_END, 0.6, 0.8, 0.99].map(p => boreAt(2 + p));
    expect(new Set(at.map(a => a.advance))).toEqual(new Set([3]));
    expect(at.every(a => !a.cutting)).toBe(true);
    expect(boreAt(2.25)).toMatchObject({ advance: 2.5, rings: 2, cutting: true });
  });

  const part = { min: 100, max: 200, axis: [65, -5] as [number, number] };

  it("turns the cutterhead about its own axis, not the model's origin", () => {
    const [x, y, z] = borePoint("head", [150, 105, -5], part, boreAt(0.25), 10, Math.PI / 2);
    expect(x).toBeCloseTo(155, 6);
    expect([y, z]).toEqual([expect.closeTo(65, 6), expect.closeTo(35, 6)]);
  });

  it("eats the ground ahead from its near end and keeps the jacks on the last ring", () => {
    expect(borePoint("ahead", [100, 0, 0], part, boreAt(1), 10, 0)[0]).toBe(110);
    expect(borePoint("ahead", [180, 0, 0], part, boreAt(1), 10, 0)[0]).toBe(180);
    const pushing = boreAt(0.25);
    expect(borePoint("jacks", [100, 0, 0], part, pushing, 10, 0)[0]).toBe(100);
    expect(borePoint("jacks", [200, 0, 0], part, pushing, 10, 0)[0]).toBe(205);
  });

  it("removes the cut area times the ring width, swollen by the loosening factor", () => {
    expect(soilRemoved(8, 1.5, 1.3)).toBeCloseTo((Math.PI / 4) * 64 * 1.5 * 1.3, 6);
    expect(sheet.soil!.value).toBeCloseTo(soilRemoved(8, 1.5, 1.3), 1);
  });
});
