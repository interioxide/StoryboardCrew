import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { DRESSING_KINDS, ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { DRESSING_FOOTPRINT } from "../../remotion/lib/dressing.js";
import { sceneWarnings } from "../../src/script/checks.js";

test("the set-dressing kit has exactly 34 kinds, each with a positive footprint", () => {
  expect(DRESSING_KINDS).toHaveLength(34);
  expect(DRESSING_KINDS).toContain("electric-fan");
  expect(DRESSING_KINDS).toContain("flowers");
  expect(DRESSING_KINDS).toContain("chandelier");
  expect(DRESSING_KINDS).toContain("motorcycle");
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
    j.scenes[0].scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "static", dressing: Array.from({ length: n }, (_, i) => ({ kind: "plant", pos: [i - 8, 0, -3] })) };
    return ScriptJsonSchema.safeParse(j).success;
  };
  expect(withN(16)).toBe(true);
  expect(withN(17)).toBe(false);
});

test("sceneWarnings flags a character standing inside a sofa", () => {
  const j = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const s = j.scenes.find((x: any) => x.role === "body");
  s.scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "static", dressing: [{ kind: "sofa", pos: [0, 0, 0] }] };
  s.characters = [{ id: "sitter", role: "citizen", x: 0.5, z: 0 }];
  expect(sceneWarnings(j)).toContainEqual(`scene ${s.id}: character "sitter" stands inside set piece "sofa"`);
});

test("surfaceHeightAt is the top of the floor dressing under a point (bed), else 0", async () => {
  const { surfaceHeightAt } = await import("../../remotion/lib/dressing.js");
  const items = [{ kind: "bed" as const, pos: [0, 0, 0.4] as [number, number, number] }];
  expect(surfaceHeightAt(items, -0.5, 0.3)).toBeCloseTo(0.9, 5);
  expect(surfaceHeightAt(items, 3, 3)).toBe(0);
  expect(surfaceHeightAt([{ kind: "poster" as const, pos: [0, 3, 0] as [number, number, number] }], 0, 0)).toBe(0);
});
