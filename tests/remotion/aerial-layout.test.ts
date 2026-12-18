import { describe, expect, test } from "vitest";
import {
  AERIAL_STAGE_CLEARANCE,
  ROAD_HORIZON_SPAN,
  aerialCommunityLayout,
  isInsideRoadCorridor,
  isInsideStageClearance,
} from "../../remotion/lib/aerialLayout.js";

describe("horizon-continuous roads and aerial community fill", () => {
  test("ROAD_HORIZON_SPAN exceeds aerial fog far-clip so cut road ends never appear", () => {
    expect(ROAD_HORIZON_SPAN).toBeGreaterThanOrEqual(180);
  });

  for (const mode of ["urban", "provincial", "colonial", "village"] as const) {
    test(`${mode} aerial layout fills all four quadrants around the stage without clipping the focal stage`, () => {
      const plan = aerialCommunityLayout({ mode });
      expect(plan.buildings.length).toBeGreaterThanOrEqual(25);
      expect(plan.roads.length).toBeGreaterThanOrEqual(3);

      // Every road spans the full horizon (no disconnected cut stubs)
      for (const rd of plan.roads) {
        expect(rd.span).toBeGreaterThanOrEqual(ROAD_HORIZON_SPAN);
      }

      // No building overlaps the central foreground stage clearance footprint
      for (const b of plan.buildings) {
        expect(isInsideStageClearance(b.x, b.z, b.w / 2, b.d / 2)).toBe(false);
      }

      // Buildings cover all 4 quadrants around the stage (no bare empty half-plane)
      const qNW = plan.buildings.filter(b => b.x < AERIAL_STAGE_CLEARANCE.minX && b.z < 0).length;
      const qNE = plan.buildings.filter(b => b.x > AERIAL_STAGE_CLEARANCE.maxX && b.z < 0).length;
      const qSW = plan.buildings.filter(b => b.x < AERIAL_STAGE_CLEARANCE.minX && b.z >= 0).length;
      const qSE = plan.buildings.filter(b => b.x > AERIAL_STAGE_CLEARANCE.maxX && b.z >= 0).length;
      expect(qNW).toBeGreaterThanOrEqual(4);
      expect(qNE).toBeGreaterThanOrEqual(4);
      expect(qSW).toBeGreaterThanOrEqual(2);
      expect(qSE).toBeGreaterThanOrEqual(2);

      // Outer rings are marked so shadow casting can be disabled for CPU speed
      expect(plan.buildings.some(b => b.isOuterRing)).toBe(true);
    });
  }

  test("hasFrontWater keeps foreground water clear of buildings and roads", () => {
    for (const mode of ["urban", "provincial", "colonial", "village"] as const) {
      const plan = aerialCommunityLayout({ mode, hasFrontWater: true });
      for (const b of plan.buildings) {
        expect(b.z).toBeLessThanOrEqual(4.2);
      }
      for (const rd of plan.roads) {
        if (rd.axis === "x") {
          expect(rd.pos).toBeLessThanOrEqual(4.2);
        } else {
          const frontZ = (rd.centerOffset ?? 0) + rd.span / 2;
          expect(frontZ).toBeLessThanOrEqual(4.21);
        }
      }
    }
  });

  for (const mode of ["urban", "provincial", "colonial", "village"] as const) {
    for (const hasGroundRoad of [false, true] as const) {
      test(`${mode} (hasGroundRoad=${hasGroundRoad}) never puts any tree or building on a road`, () => {
        const plan = aerialCommunityLayout({ mode, hasGroundRoad });
        for (const tr of plan.trees) {
          expect(isInsideRoadCorridor(tr.x, tr.z, 0.25, 0.25, plan.roads, hasGroundRoad)).toBe(false);
        }
        for (const b of plan.buildings) {
          expect(isInsideRoadCorridor(b.x, b.z, b.w / 2, b.d / 2, plan.roads, hasGroundRoad)).toBe(false);
        }
      });
    }
  }
});
