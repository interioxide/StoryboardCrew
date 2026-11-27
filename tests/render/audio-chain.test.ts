import { test, expect } from "vitest";
import { buildVoiceFilterChain } from "../../src/render/ffmpeg.js";
import { parseLoudnormJson, twoPassLoudnorm } from "../../src/render/finish.js";
import { ensureExtendedSfx, pickSfxVariant, snapFrameToBeat } from "../../src/render/sfx.js";
import { recordingRun, tmp } from "./helpers.js";
import { join } from "node:path";
import { writeFileSync } from "node:fs";

test("buildVoiceFilterChain includes 80Hz HPF, 250Hz mud cut, 4kHz presence, de-ess, comp, limiter, and silence trim", () => {
  const f = buildVoiceFilterChain({ highpassHz: 80, mudCutHz: 250, presenceHz: 4000, compRatio: 3.5, maxSilenceGapS: 0.3 });
  expect(f).toContain("highpass=f=80");
  expect(f).toContain("equalizer=f=250");
  expect(f).toContain("equalizer=f=4000");
  expect(f).toContain("acompressor=");
  expect(f).toContain("alimiter=limit=-1dB");
  expect(f).toContain("stop_duration=0.30");

  const paused = buildVoiceFilterChain({ preservePause: true });
  expect(paused).not.toContain("stop_periods=-1");
});

test("parseLoudnormJson extracts measured stats and twoPassLoudnorm runs two FFmpeg passes", async () => {
  const sample = `some log\n{\n"input_i": "-17.40",\n"input_tp": "-2.10",\n"input_lra": "6.50",\n"input_thresh": "-28.00",\n"target_offset": "0.15"\n}\n`;
  const parsed = parseLoudnormJson(sample);
  expect(parsed).toEqual({ integratedLufs: -17.4, truePeakDbtp: -2.1, lra: 6.5, threshold: -28, offset: 0.15 });

  const dir = tmp();
  const inMp4 = join(dir, "in.mp4");
  writeFileSync(inMp4, "x");
  const calls: string[][] = [];
  await twoPassLoudnorm(
    async (_cmd, args) => {
      calls.push(args);
      if (calls.length === 1) return { code: 0, stderr: sample, stdout: "" };
      writeFileSync(args.at(-1)!, "y");
      return { code: 0, stderr: "", stdout: "" };
    },
    inMp4,
    join(dir, "out.mp4"),
    30,
  );
  expect(calls).toHaveLength(2);
  expect(calls[1]!.join(" ")).toContain("linear=true");
  expect(calls[1]!.join(" ")).toContain("measured_I=-17.4");
});

test("twoPassLoudnorm masters 0.5 dB under the true-peak target so AAC encoding can't push peaks over it", async () => {
  const sample = `{\n"input_i": "-17.40",\n"input_tp": "-2.10",\n"input_lra": "6.50",\n"input_thresh": "-28.00",\n"target_offset": "0.15"\n}\n`;
  const dir = tmp();
  const inMp4 = join(dir, "in.mp4");
  writeFileSync(inMp4, "x");
  const calls: string[][] = [];
  await twoPassLoudnorm(
    async (_cmd, args) => {
      calls.push(args);
      if (calls.length === 1) return { code: 0, stderr: sample, stdout: "" };
      writeFileSync(args.at(-1)!, "y");
      return { code: 0, stderr: "", stdout: "" };
    },
    inMp4,
    join(dir, "out.mp4"),
    30,
    { targetTp: -1 },
  );
  expect(calls[1]!.join(" ")).toContain("TP=-1.5:");
});

test("ensureExtendedSfx, pickSfxVariant, and snapFrameToBeat work deterministically", async () => {
  const run = recordingRun();
  const sfx = await ensureExtendedSfx(run, join(tmp(), "sfx"), join(tmp(), "none"));
  expect(sfx.fact_ding).toBeTruthy();
  expect(sfx.opener).toBeTruthy();
  expect(sfx.sting).toBeTruthy();
  expect(pickSfxVariant("pop", 0, 4).variantIndex).toBe(0);
  expect(pickSfxVariant("pop", 5, 4).variantIndex).toBe(1);
  expect(snapFrameToBeat(16, 30, 120, 3)).toBe(15); // 120 BPM = 15 frames/beat
});
