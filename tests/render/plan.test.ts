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
  expect(p.sfx.filter(s => s.name === "whoosh").map(s => s.frame)).toEqual(p.scenes.slice(1).map(s => s.startFrame));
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

// --- 2D illustrations & modular characters
test("buildPlan scopes scene SVGs, preserves characters, and picks heroIllustration from heroSceneId", () => {
  const script = fixtureScript();
  script.metadata.heroSceneId = "s3";
  script.scenes[1]!.illustration = { file: "assets/s2.svg", alt: "Map of London", motion: "pan-left" };
  script.scenes[2]!.illustration = { file: "assets/s3.svg", alt: "Wind and fire", motion: "zoom-in" };
  script.scenes[1]!.characters = [{ role: "citizen", expression: "worried", action: "pointing", prop: "none", position: "left" }];

  const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"><rect width="10" height="10"/></g></svg>`;
  const svg3 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"><circle r="5"/></g></svg>`;
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null, { s2: svg2, s3: svg3 });

  expect(p.scenes[1]!.illustration?.motion).toBe("pan-left");
  expect(p.scenes[1]!.illustration?.svg).toContain('id="s2-layer-main"');
  expect(p.scenes[1]!.characters).toHaveLength(1);
  expect(p.scenes[0]!.characters).toEqual([]);
  expect(p.heroIllustration?.svg).toContain('id="s3-layer-main"');
  expect(p.heroIllustration?.bgColor).toBe(p.scenes[2]!.bgColor);
});

test("buildPlan falls back to first illustrated body scene when heroSceneId is missing or invalid", () => {
  const script = fixtureScript();
  script.metadata.heroSceneId = "does-not-exist";
  script.scenes[1]!.illustration = { file: "assets/s2.svg", alt: "Map", motion: "zoom-in" };
  const svg2 = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"/></svg>`;
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null, { s2: svg2 });

  expect(p.heroIllustration?.svg).toContain('id="s2-layer-main"');
});

test("legacy script without assets produces empty characters and undefined illustrations", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  expect(p.scenes.every(s => s.illustration === undefined && s.characters.length === 0)).toBe(true);
  expect(p.heroIllustration).toBeUndefined();
});

test("buildPlan rejects unsafe SVG assets before embedding into RenderPlan", () => {
  const script = fixtureScript();
  script.scenes[1]!.illustration = { file: "assets/s2.svg", alt: "Bad", motion: "zoom-in" };
  expect(() =>
    buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null, { s2: `<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>` }),
  ).toThrow(/unsafe SVG|script/i);
});

test("buildPlan carries visualMode, scene3d, and resolves heroScene3d for 3d mode", () => {
  const script = fixtureScript();
  script.visualMode = "3d";
  script.metadata.heroSceneId = "s2";
  script.scenes[1]!.scene3d = {
    environment: "historic-town",
    lighting: "golden",
    camera: "orbit-left",
    props: [{ type: "building", x: -2, z: -2, scale: 1.2 }],
  };
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null);
  expect(p.visualMode).toBe("3d");
  expect(p.scenes[1]!.scene3d?.environment).toBe("historic-town");
  expect(p.heroScene3d?.scene3d.environment).toBe("historic-town");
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

test("buildPlan applies the channel host look to host characters", () => {
  const script = fixtureScript();
  script.scenes[0]!.characters = [{ role: "narrator", host: true, expression: "neutral", action: "standing", prop: "none", position: "center" }];
  const p = buildPlan(script, DEFAULT_STYLE, fixtureAudio(), null, {}, null, undefined, { costume: "suit" });
  expect(p.scenes[0]!.characters?.[0]?.costume).toBe("suit");
});

test("buildPlan carries the channel outro, with the host look applied to the outro host", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null, {}, "Wizzy Knows", undefined, { costume: "suit", label: "Pip" },
    { style: "host", followLabel: "I-follow", tagline: "Maliit na facts" });
  expect(p.outro).toMatchObject({ style: "host", followLabel: "I-follow", tagline: "Maliit na facts" });
  expect(p.outro?.host).toMatchObject({ role: "narrator", host: true, costume: "suit", action: "celebrate", expression: "happy" });
  expect(p.outro?.host?.label).toBeUndefined();
});
test("buildPlan without an outro config has no outro block", () => {
  expect(buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null).outro).toBeUndefined();
});
