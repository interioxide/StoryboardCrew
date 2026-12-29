import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolveAutoCameras } from "../../src/script/autoCamera.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { STAGE_CAMERAS, stageFlight, stageMove } from "../../remotion/lib/model/stageCamera.js";
import { CUT_PLACES } from "../../remotion/lib/model/volcanoSection.js";

type Raw = Record<string, unknown>;
const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8")) as Raw;
const WORDS = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty";
const resolve = (models: Raw[], look?: string, scene3d: Raw = {}) => {
  const { cutout: _c, geoMap: _g, ...shell } = (base.scenes as Raw[])[1]!;
  return resolveAutoCameras(ScriptJsonSchema.parse({
    ...base, ...(look ? { look } : {}),
    scenes: models.map((m, i) => ({ ...shell, id: `s${i + 1}`, role: i ? "body" : "hook", narration: WORDS, characters: [], scene3d: { enclosure: { type: "engineering" }, model: { name: "m", ...m }, ...scene3d } })),
  }));
};
const scene = (m: Raw, look?: string) => resolve([m], look).script.scenes[0]!.scene3d!;

describe("camera of model scenes", () => {
  it("stays on dolly-in, with nothing to report, unless the video is realistic", () => {
    for (const look of [undefined, "illustrated"]) {
      const { script, choices } = resolve([{}, {}], look);
      expect(script.scenes.map(s => s.scene3d!.camera)).toEqual(["dolly-in", "dolly-in"]);
      expect(choices).toEqual([]);
    }
    expect(scene({ section: {} }).model!.section!.move).toBeUndefined();
  });
  it("picks a move the stage can make, gives a reason, and never repeats it in the next scene", () => {
    const { script, choices } = resolve([{}, {}, { cut: { axis: "z", parts: ["a"] } }, { explode: {} }, {}, {}], "realistic");
    const cams = script.scenes.map(s => s.scene3d!.camera);
    expect(choices.map(c => c.sceneId)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6"]);
    expect(choices.every(c => c.reason)).toBe(true);
    expect(cams.every(c => stageMove(c))).toBe(true);
    expect(cams.some((c, i) => i > 0 && c === cams[i - 1])).toBe(false);
  });
  it("never changes a camera, move or shot the script set", () => {
    expect(resolve([{}], "realistic", { camera: "static" }).script.scenes[0]!.scene3d!.camera).toBe("static");
    expect(scene({ works: { move: "plunge" } }, "realistic").model!.works!.move).toBe("plunge");
    const shots = [{ look: "crater", move: "push", atPct: 0.2 }];
    expect(scene({ volcano: { shots } }, "realistic").model!.volcano!.shots).toMatchObject(shots);
  });
  it("keeps every model framed and looked at from above the floor", () => {
    for (const move of new Set(Object.values(STAGE_CAMERAS))) for (let t = 0; t <= 1; t += 0.05) {
      const f = stageFlight(move, t);
      expect(f.closer).toBeGreaterThan(0.6);
      expect(f.closer).toBeLessThanOrEqual(1);
      expect(Math.abs(f.azimuth)).toBeLessThanOrEqual(30);
      expect(Math.abs(f.roll)).toBeLessThan(2);
    }
  });
});

describe("camera of full realistic views", () => {
  it("shows the places a volcano's events happen in, each from its word", () => {
    const { shots } = scene({ volcano: { show: [{ item: "open" }, { item: "magma", atWord: 6 }, { item: "erupt", atWord: 13 }] } }, "realistic").model!.volcano!;
    expect(shots.map(s => [s.look, s.atWord])).toEqual([["whole", undefined], ["zone", 6], ["column", 13]]);
    expect(new Set(shots.map(s => s.move)).size).toBeGreaterThan(1);
  });
  it("does not look inside a volcano that never opens", () => {
    const { shots } = scene({ volcano: { show: [{ item: "magma" }, { item: "gas", atWord: 8 }] } }, "realistic").model!.volcano!;
    expect(shots.some(s => CUT_PLACES.includes(s.look))).toBe(false);
  });
  it("is in the sky just before a firework bursts, and drops shots too short to read", () => {
    const { shots } = scene({ fireworks: { show: [{ item: "lift", atWord: 1 }, { item: "burst", atWord: 10 }, { item: "glow", atWord: 11 }] } }, "realistic").model!.fireworks!;
    expect(shots.map(s => [s.look, s.atWord])).toEqual([["mortar", undefined], ["sky", 9]]);
  });
  it("gives dams and piers a flight that differs between neighbours", () => {
    const { script } = resolve([{ works: {} }, { works: {} }, { works: { show: [{ item: "drill", atWord: 2 }] } }, { section: {} }], "realistic");
    const moves = script.scenes.map(s => s.scene3d!.model!.works?.move ?? s.scene3d!.model!.section?.move);
    expect(moves[0]).toBe("dive");
    expect(moves[2]).toBe("plunge");
    expect(moves.some((m, i) => !m || m === moves[i - 1])).toBe(false);
  });
});
