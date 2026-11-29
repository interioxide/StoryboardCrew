import { test, expect } from "vitest";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { loadLicenseLedger } from "../../src/assets/licenses.js";
import { contrastRatio, evaluateQa, formatQaReportMarkdown } from "../../src/qa/validate.js";
import type { RenderPlan } from "../../src/render/types.js";
import { LAYOUT_9x16 } from "../../src/render/layout.js";
import type { ScriptJson } from "../../src/script/scriptJson.js";

const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
const ledger = loadLicenseLedger("assets/LICENSES.csv");

function sampleInputs() {
  const script: ScriptJson = {
    version: 1,
    slug: "sample-short",
    topic: "Test fact",
    format: "short-9x16",
    visualMode: "2d",
    presentation: "cinematic",
    voice: "am_fenrir",
    hook: { text: "Why did Rome build concrete that heals itself?", measuredSeconds: 2.0 },
    narrationSeconds: 30,
    scenes: [
      { id: "s1", role: "hook", narration: "Why did Rome build concrete that heals itself?", template: "title-card", pose: "surprised", onScreenText: ["Self-healing Rome"], templateProps: { title: "Rome" }, illustration: { file: "assets/s1.svg", alt: "a", motion: "zoom-in" } },
      { id: "s2", role: "body", narration: "Roman builders mixed quicklime into volcanic ash so rainwater seals cracks.", template: "stat-pop", pose: "talking", onScreenText: ["Quicklime"], templateProps: { value: "2000 yrs", label: "intact" }, sources: ["https://news.mit.edu/2023/roman-concrete-durability-lime-casts-0106"], illustration: { file: "assets/s2.svg", alt: "b", motion: "pan-right" }, rehook: true },
    ],
    metadata: { title: "Rome's Self-Healing Concrete", description: "Test\n\nSources:\n- https://news.mit.edu/2023/roman-concrete-durability-lime-casts-0106", hashtags: ["#shorts", "#history", "#rome"], thumbnailText: "SELF HEALING?" },
  };
  const plan: RenderPlan = {
    format: "short-9x16", layout: LAYOUT_9x16,
    width: 1080, height: 1920, fps: 30, durationFrames: 900, visualMode: "2d", presentation: "cinematic",
    styleBible,
    scenes: [
      { id: "s1", role: "hook", template: "title-card", pose: "surprised", templateProps: {}, bgColor: "#111", startFrame: 0, durationFrames: 75, audioSrc: "voice/s1.wav", audioFrames: 60, words: [], pages: [{ startMs: 0, endMs: 2500, words: [{ text: "Why", startMs: 0, endMs: 400 }] }], revealFrames: [3], mouth: [], illustration: { svg: "<svg/>", motion: "zoom-in" }, characters: [] },
      { id: "s2", role: "body", template: "stat-pop", pose: "talking", templateProps: {}, bgColor: "#222", startFrame: 75, durationFrames: 825, audioSrc: "voice/s2.wav", audioFrames: 800, words: [], pages: Array.from({ length: 12 }, (_, i) => ({ startMs: i * 2200, endMs: (i + 1) * 2200, words: [{ text: "word", startMs: i * 2200, endMs: i * 2200 + 300 }] })), revealFrames: [3], mouth: [], illustration: { svg: "<svg/>", motion: "pan-right" }, characters: [], rehook: true },
    ],
    sfx: [], music: null, sfxVolume: 0.5,
    style: { palette: ["#FFD84D"], mascotColor: "#FF6B4A", textColor: "#F7F4EC", textOutline: "#121318", musicVolume: 0.12, sfxVolume: 0.5 },
    thumbnailText: "SELF HEALING?", tightenedPercent: 0,
  };
  return {
    slug: "sample-short",
    videoPath: "videos/sample-short/sample-short-2d.mp4",
    styleBible,
    probe: { durationSeconds: 30, width: 1080, height: 1920, videoStreams: 1, audioStreams: 1, fps: 30, videoCodec: "h264" },
    loudness: { integratedLufs: -14.1, truePeakDbtp: -1.2, lra: 6, threshold: -24, offset: 0 },
    silenceGaps: [],
    plan,
    script,
    ledger,
    uploadTxt: "TITLE\nX\n\nDESCRIPTION\nSources:\n- u\n\nAttributions:\n- a",
  };
}

test("evaluateQa passes a compliant render and formats markdown report with claims", () => {
  const report = evaluateQa(sampleInputs());
  expect(report.passed).toBe(true);
  expect(report.claims).toHaveLength(1);
  const md = formatQaReportMarkdown(report);
  expect(md).toContain("**Overall Status:** PASS");
  expect(md).toContain("## Factual Claims to Verify");
  expect(contrastRatio("#F7F4EC", "#121318")).toBeGreaterThan(15);
});

test("evaluateQa fails out-of-spec loudness, flash frequency, and missing asset license", () => {
  const inp = sampleInputs();
  inp.loudness!.integratedLufs = -9.5;
  inp.script.scenes[1]!.cutout = { src: "assets/props/unlicensed.png", license: "PD", source_url: "https://example.org" };
  const report = evaluateQa(inp);
  expect(report.passed).toBe(false);
  expect(report.checks.find(c => c.name === "Integrated LUFS")?.status).toBe("FAIL");
  expect(report.checks.find(c => c.name === "Asset Ledger & Attributions")?.status).toBe("FAIL");
});
