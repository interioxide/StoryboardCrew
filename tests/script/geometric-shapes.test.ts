import { describe, expect, it } from "vitest";
import {
  CharacterCustomAccentSchema,
  SetPiecePartSchema,
  SHAPE_2D_KINDS,
  SET_PIECE_SHAPES,
} from "../../src/script/scriptJson.js";
import { buildPrimitive2DShape, parsePath2D } from "../../remotion/lib/shape2d.js";

describe("2D character geometric shape engine", () => {
  it("parses valid SVG M/L/Q/C/Z paths and rejects malformed input", () => {
    const curved = parsePath2D("M -0.4 0 Q 0 0.5 0.4 0 C 0.3 -0.2 -0.3 -0.2 -0.4 0 Z", 1.6);
    expect(curved).not.toBeNull();
    expect(curved!.getPoints(8).length).toBeGreaterThan(4);

    expect(parsePath2D("not a path")).toBeNull();
    expect(parsePath2D("M 10")).toBeNull();
  });

  it("builds valid THREE.Shape geometry for all 24 2D shape kinds", () => {
    for (const kind of SHAPE_2D_KINDS) {
      const shape = buildPrimitive2DShape(
        kind,
        0.4,
        0.3,
        kind === "polygon" ? [[-0.2, -0.2], [0, 0.25], [0.2, -0.2]] : undefined,
        kind === "path" ? "M -0.2 -0.1 Q 0 0.2 0.2 -0.1 Z" : undefined,
      );
      expect(shape, `shape ${kind} should build`).not.toBeNull();
      expect(shape!.getPoints(4).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("validates pattern, opacity, mirrorX, zLayer, repeat, and path on CharacterCustomAccentSchema", () => {
    const parsed = CharacterCustomAccentSchema.parse({
      anchor: "torso",
      shape: "shield",
      size: [0.35, 0.42],
      offset: [0.18, 0.12],
      color: "#C83E2B",
      fill2: "#E6A835",
      pattern: "chevron",
      opacity: 0.9,
      strokeColor: "#1D1D1F",
      strokeWidth: 1.2,
      mirrorX: true,
      zLayer: "front",
      repeat: { count: 3, stepY: -0.12 },
    });
    expect(parsed.mirrorX).toBe(true);
    expect(parsed.repeat?.count).toBe(3);
  });
});

describe("3D SetPiece geometric shape & material engine", () => {
  it("supports all 17 3D shapes with 3-axis rotation, materials, opacity, mirrorX, and repeat", () => {
    expect(SET_PIECE_SHAPES).toHaveLength(17);

    const thatchRoof = SetPiecePartSchema.parse({
      shape: "gable-roof",
      size: [3.2, 1.4, 2.8],
      pos: [0, 2.4, 0],
      rotX: 0,
      rotY: 0.1,
      rotZ: 0,
      color: "#B48A4E",
      material: "thatch",
    });
    expect(thatchRoof.material).toBe("thatch");

    const cannonWheel = SetPiecePartSchema.parse({
      shape: "torus",
      size: [0.9, 0.12, 1],
      pos: [0.55, 0.45, 0],
      rotY: Math.PI / 2,
      color: "#5B4432",
      material: "wood",
      mirrorX: true,
    });
    expect(cannonWheel.mirrorX).toBe(true);

    const latheCannon = SetPiecePartSchema.parse({
      shape: "lathe",
      size: [1, 1, 1],
      pos: [0, 0.7, 0],
      rotZ: Math.PI / 2,
      color: "#6B5A3E",
      material: "metal",
      points: [[0.18, 0], [0.2, 0.4], [0.14, 1.3], [0.17, 1.5]],
    });
    expect(latheCannon.points).toHaveLength(4);

    const rigging = SetPiecePartSchema.parse({
      shape: "tube",
      size: [0.06, 1, 1],
      pos: [0, 0, 0],
      color: "#8B6C4E",
      material: "fabric",
      points3d: [[-2, 1, 0], [0, 4.2, 0], [2, 1, 0]],
    });
    expect(rigging.points3d).toHaveLength(3);

    const pikeRow = SetPiecePartSchema.parse({
      shape: "cylinder",
      size: [0.08, 2.4, 0.08],
      pos: [-1.2, 1.1, 0],
      rotZ: -0.45,
      color: "#E6A835",
      material: "wood",
      repeat: { count: 5, step: [0.5, 0, 0] },
    });
    expect(pikeRow.repeat?.count).toBe(5);
  });
});
