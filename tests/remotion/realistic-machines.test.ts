import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { House } from "../../remotion/lib/realisticHouse.js";
import { belt, buildLaunchMount, buildRocket, buildSatellite, buildTank, ENGINES, MOUNT } from "../../remotion/lib/realisticMachines.js";
import { VEHICLE_SCALE_TABLE } from "../../remotion/lib/vehicleScale.js";

const box = (h: House, of?: string): THREE.Box3 => {
  const all = new THREE.Box3();
  for (const p of h.parts) {
    const at = p.geo.getAttribute("position") as THREE.BufferAttribute;
    expect(at.array.every(n => Number.isFinite(n)), p.pattern).toBe(true);
    if (!of || p.pattern === of) all.union(new THREE.Box3().setFromBufferAttribute(at));
  }
  return all;
};
const triangles = (h: House) => h.parts.reduce((sum, p) => sum + (p.geo.index?.count ?? p.geo.getAttribute("position").count) / 3, 0);
/** The first face met that is seen from `from`. */
const seen = (h: House, from: readonly [number, number, number], way: readonly [number, number, number]) =>
  new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize()).intersectObjects(h.parts.map(p => new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial())))[0];

describe("realistic tank, rocket and satellite", () => {
  it("are light enough to render, and built once for each colour", () => {
    for (const h of [buildTank("#5A6140"), buildRocket("#E9EAE8"), buildSatellite("#D79A35"), buildLaunchMount()]) expect(triangles(h)).toBeLessThan(120_000);
    expect(buildTank("#5A6140")).toBe(buildTank("#5A6140"));
    expect(buildTank("#806B45")).not.toBe(buildTank("#5A6140"));
  });
  it("stands the tank on its tracks at the size scenes are laid out for", () => {
    const spec = VEHICLE_SCALE_TABLE.tank;
    const tracks = box(buildTank("#5A6140"), "rubber");
    expect(Math.abs(tracks.min.y)).toBeLessThan(0.03);
    const body = box(buildTank("#5A6140"), "armour");
    expect(Math.abs(body.max.z - body.min.z - spec.width) / spec.width).toBeLessThan(0.12);
    expect(body.max.x - body.min.x).toBeLessThan(spec.length * 1.15);
    expect(body.max.x).toBeGreaterThan(4);
  });
  it("shows the tank's armour from every side", () => {
    const tank = buildTank("#5A6140");
    // [from, towards, how far before the armour must stop the eye]
    for (const [from, way, far] of [[[0, 6, 0.9], [0, -1, 0], 4.6], [[-1, 2, 6], [0, 0, -1], 5.1], [[-1, 2, -6], [0, 0, 1], 5.1], [[-9, 1.35, 0.1], [1, 0, 0], 6], [[9, 0.7, 0.3], [-1, 0, 0], 6.1], [[9, 1.2, 0.6], [-1, 0, 0], 6.6], [[0.5, -2, 0.3], [0, 1, 0], 2.6]] as const) {
      const hit = seen(tank, from, way);
      expect(hit, String(from)).toBeDefined();
      expect(hit!.distance, String(from)).toBeLessThan(far);
    }
  });
  it("spaces track links evenly round the wheels", () => {
    const links = belt([[2, 1, 0.5], [-2, 1, 0.5]], 40);
    const gaps = links.map((p, i) => Math.hypot(p.x - links[(i + 1) % 40]!.x, p.y - links[(i + 1) % 40]!.y));
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.02);
  });
  it("has the rocket's engines at x = 0, where its flames begin, and stands it on its mount", () => {
    const rocket = buildRocket("#E9EAE8");
    const all = box(rocket);
    expect(all.min.x).toBeGreaterThan(-0.02);
    expect(all.max.x).toBeCloseTo(3.94, 1);
    for (const [y, z, r] of ENGINES) expect(seen(rocket, [-1, y + r * 0.6, z], [1, 0, 0])!.point.x).toBeLessThan(0.3);
    expect(MOUNT).toBeGreaterThan(0.38);
    expect(Math.abs(box(buildLaunchMount()).min.y)).toBeLessThan(0.01);
  });
  it("turns both of the satellite's wings the same way, cells to the sun", () => {
    const satellite = buildSatellite("#D79A35");
    const cells = satellite.parts.find(p => p.pattern === "solar")!.geo.getAttribute("normal");
    for (let i = 0; i < cells.count; i++) expect(cells.getZ(i)).toBeGreaterThan(0.8);
    const wings = box(satellite, "solar");
    expect(wings.max.x + wings.min.x).toBeCloseTo(0, 2);
  });
});
