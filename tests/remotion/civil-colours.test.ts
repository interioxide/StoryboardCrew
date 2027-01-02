import { describe, expect, it } from "vitest";
import { ENGINEERING_FINISHES } from "../../remotion/lib/materials.js";
import { EngineeringSchema } from "../../src/config/styleBibleTypes.js";

/** Machado, Oliveira and Fernandes (2009), full severity, applied to linear RGB. */
const SIGHT = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
} as const;

function lab(hex: string, matrix: readonly (readonly number[])[]): [number, number, number] {
  const linear = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = matrix.map(row => Math.min(1, Math.max(0, row.reduce((sum, k, i) => sum + k * linear[i]!, 0))));
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r! + 0.3576 * g! + 0.1805 * b!) / 0.95047);
  const y = f(0.2126 * r! + 0.7152 * g! + 0.0722 * b!);
  const z = f((0.0193 * r! + 0.1192 * g! + 0.9505 * b!) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const apart = (a: string, b: string, m: readonly (readonly number[])[]) => Math.hypot(...lab(a, m).map((v, i) => v - lab(b, m)[i]!));

const look = EngineeringSchema.parse({});
const materials = ["concrete", "reinforcing-steel", "brick", "timber", "glass", "soil", "water", "mineral-wool", "plaster", "clay"] as const;

describe.each(Object.entries(SIGHT))("colours with %s", (_, matrix) => {
  it("tells a pull from a push", () => {
    expect(apart(look.force_pull, look.force_push, matrix)).toBeGreaterThan(40);
  });

  it("tells the building materials apart", () => {
    materials.forEach((a, i) => materials.slice(i + 1).forEach(b => {
      expect(apart(ENGINEERING_FINISHES[a].color, ENGINEERING_FINISHES[b].color, matrix), `${a} and ${b}`).toBeGreaterThan(9);
    }));
  });
});
