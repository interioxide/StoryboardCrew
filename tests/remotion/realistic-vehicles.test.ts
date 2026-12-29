import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { VEHICLE_SPECS } from "../../remotion/lib/dressing.js";
import type { House } from "../../remotion/lib/realisticHouse.js";
import { buildBus, buildCar, buildJeepney, buildMotorcycle } from "../../remotion/lib/realisticVehicles.js";
import { VEHICLE_SCALE_TABLE } from "../../remotion/lib/vehicleScale.js";

const box = (h: House, of?: string): THREE.Box3 => {
  const all = new THREE.Box3();
  for (const p of h.parts) {
    const at = p.geo.getAttribute("position") as THREE.BufferAttribute;
    const n = p.geo.getAttribute("normal");
    expect(at.array.every(v => Number.isFinite(v)), p.pattern).toBe(true);
    for (let i = 0; i < n.count; i += 7) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)), p.pattern).toBeCloseTo(1, 2);
    if (!of || p.pattern === of) all.union(new THREE.Box3().setFromBufferAttribute(at));
  }
  return all;
};
const triangles = (h: House) => h.parts.reduce((sum, p) => sum + (p.geo.index?.count ?? p.geo.getAttribute("position").count) / 3, 0);

describe("realistic road vehicles", () => {
  const { sedan, motorcycle } = VEHICLE_SPECS;
  const [bus, jeepney] = [VEHICLE_SCALE_TABLE.bus!, VEHICLE_SCALE_TABLE.jeepney!];
  // [what, build, length, height, room for mirrors and aerials]
  const ALL = [
    ["car", buildCar, sedan.length, sedan.height],
    ["motorcycle", buildMotorcycle, motorcycle.length, motorcycle.height],
    ["bus", buildBus, bus.length / bus.renderScale, 2],
    ["jeepney", buildJeepney, 4.8, 2.4],
  ] as const;
  for (const [name, build, length, height] of ALL) it(`${name} stands on its tyres at the size scenes are laid out for`, () => {
    const b = box(build("#A3302A"));
    expect(b.min.y).toBeGreaterThan(-0.01);
    expect(b.min.y).toBeLessThan(0.01);
    expect(Math.abs(b.max.x - b.min.x - length) / length).toBeLessThan(0.12);
    expect(Math.abs(b.max.y - height) / height).toBeLessThan(0.12);
    // The same on both sides, as nothing is left off one of them.
    expect(b.max.z + b.min.z).toBeCloseTo(0, 1);
  });

  for (const [name, build] of ALL) it(`${name} has its headlamps at +x and its tail lamps behind`, () => {
    const h = build("#A3302A");
    expect(box(h, "lamp").max.x).toBeGreaterThan(0.6);
    expect(box(h, "tail").min.x).toBeLessThan(-0.6);
  });

  it("uses a light car for views from high up", () => {
    const [near, far] = [buildCar("#A3302A"), buildCar("#A3302A", true)];
    expect(triangles(far)).toBeLessThan(triangles(near) / 15);
    expect(box(far).max.x).toBeCloseTo(box(near).max.x, 0);
  });

  it("builds each colour once", () => {
    expect(buildCar("#123456")).toBe(buildCar("#123456"));
    expect(buildCar("#123456")).not.toBe(buildCar("#654321"));
  });
});
