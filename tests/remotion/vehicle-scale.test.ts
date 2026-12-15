import { describe, expect, it } from "vitest";
import { getVehicleScale, isMonumentalProp, VEHICLE_SCALE_TABLE } from "../../remotion/lib/vehicleScale.ts";

describe("real-life vehicle and vessel scale registry", () => {
  it("defines realistic human-relative dimensions (1u ≈ 1m) for watercraft, land vehicles, and aircraft", () => {
    const galleon = getVehicleScale("ship", "renaissance");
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
});
