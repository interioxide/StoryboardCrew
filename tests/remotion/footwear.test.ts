import { describe, expect, test } from "vitest";
import { FOOTWEAR_ANKLE_OFFSET_X, MAX_ANKLE_BEND, footwearShaftRotZ, hasBootShaft, resolveFootwearFlipX, resolveFootwearRotZ } from "../../remotion/lib/footwear.js";

describe("footwear alignment and ankle pivot", () => {
  test("FOOTWEAR_ANKLE_OFFSET_X aligns ankle center to local origin", () => {
    expect(FOOTWEAR_ANKLE_OFFSET_X).toBeCloseTo(0.042, 4);
  });

  test("resolveFootwearFlipX uses symmetric outward stance in front view and profile direction in side/3/4 views", () => {
    expect(resolveFootwearFlipX(0, "L")).toBe(-1);
    expect(resolveFootwearFlipX(0, "R")).toBe(1);
    expect(resolveFootwearFlipX(1, "L")).toBe(1);
    expect(resolveFootwearFlipX(1, "R")).toBe(1);
    expect(resolveFootwearFlipX(-1, "L")).toBe(-1);
    expect(resolveFootwearFlipX(-1, "R")).toBe(-1);
  });

  test("resolveFootwearRotZ keeps flat sole on upright ground stance and aligns smoothly with diagonal shins mid-air", () => {
    // Upright ground stance stays flat
    expect(resolveFootwearRotZ(0.1, 0, 0)).toBe(0);
    // Striding heel-toe pitch preserved when grounded
    expect(resolveFootwearRotZ(0.2, 0.18, 0)).toBeCloseTo(0.18, 4);
    // Steep diagonal shin on ground gets subtle clamped relief
    expect(resolveFootwearRotZ(-0.9, 0, 0)).toBeLessThan(-0.1);
    expect(resolveFootwearRotZ(-0.9, 0, 0)).toBeGreaterThanOrEqual(-0.22);
    // Airborne leap aligns footwear smoothly with shin angle
    expect(resolveFootwearRotZ(-0.9, 0, 1)).toBeCloseTo(-0.468, 3);
    expect(resolveFootwearRotZ(0.8, 0, 1)).toBeCloseTo(0.416, 3);
  });

  test("hasBootShaft flags only tall-shaft styles", () => {
    for (const s of ["boots", "combat-boots", "greaves"]) expect(hasBootShaft(s)).toBe(true);
    for (const s of ["shoes", "sneakers", "barefoot", "sandals", "waraji", undefined]) expect(hasBootShaft(s)).toBe(false);
  });

  test("footwearShaftRotZ makes the boot shaft run along the shin in world space for every flip and foot pitch", () => {
    // World direction of the shaft = R(shoeRotZ) · S(flipX) · R(local)(0, 1); it must equal the shin's ankle→knee (0, 1) rotated by shinAngle.
    const worldShaftDir = (local: number, shoeRotZ: number, flipX: -1 | 1): [number, number] => {
      const lx = -Math.sin(local) * flipX;
      const ly = Math.cos(local);
      return [lx * Math.cos(shoeRotZ) - ly * Math.sin(shoeRotZ), lx * Math.sin(shoeRotZ) + ly * Math.cos(shoeRotZ)];
    };
    for (const shin of [-0.7, -0.3, 0, 0.25, 0.6]) {
      for (const shoeRot of [-0.2, 0, 0.15]) {
        for (const flip of [-1, 1] as const) {
          const [x, y] = worldShaftDir(footwearShaftRotZ(shin, shoeRot, flip), shoeRot, flip);
          expect(x).toBeCloseTo(-Math.sin(shin), 6);
          expect(y).toBeCloseTo(Math.cos(shin), 6);
        }
      }
    }
    // Straight shin over a flat foot: no ankle bend
    expect(footwearShaftRotZ(0, 0, 1)).toBe(0);
    // Extreme poses never fold the boot past the ankle limit
    expect(footwearShaftRotZ(2.4, 0, 1)).toBe(MAX_ANKLE_BEND);
    expect(footwearShaftRotZ(2.4, 0, -1)).toBe(-MAX_ANKLE_BEND);
  });
});
