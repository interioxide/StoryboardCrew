import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { collision } from "../../remotion/lib/model/collide.js";
import { electricalAngle, fieldAngle, fieldLines, phaseCurrents, slotPhase } from "../../remotion/lib/model/electric.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

describe("rotating field", () => {
  it("points where the three phase currents put it", () => {
    for (const angle of [0, 0.7, 2.5, -1.2]) expect(turn(fieldAngle(phaseCurrents(angle)) - angle)).toBeCloseTo(0, 9);
    expect(phaseCurrents(1.3).reduce((a, b) => a + b)).toBeCloseTo(0, 9);
  });

  it("pulls the rotor forward when driving and back when generating", () => {
    const pull = (braking: boolean) => turn(electricalAngle(0.3, 8, braking) - 0.3 * 4);
    expect(pull(false)).toBeGreaterThan(0);
    expect(pull(true)).toBeCloseTo(-pull(false), 9);
  });

  it("shares the slots evenly between the phases", () => {
    const slots = Array.from({ length: 48 }, (_, k) => slotPhase(k, 48, 8));
    for (const phase of [0, 1, 2]) {
      const own = slots.filter(s => s.phase === phase);
      expect(own).toHaveLength(16);
      expect(own.filter(s => s.sign > 0)).toHaveLength(8);
    }
  });
});

describe("field lines", () => {
  const lines = fieldLines(8, 52);
  const pole = (x: number, y: number) => (((Math.round((Math.atan2(y, x) / (2 * Math.PI)) * 8) % 8) + 8) % 8);

  it("join a north pole to a south pole", () => {
    expect(lines.length).toBeGreaterThanOrEqual(12);
    for (const line of lines) {
      expect(pole(...line[0]!) % 2).toBe(0);
      expect(pole(...line.at(-1)!) % 2).toBe(1);
    }
  });

  it("never cross", () => {
    const side = (a: [number, number], b: [number, number], c: [number, number]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    const crosses = (a: [number, number][], b: [number, number][]) => a.slice(1).some((q, i) => b.slice(1).some((s, j) => {
      const [p, r] = [a[i]!, b[j]!];
      return side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
    }));
    // Lines meet at the poles themselves, so only the stretch between is compared.
    const middle = lines.map(l => l.slice(8, -8));
    middle.forEach((a, i) => middle.slice(i + 1).forEach(b => expect(crosses(a, b)).toBe(false)));
  });
});

describe("motor models", () => {
  const load = (name: string) => {
    const ready = readReadyMade(name);
    return { model: ready.model, values: modelValues(resolveSheet(ready.example)), sheet: resolveSheet(ready.example) };
  };

  it("turns a four-pole field at 1,500 rpm on 50 Hz, and the induction rotor 3% behind it", () => {
    const { sheet, model, values } = load("induction-motor");
    expect(sheet.fieldSpeed!.value).toBeCloseTo(1500, 6);
    expect(sheet.rotorSpeed!.value).toBeCloseTo(1455, 6);
    const { motion } = assemble(model, values);
    expect([motion.field!.rpm, motion.shaft!.rpm]).toEqual([1500, 1455]);
  });

  it("keeps the real turn count while drawing fewer", () => {
    const { model, values } = load("ev-motor");
    const winding = assemble(model, values).instances.find(i => i.id === "windingA")!;
    expect(winding.context.values.turns).toBeGreaterThan(winding.context.values.drawn!);
  });

  it("marks braking in the brake state only", () => {
    const { model, values } = load("ev-motor");
    expect(selection(model, values, { "stator.braking": true }).braking).toBe(true);
    expect(selection(model, values, { "stator.braking": false }).braking).toBeUndefined();
  });

  it.each(["ev-motor", "generator", "induction-motor"])("%s turns without parts passing through each other", name => {
    const { model, values } = load(name);
    expect(collision(assemble(model, values))).toBeNull();
  });
});
