import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withStandInMetadata } from "../../src/script/checks.js";
import { Scene3dSchema, ScriptJsonSchema } from "../../src/script/scriptJson.js";

const parseFixture = (name: string) => {
  const raw = JSON.parse(readFileSync(`tests/fixtures/${name}/script.json`, "utf8"));
  return ScriptJsonSchema.parse(withStandInMetadata(raw) ?? raw);
};

describe("scene3d.machine", () => {
  it("accepts an engine on the engineering stage and fills defaults", () => {
    const s = Scene3dSchema.parse({ enclosure: { type: "engineering" }, machine: { type: "four-stroke-engine" } });
    expect(s.machine).toMatchObject({ displayScale: 6, motion: { startDeg: 0, shownRpm: 20 }, labels: [] });
  });

  it("accepts a cut and labels", () => {
    const s = Scene3dSchema.parse({
      machine: {
        type: "four-stroke-engine",
        cut: { parts: ["cylinder-block"], atWord: 4 },
        labels: [{ part: "piston", value: "bore", atWord: 2, untilWord: 9 }],
      },
    });
    expect(s.machine!.cut).toMatchObject({ axis: "z", at: 0 });
  });

  it("rejects a label with nothing to show, and an unknown machine", () => {
    expect(Scene3dSchema.safeParse({ machine: { type: "four-stroke-engine", labels: [{ part: "piston" }] } }).success).toBe(false);
    expect(Scene3dSchema.safeParse({ machine: { type: "jet-engine" } }).success).toBe(false);
  });

  it("leaves existing scripts without a machine", () => {
    for (const name of ["video-ok", "video-16x9", "bench-set-pieces"]) {
      for (const scene of parseFixture(name).scenes) expect(scene.scene3d && "machine" in scene.scene3d).toBeFalsy();
    }
  });
});
