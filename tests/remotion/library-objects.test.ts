import * as THREE from "three";
import { describe, expect, test } from "vitest";
import { drawn, FOOT_SHADE, inkShell, isNightLighting, surfaceFor, TILE_METRES } from "../../remotion/lib/objects/drawing.js";
import { buildObject } from "../../remotion/lib/objects/recipes.js";
import { roundedBox } from "../../remotion/lib/objects/shapes.js";
import { SetPieceSchema } from "../../src/script/scriptJson.js";
import { SET_PIECE_OBJECTS, SET_PIECE_OBJECT_NAMES } from "../../src/script/setPieceObjects.js";

const build = (name: (typeof SET_PIECE_OBJECT_NAMES)[number], seed = 1) => {
  const e = SET_PIECE_OBJECTS[name];
  return buildObject(name, { size: [...e.size], color: e.color, seed });
};
const bounds = (parts: ReturnType<typeof build>) => {
  const box = new THREE.Box3();
  for (const p of parts) box.union(new THREE.Box3().setFromBufferAttribute(p.geo.getAttribute("position") as THREE.BufferAttribute));
  return box;
};
const positions = (name: "sack", seed: number) => build(name, seed).flatMap(p => [...p.geo.getAttribute("position").array]);

describe("library objects", () => {
  for (const name of SET_PIECE_OBJECT_NAMES) {
    test(`${name} stands on the ground at about its stated size`, () => {
      const box = bounds(build(name));
      const [w, h, d] = SET_PIECE_OBJECTS[name].size;
      expect(box.min.y).toBeGreaterThan(-0.06);
      expect(box.min.y).toBeLessThan(0.06);
      expect(box.max.y).toBeLessThan(h * 1.15);
      expect(box.max.y).toBeGreaterThan(h * 0.85);
      expect(box.max.x - box.min.x).toBeLessThan(w * 1.3);
      expect(box.max.z - box.min.z).toBeLessThan(d * 1.3);
      for (const v of box.min.toArray()) expect(Number.isFinite(v)).toBe(true);
    });
  }

  test("the same seed draws the same object and another seed a different one", () => {
    expect(positions("sack", 3)).toEqual(positions("sack", 3));
    expect(positions("sack", 3)).not.toEqual(positions("sack", 4));
  });

  test("texture spacing is in metres whatever the part's size, with grain along the long side", () => {
    for (const length of [0.5, 2]) {
      const g = drawn(roundedBox(length, 0.1, 0.2), "wood", 1);
      const us = [...g.getAttribute("uv").array].filter((_, i) => i % 2 === 0);
      expect((Math.max(...us) - Math.min(...us)) * TILE_METRES.wood).toBeCloseTo(length, 1);
    }
  });

  test("objects are darker at the foot", () => {
    const g = drawn(roundedBox(1, 1, 1).translate(0, 0.5, 0), "stone", 1);
    const shades = [...g.getAttribute("color").array];
    expect(Math.min(...shades)).toBeLessThanOrEqual(FOOT_SHADE);
    expect(Math.max(...shades)).toBe(1);
  });

  test("the ink edge surrounds every part by the same width, corners included", () => {
    const shell = inkShell(roundedBox(1, 0.4, 0.2), 0.02);
    shell.computeBoundingBox();
    expect(shell.boundingBox!.max.x).toBeCloseTo(0.52, 3);
    expect(shell.boundingBox!.max.z).toBeCloseTo(0.12, 3);
  });

  test("night lighting is recognised", () => {
    expect(isNightLighting("night")).toBe(true);
    expect(isNightLighting("day")).toBe(false);
  });

  test("hand-built materials map to a drawn surface, special ones keep their own", () => {
    expect(surfaceFor(undefined)).toBe("plain");
    expect(surfaceFor("wood")).toBe("wood");
    for (const m of ["glass", "brick", "fur", "water"]) expect(surfaceFor(m)).toBeNull();
  });

  test("shading darkens where a part meets another and follows the part's place in the object", () => {
    const leg = roundedBox(0.1, 1, 0.1, 0.01);
    const toObject = new THREE.Matrix4().makeTranslation(0, 1.5, 0);
    const plain = drawn(leg, "wood", 2, { toObject });
    const top = new THREE.Box3(new THREE.Vector3(-1, 2, -1), new THREE.Vector3(1, 2.1, 1));
    const joined = drawn(leg, "wood", 2, { toObject, neighbours: [top] });
    const sum = (g: THREE.BufferGeometry) => [...g.getAttribute("color").array].reduce((a, b) => a + b, 0);
    expect(sum(joined)).toBeLessThan(sum(plain));
    // Only the underside is darker; this high up, the foot shade has faded out.
    expect(Math.min(...plain.getAttribute("color").array)).toBeCloseTo(0.72, 2);
  });

  test("an unknown object name fails and suggests the nearest ones", () => {
    const bad = SetPieceSchema.safeParse({ name: "x", pos: [0, 0, 0], object: { name: "barel" } });
    expect(bad.success).toBe(false);
    expect(bad.error!.issues.map(i => i.message).join(" ")).toContain("did you mean barrel");
  });

  test("a set piece can name an object instead of listing parts", () => {
    const piece = SetPieceSchema.parse({ name: "seat", pos: [0, 0, 0], object: { name: "chair" } });
    expect(piece.parts).toHaveLength(1);
    expect(piece.parts[0]!.size).toEqual([0.62, 1.2, 0.6]);
  });
});
