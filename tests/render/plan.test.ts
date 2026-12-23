import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { buildPlan, fitTails } from "../../src/render/plan.js";
import { NarrationTooLongError } from "../../src/render/errors.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import type { SceneAudio } from "../../src/render/types.js";
import { wt } from "./helpers.js";

const fixtureScript = () => ScriptJsonSchema.parse(JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8")));
const fixtureAudio = (): SceneAudio[] =>
  fixtureScript().scenes.map(s => ({ id: s.id, audioSeconds: 3, words: alignWords(s.narration, [], 3000).words }));
const totalFrames = (audio: number[], tails: number[]) => audio.reduce((n, a, i) => n + Math.ceil((a + tails[i]!) * 30), 0);
const roles11 = ["hook", ...Array(9).fill("body"), "outro"] as const;

test("full tails when they fit", () => {
  expect(fitTails([2, 5, 5, 2], ["hook", "body", "body", "outro"])).toEqual({ tails: [0.15, 0.25, 0.25, 0.8], tightenedPercent: 0 });
});
test("NVIDIA-like 57 s over 11 scenes tightens to fit 1800 frames", () => {
  const audio = Array(11).fill(57 / 11);
  const r = fitTails(audio, [...roles11]);
  expect(r.tightenedPercent).toBeGreaterThan(0);
  expect(r.tightenedPercent).toBeLessThan(100);
  expect(totalFrames(audio, r.tails)).toBeLessThanOrEqual(1800);
  expect(r.tails[0]).toBeGreaterThanOrEqual(0.08);
  expect(r.tails[10]).toBeGreaterThanOrEqual(0.3);
});
test("floors, then zero tails", () => {
  const r = fitTails(Array(11).fill(59.5 / 11), [...roles11]);
  expect(r.tightenedPercent).toBe(100);
  expect(r.tails.every(t => t === 0)).toBe(true);
});
test("refuses only when trimmed audio alone is over 60 s", () => {
  expect(() => fitTails([30, 30.5], ["hook", "outro"])).toThrow(NarrationTooLongError);
  expect(() => fitTails([30, 30.5], ["hook", "outro"])).toThrow(/narration is 60\.5 s after trimming/);
});
test("plan: frames, colors, whoosh/pop cues", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  expect(p).toMatchObject({ width: 1080, height: 1920, fps: 30, tightenedPercent: 0 });
  expect(p.scenes[0]!.startFrame).toBe(0);
  expect(p.scenes[0]!.durationFrames).toBe(Math.ceil((3 + 0.15) * 30));
  expect(p.scenes[1]!.startFrame).toBe(p.scenes[0]!.durationFrames);
  expect(p.scenes[1]!.bgColor).toBe(DEFAULT_STYLE.palette[1]);
  expect(p.scenes[1]!.audioSrc).toBe("voice/s2.wav");
  const TRANSITION_SFX = new Set(["whoosh", "whip_whoosh", "zoom_punch", "zoom_swish", "glide_whoosh", "impact", "riser"]);
  expect(p.sfx.filter(s => TRANSITION_SFX.has(s.name) && s.frame > 0).map(s => s.frame)).toEqual(p.scenes.slice(1).map(s => s.startFrame));
  expect(p.sfx.filter(s => s.name === "pop")).toContainEqual({ name: "pop", frame: p.scenes[0]!.startFrame + 3 });
  expect(p.durationFrames).toBe(p.scenes.reduce((n, s) => n + s.durationFrames, 0));
  expect(p.music).toBeNull();
  expect(p.thumbnailText).toBe(fixtureScript().metadata.thumbnailText);
});
test("bullets get one reveal and one blip each", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  const s3 = p.scenes.find(s => s.id === "s3")!;
  expect(s3.revealFrames).toEqual([3, 3 + Math.round((90 - 3) / 2)]);
  expect(p.sfx.filter(x => x.name === "blip").map(x => x.frame)).toEqual(s3.revealFrames.map(f => s3.startFrame + f));
});
test("sfx: false silences a scene's automatic cues but keeps its audio tags and its neighbours' sounds", () => {
  const before = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  const quiet = (narration?: string) => {
    const script = fixtureScript();
    const s = script.scenes.find(x => x.id === "s3")!;
    s.sfx = false;
    if (narration) s.narration = `${narration} ${s.narration}`;
    return buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null);
  };
  const s3 = before.scenes.find(s => s.id === "s3")!;
  const inS3 = (f: number) => f >= s3.startFrame && f < s3.startFrame + s3.durationFrames;
  expect(before.sfx.filter(x => inS3(x.frame)).length).toBeGreaterThan(1);
  expect(quiet().sfx).toEqual(before.sfx.filter(x => !inS3(x.frame)));
  expect(quiet("[sting]").sfx.filter(x => inS3(x.frame)).map(x => x.name)).toEqual(["sting"]);
});
test("very short scene still has frames, reveals and a page", () => {
  const audio = fixtureAudio();
  audio[4] = { id: "s5", audioSeconds: 0.04, words: [wt("Follow", 0, 40)] };
  const s = buildPlan(fixtureScript(), DEFAULT_STYLE, audio, null).scenes[4]!;
  expect(s.durationFrames).toBeGreaterThanOrEqual(1);
  expect(Math.max(...s.revealFrames)).toBeLessThan(s.durationFrames);
  expect(s.pages.length).toBeGreaterThan(0);
});
test("missing audio for a scene is an error", () => {
  expect(() => buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio().slice(1), null)).toThrow(/s1/);
});
test("music uses the style volume; musicVolume 0 means no music", () => {
  expect(buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), "music/a.mp3").music).toEqual({ src: "music/a.mp3", volume: 0.12 });
  expect(buildPlan(fixtureScript(), { ...DEFAULT_STYLE, musicVolume: 0 }, fixtureAudio(), "music/a.mp3").music).toBeNull();
});

