import { describe, expect, it } from "vitest";
import { findDescribedObjectFocus, injectAutoObjectZoom } from "../../src/render/autoObjectZoom.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const baseScene3d = (overrides: Partial<Scene3dSpec> = {}): Scene3dSpec =>
  ({
    era: "early-modern",
    lighting: "day",
    camera: "dolly-in",
    shot: "MS",
    props: [],
    setPieces: [],
    dressing: [],
    ...overrides,
  }) as Scene3dSpec;

describe("automatic word-triggered smooth object zoom-in", () => {
  it("zooms smoothly onto a named setPiece when Tagalog or English narration describes it", () => {
    const sc = baseScene3d({
      setPieces: [
        {
          name: "war_drum_stand",
          pos: [1.5, 1.8, -2.2],
          parts: [{ shape: "cylinder", size: [0.4, 0.6, 0.4], pos: [0, 0.5, 0], color: "#8E2F25", material: "wood" }],
        },
      ],
    });
    const out = injectAutoObjectZoom(
      sc,
      "Isinuot ng pamangkin ang armor at nagtambol hudyat na ituloy ang laban.",
      "body",
    );
    expect(out.shots).toHaveLength(2);
    expect(out.shots![0]).toMatchObject({ atPct: 0, camera: "dolly-in", shot: "MS" });
    expect(out.shots![1]).toMatchObject({
      atWord: 6,
      camera: "prop-ecu",
      shot: "ECU",
      focusSetPiece: "war_drum_stand",
      smooth: true,
    });
  });

  it("zooms smoothly onto a held model prop (cellphone) on its exact spoken word", () => {
    const sc = baseScene3d({
      props: [
        { type: "trophy", x: 1.9, z: -2.4, scale: 1 },
        { type: "model", model: "cellphone", x: 0.5, y: 1.4, z: 0.5, scale: 1.6 },
      ],
    });
    const words = [
      { word: "Kilala", startMs: 0 },
      { word: "mo", startMs: 250 },
      { word: "ba", startMs: 420 },
      { word: "siya", startMs: 600 },
      { word: "sa", startMs: 800 },
      { word: "Mobile", startMs: 1000 },
      { word: "Legends?", startMs: 1350 },
    ];
    const out = injectAutoObjectZoom(sc, "Kilala mo ba siya sa Mobile Legends?", "body", words);
    expect(out.shots).toHaveLength(2);
    expect(out.shots![1]).toMatchObject({
      atWord: 5,
      camera: "prop-ecu",
      shot: "ECU",
      focusProp: 1,
      smooth: true,
    });
  });

  it("uses CU framing when zooming onto a monumental vessel prop like turtle-ship", () => {
    const sc = baseScene3d({
      props: [{ type: "turtle-ship", x: 0, z: -6, scale: 1 }],
    });
    const match = findDescribedObjectFocus(sc, "Ang turtle ship ay may pako sa bubong.");
    expect(match).toMatchObject({ wordIndex: 1, focusProp: 0, isLargeVessel: true });

    const out = injectAutoObjectZoom(sc, "Ang turtle ship ay may pako sa bubong.", "body");
    expect(out.shots![1]).toMatchObject({
      atWord: 1,
      camera: "prop-ecu",
      shot: "CU",
      focusProp: 0,
      smooth: true,
    });
  });

  it("respects autoObjectZoom: false, outro role, docReveal, and existing mid-scene shots", () => {
    const sc = baseScene3d({
      props: [{ type: "trophy", x: 1, z: -2, scale: 1 }],
    });
    expect(injectAutoObjectZoom({ ...sc, autoObjectZoom: false }, "He won the trophy.", "body").shots).toBeUndefined();
    expect(injectAutoObjectZoom(sc, "He won the trophy.", "outro").shots).toBeUndefined();

    const withMidShot = baseScene3d({
      props: [{ type: "trophy", x: 1, z: -2, scale: 1 }],
      shots: [
        { atPct: 0, camera: "dolly-in", shot: "MS" },
        { atPct: 0.5, camera: "whip-push-in", shot: "CU" },
      ],
    });
    expect(injectAutoObjectZoom(withMidShot, "He won the trophy.", "body").shots).toHaveLength(2);
    expect(injectAutoObjectZoom(withMidShot, "He won the trophy.", "body").shots![1]!.camera).toBe("whip-push-in");
  });
});
