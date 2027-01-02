import { DEFAULT_OVERLAYS } from "../../src/script/scriptJson.js";
import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { activeShot, camera3dPose } from "../../remotion/lib/camera3d.js";
import { explodeAmount, explodeOffsets } from "../../remotion/lib/explode.js";
import { buildPlan } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { SetPieceSchema, Shot3dSchema } from "../../src/script/scriptJson.js";
import { ChannelSchema, loadChannel } from "../../src/config/channel.js";
import { endingErrors, parseBriefEnding, parseBriefOverlays } from "../../src/script/checks.js";
import { parseScript } from "../scriptHelpers.js";

const dist = (p: { pos: number[]; lookAt: number[] }) =>
  Math.hypot(p.pos[0]! - p.lookAt[0]!, p.pos[1]! - p.lookAt[1]!, p.pos[2]! - p.lookAt[2]!);

test("a steady push grows the subject at the set rate: 8%/s over 6 s, 20%/s on a payoff push", () => {
  const fps = 30;
  const frames = 6 * fps + 1;
  const growth = (rate: number) => {
    const a = camera3dPose("dolly-in", 0, frames, 0, { fps, pushRate: rate, handheld: 0 });
    const b = camera3dPose("dolly-in", frames - 1, frames, 0, { fps, pushRate: rate, handheld: 0 });
    return dist(a) / dist(b);
  };
  expect(growth(0.08)).toBeCloseTo(1.48, 1);
  expect(growth(0.2)).toBeCloseTo(2.2, 1);
  // A longer shot pushes further at the same speed (the old fixed travel did not).
  const short = camera3dPose("dolly-in", 2 * fps, 2 * fps + 1, 0, { fps, pushRate: 0.08, handheld: 0 });
  const start = camera3dPose("dolly-in", 0, 2 * fps + 1, 0, { fps, pushRate: 0.08, handheld: 0 });
  expect(dist(start) / dist(short)).toBeCloseTo(1.16, 1);
});

test("eye-level moves sit at the low camera height; the wider lens adds to character shots only", () => {
  const low = camera3dPose("dolly-in", 0, 60, 0, { eyeLevel: 1.7, handheld: 0 });
  expect(low.pos[1]).toBeLessThanOrEqual(1.7 + 1e-9);
  const crane = camera3dPose("crane-up", 59, 60, 0, { eyeLevel: 1.7, handheld: 0 });
  expect(crane.pos[1]).toBeGreaterThan(3);
  const base = camera3dPose("dolly-in", 0, 60, 0, { handheld: 0 });
  const wide = camera3dPose("dolly-in", 0, 60, 0, { fovWiden: 8, handheld: 0 });
  expect(wide.fov - base.fov).toBeCloseTo(8, 5);
  const ecu = camera3dPose("prop-ecu", 0, 60, 0, { fovWiden: 8, handheld: 0, focusPoint: [0, 1, 0], focusSize: 1 });
  const ecuBase = camera3dPose("prop-ecu", 0, 60, 0, { handheld: 0, focusPoint: [0, 1, 0], focusSize: 1 });
  expect(ecu.fov).toBeCloseTo(ecuBase.fov, 5);
  // Indoor rooms (backWallZ set) do not get the wide-angle lens widening.
  const indoorWide = camera3dPose("dolly-in", 0, 60, 0, { fovWiden: 8, backWallZ: -8.5, handheld: 0 });
  const indoorBase = camera3dPose("dolly-in", 0, 60, 0, { backWallZ: -8.5, handheld: 0 });
  expect(indoorWide.fov).toBeCloseTo(indoorBase.fov, 5);
});

test("pushSpeed rides on the active shot", () => {
  const shot = Shot3dSchema.parse({ atPct: 0.6, camera: "dolly-in", pushSpeed: "payoff" });
  const sc = { camera: "two-shot" as const, shots: [shot] };
  expect(activeShot(sc, 0.2).pushSpeed).toBeUndefined();
  expect(activeShot(sc, 0.8).pushSpeed).toBe("payoff");
});