// --- final review C1: fit with a margin so the AAC overhang can't push the file past 60 s
test("tightened plans keep a half-second margin under 60 s", () => {
  const audio = Array(11).fill(57 / 11);
  const r = fitTails(audio, [...roles11]);
  expect(totalFrames(audio, r.tails)).toBeLessThanOrEqual(1785);
});
test("a plan at the fitting limit plus the AAC overhang still passes the output check", async () => {
  const { checkOutput } = await import("../../src/render/finish.js");
  const audio = Array(11).fill(57 / 11);
  const frames = totalFrames(audio, fitTails(audio, [...roles11]).tails);
  expect(checkOutput({ durationSeconds: frames / 30 + 0.1, width: 1080, height: 1920, videoStreams: 1, audioStreams: 1 })).toEqual([]);
});

// --- lip sync: per-frame mouth values pass through the plan, fitted to the scene's audio frames
test("plan carries each scene's mouth values, one per audio frame", () => {
  const audio = fixtureAudio().map(a => ({ ...a, mouth: Array(200).fill(0.5) }));
  audio[1] = { ...audio[1]!, mouth: [0.2, 0.9] };
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, audio, null);
  expect(p.scenes[0]!.mouth).toHaveLength(p.scenes[0]!.audioFrames);
  expect(p.scenes[1]!.mouth.slice(0, 3)).toEqual([0.2, 0.9, 0]);
});
test("no mouth data gives an empty list (the mascot falls back to word timing)", () => {
  expect(buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null).scenes[0]!.mouth).toEqual([]);
});

// --- Three.js scene3d, geoMap & characters
test("buildPlan preserves characters, scene3d, geoMap, and resolves heroScene3d from heroSceneId", () => {
  const script = fixtureScript();
  script.metadata.heroSceneId = "s3";
  script.scenes[2]!.characters = [{ role: "citizen", expression: "worried", action: "pointing", prop: "none", position: "left" }];

  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null);
  expect(p.scenes[2]!.scene3d?.ground?.kind).toBe("cobble");
  expect(p.scenes[2]!.characters).toHaveLength(1);
  expect(p.scenes[0]!.characters).toEqual([]);
  expect(p.heroScene3d?.scene3d.ground?.kind).toBe("cobble");
  expect(p.heroScene3d?.bgColor).toBe(p.scenes[2]!.bgColor);
  expect(p.heroGeoMap?.highlightCountries).toEqual(["United Kingdom"]);
});

test("buildPlan falls back to first body scene3d when heroSceneId is missing or invalid", () => {
  const script = fixtureScript();
  script.metadata.heroSceneId = "does-not-exist";
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null);
  expect(p.heroScene3d?.scene3d.ground?.kind).toBe("cobble");
});

// --- looping ending: no outro scene → tight last tail + a follow badge over the last ~1.5 s
const noOutro = () => {
  const s = fixtureScript();
  return { ...s, scenes: s.scenes.filter(x => x.role !== "outro") };
};
const noOutroAudio = () => fixtureAudio().filter(a => noOutro().scenes.some(s => s.id === a.id));

