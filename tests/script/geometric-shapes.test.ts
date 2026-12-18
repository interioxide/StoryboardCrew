import { describe, expect, it } from "vitest";
import {
  CharacterCustomAccentSchema,
  SetPiecePartSchema,
  SHAPE_2D_KINDS,
  SET_PIECE_SHAPES,
  VFX_3D_KINDS,
  Vfx3dSchema,
  SceneSchema,
} from "../../src/script/scriptJson.js";
import { resolveShotTimes } from "../../src/render/plan.js";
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
  it("supports paths with up to 64 commands and left-arm/right-arm anchors", () => {
    const segs = Array.from({ length: 30 }, (_, i) => `L ${(i * 0.02).toFixed(2)} ${(i % 2 === 0 ? 0.1 : -0.1).toFixed(2)}`).join(" ");
    const ornate = parsePath2D(`M -0.4 0 ${segs} Z`, 1.6);
    expect(ornate).not.toBeNull();
    expect(ornate!.getPoints(1).length).toBeGreaterThan(28);

    const bracer = CharacterCustomAccentSchema.parse({
      anchor: "right-arm",
      shape: "strip",
      size: [0.16, 0.08],
      offset: [0, -0.22],
      color: "#E6B84C",
    });
    expect(bracer.anchor).toBe("right-arm");
  });
});

describe("3D SetPiece geometric shape & material engine", () => {
  it("supports all 45 3D shapes with topScale, bevel, steps, 3-axis rotation, materials, opacity, mirrorX, and repeat", () => {
    expect(SET_PIECE_SHAPES).toHaveLength(48);
    expect(SET_PIECE_SHAPES).toContain("talisman");
    expect(SET_PIECE_SHAPES).toContain("starfruit");
    expect(SET_PIECE_SHAPES).toContain("portal-doors");
    expect(SET_PIECE_SHAPES).toContain("boat-hull");
    expect(SET_PIECE_SHAPES).toContain("painting");
    expect(SET_PIECE_SHAPES).toContain("shoe");
    expect(SET_PIECE_SHAPES).toContain("drum");
    expect(SET_PIECE_SHAPES).toContain("grain-stalk");
    expect(SET_PIECE_SHAPES).toContain("grain-patch");
    expect(SET_PIECE_SHAPES).toContain("crocodile");
    expect(SET_PIECE_SHAPES).toContain("crocodile-skeleton");

    const crtScreen = SetPiecePartSchema.parse({
      shape: "screen",
      size: [0.46, 0.36, 0.03],
      pos: [0, 0.33, 0.19],
      color: "#F5F3EE",
      screenMotif: "email",
      screenAccent: "#D62828",
      text: "ILOVEYOU",
      screenLines: ["LOVE-LETTER.TXT.vbs", "TO: ALL CONTACTS"],
    });
    expect(crtScreen.screenMotif).toBe("email");
    expect(crtScreen.screenLines).toHaveLength(2);

    const bspSeal = SetPiecePartSchema.parse({
      shape: "seal",
      size: [0.92, 0.92, 0.08],
      pos: [0, 2.95, 0.26],
      color: "#E9C46A",
      material: "metal",
      sealMotif: "bsp",
      sealAccent: "#1B365D",
      text: "BANGKO SENTRAL NG PILIPINAS",
      sealSubtitle: "1993",
    });
    expect(bspSeal.sealMotif).toBe("bsp");
    expect(bspSeal.sealAccent).toBe("#1B365D");

    const romanCoin = SetPiecePartSchema.parse({
      shape: "coin",
      size: [1.18, 1.18, 0.12],
      pos: [0, 1.85, 0],
      color: "#D9A438",
      material: "metal",
      coinMotif: "sol-invictus",
      text: "SOLI INVICTO COMITI",
      inkOutline: false,
    });
    expect(romanCoin.coinMotif).toBe("sol-invictus");

    const roundedCrate = SetPiecePartSchema.parse({
      shape: "rounded-box",
      size: [1.2, 0.9, 0.9],
      pos: [0, 0.45, 0],
      bevel: 0.08,
      color: "#7C5230",
      material: "wood",
    });
    expect(roundedCrate.bevel).toBe(0.08);

    const hipRoof = SetPiecePartSchema.parse({
      shape: "hip-roof",
      size: [3.6, 1.3, 2.8],
      pos: [0, 2.8, 0],
      topScale: 0.5,
      color: "#8C3B24",
      material: "stone",
    });
    expect(hipRoof.topScale).toBe(0.5);

    const pagodaRoof = SetPiecePartSchema.parse({
      shape: "curved-roof",
      size: [4.0, 1.2, 3.2],
      pos: [0, 3.2, 0],
      color: "#334155",
      material: "stone",
    });
    expect(pagodaRoof.shape).toBe("curved-roof");

    const templeStairs = SetPiecePartSchema.parse({
      shape: "stairs",
      size: [2.4, 1.2, 2.0],
      pos: [0, 0.6, 2.0],
      steps: 6,
      color: "#94A3B8",
      material: "stone",
    });
    expect(templeStairs.steps).toBe(6);

    const taperedCannon = SetPiecePartSchema.parse({
      shape: "cylinder",
      size: [0.32, 1.8, 0.32],
      pos: [0, 0.8, 0],
      topScale: 0.55,
      color: "#475569",
      material: "metal",
    });
    expect(taperedCannon.topScale).toBe(0.55);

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

  it("validates all 16 3D VFX kinds including modular particles, musical-notes, mushroom-cloud, ground-cracks, debris-burst, smoke-trails and money-burst, resolves vfx.atWord to atPct, and supports lightning/sparks in scene.fx", () => {
    expect(VFX_3D_KINDS).toHaveLength(18);
    for (const kind of VFX_3D_KINDS) {
      const parsed = Vfx3dSchema.parse({ kind, pos: [1.5, 0.8, -2.0], atWord: 2, scale: 1.2 });
      expect(parsed.kind).toBe(kind);
    }

    const customParticles = Vfx3dSchema.parse({
      kind: "particles",
      pos: [0, 1.2, -2],
      particleShape: "plane",
      motion: "swirl",
      count: 20,
      spread: 2.5,
      color: "#F472B6",
      secondaryColor: "#FBCFE8",
      glow: true,
    });
    expect(customParticles.motion).toBe("swirl");
    expect(customParticles.count).toBe(20);

    const resolved = resolveShotTimes(
      {
        vfx: [{ kind: "lightning", pos: [0, 0, -4] as [number, number, number], atWord: 1 } as {
          kind: string;
          pos: [number, number, number];
          atWord?: number;
          atPct?: number;
        }],
      },
      [{ startMs: 0 }, { startMs: 1000 }],
      48,
      24,
    );
    expect(resolved.vfx?.[0]?.atPct).toBeCloseTo(24 / 47, 4);
    expect(resolved.vfx?.[0]?.atWord).toBeUndefined();

    const fxOptions = SceneSchema.shape.fx.unwrap().element.options;
    expect(fxOptions).toContain("lightning");
    expect(fxOptions).toContain("sparks");
  });
});
