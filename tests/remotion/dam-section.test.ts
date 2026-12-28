import { describe, expect, it } from "vitest";
import { damSection, SECTION_SPOTS, sectionDimension, sectionShot, sectionSpot } from "../../remotion/lib/model/damSection.js";
import { expandModelFile, modelErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const figures = {
  base: 152, crest: 9.1, sill: 106.7, top: 115.8, depth: 110, width: 100,
  gate: { height: 8.5, length: 41.1 }, house: { length: 56, height: 52 },
};

describe("a gravity dam cut open", () => {
  const power = damSection(figures, "powerhouse");
  const spill = damSection(figures, "spillway");

  it("stands above the fullest water", () => {
    expect(power.crown).toBeGreaterThan(figures.top);
    expect(figures.sill + figures.gate.height).toBeGreaterThan(figures.depth);
  });

  it("cuts through a gate only in the spillway view", () => {
    expect(spill.bays[0]!.spill).toBe(true);
    expect(power.bays[0]!.spill).toBe(false);
    for (const s of [power, spill]) {
      expect(s.bays.at(-1)!.to).toBe(-figures.width);
      s.bays.slice(1).forEach((b, i) => expect(b.from).toBeCloseTo(s.bays[i]!.to, 9));
    }
  });

  it("measures the base at the bottom and the crest at the top", () => {
    const [a, b] = sectionDimension(power, "base");
    const [c, d] = sectionDimension(power, "crest");
    expect(b[0] - a[0]).toBeCloseTo(figures.base, 6);
    expect(d[0] - c[0]).toBeCloseTo(figures.crest, 6);
    expect(a[1]).toBeLessThan(0);
    expect(c[1]).toBeGreaterThan(power.crown);
  });

  it("runs the pipe downhill from under the water to the turbine", () => {
    expect(power.penstock[0]![1]).toBeLessThan(figures.depth);
    power.penstock.slice(1).forEach((p, i) => expect(p[1]).toBeLessThanOrEqual(power.penstock[i]![1]));
    expect(power.penstock.at(-1)).toEqual([power.turbine.x, power.turbine.y]);
  });

  it("points uplift under the dam and keeps the water's labels in the water", () => {
    expect(sectionSpot(power, "uplift", 110)[0]).toBeLessThan(figures.base);
    for (const spot of ["water", "surface", "deep"] as const) {
      const [x, y] = sectionSpot(power, spot, 60);
      expect(x).toBeLessThan(0);
      expect(y).toBeLessThan(60);
    }
    for (const spot of SECTION_SPOTS) expect(sectionSpot(power, spot, 110).every(Number.isFinite)).toBe(true);
  });

  it("closes in: every part's view is narrower than the whole", () => {
    const wide = (part?: string) => { const b = sectionShot(power, part); return b.max[0] - b.min[0]; };
    for (const part of ["reservoir", "dam", "gate", "rock", "powerhouse"]) expect(wide(part)).toBeLessThan(wide());
  });
});

describe("a dam section in a script", () => {
  const { example } = readReadyMade("gravity-dam");
  const read = expandModelFile({ version: 1, models: { dam: { use: "gravity-dam" }, arch: { use: "arch-dam" } } });
  const check = (model: Record<string, unknown>) => modelErrors(
    [{ id: "s1", scene3d: { model: ModelViewSchema.parse({ name: "dam", ...model }) } }], read, { sheet: example }, "",
  ).filter(e => e.startsWith("scene s1"));

  it("accepts a gravity dam and refuses an arch", () => {
    expect(check({ section: { show: [{ item: "penstock", atWord: 1 }] } })).toEqual([]);
    expect(check({ name: "arch", section: {} })[0]).toContain("needs a gravity dam");
  });

  it("keeps machines and gates to the cut that passes through them", () => {
    expect(check({ section: { through: "spillway", show: [{ item: "turbine" }] } })[0]).toContain('through "powerhouse"');
    expect(check({ section: {}, water: { gates: true } })[0]).toContain('through "spillway"');
  });

  it("takes a camera move, and stays steady without one", () => {
    const move = (section: object) => ModelViewSchema.parse({ name: "gravity-dam", section }).section?.move;
    expect(move({})).toBe("steady");
    expect(move({ move: "dive" })).toBe("dive");
    expect(() => move({ move: "spin" })).toThrow();
  });

  it("refuses a label spot without a section", () => {
    expect(check({ labels: [{ part: "dam", text: "Wall", spot: "crest" }] })[0]).toContain("needs a dam `section` view");
  });
});
