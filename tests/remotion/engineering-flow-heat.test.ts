import { describe, expect, it } from "vitest";
import { dimensionOf, forceArrow, torqueArrow } from "../../remotion/lib/engineering/annotations.js";
import { chamberGas, flowMarkers, flowPath } from "../../remotion/lib/engineering/flow.js";
import { deltaE2000, heatColor, toLab } from "../../remotion/lib/engineering/heat.js";
import { layoutLabels, overlaps, type Box } from "../../remotion/lib/engineering/labelLayout.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";
import type { EngineDims } from "../../remotion/lib/engineering/kinematics.js";

const d: EngineDims = {
  bore: 50, stroke: 55.6, rodLength: 83.4, compressionRatio: 9,
  ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 40, evcAtdc: 12, sparkBtdc: 25,
  valveLift: 6, intakeValveDiameter: 24, exhaustValveDiameter: 21,
};

describe("gas flow", () => {
  it.each([["power", 90, false, false], ["exhaust", 270, false, true], ["intake", 450, true, false], ["compression", 640, false, false]])(
    "in the %s stroke", (_stroke, deg, intake, exhaust) => {
      expect(flowMarkers(d, "intake", deg).length > 0).toBe(intake);
      expect(flowMarkers(d, "exhaust", deg).length > 0).toBe(exhaust);
    });

  it("goes into the cylinder through the intake and out through the exhaust", () => {
    const inward = flowPath(d, "intake");
    const outward = flowPath(d, "exhaust");
    expect(Math.abs(inward.at(-1)![0])).toBeLessThan(Math.abs(inward[0]![0]));
    expect(Math.abs(outward.at(-1)![0])).toBeGreaterThan(Math.abs(outward[0]![0]));
    const a = flowMarkers(d, "intake", 450)[0]!;
    const b = flowMarkers(d, "intake", 452)[0]!;
    expect((b.pos[0] - a.pos[0]) * a.dir[0] + (b.pos[1] - a.pos[1]) * a.dir[1]).toBeGreaterThan(0);
  });

  it("carries more the further the valve lifts, and squeezes the trapped gas", () => {
    expect(flowMarkers(d, "intake", 480).length).toBeGreaterThan(flowMarkers(d, "intake", 355).length);
    expect(chamberGas(d, 700).density).toBeGreaterThan(chamberGas(d, 560).density);
    expect(chamberGas(d, 700).from).toBeGreaterThan(chamberGas(d, 560).from);
  });
});

describe("heat ramp", () => {
  const stops = DEFAULT_STYLE_BIBLE.engineering.heat_stops;
  /** Machado et al. (2009), severity 1, in linear RGB. */
  const DEFICIENCIES = {
    protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  };
  const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const encode = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
  const simulate = (hex: string, m: number[][]) => {
    const rgb = [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16)));
    return `#${m.map(row => encode(row.reduce((s, k, i) => s + k * rgb[i]!, 0)).toString(16).padStart(2, "0")).join("")}`;
  };

  it("measures colour difference as CIEDE2000", () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE2000(toLab("#A52C60"), toLab("#A52C60"))).toBe(0);
  });

  it.each(Object.entries(DEFICIENCIES))("stays in order under %s", (_name, m) => {
    const lightness = Array.from({ length: 11 }, (_, i) => toLab(simulate(heatColor(stops, i / 10), m))[0]);
    lightness.slice(1).forEach((l, i) => expect(l).toBeGreaterThan(lightness[i]!));
  });
});

