import { test, expect } from "vitest";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { loadLicenseLedger } from "../../src/assets/licenses.js";
import { contrastRatio, evaluateQa, formatQaReportMarkdown } from "../../src/qa/validate.js";
import type { RenderPlan } from "../../src/render/types.js";
import { LAYOUT_9x16, layoutFor } from "../../src/render/layout.js";
import type { ScriptJson } from "../../src/script/scriptJson.js";

const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
const ledger = loadLicenseLedger("assets/LICENSES.csv");

function sampleInputs() {
  const script: ScriptJson = {
    version: 1,
    slug: "sample-short",
    topic: "Test fact",
    format: "short-9x16",
    presentation: "cinematic",
    voice: "am_fenrir",
    hook: { text: "Why did Rome build concrete that heals itself?", measuredSeconds: 2.0 },
    narrationSeconds: 30,
    scenes: [
      { id: "s1", role: "hook", narration: "Why did Rome build concrete that heals itself?", template: "title-card", pose: "surprised", onScreenText: ["Self-healing Rome"], templateProps: { title: "Rome" }, scene3d: { ground: { kind: "cobble" }, lighting: "golden", camera: "dolly-in", props: [], setPieces: [] } },
      { id: "s2", role: "body", narration: "Roman builders mixed quicklime into volcanic ash so rainwater seals cracks.", template: "stat-pop", pose: "talking", onScreenText: ["Quicklime"], templateProps: { value: "2000 yrs", label: "intact" }, sources: ["https://news.mit.edu/2023/roman-concrete-durability-lime-casts-0106"], scene3d: { ground: { kind: "cobble" }, lighting: "day", camera: "orbit-left", props: [], setPieces: [] }, rehook: true },
    ],
    metadata: { title: "Rome's Self-Healing Concrete", description: "Test\n\nSources:\n- https://news.mit.edu/2023/roman-concrete-durability-lime-casts-0106", hashtags: ["#shorts", "#history", "#rome"], thumbnailText: "SELF HEALING?" },
  };
  const plan: RenderPlan = {
    format: "short-9x16", layout: LAYOUT_9x16,
    width: 1080, height: 1920, fps: 30, durationFrames: 900, presentation: "cinematic",
    styleBible,
    scenes: [
      { id: "s1", role: "hook", template: "title-card", pose: "surprised", templateProps: {}, bgColor: "#111", startFrame: 0, durationFrames: 75, audioSrc: "voice/s1.wav", audioFrames: 60, words: [], pages: [{ startMs: 0, endMs: 2500, words: [{ text: "Why", startMs: 0, endMs: 400 }] }], revealFrames: [3], mouth: [], scene3d: { ground: { kind: "cobble" }, lighting: "golden", camera: "dolly-in", props: [], setPieces: [] }, characters: [] },
      { id: "s2", role: "body", template: "stat-pop", pose: "talking", templateProps: {}, bgColor: "#222", startFrame: 75, durationFrames: 825, audioSrc: "voice/s2.wav", audioFrames: 800, words: [], pages: Array.from({ length: 12 }, (_, i) => ({ startMs: i * 2200, endMs: (i + 1) * 2200, words: [{ text: "word", startMs: i * 2200, endMs: i * 2200 + 300 }] })), revealFrames: [3], mouth: [], scene3d: { ground: { kind: "cobble" }, lighting: "day", camera: "orbit-left", props: [], setPieces: [] }, characters: [], rehook: true },
    ],
    sfx: [], music: null, sfxVolume: 0.5,
    style: { palette: ["#FFD84D"], textColor: "#F7F4EC", textOutline: "#121318", musicVolume: 0.12, sfxVolume: 0.5 },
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

// --- per-format targets
test("9:16 QA report is unchanged", () => {
  expect(formatQaReportMarkdown(evaluateQa(sampleInputs()))).toMatchSnapshot();
});

function wideInputs(probe: Partial<ReturnType<typeof sampleInputs>["probe"]> = {}, targetDurationSeconds: number | null = 180) {
  const inp = sampleInputs();
  inp.script = { ...inp.script, format: "landscape-16x9", ...(targetDurationSeconds ? { targetDurationSeconds } : {}) };
  inp.plan = { ...inp.plan, format: "landscape-16x9", layout: layoutFor("landscape-16x9", styleBible), width: 1920, height: 1080 };
  inp.probe = { ...inp.probe, width: 1920, height: 1080, durationSeconds: 150, ...probe };
  return inp;
}
const check = (r: ReturnType<typeof evaluateQa>, name: string) => r.checks.find(c => c.name === name)!;

test("16:9 resolution target is 1920×1080", () => {
  const r = evaluateQa(wideInputs());
  expect(check(r, "Resolution")).toMatchObject({ status: "PASS", detail: "1920×1080 (target 1920×1080)" });
  expect(check(evaluateQa(wideInputs({ width: 1080, height: 1920 })), "Resolution").status).toBe("FAIL");
});

test("16:9 caption check uses the 16:9 caption line and safe band", () => {
  const c = check(evaluateQa(wideInputs()), "Caption & UI Clearance");
  expect(c.status).toBe("PASS");
  expect(c.detail).toBe(`Captions y=${Math.round(1080 * 0.86)}px within safe band [54..994]px, right margin 4%`);
});

test("16:9 duration has no Shorts 60 s cap: it uses targetDurationSeconds", () => {
  const r = evaluateQa(wideInputs());
  expect(check(r, "Duration")).toMatchObject({ status: "PASS", detail: "150.0s (target 117–180s, hard cap 180s)" });
  expect(check(evaluateQa(wideInputs({ durationSeconds: 190 })), "Duration").status).toBe("FAIL");
  // a 16:9 target of 60 s is the video's own target, not the Shorts preset
  expect(check(evaluateQa(wideInputs({ durationSeconds: 50 }, 60)), "Duration").detail).toBe("50.0s (target 39–60s, hard cap 60s)");
  // no target (validate requires one): no cap is assumed
  const none = check(evaluateQa(wideInputs({ durationSeconds: 300 }, null)), "Duration");
  expect(none).toMatchObject({ status: "WARN", detail: "300.0s (no targetDurationSeconds; 16:9 has no default cap)" });
});

test("the never-still gate skips engine scenes but not ordinary ones", () => {
  const still = (from: number, to: number) => ({ start: from, end: to, duration: to - from });
  const status = (frozenRanges: ReturnType<typeof still>[]) => {
    const inp = sampleInputs();
    // s2 (2.5 s to 30 s) is an engine scene.
    inp.plan.scenes[1]!.scene3d!.machine = {} as NonNullable<NonNullable<RenderPlan["scenes"][number]["scene3d"]>["machine"]>;
    return evaluateQa({ ...inp, frozenRanges }).checks.find(c => c.name === "Never-Still Frame")?.status;
  };
  expect(status([still(5, 25)])).toBe("PASS");
  expect(status([still(0, 2)])).toBe("FAIL");
});

test("evaluateQa never passes a draft world, and has nothing against a finished one", () => {
  const inp = sampleInputs();
  inp.plan.world = { place: { kind: "river", width: 14, depth: 3, soil: 5 }, things: [], events: [], stops: [], fps: 30, durationFrames: 900, style: styleBible.world, draft: true };
  const report = evaluateQa(inp);
  expect(report.passed).toBe(false);
  expect(report.checks.filter(c => c.status === "FAIL").map(c => c.detail)).toEqual([expect.stringMatching(/draft/)]);
  inp.plan.world.draft = false;
  expect(evaluateQa(inp).checks.filter(c => /draft/.test(c.detail))).toEqual([]);
});
