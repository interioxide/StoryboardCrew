import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { House } from "../../remotion/lib/realisticHouse.js";
import { buildAtakebune, buildContainerShip, buildFishingBoat, buildFoam, buildGalleon, buildLiner, buildPanokseon, buildSkiff, buildTurtleShip, buildWarship, buildYacht, hullEdge } from "../../remotion/lib/realisticShips.js";
import { VEHICLE_SCALE_TABLE } from "../../remotion/lib/vehicleScale.js";
import { waterLevel } from "../../remotion/lib/worldPlacement.js";

const points = (h: House): THREE.Vector3[] => h.parts.flatMap(p => {
  const at = p.geo.getAttribute("position") as THREE.BufferAttribute;
  expect(at.array.every(v => Number.isFinite(v)), p.pattern).toBe(true);
  return Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i));
});
const triangles = (h: House) => h.parts.reduce((sum, p) => sum + (p.geo.index?.count ?? p.geo.getAttribute("position").count) / 3, 0);
/** What a foot coming down at (x, z) from `from` lands on. */
const floorAt = (h: House, x: number, z: number, from: number): number => {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
  const hits = h.parts.flatMap(p => ray.intersectObject(new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial())));
  return Math.max(...hits.map(n => n.point.y));
};

const T = VEHICLE_SCALE_TABLE;
const SHIPS = [
  ["skiff", buildSkiff("#8A6238"), T["wooden-skiff"]!], ["fishing-boat", buildFishingBoat("#7A5230"), T["fishing-boat"]!],
  ["galleon", buildGalleon("#7A5434"), T["ship-historic"]!], ["war-galleon", buildGalleon("#7A5434", true), T.warship!],
  ["liner", buildLiner("#E8EAEA"), T["ship-modern"]!], ["container-ship", buildContainerShip("#23344A"), T["ship-modern"]!], ["warship", buildWarship("#7D868C"), T.warship!],
  ["turtle-ship", buildTurtleShip("#7B5836"), T["turtle-ship"]!], ["panokseon", buildPanokseon("#80603C"), T.panokseon!], ["atakebune", buildAtakebune("#4A413A"), T.atakebune!],
] as const;

describe("realistic ships", () => {
  for (const [kind, ship, size] of SHIPS) it(`${kind} is as long as scenes are laid out for, goes under the water, and is light enough to render`, () => {
    const b = new THREE.Box3().setFromPoints(points(ship));
    expect(b.max.x).toBeGreaterThan(size.length / 2 - 0.1);
    expect(b.min.x).toBeLessThan(-size.length / 2 + 0.1);
    // Its bottom is below the water a ship is placed on, and its side starts well under it.
    expect(b.min.y).toBeLessThan(-0.05);
    expect(b.max.z + b.min.z).toBeCloseTo(0, 0);
    expect(triangles(ship)).toBeLessThan(160_000);
  });
  // People are placed at `deckY`, so the deck must be there.
  for (const [kind, x, z] of [["skiff", 0.5, 0], ["galleon", 0.2, 0.9], ["war-galleon", 0.2, 0.9], ["liner", 4.6, 0.9], ["warship", -8.6, 0], ["panokseon", 1.5, 0.8]] as const) it(`the ${kind}'s deck is where people stand`, () => {
    const [, ship, size] = SHIPS.find(s => s[0] === kind)!;
    expect(Math.abs(floorAt(ship, x, z, size.deckY + 0.5) - size.deckY)).toBeLessThan(0.05);
  });
  it("leaves the rail open where a gangplank lands", () => {
    const at = (h: House) => points(h).filter(p => p.z > 1.5 && Math.abs(p.x - 0.2) < 0.5 && p.y > T["ship-historic"]!.deckY + 0.5 && p.y < T["ship-historic"]!.deckY + 0.95).length;
    expect(at(buildGalleon("#7A5434"))).toBeGreaterThan(0);
    expect(at(buildGalleon("#7A5434", false, { side: 1, x: 0.2 }))).toBe(0);
  });
  it("puts foam at the waterline against the hull, and none when the ship is out of the water", () => {
    const foam = points(buildFoam("liner", 0)!);
    expect(foam.every(p => Math.abs(p.y) < 0.001)).toBe(true);
    const near = foam.filter(p => Math.abs(p.x) < 0.3 && p.z > 0).map(p => p.z);
    expect(Math.abs(Math.min(...near) - hullEdge("liner", 0, 0))).toBeLessThan(0.1);
    expect(buildFoam("liner", -3)).toBeNull();
    expect(buildFoam("liner", 3)).toBeNull();
  });
  it("is the same every time, and a yacht is drawn at its library model's size", () => {
    expect(buildSkiff("#8A6238")).toBe(buildSkiff("#8A6238"));
    const b = new THREE.Box3().setFromPoints(points(buildYacht("#F0F1F0")));
    expect(b.max.x - b.min.x).toBeGreaterThan(7);
    expect(b.max.x - b.min.x).toBeLessThan(8.4);
  });
  it("knows the height of each kind of water", () => {
    expect(waterLevel({})).toBeUndefined();
    expect(waterLevel({ water: { layout: "full" } } as Parameters<typeof waterLevel>[0])).toBe(-0.55);
  });
});
