import { CUTAWAY_MOVES, cutawayFlight, pierShake } from "../../remotion/lib/model/cutawayCamera.js";
import { describe, expect, it } from "vitest";
import { bedAt, PIER_SHOTS, PIER_SPOTS, pierErrors, pierSection, pierShot, pierSpot, type PierFigures } from "../../remotion/lib/model/pierSection.js";
import { expandModelFile, modelErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const figures: PierFigures = {
  depth: 9.2, soil: 20, pile: { diameter: 2.5, length: 38, spacing: 6.25, row: 3 }, dam: { width: 20.05, embed: 14, above: 0.8 },
  seal: 3, cap: { width: 17, height: 4 }, pier: { width: 4, height: 16 }, span: 55, girder: 3,
};

describe("a bridge pier cut open", () => {
  const s = pierSection(figures);

  it("stands its piles evenly about the middle, inside the steel wall", () => {
    expect(s.piles.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 9);
    for (const x of s.piles) expect(Math.abs(x) + figures.pile.diameter / 2).toBeLessThan(s.wall);
    expect(s.piles).toContain(s.lead);
  });

  it("takes the piles through the loose ground and the road above the water", () => {
    expect(s.tip).toBeLessThan(-figures.soil);
    expect(s.pierTop).toBeGreaterThan(figures.depth);
  });

  it("digs the bed deepest beside the pier", () => {
    expect(bedAt(s, 3, 1)).toBeLessThan(bedAt(s, 3, 0) - 2);
    expect(bedAt(s, 40, 1)).toBeCloseTo(bedAt(s, 40, 0), 2);
  });

  it("gives every spot and shot a real place", () => {
    for (const spot of PIER_SPOTS) expect(pierSpot(s, spot).every(Number.isFinite)).toBe(true);
    for (const shot of PIER_SHOTS) { const b = pierShot(s, shot); expect(b.max[0]).toBeGreaterThan(b.min[0]); expect(b.max[1]).toBeGreaterThan(b.min[1]); }
  });

  it("refuses what could not be built", () => {
    expect(pierErrors(figures)).toEqual([]);
    expect(pierErrors({ ...figures, cap: { width: 12, height: 4 } })[0]).toContain("narrower than its row");
    expect(pierErrors({ ...figures, cap: { width: 21, height: 4 } })[0]).toContain("does not fit");
  });
});

describe("a pier cutaway in a script", () => {
  const { example } = readReadyMade("river-pier");
  const read = expandModelFile({ version: 1, models: { pier: { use: "river-pier" }, dam: { use: "gravity-dam" } } });
  const check = (model: Record<string, unknown>) => modelErrors(
    [{ id: "s1", scene3d: { model: ModelViewSchema.parse({ name: "pier", ...model }) } }], read, { sheet: example }, "",
  ).filter(e => e.startsWith("scene s1"));

  it("accepts a step and its close-up", () => {
    expect(check({ works: { show: [{ item: "casing" }, { item: "drill", atWord: 1 }] }, zoom: { part: "pile", direction: "in" }, labels: [{ part: "pier", text: "Drill", spot: "drill" }] })).toEqual([]);
  });

  it("wants a pier, its earlier steps and its own spots", () => {
    expect(check({ name: "dam", works: {} })[0]).toContain("needs a bridge pier model");
    expect(check({ works: { show: [{ item: "pump" }, { item: "seal" }] } })[0]).toContain('"pump" comes after "sheets"');
    expect(check({ works: {}, labels: [{ part: "pier", text: "Gate", spot: "gate" }] })[0]).toContain('no spot "gate"');
  });
});

describe("pier camera", () => {
  it("keeps every flight on the open side of the cut, moving smoothly", () => {
    for (const move of CUTAWAY_MOVES) {
      let last = cutawayFlight(move, 0);
      for (let i = 1; i <= 100; i++) {
        const now = cutawayFlight(move, i / 100);
        expect(Math.abs(now.azimuth)).toBeLessThanOrEqual(30);
        expect(now.elevation).toBeGreaterThan(-10);
        expect(now.elevation).toBeLessThan(40);
        expect(Math.abs(now.azimuth - last.azimuth)).toBeLessThan(2);
        expect(Math.abs(now.closer - last.closer)).toBeLessThan(0.03);
        last = now;
      }
    }
  });

  it("shakes only while something is being driven, and the same way every time", () => {
    const going = (u: number) => (item: string) => (item === "sheets" ? u : 0);
    expect(Math.hypot(...pierShake(1, going(1)))).toBe(0);
    expect(Math.hypot(...pierShake(1, going(0)))).toBe(0);
    expect(Math.hypot(...pierShake(1, going(0.5)))).toBeGreaterThan(0);
    expect(pierShake(1.3, going(0.5))).toEqual(pierShake(1.3, going(0.5)));
  });
});
