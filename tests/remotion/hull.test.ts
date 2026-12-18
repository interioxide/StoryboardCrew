import { describe, expect, it } from "vitest";
import { Prop3dSchema, SetPiecePartSchema } from "../../src/script/scriptJson.ts";
import {
  buildBoatHullGeometry,
  getBoatHullGeometry,
  HULL_STYLES,
  hullDeckY,
  sampleHullBeam,
  sampleHullSheer,
} from "../../remotion/lib/geo/hull.ts";

describe("remotion/lib/geo/hull", () => {
  it("builds finite, grounded, outward-wound geometry for every HullStyle preset", () => {
    for (const style of HULL_STYLES) {
      const L = 4.0;
      const H = 1.2;
      const B = 1.4;
      const geo = buildBoatHullGeometry({ style, length: L, height: H, beam: B });
      const pos = geo.attributes.position;
      const norm = geo.attributes.normal;
      const uv = geo.attributes.uv;
      expect(pos.count).toBeGreaterThan(100);
      expect(norm.count).toBe(pos.count);
      expect(uv.count).toBe(pos.count);

      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
        expect(Number.isFinite(norm.getX(i))).toBe(true);
        expect(Number.isFinite(norm.getY(i))).toBe(true);
        expect(Number.isFinite(norm.getZ(i))).toBe(true);
      }

      const box = geo.boundingBox!;
      expect(box.min.y).toBeGreaterThanOrEqual(-0.005);
      expect(box.min.y).toBeLessThan(0.05);
      expect(box.max.y).toBeLessThanOrEqual(H + 0.02);
      expect(box.min.x).toBeCloseTo(-L / 2, 2);
      expect(box.max.x).toBeCloseTo(L / 2, 2);
      // Allow subtle bow flare / tumblehome bulge (~16% max)
      expect(box.max.z).toBeLessThanOrEqual((B / 2) * 1.2);
      expect(box.min.z).toBeGreaterThanOrEqual(-(B / 2) * 1.2);

      // Verify starboard outer midship normals face outward (+Z)
      let foundStarboardOutward = false;
      for (let i = 0; i < pos.count; i++) {
        if (Math.abs(pos.getX(i)) < L * 0.15 && pos.getZ(i) > B * 0.35 && norm.getZ(i) > 0.3) {
          foundStarboardOutward = true;
          break;
        }
      }
      expect(foundStarboardOutward).toBe(true);
    }
  });

  it("creates a hollow cockpit cavity below gunwale sheer for open boats", () => {
    for (const style of ["skiff", "dugout", "sampan"] as const) {
      const H = 0.56;
      const sheerMid = sampleHullSheer(style, 3.0, H, 0);
      const floor = hullDeckY(style, H);
      expect(floor).toBeLessThan(sheerMid - 0.1);
    }
  });

  it("aligns preset floor/deck heights with watercraft specs", () => {
    expect(hullDeckY("skiff", 0.48)).toBeCloseTo(0.16, 2);
    expect(hullDeckY("sampan", 0.56)).toBeCloseTo(0.18, 2);
    expect(hullDeckY("galleon", 1.95)).toBeCloseTo(0.96, 2);
  });

  it("tapers pointed hulls cleanly at the bow and caches geometries deterministically", () => {
    for (const style of ["skiff", "dugout", "sampan", "galleon", "cargo", "warship"] as const) {
      const midBeam = sampleHullBeam(style, 4.0, 1.4, 0);
      const bowBeam = sampleHullBeam(style, 4.0, 1.4, 2.0);
      expect(midBeam).toBeGreaterThan(0.45);
      expect(bowBeam).toBeLessThan(0.05);
    }

    const g1 = getBoatHullGeometry({ style: "galleon", length: 4.5, height: 1.95, beam: 1.56 });
    const g2 = getBoatHullGeometry({ style: "galleon", length: 4.5, height: 1.95, beam: 1.56 });
    expect(g1).toBe(g2);
  });

  it("validates boat-hull setPiece parts and boarding prop options in scriptJson schema", () => {
    const part = SetPiecePartSchema.parse({
      shape: "boat-hull",
      hullStyle: "dugout",
      hollow: true,
      size: [3.2, 0.45, 0.72],
      color: "#7A5033",
    });
    expect(part.shape).toBe("boat-hull");
    expect(part.hullStyle).toBe("dugout");

    const shipProp = Prop3dSchema.parse({
      type: "ship",
      x: 0,
      z: -4,
      boarding: "gangplank",
      boardingSide: "starboard",
    });
    expect(shipProp.boarding).toBe("gangplank");
    expect(shipProp.boardingSide).toBe("starboard");
  });
});
