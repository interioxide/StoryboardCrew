import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { sceneWarnings } from "../../src/script/checks.js";

const okJson = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

const withBodyScene = (sceneOverride: Record<string, unknown>) => {
  const doc = okJson();
  const bodyIdx = doc.scenes.findIndex((s: any) => s.role === "body");
  doc.scenes[bodyIdx] = {
    ...doc.scenes[bodyIdx],
    narration: "One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.",
    characters: [],
    scene3d: {
      lighting: "day",
      camera: "static",
      setPieces: [],
      props: [],
    },
    ...sceneOverride,
  };
  return doc;
};

test("sceneWarnings flags visually static 3D scenes longer than maxStaticSec", () => {
  const warns = sceneWarnings(withBodyScene({}));
  expect(warns.some(w => w.includes("static camera holds"))).toBe(true);
});

test("sceneWarnings stays quiet when a long scene has camera motion, shots, lightingWave, or portal-doors", () => {
  expect(sceneWarnings(withBodyScene({ scene3d: { lighting: "day", camera: "whip-push-in", setPieces: [], props: [] } })).some(w => w.includes("static camera holds"))).toBe(false);
  expect(sceneWarnings(withBodyScene({ scene3d: { lighting: "night", camera: "static", lightingWave: { toMood: "candlelit", origin: [0, 1.2, 0] }, setPieces: [], props: [] } })).some(w => w.includes("static camera holds"))).toBe(false);
  expect(sceneWarnings(withBodyScene({
    scene3d: {
      lighting: "day",
      camera: "static",
      setPieces: [{ name: "gate", pos: [0, 0, -2], parts: [{ shape: "portal-doors", size: [3, 3.4, 0.4], color: "#6B3F24" }] }],
      props: [],
    },
  })).some(w => w.includes("static camera holds"))).toBe(false);
});
