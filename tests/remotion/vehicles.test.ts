import { describe, expect, test } from "vitest";
import { DRESSING_FOOTPRINT, VEHICLE_SPECS } from "../../remotion/lib/dressing.js";
import { DressingItemSchema } from "../../src/script/scriptJson.js";

describe("sculpted car and motorcycle illustrations", () => {
  test("sedan and motorcycle tires rest exactly on y = 0", () => {
    expect(VEHICLE_SPECS.sedan.wheelCenterY - VEHICLE_SPECS.sedan.wheelRadius).toBeCloseTo(0, 5);
    expect(VEHICLE_SPECS.motorcycle.wheelCenterY - VEHICLE_SPECS.motorcycle.wheelRadius).toBeCloseTo(0, 5);
  });

  test("car and motorcycle are registered in schema and dressing footprints", () => {
    expect(DressingItemSchema.parse({ kind: "car", pos: [0, 0, 0] }).kind).toBe("car");
    expect(DressingItemSchema.parse({ kind: "motorcycle", pos: [2, 0, 0] }).kind).toBe("motorcycle");
    expect(DRESSING_FOOTPRINT.car[0]).toBeCloseTo(VEHICLE_SPECS.sedan.length, 2);
    expect(DRESSING_FOOTPRINT.motorcycle[0]).toBeCloseTo(VEHICLE_SPECS.motorcycle.length, 2);
  });
});
