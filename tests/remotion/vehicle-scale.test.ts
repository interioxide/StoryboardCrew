import { describe, expect, it } from "vitest";
import { computeOarTransform, getVehicleScale, isMonumentalProp, VEHICLE_SCALE_TABLE } from "../../remotion/lib/vehicleScale.ts";

describe("real-life vehicle and vessel scale registry", () => {
  it("defines realistic human-relative dimensions (1u ≈ 1m) for watercraft, land vehicles, and aircraft", () => {
    const galleon = getVehicleScale("ship", "renaissance");
    const earlyModernShip = getVehicleScale("ship", "early-modern");
    const turtleShip = getVehicleScale("turtle-ship", "early-modern");
    const panokseon = getVehicleScale("panokseon", "early-modern");
    const atakebune = getVehicleScale("atakebune", "early-modern");
    const cargo = getVehicleScale("ship", "modern");
    const warship = getVehicleScale("warship");
    const skiff = getVehicleScale("wooden-skiff");
    const fishing = getVehicleScale("fishing-boat");
    const bus = getVehicleScale("bus");
    const train = getVehicleScale("train");
    const airliner = getVehicleScale("airplane");

    expect(galleon).not.toBeNull();
    expect(galleon!.length).toBeGreaterThanOrEqual(14);
    expect(galleon!.width).toBeGreaterThanOrEqual(4.6);
    expect(galleon!.deckHalfX).toBeGreaterThanOrEqual(4.5);
    expect(galleon!.deckHalfZ).toBeGreaterThanOrEqual(2.0);
    expect(galleon!.monumental).toBe(true);
    expect(earlyModernShip!.length).toBe(galleon!.length);
    expect(turtleShip!.length).toBeGreaterThanOrEqual(20);
    expect(turtleShip!.monumental).toBe(true);
    expect(turtleShip!.roofEnclosed).toBe(true);
    expect(turtleShip!.deckHalfX).toBe(0);
    expect(panokseon!.length).toBeGreaterThanOrEqual(22);
    expect(panokseon!.monumental).toBe(true);
    expect(atakebune!.length).toBeGreaterThanOrEqual(18);
    expect(atakebune!.monumental).toBe(true);

    expect(cargo!.length).toBeGreaterThanOrEqual(18);
    expect(warship!.length).toBeGreaterThanOrEqual(18);
    expect(skiff!.length).toBeGreaterThanOrEqual(3.2);
    expect(skiff!.length).toBeLessThanOrEqual(4.5);
    expect(fishing!.length).toBeGreaterThanOrEqual(6.0);
    expect(fishing!.length).toBeLessThanOrEqual(8.0);

    expect(bus!.length).toBeGreaterThanOrEqual(10);
    expect(train!.length).toBeGreaterThanOrEqual(14);
    expect(airliner!.width).toBeGreaterThanOrEqual(20);
  });

  it("classifies large ships, trains, buses, and aircraft as monumental while keeping small boats and cars compact", () => {
    expect(isMonumentalProp({ type: "ship" }, "renaissance")).toBe(true);
    expect(isMonumentalProp({ type: "warship" })).toBe(true);
    expect(isMonumentalProp({ type: "airplane" })).toBe(true);
    expect(isMonumentalProp({ type: "bus" })).toBe(true);
    expect(isMonumentalProp({ type: "train" })).toBe(true);

    expect(isMonumentalProp({ type: "wooden-skiff" })).toBe(false);
    expect(isMonumentalProp({ type: "car" })).toBe(false);
    expect(isMonumentalProp({ type: "motorcycle" })).toBe(false);
    expect(isMonumentalProp({ type: "tree" })).toBe(false);
  });

  it("has positive boundingRadius and valid renderScale on every registered vehicle", () => {
    for (const [key, spec] of Object.entries(VEHICLE_SCALE_TABLE)) {
      expect(spec.boundingRadius, key).toBeGreaterThan(0);
      expect(spec.renderScale, key).toBeGreaterThan(0);
      expect(spec.totalHeight, key).toBeGreaterThanOrEqual(spec.height);
    }
  });

  it("anchors warship oars with upper butt inside the hull wall and lower blade outboard in water", () => {
    for (const side of [-1, 1] as const) {
      const hullZ = 3.2;
      const oar = computeOarTransform(hullZ, 2.0, -0.3, side, 2.4);
      // Verify Three.js +X rotation maps local +Y (top) inside hull and local -Y (bottom) outboard in water
      const half = oar.length * 0.5;
      const topY = oar.midY + half * Math.cos(oar.rotX);
      const topZ = oar.midZ + half * Math.sin(oar.rotX);
      const botY = oar.midY - half * Math.cos(oar.rotX);
      const botZ = oar.midZ - half * Math.sin(oar.rotX);
      expect(topY).toBeCloseTo(2.0, 4);
      expect(Math.abs(topZ)).toBeLessThan(hullZ);
      expect(botY).toBeCloseTo(-0.3, 4);
      expect(Math.abs(botZ)).toBeGreaterThan(hullZ + 2.0);
    }
  });
});