test("without an outro, the last scene ends 0.1 s after its voice so the loop restarts tightly", () => {
  const p = buildPlan(noOutro(), DEFAULT_STYLE, noOutroAudio(), null, {}, "Curious Bits");
  const last = p.scenes.at(-1)!;
  expect(last.durationFrames).toBe(Math.ceil((3 + 0.1) * 30));
});
test("without an outro, a follow badge shows over the last 45 frames", () => {
  const p = buildPlan(noOutro(), DEFAULT_STYLE, noOutroAudio(), null, {}, "Curious Bits");
  expect(p.followBadge).toEqual({ startFrame: p.durationFrames - 45, text: "Curious Bits" });
});
test("the badge never starts before the last scene", () => {
  const s = noOutro();
  const audio = noOutroAudio().map((a, i, all) => (i === all.length - 1 ? { ...a, audioSeconds: 0.5 } : a));
  const p = buildPlan(s, DEFAULT_STYLE, audio, null, {}, "Curious Bits");
  expect(p.followBadge!.startFrame).toBe(p.scenes.at(-1)!.startFrame);
});
test("scripts with an outro scene keep it and get no badge", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null, {}, "Curious Bits");
  expect(p.scenes.at(-1)!.role).toBe("outro");
  expect(p.followBadge).toBeUndefined();
});

test("custom targetDurationSeconds allows longer videos beyond 60 s", () => {
  const s = { ...fixtureScript(), targetDurationSeconds: 180 };
  const longAudio = fixtureAudio().map(a => ({ ...a, audioSeconds: 24 })); // 120s total across 5 scenes
  const p = buildPlan(s, DEFAULT_STYLE, longAudio, null);
  expect(p.durationFrames / p.fps).toBeGreaterThan(115);
  expect(p.tightenedPercent).toBe(0);
});

test("buildPlan carries the channel outro", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null, {}, "Wizzy Knows", undefined,
    { style: "logo", followLabel: "I-follow", tagline: "Maliit na facts" });
  expect(p.outro).toMatchObject({ style: "logo", followLabel: "I-follow", tagline: "Maliit na facts" });
});
test("buildPlan without an outro config has no outro block", () => {
  expect(buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null).outro).toBeUndefined();
});

test("resolveReactionTimes lands an atWord reaction 4 frames before its word", async () => {
  const { resolveReactionTimes } = await import("../../src/render/plan.js");
  const words = [{ startMs: 0 }, { startMs: 400 }, { startMs: 900 }];
  const chars = [{ role: "citizen", reactions: [{ atWord: 2, expression: "shocked" }] }] as any;
  const out = resolveReactionTimes(chars, words, 90, 30);
  expect(out[0]!.reactions![0]!.atPct).toBeCloseTo((27 - 4) / 89, 6);
  const clamped = resolveReactionTimes([{ role: "citizen", reactions: [{ atWord: 9 }] }] as any, words, 90, 30);
  expect(clamped[0]!.reactions![0]!.atPct).toBeCloseTo((27 - 4) / 89, 6);
  const empty = resolveReactionTimes([{ role: "citizen", reactions: [{ atWord: 1 }] }] as any, [], 90, 30);
  expect(empty[0]!.reactions![0]!.atPct).toBe(0);
  const pctKept = resolveReactionTimes([{ role: "citizen", reactions: [{ atPct: 0.3 }] }] as any, words, 90, 30);
  expect(pctKept[0]!.reactions![0]!.atPct).toBe(0.3);
});

test("resolveShotTimes lands atWord cuts exactly on the word", async () => {
  const { resolveShotTimes } = await import("../../src/render/plan.js");
  const s3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots: [{ atWord: 2, camera: "static" }, { atPct: 0.8, camera: "orbit-left" }] } as any;
  const out = resolveShotTimes(s3d, [{ startMs: 0 }, { startMs: 400 }, { startMs: 900 }], 90, 30);
  expect(out.shots![0]!.atPct).toBeCloseTo(27 / 89, 6);
  expect(out.shots![0]!.atWord).toBeUndefined();
  expect(out.shots![1]!.atPct).toBe(0.8);
});
test("revealAtWord lands the template reveal, its pop and the [reveal] ding on that word", () => {
  const script = fixtureScript();
  const audio = fixtureAudio();
  const i = script.scenes.findIndex(s => s.template !== "character-bullets" && s.template !== "timeline" && s.role === "body");
  const sc = script.scenes[i]!;
  script.scenes[i] = { ...sc, narration: `${sc.narration} [reveal]`, revealAtWord: 2 };
  audio[i] = { ...audio[i]!, words: audio[i]!.words.map((w, k) => ({ ...w, startMs: k * 400, endMs: k * 400 + 350 })) };
  const p = buildPlan(script, DEFAULT_STYLE, audio, null);
  const s = p.scenes[i]!;
  expect(s.revealFrames).toEqual([Math.round(0.8 * 30)]);
  expect(p.sfx).toContainEqual({ name: "fact_ding", frame: s.startFrame + 24 });
  expect(p.sfx).toContainEqual({ name: "pop", frame: s.startFrame + 24 });
  // Out-of-range word indexes clamp to the last word.
  script.scenes[i] = { ...script.scenes[i]!, revealAtWord: 999 };
  const last = buildPlan(script, DEFAULT_STYLE, audio, null).scenes[i]!;
  expect(last.revealFrames[0]).toBe(Math.min(Math.round(((audio[i]!.words.length - 1) * 0.4) * 30), last.durationFrames - 1));
});