test("exploded view: parts fly apart from the centre, hold, then come back", () => {
  expect(explodeAmount(0.9, 1, 1.5)).toBe(0);
  expect(explodeAmount(1.5, 1, 1.5)).toBe(1);
  expect(explodeAmount(2.5, 1, 1.5)).toBe(1);
  expect(explodeAmount(3.1, 1, 1.5)).toBeGreaterThan(0.5);
  expect(explodeAmount(3.6, 1, 1.5)).toBe(0);
  const piece = SetPieceSchema.parse({
    name: "Bomb",
    pos: [0, 0, 0],
    explode: { atPct: 0.3 },
    parts: [
      { shape: "sphere", size: [1, 1, 1], pos: [0, 1, 0], color: "#333333" },
      { shape: "cylinder", size: [0.3, 0.6, 0.3], pos: [0, 2, 0], color: "#AA7733" },
    ],
  });
  expect(piece.explode).toEqual({ atPct: 0.3, spread: 1, holdS: 1.5 });
  // The lowest part stays on the ground; the top part rises 1.5 × spread.
  const [lower, upper] = explodeOffsets(piece.parts, 1, 1);
  expect(lower).toEqual([0, 0, 0]);
  expect(upper![1]).toBeCloseTo(1.5, 5);
  expect(explodeOffsets(piece.parts, 0, 1)).toEqual([[0, 0, 0], [0, 0, 0]]);
});

const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const planOf = (extra: object) => {
  const script = parseScript({ ...raw(), ...extra });
  const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 3, words: alignWords(s.narration, [], 3000).words }));
  return buildPlan(script, DEFAULT_STYLE, audio, null, {}, "Wizzy");
};

test("captions-only keeps the watermark and marks the plan; a payoff ending has no follow badge", () => {
  expect(planOf({}).captionsOnly).toBeUndefined();
  const co = planOf({ overlays: "captions-only" });
  expect(co.captionsOnly).toBe(true);
  expect(co.hideWatermark).toBeUndefined();
  expect(planOf({ overlays: "captions-only", hideWatermark: true }).hideWatermark).toBe(true);
  const noOutro = { scenes: raw().scenes.filter((s: { role: string }) => s.role !== "outro") };
  expect(planOf(noOutro).followBadge).toBeDefined();
  expect(planOf({ ...noOutro, ending: "payoff" }).followBadge).toBeUndefined();
});

test("overlays are per video (captions-only by default, no channel setting); channels default to an outro ending", () => {
  const ch = loadChannel("channels/wizzy-en/channel.json");
  expect(ch).not.toHaveProperty("overlays");
  expect(DEFAULT_OVERLAYS).toBe("captions-only");
  expect(ch.ending).toBe("outro");
  expect(parseBriefEnding("Topic: x\nEnding: payoff\n")).toBe("payoff");
  expect(parseBriefOverlays("Overlays: captions-only")).toBe("captions-only");
  expect(parseBriefEnding("Topic: x")).toBeUndefined();
});

test("channels set hideWatermark / hideOutroLogo (default false); a script overrides them", () => {
  for (const id of ["wizzy-en", "kahit-ano-tl"]) {
    const ch = loadChannel(`channels/${id}/channel.json`);
    expect(ch.hideWatermark).toBe(false);
    expect(ch.hideOutroLogo).toBe(false);
  }
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  delete raw.hideWatermark; delete raw.hideOutroLogo;
  const parsed = ChannelSchema.parse(raw);
  expect(parsed.hideWatermark).toBe(false);
  expect(parsed.hideOutroLogo).toBe(false);
  expect(planOf({ hideWatermark: false }).hideWatermark).toBeUndefined();
  expect(planOf({ hideWatermark: true, hideOutroLogo: true })).toMatchObject({ hideWatermark: true, hideOutroLogo: true });
});

test("a payoff ending has no outro; 16:9 with separate scenes always needs one", () => {
  expect(endingErrors("outro", { mdHasOutro: true, jsonHasOutro: true })).toEqual([]);
  expect(endingErrors("payoff", { mdHasOutro: false, jsonHasOutro: false })).toEqual([]);
  expect(endingErrors("payoff", { mdHasOutro: true, jsonHasOutro: true })).toEqual([
    "script.md: this video ends on the payoff (Ending: payoff); remove the ## Outro section",
    'scenes: this video ends on the payoff (ending "payoff"); remove the outro scene',
  ]);
  expect(endingErrors("payoff", { format: "landscape-16x9" })).toEqual(["ending: 16:9 videos with separate scenes end on an outro scene; a payoff ending is for 9:16 videos and one-takes"]);
});
