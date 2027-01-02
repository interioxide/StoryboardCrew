import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { ALL_SOUNDS, LOOPS, type SoundFile } from "../../remotion/lib/world/sounds.js";
import { runCommand } from "../../src/render/ffmpeg.js";
import { ensureWorldSfx, worldRecipe } from "../../src/render/worldSfx.js";
import { recordingRun, tmp } from "./helpers.js";

/** The left channel of a 16-bit stereo wav. */
function samples(path: string): number[] {
  const b = readFileSync(path);
  let at = 12;
  while (b.toString("ascii", at, at + 4) !== "data") at += 8 + b.readUInt32LE(at + 4);
  const n = Math.floor(Math.min(b.readUInt32LE(at + 4), b.length - at - 8) / 4);
  return Array.from({ length: n }, (_, i) => b.readInt16LE(at + 8 + i * 4) / 32768);
}
const loud = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);

test("there is a recipe for every sound, and no two are the same", () => {
  expect(new Set(ALL_SOUNDS.map(f => worldRecipe(f).join())).size).toBe(ALL_SOUNDS.length);
  expect(() => worldRecipe("world-bell-1")).toThrow(/world-bell-1/);
  expect(() => worldRecipe("world-splash")).toThrow();
});
test("a sound is made once, and the owner's own recording wins", async () => {
  const run = recordingRun(), cache = join(tmp(), "sfx"), over = tmp();
  mkdirSync(over, { recursive: true });
  writeFileSync(join(over, "world-rain.wav"), "mine");
  const files: SoundFile[] = ["world-rain", "world-splash-1"];
  const made = await ensureWorldSfx(run, files, cache, over);
  await ensureWorldSfx(run, files, cache, over);
  expect(made["world-rain"]).toBe(join(over, "world-rain.wav"));
  expect(run.calls).toHaveLength(1);
});
test("made sounds are clean: they start loud enough, do not clip, end in silence, and loops join up", async () => {
  const files: SoundFile[] = ["world-shovel-1", "world-splash-1", "world-rumble-1", "world-wave-crash-1", "world-engine", "world-river", "world-sea", "world-surge"];
  const made = await ensureWorldSfx(runCommand, files, tmp(), join(tmp(), "none"));
  for (const f of files) {
    const a = samples(made[f]!), peak = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    expect(peak, f).toBeGreaterThan(0.2);
    expect(peak, f).toBeLessThan(0.95);
    const name = f.slice(6);
    if (name in LOOPS) {
      expect(a.length / 48000).toBeCloseTo(LOOPS[name as keyof typeof LOOPS], 1);
      // As loud on both sides of the join, with no click.
      expect(Math.abs(20 * Math.log10(loud(a.slice(0, 24000)) / loud(a.slice(-24000)))), f).toBeLessThan(4);
      expect(Math.abs(a[0]! - a.at(-1)!), f).toBeLessThan(0.15);
    } else expect(loud(a.slice(-240)), f).toBeLessThan(0.01);
  }
}, 60000);
