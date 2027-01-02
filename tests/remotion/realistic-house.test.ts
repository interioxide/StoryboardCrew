import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildHouse, HOUSE_STYLES as DRAWN } from "../../remotion/lib/realisticHouse.js";
import { injectAutoObjectZoom } from "../../src/render/autoObjectZoom.js";
import { boxHouseWarnings } from "../../src/script/checks.js";
import { HOUSE_STYLES, SET_PIECE_OBJECTS } from "../../src/script/setPieceObjects.js";
import { SetPieceSchema, type Scene3dSpec } from "../../src/script/scriptJson.js";

const of = (style: (typeof HOUSE_STYLES)[number], far = false) => buildHouse({ style, size: [...SET_PIECE_OBJECTS[style].size], color: SET_PIECE_OBJECTS[style].color, seed: 2, far });
const corners = (h: ReturnType<typeof of>) => h.parts.reduce((n, p) => n + p.geo.getAttribute("position").count, 0);

describe("realistic houses", () => {
  it("has the same names in the script and the drawing", () => expect(DRAWN).toEqual(HOUSE_STYLES));
  for (const style of HOUSE_STYLES) it(`${style} stands on the ground at about its stated size, with sound shapes`, () => {
    const box = new THREE.Box3();
    for (const p of of(style).parts) {
      for (const v of p.geo.getAttribute("position").array) expect(Number.isFinite(v)).toBe(true);
      const n = p.geo.getAttribute("normal");
      for (let i = 0; i < n.count; i += 7) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 2);
      box.union(new THREE.Box3().setFromBufferAttribute(p.geo.getAttribute("position") as THREE.BufferAttribute));
    }
    const [w, h, d] = SET_PIECE_OBJECTS[style].size;
    expect(Math.abs(box.min.y)).toBeLessThan(0.08);
    expect(box.max.y).toBeGreaterThan(h * 0.9);
    expect(box.max.y).toBeLessThan(h * 1.15);
    expect(box.max.x - box.min.x).toBeLessThan(w * 1.15);
    expect(box.max.z - box.min.z).toBeLessThan(d * 1.3);
    expect(corners(of(style, true))).toBeLessThan(corners(of(style)) * 0.6);
  });
  it("draws the same house every time", () => {
    const flat = () => of("nipa-hut").parts.flatMap(p => [...p.geo.getAttribute("position").array]);
    expect(flat()).toEqual(flat());
  });
  it("does not zoom into a wall when a house is spoken of, in the realistic look only", () => {
    const scene = { camera: "static", setPieces: [SetPieceSchema.parse({ name: "house", pos: [0, 0, -3], object: { name: "stone-house", size: [4, 4, 3] } })] } as unknown as Scene3dSpec;
    const say = "This old house stood empty.";
    expect(injectAutoObjectZoom(scene, say, "body", undefined, "realistic").shots).toBeUndefined();
    expect(injectAutoObjectZoom(scene, say, "body").shots).toHaveLength(2);
  });
  it("warns about a house built from boxes", () => {
    const piece = (name: string) => SetPieceSchema.parse({ name, pos: [0, 0, 0], parts: [{ shape: "gable-roof", size: [3, 1, 3], pos: [0, 2, 0], color: "#884422" }] });
    const scenes = [{ id: "s1", scene3d: { setPieces: [piece("village hut"), piece("market"), SetPieceSchema.parse({ name: "house", pos: [0, 0, 0], object: { name: "nipa-hut" } })] } }];
    expect(boxHouseWarnings(scenes as unknown as Parameters<typeof boxHouseWarnings>[0])).toHaveLength(1);
  });
});
