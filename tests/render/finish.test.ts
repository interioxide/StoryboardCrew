import { test, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { uploadText, checkOutput, probe, loudnorm, type Probe } from "../../src/render/finish.js";
import { recordingRun, tmp } from "./helpers.js";

const ok = (): Probe => ({ durationSeconds: 57.9, width: 1080, height: 1920, videoStreams: 1, audioStreams: 1 });

test("upload.txt format", () => {
  expect(uploadText({ title: "T", description: "D\n\nSources:\n- u", hashtags: ["#a", "#b"], thumbnailText: "x" }))
    .toBe("TITLE\nT\n\nDESCRIPTION\nD\n\nSources:\n- u\n\nHASHTAGS\n#a #b\n");
});
test("checkOutput flags each problem", () => {
  expect(checkOutput(ok())).toEqual([]);
  expect(checkOutput({ ...ok(), durationSeconds: 60.2 })[0]).toMatch(/60\.2 s/);
  expect(checkOutput({ ...ok(), audioStreams: 0 })[0]).toMatch(/audio/);
  expect(checkOutput({ ...ok(), videoStreams: 2 })[0]).toMatch(/video/);
  expect(checkOutput({ ...ok(), width: 720 })[0]).toMatch(/1080×1920/);
});
test("probe parses ffprobe json", async () => {
  const json = { streams: [{ codec_type: "video", width: 1080, height: 1920 }, { codec_type: "audio" }], format: { duration: "57.933" } };
  const p = await probe(async () => ({ code: 0, stderr: "", stdout: JSON.stringify(json) }), "x.mp4");
  expect(p).toEqual({ durationSeconds: 57.933, width: 1080, height: 1920, videoStreams: 1, audioStreams: 1 });
});
test("loudnorm passes the exact filter and copies video", async () => {
  const run = recordingRun(), dir = tmp();
  writeFileSync(join(dir, "a.mp4"), "x");
  await loudnorm(run, join(dir, "a.mp4"), join(dir, "b.mp4"), 30);
  const a = run.calls[0]!.args.join(" ");
  expect(a).toContain("loudnorm=I=-14:TP=-1.5:LRA=11"); // 0.5 dB encoder headroom under the -1 dBTP target
  expect(a).toContain("-c:v copy");
  expect(a).toContain("-c:a aac -b:a 192k");
});

// --- final review C1/I1: audio at 48 kHz and cut to the video length
test("loudnorm resamples to 48 kHz and cuts the audio to the video length", async () => {
  const run = recordingRun(), dir = tmp();
  writeFileSync(join(dir, "a.mp4"), "x");
  await loudnorm(run, join(dir, "a.mp4"), join(dir, "b.mp4"), 52.333);
  const a = run.calls[0]!.args.join(" ");
  expect(a).toContain("-ar 48000");
  expect(a).toContain("-t 52.333");
});
