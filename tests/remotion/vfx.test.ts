import { describe, expect, test } from "vitest";
import {
  FLAME_TONGUE_PROFILE,
  SPARK_STREAK_PROFILE,
  TEARDROP_PROFILE,
  smokePuffOpacity,
} from "../../remotion/lib/vfxShapes.js";
import { camera3dPose, setPieceFocus } from "../../remotion/lib/camera3d.js";
import { layoutCallouts3d } from "../../remotion/lib/callouts3d.js";
import { Callout3dSchema, DressingItemSchema, Prop3dSchema, SetPieceSchema, Vfx3dSchema } from "../../src/script/scriptJson.js";

describe("sculpted VFX lathe profiles and smoke opacity easing", () => {
  test("teardrop profile starts closed at bulbous base and tapers smoothly to a pointed tip", () => {
    expect(TEARDROP_PROFILE[0]![0]).toBe(0);
    expect(TEARDROP_PROFILE[TEARDROP_PROFILE.length - 1]![0]).toBe(0);
    const maxR = Math.max(...TEARDROP_PROFILE.map(([r]) => r));
    const maxIdx = TEARDROP_PROFILE.findIndex(([r]) => r === maxR);
    // Widest point is in the lower half (bulbous base), tapering to a sharp tip above
    expect(maxIdx).toBeLessThan(TEARDROP_PROFILE.length / 2);
  });

  test("flame tongue and spark streak profiles are closed and non-degenerate", () => {
    for (const prof of [FLAME_TONGUE_PROFILE, SPARK_STREAK_PROFILE]) {
      expect(prof[0]![0]).toBe(0);
      expect(prof[prof.length - 1]![0]).toBe(0);
      expect(Math.max(...prof.map(([r]) => r))).toBeGreaterThan(0.02);
    }
  });

  test("smokePuffOpacity eases smoothly in from 0, peaks cleanly, and fades to 0", () => {
    expect(smokePuffOpacity(0)).toBe(0);
    expect(smokePuffOpacity(0.2)).toBeGreaterThan(0.45);
    expect(smokePuffOpacity(1)).toBe(0);
  });

  test("battlefield dust-cloud and ember-haze VFX and ±60u staging bounds parse cleanly", () => {
    expect(Vfx3dSchema.parse({ kind: "dust-cloud", pos: [28, 0, -4], scale: 1.8 }).kind).toBe("dust-cloud");
    expect(Vfx3dSchema.parse({ kind: "ember-haze", pos: [-24, 0.5, 6] }).kind).toBe("ember-haze");
    expect(Prop3dSchema.parse({ type: "flag", x: 28, z: -6 }).x).toBe(28);
    expect(SetPieceSchema.parse({ name: "far_fort", pos: [30, 0, -5], parts: [{ shape: "box", size: [1, 1, 1], pos: [0, 0.5, 0], color: "#554433" }] }).pos[0]).toBe(30);
    expect(DressingItemSchema.parse({ kind: "crate", pos: [26, 0, 2] }).pos[0]).toBe(26);
    expect(() => Vfx3dSchema.parse({ kind: "dust-cloud", pos: [75, 0, 0] })).toThrow();
  });

  test("3D firework-burst VFX, high-altitude bounds, sky-climb-follow camera, and setPiece-attached callouts work end-to-end", () => {
    for (const pattern of ["peony", "chrysanthemum", "ring", "willow", "heart"] as const) {
      const parsed = Vfx3dSchema.parse({
        kind: "firework-burst",
        burstPattern: pattern,
        pos: [0, 22, -6],
        scale: 4.5,
        color: "#FF2E55",
        secondaryColor: "#FFE14D",
      });
      expect(parsed.kind).toBe("firework-burst");
      expect(parsed.burstPattern).toBe(pattern);
      expect(parsed.pos[1]).toBe(22);
    }

    const climbingPieces = [
      SetPieceSchema.parse({
        name: "climbing_shell",
        pos: [0, 1.4, -2],
        parts: [
          {
            shape: "sphere",
            size: [0.6, 0.6, 0.6],
            pos: [0, 0, 0],
            color: "#B58652",
            animate: { move: { delta: [0, 18, 0], atPct: 0.1, durationPct: 0.8 } },
          },
        ],
      }),
    ];

    const fStart = setPieceFocus(climbingPieces, "climbing_shell", 0, 0.05)!;
    const fEnd = setPieceFocus(climbingPieces, "climbing_shell", 3, 0.95)!;
    expect(fStart.point[1]).toBeCloseTo(1.4, 2);
    expect(fEnd.point[1]).toBeCloseTo(19.4, 2);

    const poseLow = camera3dPose("sky-climb-follow", 0, 90, 0, {
      orientation: "portrait",
      focusPoint: fStart.point,
      focusSize: fStart.size,
      handheld: 0,
    });
    const poseHigh = camera3dPose("sky-climb-follow", 89, 90, 0, {
      orientation: "portrait",
      focusPoint: fEnd.point,
      focusSize: fEnd.size,
      handheld: 0,
    });
    expect(poseHigh.pos[1]).toBeGreaterThan(poseLow.pos[1] + 15);
    expect(poseHigh.lookAt[1]).toBeGreaterThan(18);

    const callout = Callout3dSchema.parse({
      target: [0.25, 1.4, -2],
      label: "Time-Delay Fuse",
      atPct: 0.1,
      durationPct: 0.6,
      attachToSetPiece: "climbing_shell",
    });
    const midFocus = setPieceFocus(climbingPieces, "climbing_shell", 1.5, 0.5)!;
    const midPose = camera3dPose("sky-climb-follow", 45, 90, 0, {
      orientation: "portrait",
      focusPoint: midFocus.point,
      focusSize: midFocus.size,
      handheld: 0,
    });
    const activeItems = layoutCallouts3d([callout], midPose, 1080, 1920, 0.5, climbingPieces, 1.5, 0.5);
    expect(activeItems.length).toBe(1);
    const expiredItems = layoutCallouts3d([callout], midPose, 1080, 1920, 0.85, climbingPieces, 2.5, 0.85);
    expect(expiredItems.length).toBe(0);
  });
});
