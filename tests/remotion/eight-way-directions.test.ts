import { describe, expect, it } from "vitest";
import {
  billboardYaw,
  EIGHT_WAY_FACINGS,
  evaluateActor3d,
  facingHorizontalDir,
  facingToYaw,
  resolveCameraRelativeFacing,
  resolveCharacterProfileLayout,
  viewWhileTurning,
  yawToFacing,
  type CharacterProfileView,
} from "../../remotion/lib/actor3d.js";

import {
  BACK_THREE_QUARTER_HAIR_OUTLINES,
  earPlacement,
  edgesAt,
  fitToTorso,
  hairTransformForProfile,
  HEAD_OUTLINES,
} from "../../remotion/lib/profileShapes.js";
import { beltBuckleWidth, isRearClothingView, lowerGarmentScale } from "../../remotion/lib/clothing.js";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

describe("8-way directional compass math & camera-relative resolution", () => {
  it("round-trips all 8 canonical directions through facingToYaw and yawToFacing", () => {
    for (const dir of EIGHT_WAY_FACINGS) {
      expect(yawToFacing(facingToYaw(dir))).toBe(dir);
    }
  });

  it("maps facingHorizontalDir cleanly for all 8 directions", () => {
    expect(facingHorizontalDir("front")).toBe(0);
    expect(facingHorizontalDir("back")).toBe(0);
    expect(facingHorizontalDir("front-left")).toBe(-1);
    expect(facingHorizontalDir("left")).toBe(-1);
    expect(facingHorizontalDir("back-left")).toBe(-1);
    expect(facingHorizontalDir("front-right")).toBe(1);
    expect(facingHorizontalDir("right")).toBe(1);
    expect(facingHorizontalDir("back-right")).toBe(1);
  });

  it("cycles through all 8 views as a 3D camera orbits 360° around a stationary front-facing character", () => {
    // Character at origin facing world +Z ("front").
    // Camera orbits counter-clockwise starting from +Z -> -X -> -Z -> +X -> +Z so cameraYaw goes 0 -> -PI/4 -> -PI/2 -> -3PI/4 -> PI -> +3PI/4 -> +PI/2 -> +PI/4.
    const expected: Array<[number, number, CharacterProfileView]> = [
      [0, 10, "front"],
      [-7, 7, "front-right"],
      [-10, 0, "right"],
      [-7, -7, "back-right"],
      [0, -10, "back"],
      [7, -7, "back-left"],
      [10, 0, "left"],
      [7, 7, "front-left"],
    ];
    for (const [cx, cz, want] of expected) {
      const camYaw = billboardYaw([cx, 2, cz], [0, 0, 0]);
      expect(resolveCameraRelativeFacing("front", camYaw, "world")).toBe(want);
    }
  });

  it("ignores camera orbit when facingMode is screen", () => {
    const camYaw = billboardYaw([10, 2, 0], [0, 0, 0]); // +90°
    expect(resolveCameraRelativeFacing("front", camYaw, "screen")).toBe("front");
    expect(resolveCameraRelativeFacing("back-right", camYaw, "screen")).toBe("back-right");
  });

  it("resolves back-three-quarter layout with rear details, mirrored left vs right, and no front face", () => {
    const br = resolveCharacterProfileLayout("back-right", "stand", "standing");
    const bl = resolveCharacterProfileLayout("back-left", "stand", "standing");
    expect(br.mode).toBe("back-three-quarter");
    expect(bl.mode).toBe("back-three-quarter");
    expect(br.isBack).toBe(true);
    expect(br.isBackThreeQuarter).toBe(true);
    expect(br.dir).toBe(1);
    expect(bl.dir).toBe(-1);
    expect(br.showLeftEye).toBe(false);
    expect(br.showRightEye).toBe(false);
    expect(br.showFrontTorsoDetails).toBe(false);
    expect(br.forceBackHands).toBe(true);
    expect(br.heldPropBehindTorso).toBe(true);
    // Mirroring symmetry
    expect(br.leftShoulderXScale).toBeCloseTo(-bl.rightShoulderXScale, 5);
    expect(br.rightShoulderXScale).toBeCloseTo(-bl.leftShoulderXScale, 5);
    expect(br.leftArmZ).toBeCloseTo(bl.rightArmZ, 5);
    expect(br.rightArmZ).toBeCloseTo(bl.leftArmZ, 5);
    expect(br.showLeftEar).toBe(true);
    expect(br.showRightEar).toBe(false);
    expect(bl.showLeftEar).toBe(false);
    expect(bl.showRightEar).toBe(true);
  });

  it("quantizes diagonal choreography vectors to front-right and back-left automatically", () => {
    const walkFR = {
      role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center",
      choreography: [{ atPct: 0, x: 0, z: 0 }, { atPct: 1, x: 2, z: 2, mode: "walk" }],
    } as never;
    const walkBL = {
      role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center",
      choreography: [{ atPct: 0, x: 0, z: 0 }, { atPct: 1, x: -2, z: -2, mode: "walk" }],
    } as never;
    expect(evaluateActor3d(walkFR, 30, 60, 30).facing).toBe("front-right");
    expect(evaluateActor3d(walkBL, 30, 60, 30).facing).toBe("back-left");
  });

  it("steps through intermediate octants smoothly when turning from front to back, deterministically in any frame order", () => {
    const spec = {
      role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center",
      facing: "front",
      reactions: [{ atPct: 0.5, facing: "back" }],
    } as never;
    const frames = Array.from({ length: 14 }, (_, i) => 27 + i);
    const views = frames.map(f => viewWhileTurning(evaluateActor3d(spec, f, 60, 30)).view);
    expect(views[0]).toBe("front");
    expect(views[views.length - 1]).toBe("back");
    // Must pass through intermediate octants (front-right / right / back-right)
    expect(views.some(v => v === "front-right" || v === "right" || v === "back-right")).toBe(true);
    // Out-of-order determinism
    expect([...frames].reverse().map(f => viewWhileTurning(evaluateActor3d(spec, f, 60, 30)).view).reverse()).toEqual(views);
  });

  it("orbiting camera switches viewWhileTurning into true side and back-three-quarter modes on a stationary character", () => {
    const spec = {
      role: "citizen", expression: "neutral", action: "standing", prop: "none", position: "center",
      facing: "front",
    } as never;
    const st = evaluateActor3d(spec, 30, 60, 30);
    const sideCamYaw = billboardYaw([-10, 2, 0], [0, 0, 0]); // character appears facing right
    const bqCamYaw = billboardYaw([-7, 2, -7], [0, 0, 0]); // character appears back-right
    expect(viewWhileTurning(st, sideCamYaw, "world").mode).toBe("side");
    expect(viewWhileTurning(st, bqCamYaw, "world").mode).toBe("back-three-quarter");
    expect(viewWhileTurning(st, sideCamYaw, "screen").mode).toBe("front");
  });

  it("provides valid back-three-quarter head geometry, ear protrusion, rear hair outlines, and turned torso fit", () => {
    const head = HEAD_OUTLINES["back-three-quarter"];
    expect(head.length).toBeGreaterThan(20);
    const e = edgesAt(head, 0.41)!;
    expect(e).toBeDefined();
    const ear = earPlacement("back-three-quarter", false);
    // Ear anchors cleanly past the near-side (-X) silhouette edge
    expect(ear.x).toBeLessThan(e[0]);
    expect(ear.z).toBeGreaterThan(0);
    expect(earPlacement("back-three-quarter", true).z).toBeLessThan(0);

    const hairXform = hairTransformForProfile("back-three-quarter");
    expect(hairXform.scaleX).toBeGreaterThan(0.8);
    expect(hairXform.scaleX).toBeLessThanOrEqual(1);
    expect(BACK_THREE_QUARTER_HAIR_OUTLINES.short.length).toBeGreaterThan(10);
    expect(BACK_THREE_QUARTER_HAIR_OUTLINES.longBack.length).toBeGreaterThan(10);

    const fit = { mode: "back-three-quarter" as const, pts: head, frontW: 0.88 };
    const [l, r] = edgesAt(head, 0.3)!;
    const mid = (l + r) / 2;
    // Spine centerline shifts toward the near rear edge (-X)
    expect(fitToTorso(fit, 0, 0.3)[0]).toBeLessThan(mid);
  });

  it("handles back-three-quarter in clothing.ts (width scale, belt buckle omission, rear helper)", () => {
    expect(isRearClothingView("back")).toBe(true);
    expect(isRearClothingView("back-three-quarter")).toBe(true);
    expect(isRearClothingView("three-quarter")).toBe(false);
    expect(beltBuckleWidth("back-three-quarter")).toBe(0);
    expect(beltBuckleWidth("side")).toBeGreaterThan(0);
    expect(lowerGarmentScale("back-three-quarter", 0.82, 0).widthScale).toBeCloseTo(0.82, 5);
  });

  it("applies diagonal looking room in sceneCamera for front-right/back-right vs front-left/back-left", () => {
    const baseScene = Scene3dSchema.parse({
      enclosure: { type: "open" },
      ground: { kind: "dirt" },
      camera: "dolly-in",
      shot: "CU",
      lighting: "day",
      handheld: 0,
    });
    const camFor = (facing: CharacterProfileView) =>
      sceneCamera(
        {
          scene3d: baseScene,
          characters: [{ role: "soldier", expression: "neutral", action: "standing", prop: "none", position: "center", facing }],
          durationFrames: 90,
          fps: 30,
          revealAt: 0,
          width: 1080,
          height: 1920,
        },
        30,
      ).pose;

    const fr = camFor("front-right");
    const fl = camFor("front-left");
    const br = camFor("back-right");
    const bl = camFor("back-left");
    expect(fr.lookAt[0]).toBeGreaterThan(fl.lookAt[0]);
    expect(br.lookAt[0]).toBeGreaterThan(bl.lookAt[0]);
  });
});
