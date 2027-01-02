import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { sceneWarnings } from "../../src/script/checks.js";

const okJson = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

const battleDoc = (battlefield?: { separation: number; axis?: "x" | "z" }) => {
  const doc = okJson();
  const bodyIdx = doc.scenes.findIndex((s: any) => s.role === "body");
  doc.scenes[bodyIdx] = {
    ...doc.scenes[bodyIdx],
    scene3d: {
      lighting: "dramatic",
      camera: "dolly-in",
      shot: "WIDE",
      ...(battlefield ? { battlefield } : {}),
      crowd: [
        { pos: [-2, -2], faction: "ally", rows: 2, cols: 4 },
        { pos: [2, -2], faction: "enemy", rows: 2, cols: 4 },
      ],
      setPieces: [],
      props: [],
    },
    characters: [
      { id: "a1", role: "leader", faction: "ally", action: "charge", x: -1.5, z: 0 },
      { id: "e1", role: "soldier", faction: "enemy", action: "draw_bow", x: 1.5, z: 0 },
      { id: "e2", role: "soldier", faction: "enemy", action: "aim_weapon", x: 2.5, z: 0 },
    ],
  };
  return doc;
};

test("sceneWarnings flags opposing armies closer than 12u without melee contact", () => {
  const warns = sceneWarnings(battleDoc());
  expect(warns.some(w => w.includes('opposing "ally" and "enemy" armies'))).toBe(true);
});

test("sceneWarnings clears when scene3d.battlefield standoff >= 12u is applied", () => {
  const warns = sceneWarnings(battleDoc({ separation: 28, axis: "x" }));
  expect(warns.some(w => w.includes('opposing "ally" and "enemy" armies'))).toBe(false);
});
