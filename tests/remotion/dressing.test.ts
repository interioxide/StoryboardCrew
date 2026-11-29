import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { DRESSING_KINDS, ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { DRESSING_FOOTPRINT } from "../../remotion/lib/dressing.js";
import { sceneWarnings } from "../../src/script/checks.js";

test("the set-dressing kit has exactly 30 kinds, each with a positive footprint", () => {
  expect(DRESSING_KINDS).toHaveLength(30);
  for (const k of DRESSING_KINDS) {
    const f = DRESSING_FOOTPRINT[k];
    expect(f, k).toBeDefined();
    expect(f.every(v => v > 0), k).toBe(true);
  }
});

test("scene3d.dressing accepts 16 items and rejects 17", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const withN = (n: number) => {
    const j = structuredClone(base);
    j.scenes[0].scene3d = { environment: "office", lighting: "day", camera: "static", dressing: Array.from({ length: n }, (_, i) => ({ kind: "plant", pos: [i - 8, 0, -3] })) };
    return ScriptJsonSchema.safeParse(j).success;
  };
  expect(withN(16)).toBe(true);
  expect(withN(17)).toBe(false);
});

test("sceneWarnings flags a character standing inside a sofa", () => {
  const j = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = { environment: "office", lighting: "day", camera: "static", dressing: [{ kind: "sofa", pos: [0, 0, 0] }] };
  s.characters = [{ id: "sitter", role: "citizen", x: 0.5, z: 0 }];
  expect(sceneWarnings(j)).toContainEqual(`scene ${s.id}: character "sitter" stands inside set piece "sofa"`);
});
