import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildAirliner, buildFighter, buildHelicopter, buildRotor, buildTailRotor, ROTOR } from "../../remotion/lib/realisticAircraft.js";
import { VEHICLE_SPECS } from "../../remotion/lib/dressing.js";
import type { House } from "../../remotion/lib/realisticHouse.js";
import { buildBus, buildCar, buildJeepney, buildMotorcycle } from "../../remotion/lib/realisticVehicles.js";
import { buildTrack, buildTrain, onTrack, RAIL_TOP, TRACK_HALF } from "../../remotion/lib/realisticTrain.js";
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

describe("realistic aircraft", () => {
  // [what, build, length, span, bottom] in the props' own units.
  const ALL = [
    ["airplane", buildAirliner, 5.3, 4.4, -0.6],
    ["fighter-jet", buildFighter, 4.4, 3.05, -0.27],
    ["helicopter", buildHelicopter, 3.85, 1.1, -0.22],
  ] as const;
  for (const [name, build, length, span, bottom] of ALL) it(`${name} keeps its size, with green on its right and red on its left`, () => {
    const h = build("#8A9299");
    const b = box(h);
    expect(b.max.x - b.min.x).toBeCloseTo(length, 0);
    expect(b.max.z - b.min.z).toBeCloseTo(span, 0);
    expect(Math.abs(b.min.y - bottom)).toBeLessThan(0.06);
    expect(b.max.z + b.min.z).toBeCloseTo(0, 1);
    const lamps = h.parts.filter(p => p.pattern === "tail").map(p => new THREE.Box3().setFromBufferAttribute(p.geo.getAttribute("position") as THREE.BufferAttribute));
    expect(lamps.some(l => l.min.z > 0.4)).toBe(true);
    expect(triangles(h)).toBeLessThan(150_000);
  });

  it("turns rotors about their own middle, clear of the cabin", () => {
    const [main, tail] = [box(buildRotor()), box(buildTailRotor())];
    expect(main.max.x).toBeCloseTo(-main.min.x, 1);
    expect(tail.max.x).toBeCloseTo(-tail.min.x, 1);
    expect(ROTOR[1] + main.min.y).toBeGreaterThan(1.12);
  });
});

describe("a realistic train and its track", () => {
  it("stands on its wheels at the size scenes are laid out for", () => {
    const b = box(buildTrain("#E9EBEB"));
    const { length, width, renderScale } = VEHICLE_SCALE_TABLE.train!;
    expect(Math.abs((b.max.x - b.min.x) * renderScale - length) / length).toBeLessThan(0.08);
    expect(Math.abs((b.max.z - b.min.z) * renderScale - width) / width).toBeLessThan(0.12);
    // Only the wheels' flanges reach below the top of the rails.
    expect(b.min.y).toBeGreaterThan(-0.025);
    expect(b.min.y).toBeLessThan(0.001);
  });
  it("lays rails to the height the wheels run at, on stone that meets the ground", () => {
    const b = box(buildTrack());
    expect(b.max.y).toBeCloseTo(RAIL_TOP, 2);
    expect(b.min.y).toBeLessThan(0);
    expect(b.max.x).toBeCloseTo(TRACK_HALF, 1);
    // The stone faces up.
    const n = buildTrack().parts.find(p => p.pattern === "ballast")!.geo.getAttribute("normal");
    expect(Array.from({ length: n.count }, (_, i) => n.getY(i)).every(y => y > 0)).toBe(true);
  });
  it("knows which ground is under a turned track", () => {
    const line = [{ x: 2, z: -3, turn: Math.PI / 2, scale: 2 }];
    expect(onTrack(line, 2, 20)).toBe(true);
    expect(onTrack(line, 20, -3)).toBe(false);
    expect(onTrack([{ ...line[0]!, turn: Math.PI / 4 }], 2 + 10, -3 - 10)).toBe(true);
    expect(onTrack([{ ...line[0]!, turn: Math.PI / 4 }], 2 + 10, -3 + 10)).toBe(false);
  });
});
