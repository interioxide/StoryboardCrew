import { test, expect } from "vitest";
import { buildHeadAccentBob, expressionToMouthSet, fallbackPrestonBlair, postProcessMouthCues } from "../../src/render/rhubarb.js";

test("postProcessMouthCues shifts earlier by lipsyncLeadFrames, collapses 1-frame jitter, and enforces minHold", () => {
  const cues = [
    { start: 0.0, end: 0.2, value: "X" as const },
    { start: 0.2, end: 0.4, value: "D" as const },
    { start: 0.4, end: 0.43, value: "A" as const }, // 1-frame jitter at 30fps
    { start: 0.43, end: 0.6, value: "D" as const },
  ];
  const shapes = postProcessMouthCues(cues, { fps: 30, totalFrames: 20, mouthMinHoldFrames: 2, lipsyncLeadFrames: 1 });
  // At 0.2s = frame 6, shifted 1 frame early => frame 5 is D
  expect(shapes[5]).toBe("D");
  // Single-frame jitter at frame 11/12 collapsed to D
  expect(shapes.slice(6, 16).every(s => s === "D")).toBe(true);
});

test("expressionToMouthSet selects emotional mouth sets and buildHeadAccentBob accents emphasized words", () => {
  expect(expressionToMouthSet("smug")).toBe("talk_happy");
  expect(expressionToMouthSet("angry")).toBe("talk_angry");
  expect(expressionToMouthSet("shocked")).toBe("talk_scared");
  expect(expressionToMouthSet("neutral")).toBe("talk_neutral");

  const bob = buildHeadAccentBob(
    [
      { text: "Romans", startMs: 0, endMs: 200 },
      { text: "loved", startMs: 250, endMs: 500 },
    ],
    [1],
    30,
    20,
  );
  expect(bob[0]).toBe(0);
  expect(Math.max(...bob.slice(6, 16))).toBeGreaterThan(0.8);
});

test("fallbackPrestonBlair maps voiced PCM to Preston Blair shapes and silence to X", () => {
  const sr = 16000;
  const samples = new Float32Array(sr); // 1 second
  // First 0.5s silent, next 0.5s loud 300Hz sine
  for (let i = sr / 2; i < sr; i++) samples[i] = Math.sin((2 * Math.PI * 300 * i) / sr) * 0.8;
  const cues = fallbackPrestonBlair({ sampleRate: sr, samples }, 30);
  expect(cues[2]!.value).toBe("X");
  expect(["C", "D", "E", "G", "H"]).toContain(cues[22]!.value);
});
