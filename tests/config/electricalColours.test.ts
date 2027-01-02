import { describe, expect, it } from "vitest";
import { deltaE2000, toLab } from "../../remotion/lib/engineering/heat.js";
import { DEFAULT_STYLE_BIBLE } from "../../remotion/lib/styleBible.js";

const look = DEFAULT_STYLE_BIBLE.engineering;

/** Machado et al. (2009), severity 1, in linear RGB. */
const VISION = {
  "normal sight": [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const encode = (c: number) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
const channels = (hex: string) => [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16)));
const simulate = (hex: string, m: number[][]) =>
  `#${m.map(row => encode(row.reduce((s, k, i) => s + k * channels(hex)[i]!, 0)).toString(16).padStart(2, "0")).join("")}`;
const luminance = (hex: string) => channels(hex).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0);
const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

/** Colours that are read against each other in one picture. */
const TOGETHER = {
  wires: [look.wire_live, look.wire_neutral, look.wire_earth],
  poles: [look.pole_north, look.pole_south],
  charges: [look.charge_positive, look.charge_negative],
};

describe("electrical colours", () => {
  it.each(Object.entries(VISION))("stay apart under %s", (_name, m) => {
    for (const [group, colours] of Object.entries(TOGETHER)) {
      colours.forEach((a, i) => colours.slice(i + 1).forEach(b => {
        expect(deltaE2000(toLab(simulate(a, m)), toLab(simulate(b, m))), `${group}: ${a} and ${b}`).toBeGreaterThan(20);
      }));
    }
  });

  it("show current markers clearly on the stage", () => {
    expect(contrast(look.current_marker, look.backdrop)).toBeGreaterThan(3);
  });
});
