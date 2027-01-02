import { describe, expect, it } from "vitest";
import { findVehicleCollisions, isVehicleProp, resolveVehicleOverlaps } from "../../remotion/lib/obstacles3d.js";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";

const p = (over: Partial<Prop3dSpec> & Pick<Prop3dSpec, "type" | "x" | "z">): Prop3dSpec => ({
  y: 0,
  rotY: 0,
  scale: 1,
  ...over,
} as Prop3dSpec);

describe("vehicle OBB collision detection and auto-separation", () => {
  it("classifies built-in and model land vehicles cleanly", () => {
    expect(isVehicleProp(p({ type: "jeepney", x: 0, z: 0 }))).toBe(true);
    expect(isVehicleProp(p({ type: "bus", x: 0, z: 0 }))).toBe(true);
    expect(isVehicleProp(p({ type: "train", x: 0, z: 0 }))).toBe(true);
    expect(isVehicleProp(p({ type: "model", model: "sedan-car", x: 0, z: 0 }))).toBe(true);
    expect(isVehicleProp(p({ type: "cash-stack", x: 0, z: 0 }))).toBe(false);
    expect(isVehicleProp(p({ type: "flag", x: 0, z: 0 }))).toBe(false);
    expect(isVehicleProp(p({ type: "model", model: "wooden-boat", x: 0, z: 0 }))).toBe(false);
  });

  it("reports zero collisions for well-spaced vehicles", () => {
    const props = [
      p({ type: "model", model: "sedan-car", x: -4, z: 0, rotY: Math.PI / 2 }),
      p({ type: "jeepney", x: 4, z: 0, rotY: 0 }),
      p({ type: "bus", x: 0, z: -6, rotY: 0 }),
    ];
    expect(findVehicleCollisions(props)).toEqual([]);
  });

  it("detects overlapping rotated vehicles and separates them cleanly", () => {
    const props = [
      p({ type: "model", model: "sedan-car", x: 0, z: 0, rotY: Math.PI / 2 }),
      p({ type: "model", model: "sedan-car", x: 2.0, z: 0, rotY: Math.PI / 2 }),
      p({ type: "jeepney", x: 1.0, z: 0.4, rotY: 0 }),
    ];
    const before = findVehicleCollisions(props);
    expect(before.length).toBeGreaterThan(0);

    const separated = resolveVehicleOverlaps(props);
    expect(findVehicleCollisions(separated)).toEqual([]);
  });

  it("separates coincident identical vehicles deterministically without NaN", () => {
    const props = [
      p({ type: "car", x: 0, z: 0 }),
      p({ type: "car", x: 0, z: 0 }),
    ];
    const separated = resolveVehicleOverlaps(props);
    for (const v of separated) {
      expect(Number.isFinite(v.x)).toBe(true);
      expect(Number.isFinite(v.z)).toBe(true);
    }
    expect(findVehicleCollisions(separated)).toEqual([]);
  });
});