test("resolveShotTimes resolves atWord inside setPieces part animate and evaluateSetPiecePartAnimate interpolates smoothly", async () => {
  const { resolveShotTimes } = await import("../../src/render/plan.js");
  const { SetPiecePartSchema } = await import("../../src/script/scriptJson.js");
  const { evaluateSetPiecePartAnimate } = await import("../../remotion/lib/setPieceAnim.js");

  const part = SetPiecePartSchema.parse({
    shape: "box",
    size: [0.3, 0.2, 4],
    color: "#607080",
    animate: {
      colorShift: { to: "#FF4080", atWord: 1, durationPct: 0.4 },
      emissiveShift: { to: "#FFE14D", atWord: 1, durationPct: 0.4, intensity: 1.2 },
      move: { delta: [0, 0.5, -1.0], atWord: 2, durationPct: 0.25 },
      vibrate: { amp: 0.04, freq: 30, atWord: 2 },
    },
  });

  const resolved = resolveShotTimes(
    { setPieces: [{ name: "hot-rail", pos: [0, 0, 0], parts: [part] }] },
    [{ startMs: 0 }, { startMs: 1000 }, { startMs: 2000 }],
    91,
    30,
  );
  const animPart = resolved.setPieces![0]!.parts[0]!;
  expect(animPart.animate!.colorShift!.atWord).toBeUndefined();
  expect(animPart.animate!.colorShift!.atPct).toBeCloseTo(30 / 90, 4);
  expect(animPart.animate!.move!.atPct).toBeCloseTo(60 / 90, 4);

  // Before trigger: base color, zero emissive, zero offset
  const before = evaluateSetPiecePartAnimate(animPart, 0.1, 0.3);
  expect(before.color).toBe("#607080");
  expect(before.colorShifted).toBe(false);
  expect(before.emissiveIntensity).toBe(0);
  expect(before.offset).toEqual([0, 0, 0]);

  // After completion: target color/emissive, full move delta + active vibration
  const after = evaluateSetPiecePartAnimate(animPart, 0.95, 2.85);
  expect(after.color.toLowerCase()).toBe("#ff4080");
  expect(after.colorShifted).toBe(true);
  expect(after.emissive?.toLowerCase()).toBe("#ffe14d");
  expect(after.emissiveIntensity).toBeCloseTo(1.2, 3);
  expect(after.offset[1]).toBeGreaterThan(0.45);
  expect(after.offset[2]).toBeLessThan(-0.95);
});

test("plan: infographic element timing", async () => {
  const { loadStyleBible } = await import("../../src/config/styleBible.js");
  const bible = loadStyleBible("channels/wizzy-en/style_bible.yaml", true);
  const script = fixtureScript();
  const i = script.scenes.findIndex(s => s.role === "body");
  script.scenes[i] = {
    ...script.scenes[i]!,
    template: "data-chart",
    templateProps: { title: "t", chartType: "bar", labels: ["A", "B", "C"], series: [{ name: "x", values: [1, 2, 3] }], labelAtWords: [0, 1, 2] },
  };
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null, {}, null, bible);
  const s = p.scenes[i]!;
  const t = s.infographicTiming!;
  const word2 = Math.round((s.words[2]!.startMs / 1000) * 30);
  expect(t.elements["item:2"]).toBe(Math.max(t.reveal, word2));
  expect(Object.values(t.elements).every(f => f >= t.reveal)).toBe(true);
  expect(t.exitStart).toBe(s.durationFrames - bible.infographics.exit_frames);
  // Scenes without an infographic template get no timing.
  expect(p.scenes.find(x => x.role === "outro")?.infographicTiming).toBeUndefined();
});
