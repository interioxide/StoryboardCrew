import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildCabin, buildCabinCeiling, buildStrap, CABIN, type CabinKind, DISPLAY_Z, DISPLAYS } from "../../remotion/lib/realisticCabins.js";
import type { House } from "../../remotion/lib/realisticHouse.js";

const KINDS = Object.keys(CABIN) as CabinKind[];
const meshes = (h: House, skip: readonly string[] = []) => h.parts.filter(p => !skip.includes(p.pattern)).map(p => new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial()));
/** The first face met that is seen from `from`. */
const seen = (h: House, from: readonly number[], way: readonly number[], skip?: readonly string[]) =>
  new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize()).intersectObjects(meshes(h, skip))[0];

describe("realistic vehicle interiors", () => {
  for (const kind of KINDS) it(`${kind} is sound and light enough to render`, () => {
    let triangles = 0;
    for (const h of [buildCabin(kind), buildCabinCeiling(kind)]) for (const p of h.parts) {
      const at = p.geo.getAttribute("position");
      expect((at.array as Float32Array).every(n => Number.isFinite(n)), p.pattern).toBe(true);
      triangles += (p.geo.index?.count ?? at.count) / 3;
    }
    expect(triangles).toBeLessThan(260_000);
  });
  for (const kind of KINDS) it(`${kind} has see-through windows where the sun comes in, and a wall between the window and the floor`, () => {
    const { half, windows } = CABIN[kind];
    const cabin = buildCabin(kind);
    const w = windows[windows.length - 1]!;
    for (const side of [-1, 1]) {
      const [z, y] = [w.z + w.w / 2, w.y + w.h * 0.42];
      expect(seen(cabin, [side * (half - 0.32), y, z], [side, 0, 0], ["glass"]), `window ${side}`).toBeUndefined();
      expect(seen(cabin, [side * (half - 0.7), 0.5, z], [side, 0, 0]), `wall ${side}`).toBeDefined();
    }
  });
  it("has a ceiling and a floor seen from inside", () => {
    for (const kind of KINDS) {
      expect(seen(buildCabinCeiling(kind), [0, 2, 0], [0, 1, 0]), kind).toBeDefined();
      expect(seen(buildCabin(kind), [kind === "car" ? 0.45 : 0, 0.25, 2.2], [0, -1, 0]), kind).toBeDefined();
    }
  });
  it("keeps the aisle clear for people standing in it", () => {
    for (const kind of ["bus", "train", "aircraft"] as const) for (const z of [-5, -3, -1, 1]) expect(seen(buildCabin(kind), [0, 1, z], [1, 0, 0])!.distance, kind).toBeGreaterThan(0.6);
  });
  it("shows every flight display uncovered", () => {
    for (const [x, y] of DISPLAYS) {
      const hit = seen(buildCabin("cockpit"), [x + 0.2, y + 0.25, DISPLAY_Z + 0.3], [0, 0, -1])!;
      expect(hit.point.z).toBeLessThan(DISPLAY_Z + 0.002);
    }
  });
  it("paints walls and seats in the script's colours, and builds each cabin once", () => {
    const h = buildCabin("bus", { wall: "#123456", seat: "#654321" });
    expect(h.parts.some(p => p.pattern === "panel" && p.color === "#123456")).toBe(true);
    expect(h.parts.some(p => p.pattern === "moquette" && p.color === "#654321")).toBe(true);
    expect(buildCabin("bus")).toBe(buildCabin("bus"));
    expect(buildStrap(true)).toBe(buildStrap(true));
  });
});
