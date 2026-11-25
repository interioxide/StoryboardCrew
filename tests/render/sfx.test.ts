import { test, expect } from "vitest";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ensureSfx } from "../../src/render/sfx.js";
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
