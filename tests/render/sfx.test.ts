import { test, expect } from "vitest";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ensureSfx, ensureExtendedSfx, sfxForCameraMove } from "../../src/render/sfx.js";
import { recordingRun, tmp } from "./helpers.js";

test("generates the three effects once", async () => {
  const run = recordingRun(), cache = join(tmp(), "sfx"), over = join(tmp(), "none");
  const r = await ensureSfx(run, cache, over);
  expect(Object.keys(r).sort()).toEqual(["blip", "pop", "whoosh"]);
  for (const p of Object.values(r)) expect(existsSync(p)).toBe(true);
  expect(run.calls).toHaveLength(3);
  await ensureSfx(run, cache, over);
  expect(run.calls).toHaveLength(3);
});
test("override sfx file wins over generated", async () => {
  const run = recordingRun(), over = tmp();
  mkdirSync(over, { recursive: true });
  writeFileSync(join(over, "pop.wav"), "mine");
  const r = await ensureSfx(run, join(tmp(), "sfx"), over);
  expect(r.pop).toBe(join(over, "pop.wav"));
  expect(run.calls.map(c => c.args.at(-1))).not.toContainEqual(expect.stringMatching(/pop\.wav$/));
});

test("sfxForCameraMove maps camera movements to appropriate SFX and ignores static framing", () => {
  expect(sfxForCameraMove("whip-pan")).toBe("whip_whoosh");
  expect(sfxForCameraMove("whip_pan")).toBe("whip_whoosh");
  expect(sfxForCameraMove("snap-zoom")).toBe("zoom_punch");
  expect(sfxForCameraMove("crash-zoom")).toBe("zoom_punch");
  expect(sfxForCameraMove("dolly-in")).toBe("zoom_swish");
  expect(sfxForCameraMove("whip-push-in")).toBe("zoom_swish");
  expect(sfxForCameraMove("whip-pull-out")).toBe("zoom_swish");
  expect(sfxForCameraMove("portal-push-through")).toBe("whip_whoosh");
  expect(sfxForCameraMove("macro-prop-orbit")).toBe("zoom_swish");
  expect(sfxForCameraMove("orbit-left")).toBe("glide_whoosh");
  expect(sfxForCameraMove("drone-reveal")).toBe("glide_whoosh");
  expect(sfxForCameraMove("impact-shake")).toBe("impact");
  expect(sfxForCameraMove("dolly-zoom")).toBe("riser");
  expect(sfxForCameraMove("static")).toBeNull();
  expect(sfxForCameraMove("two-shot")).toBeNull();
  expect(sfxForCameraMove(undefined)).toBeNull();
});

test("ensureExtendedSfx generates camera-movement wav files", async () => {
  const run = recordingRun(), cache = join(tmp(), "sfx"), over = join(tmp(), "none");
  const r = await ensureExtendedSfx(run, cache, over);
  for (const name of ["whip_whoosh", "zoom_punch", "zoom_swish", "glide_whoosh"] as const) {
    expect(existsSync(r[name])).toBe(true);
  }
});
