import { describe, expect, it } from "vitest";
import { assemble, type Assembly } from "../../remotion/lib/model/assemble.js";
import { press } from "../../remotion/lib/model/hydraulics.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { instanceBounds } from "../../remotion/lib/model/view.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

describe("hydraulics", () => {
  it("gives four times the force and a quarter of the travel on four times the area", () => {
    const out = press(10, [{ diameter: 20, travel: 1 }], 100);
    expect(out.forces[0]).toBeCloseTo(400);
    expect(out.inputTravel).toBeCloseTo(4);
  });

  const { model, example } = readReadyMade("disc-brake");
  const values = modelValues(resolveSheet(example));
  const assembly: Assembly = assemble(model, values);
  const face = (id: string, side: "min" | "max") => instanceBounds(assembly.instances.find(i => i.id === id)!)[side][0];
  // The disc's own faces, without its hub and studs.
  const rub = (side: 1 | -1) => assembly.instances.find(i => i.id === "disc")!.position[0] + (side * values.discThickness!) / 2;
  const pressed = selection(model, values, { "master.pressed": true });
  const released = selection(model, values, { "master.pressed": false });

  it("rests the pads clear of the disc and closes them only while pressed", () => {
    expect(assembly.errors).toEqual([]);
    expect(rub(-1) - face("innerPad", "max")).toBeCloseTo(0.2);
    expect(face("outerPad", "min") - rub(1)).toBeCloseTo(0.2);
    expect(pressed.shift.innerPad![0]).toBeCloseTo(0.2);
    expect(pressed.shift.outerPad![0]).toBeCloseTo(-0.2);
    expect(released.shift).toEqual({});
  });

  it("moves the small piston further, by the volume the big one takes, and stops the disc", () => {
    expect(pressed.shift.master![0]).toBeCloseTo(0.4 * (57 / 22.2) ** 2);
    expect(pressed.shift.pedal![0]).toBeCloseTo(pressed.shift.master![0]! * 3.5);
    expect(released.rpm.disc).toBe(600);
    expect(pressed.rpm.disc).toBe(0);
  });

  it("keeps the pedal clear of the booster even at its furthest", () => {
    const far = selection(model, values, { "master.pressed": true, "master.air": true });
    // Drawn ten times larger, as the scene shows it.
    const shown = { ...values, padGap: values.padGap! * 10 };
    const travel = selection(model, shown, { "master.pressed": true, "master.air": true }).shift.pedal![0]!;
    const at = assemble(model, shown).instances;
    const gap = instanceBounds(at.find(i => i.id === "booster")!).min[0] - instanceBounds(at.find(i => i.id === "pedal")!).max[0];
    expect(far.shift.pedal![0]).toBeGreaterThan(0);
    expect(travel).toBeLessThan(gap);
  });

  it("needs more pedal travel with air in the line", () => {
    const air = selection(model, values, { "master.pressed": true, "master.air": true });
    expect(air.shift.pedal![0]).toBeGreaterThan(pressed.shift.pedal![0]!);
    expect(air.shift.innerPad).toEqual(pressed.shift.innerPad);
    expect(air.late).toContain("innerPad");
  });
});
