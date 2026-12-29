import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { aerialCommunityLayout } from "../../remotion/lib/aerialLayout.js";
import { buildCity, buildOffice, cityBlocks } from "../../remotion/lib/realisticCity.js";
import type { House } from "../../remotion/lib/realisticHouse.js";
import * as small from "../../remotion/lib/realisticSmall.js";
import { buildSpaceship, buildSpaceStation, SHIP_ENGINES, TAIL_X } from "../../remotion/lib/realisticSpace.js";
import { buildMotorcycle, buildMotorcycleWheel, MOTORCYCLE } from "../../remotion/lib/realisticVehicles.js";
import { motorcycleFit } from "../../remotion/lib/rideFit.js";

const box = (h: House): THREE.Box3 => {
  const all = new THREE.Box3();
  for (const p of h.parts) {
    const at = p.geo.getAttribute("position") as THREE.BufferAttribute;
    expect(at.array.every(n => Number.isFinite(n)), p.pattern).toBe(true);
    all.union(new THREE.Box3().setFromBufferAttribute(at));
  }
  return all;
};
const triangles = (h: House) => h.parts.reduce((sum, p) => sum + (p.geo.index?.count ?? p.geo.getAttribute("position").count) / 3, 0);
const seen = (h: House, from: readonly [number, number, number], way: readonly [number, number, number]) =>
  new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize()).intersectObjects(h.parts.map(p => new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial())))[0];

describe("small items", () => {
  const c = small.SMALL_COLOR;
  const standing = { bed: small.buildFlowerBed(), pumpkin: small.buildPumpkin(c.pumpkin), fence: small.buildFence(c.fence), sign: small.buildSign(c.sign), can: small.buildTrashCan(c["trash-can"]), light: small.buildStreetlight(c.streetlight) };
  it("stand on the ground and are light enough to render", () => {
    for (const [name, h] of Object.entries(standing)) {
      expect(Math.abs(box(h).min.y), name).toBeLessThan(0.12);
      expect(triangles(h), name).toBeLessThan(60_000);
    }
    for (const h of [small.buildCalendar(c.calendar), small.buildWallPhone(c["wall-phone"]), small.buildFlowers(c.flowers, 0), small.buildFlowers(c.flowers, 1)]) { box(h); expect(triangles(h)).toBeLessThan(60_000); }
  });
  it("hangs the streetlight's lamp inside its head", () => {
    expect(box(standing.light).containsPoint(new THREE.Vector3(...small.STREET_LAMP))).toBe(true);
  });
});

describe("city from above", () => {
  it("builds both parts of every plan within the limit, on the ground, once for each plan", () => {
    for (const hasFrontWater of [false, true]) {
      const { buildings } = aerialCommunityLayout({ mode: "urban", hasFrontWater, hasBackWater: false, hasGroundRoad: false });
      const parts = [false, true].map(outer => cityBlocks(buildings, outer));
      expect(parts[0]!.length + parts[1]!.length).toBe(buildings.length);
      const built = parts.map(buildCity);
      expect(built.reduce((n, h) => n + triangles(h), 0)).toBeLessThan(400_000);
      const tallest = Math.max(...buildings.map(b => b.h));
      for (const h of built) if (h.parts.length) { expect(Math.abs(box(h).min.y)).toBeLessThan(0.3); expect(box(h).max.y).toBeLessThan(tallest + 6); }
      expect(buildCity(cityBlocks(buildings, false))).toBe(built[0]);
    }
  });
  it("closes a tower on every side and on top", () => {
    const tower = buildOffice("tower", "#7F98A6");
    const b = box(tower);
    const y = b.max.y * 0.35;
    for (const [from, way] of [[[9, y, 0.1], [-1, 0, 0]], [[-9, y, 0.1], [1, 0, 0]], [[0.1, y, 9], [0, 0, -1]], [[0.1, y, -9], [0, 0, 1]]] as const) expect(seen(tower, from, way)!.distance, String(from)).toBeLessThan(9);
    expect(seen(tower, [0.3, b.max.y + 5, 0.3], [0, -1, 0])!.point.y).toBeGreaterThan(y);
  });
});

describe("spaceship and space station", () => {
  it("are light enough to render and keep the size of the drawn ones", () => {
    const [ship, station] = [buildSpaceship("#E6EAEE"), buildSpaceStation("#E6EAEE")];
    for (const h of [ship, station]) expect(triangles(h)).toBeLessThan(120_000);
    expect(box(ship).max.x).toBeCloseTo(1.08, 1);
    const size = box(station).getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(3.46, 1);
    expect(size.z).toBeLessThan(2.9);
  });
  it("closes the ship's skin and begins each flame at an engine's mouth", () => {
    const ship = buildSpaceship("#E6EAEE");
    for (const [from, way, far] of [[[0, 3, 0.05], [0, -1, 0], 2.9], [[0, -3, 0.05], [0, 1, 0], 2.9], [[0, 0, 3], [0, 0, -1], 2.9], [[0, 0, -3], [0, 0, 1], 2.9], [[3, -0.05, 0.001], [-1, 0, 0], 2.1]] as const) expect(seen(ship, from, way)?.distance, String(from)).toBeLessThan(far);
    for (const [y, z, r] of SHIP_ENGINES) expect(seen(ship, [-3, y + r * 0.97, z], [1, 0, 0])!.point.x).toBeCloseTo(TAIL_X, 1);
  });
});

describe("a ridden motorcycle", () => {
  const piece = { name: "habal-habal", pos: [0, 0, 0], attachTo: "r", footrest: { pos: [0.3, 0.5] }, parts: [{ shape: "box", size: [2.4, 0.4, 0.3], pos: [0, 0.7, 0], color: "#1F6FB2" }, { shape: "box", size: [3, 1, 0.3], pos: [0, 0.7, 0], color: "#222222" }] } as never as Parameters<typeof motorcycleFit>[0];
  it("puts its pegs under the feet whichever way the rider looks", () => {
    for (const facing of [1, -1]) {
      const fit = motorcycleFit(piece, MOTORCYCLE.peg, 2.1, facing)!;
      expect(fit.x + fit.dir * MOTORCYCLE.peg[0] * fit.scale).toBeCloseTo(0.3);
      expect(MOTORCYCLE.peg[1] * fit.scale).toBeCloseTo(0.45, 1);
      expect(fit.color).toBe("#1F6FB2");
    }
  });
  it("leaves bicycles, parked bikes and other things as they are", () => {
    for (const other of [{ footrest: { pos: [0, 0.5], crank: 0.1 } }, { attachTo: undefined }, { footrest: undefined }, { name: "bicycle" }]) expect(motorcycleFit({ ...piece, ...other } as never, MOTORCYCLE.peg, 2.1)).toBeUndefined();
  });
  it("has wheels centred on their axles, and none left on the body", () => {
    for (const front of [true, false]) {
      const b = box(buildMotorcycleWheel(front));
      expect(b.max.y).toBeCloseTo(MOTORCYCLE.r, 1);
      expect(b.min.y).toBeCloseTo(-MOTORCYCLE.r, 1);
    }
    expect(box(buildMotorcycle("#1F6FB2", false)).min.y).toBeGreaterThan(0.1);
    expect(Math.abs(box(buildMotorcycle("#1F6FB2")).min.y)).toBeLessThan(0.02);
  });
});