describe("arrows and dimensions", () => {
  const gap = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

  it("pushes the piston toward the crank and turns the crank clockwise in the power stroke", () => {
    const f = forceArrow(d, 40, "piston")!;
    expect(f.to[1]).toBeLessThan(f.from[1]);
    const arc = torqueArrow(d, "crankshaft");
    const [a, b] = [arc[0]!, arc[1]!];
    expect(a[0] * b[1] - a[1] * b[0]).toBeLessThan(0);
  });

  it("shows the piston being pushed up while it compresses", () => {
    const f = forceArrow(d, 620, "piston")!;
    expect(f.to[1]).toBeGreaterThan(f.from[1]);
  });

  it("shows no force where there is none", () => {
    expect(forceArrow(d, 450, "piston")).toBeNull();
    expect(forceArrow(d, 270, "connecting-rod")).toBeNull();
    expect(forceArrow(d, 90, "intake-valve")).toBeNull();
    expect(forceArrow(d, 460, "intake-valve")).not.toBeNull();
  });

  it("measures exactly the sheet value", () => {
    for (const id of ["bore", "stroke", "rodLength", "intakeValveDiameter"] as const) {
      const p = dimensionOf(d, id).points;
      expect(gap(p[0]!, p[1]!)).toBeCloseTo(d[id], 9);
    }
    const arc = dimensionOf(d, "evoBbdc").points;
    const angle = (p: number[]) => (Math.atan2(p[0]!, p[1]!) * 180) / Math.PI;
    expect(((angle(arc.at(-1)!) - angle(arc[0]!)) + 360) % 360).toBeCloseTo(d.evoBbdc, 6);
  });
});

describe("label layout", () => {
  const check = (count: number, W: number, H: number) => {
    const area: Box = { x: 40, y: H * 0.08, w: W * 0.84, h: H * 0.54 };
    const notes: Box = { x: 40, y: H * 0.08, w: W * 0.45, h: H * 0.12 };
    const boxes = layoutLabels(
      Array.from({ length: count }, (_, i) => ({ anchor: [W / 2 + i * 6, H * 0.35] as [number, number], w: W * 0.34, h: H * 0.04, from: 0, to: 1 })),
      area, [notes],
    );
    boxes.forEach((b, i) => {
      expect(b.x >= area.x && b.x + b.w <= area.x + area.w && b.y >= area.y && b.y + b.h <= area.y + area.h).toBe(true);
      expect(overlaps(b, notes)).toBe(false);
      boxes.slice(i + 1).forEach(o => expect(overlaps(b, o)).toBe(false));
    });
  };

  it("never covers a labelled point, its own included", () => {
    const anchors: [number, number][] = [[960, 500], [1000, 520]];
    const boxes = layoutLabels(
      anchors.map(anchor => ({ anchor, w: 300, h: 60, from: 0, to: 1 })),
      { x: 40, y: 80, w: 1650, h: 730 }, [], { x: 300, y: 220, w: 1300, h: 600 },
    );
    for (const b of boxes) for (const [x, y] of anchors) expect(overlaps(b, { x, y, w: 0, h: 0 })).toBe(false);
  });

  it("keeps four labels on close parts apart in 9:16", () => check(4, 1080, 1920));
  it("keeps eight apart in 16:9", () => check(8, 1920, 1080));
});

describe("heat colours after the stage's tone mapping", () => {
  /** three.js NeutralToneMapping at exposure 1, in linear RGB. */
  const neutral = (c: number[]) => {
    const low = Math.min(...c);
    const offset = low < 0.08 ? low - 6.25 * low * low : 0.04;
    const out = c.map(v => v - offset);
    const peak = Math.max(...out);
    const start = 0.8 - 0.04;
    if (peak < start) return out;
    const newPeak = 1 - (1 - start) ** 2 / (peak + 1 - 2 * start);
    const g = 1 - 1 / (0.15 * (peak - newPeak) + 1);
    return out.map(v => v * (newPeak / peak) * (1 - g) + newPeak * g);
  };
  const toLinear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const toByte = (c: number) => Math.round(255 * Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  const rendered = (hex: string) =>
    `#${neutral([1, 3, 5].map(i => toLinear(parseInt(hex.slice(i, i + 2), 16)))).map(c => toByte(c).toString(16).padStart(2, "0")).join("")}`;

  it.each(DEFAULT_STYLE_BIBLE.engineering.heat_stops)("keeps %s within CIEDE2000 5 of the legend", stop => {
    expect(deltaE2000(toLab(stop), toLab(rendered(stop)))).toBeLessThan(5);
  });
});
