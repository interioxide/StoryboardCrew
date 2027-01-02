import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { cameraConsistencyErrors, main as validate } from "../../src/cli/validate.js";
import { buildPlan } from "../../src/render/plan.js";
import { loadVideoChannel } from "../../src/config/channels.js";
import { oneTakeErrors, passageErrors, passageWarnings } from "../../src/script/carryOver.js";
import { endingErrors } from "../../src/script/checks.js";
import { ScriptJsonSchema, type ScriptJson } from "../../src/script/scriptJson.js";
import { arriving, leaving } from "../../remotion/lib/passage.js";
import { cameraStyleOf, joinedPose, joinProgress } from "../../remotion/lib/sceneCamera.js";
import { cameraOf } from "../../remotion/lib/stagedScene.js";
import { sequenceSpans } from "../../remotion/lib/transitions.js";

const DIRS = ["tests/fixtures/one-take-places", "tests/fixtures/one-take-places-wide"];
const load = (change: (raw: any) => void = () => {}, dir = DIRS[0]!): ScriptJson => {
  const raw = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  change(raw);
  return ScriptJsonSchema.parse(raw) as ScriptJson;
};
const errors = (change?: (raw: any) => void) => { const d = load(change); return [...passageErrors(d.scenes), ...oneTakeErrors(d, 5)]; };
const planOf = (d: ScriptJson, sec = 4) => { const b = loadVideoChannel(DIRS[0]!); return buildPlan(d, b.channel.style, d.scenes.map(s => ({ id: s.id, audioSeconds: sec, words: [] })), null, {}, "x", b.styleBible); };

test.each(DIRS)("%s, a street, a house, a night path and a hill in one shot, validates", dir => {
  const err: string[] = [];
  expect(validate([`${dir}/script.json`], { log: () => {}, err: (m: string) => err.push(m) } as never), err.join("\n")).toBe(0);
});

test("a cut left in a one-take is named, and a few cuts are allowed when asked for", () => {
  const cut = (raw: any) => { delete raw.scenes[4].passage; };
  expect(errors()).toEqual([]);
  expect(errors(cut)).toEqual([expect.stringContaining("scene s5: a one-take has no cuts")]);
  expect(errors(raw => { cut(raw); raw.oneTake = "one-take-cuts"; })).toEqual([]);
  expect(errors(raw => { raw.oneTake = "one-take-cuts"; })).toEqual([expect.stringContaining("no cuts")]);
  expect(errors(raw => { raw.scenes[3].scene3d.shots = [{ atPct: 0.5, camera: "close-up-push", smooth: false }]; })).toEqual([expect.stringContaining("scene s4: shot close-up-push cuts")]);
});

test("a doorway needs something to stand in", () => {
  expect(errors(raw => { raw.scenes[2].passage.at = [-14, 0, 9]; })).toEqual([expect.stringContaining("nothing stands in s2")]);
  expect(errors(raw => { delete raw.scenes[2].passage.at; })).toEqual([expect.stringContaining("needs `at`")]);
});

test("impossible passages are rejected", () => {
  expect(errors(raw => { raw.scenes[0].passage = { through: "dark" }; })[0]).toContain("first scene");
  expect(errors(raw => { raw.scenes[4].transition = "dissolve"; })[0]).toContain("can't have a transition");
  expect(errors(raw => { raw.scenes[4].continuesShot = true; }).join()).toContain("can't go together");
  expect(errors(raw => { delete raw.scenes[3].continuesShot; raw.scenes[3].passage = { through: "dark" }; })[0]).toContain("use continuesShot");
  expect(errors(raw => { delete raw.scenes[4].scene3d; })[0]).toContain("needs a 3D place");
  expect(errors(raw => { raw.scenes[4].passage = { through: "cloud", side: "left" }; })[0]).toContain("takes no side");
});

test("a one-take ends on its last picture in both shapes and agrees with the brief", () => {
  expect(errors(raw => { raw.scenes[6].role = "outro"; })).toEqual([expect.stringContaining("remove the outro")]);
  expect(endingErrors("payoff", { format: "landscape-16x9", oneTake: true })).toEqual([]);
  expect(cameraConsistencyErrors(undefined, "one-take", 5, "one-take")).toEqual([]);
  expect(cameraConsistencyErrors(undefined, "scenes", 5, "one-take")[0]).toContain("Camera: scenes");
  expect(cameraConsistencyErrors(undefined, "one-take", 5)[0]).toContain("oneTake");
});

test("the same way three times in a row gets a warning", () => {
  expect(passageWarnings(load().scenes)).toEqual([]);
  expect(passageWarnings(load(raw => { for (const i of [4, 5, 6]) raw.scenes[i].passage = { through: "dark" }; }).scenes)).toEqual([expect.stringContaining("scene s7")]);
});

test("the plan draws both places during a passage, with no transition or cut sound, and the door is there all along", () => {
  const plan = planOf(load()), spans = sequenceSpans(plan.scenes, 30);
  plan.scenes.forEach((s, i) => {
    expect(s.transition).toBeUndefined();
    if (!s.passage) return;
    expect(spans[i - 1]!.duration).toBe(plan.scenes[i - 1]!.durationFrames + s.passage.over);
    expect(plan.sfx.filter(x => x.name.includes("whoosh") && Math.abs(x.frame - s.startFrame) < 8)).toEqual([]);
  });
  for (const i of [0, 1]) expect(plan.scenes[i]!.scene3d!.setPieces!.some(p => p.name === "doorway to s3")).toBe(true);
  expect(plan.scenes[2]!.scene3d!.setPieces!.some(p => p.name.startsWith("doorway"))).toBe(false);
});

test("a passage fits into short scenes", () => {
  for (const s of planOf(load(), 1).scenes) if (s.passage) expect(s.passage.over + s.passage.settle).toBeLessThanOrEqual(s.durationFrames);
});

test("the documented passage is the one the sample uses", () => {
  const doc = readFileSync("docs/SCRIPT_SYNTAX.md", "utf8").match(/\{ "id": "s3", "passage": .*\}/)![0];
  expect(JSON.parse(doc).passage).toEqual(load().scenes[2]!.passage);
});

test.each(DIRS)("%s: the camera never lunges, in any frame of the whole shot", dir => {
  const d = load(() => {}, dir), plan = planOf(d), b = plan.styleBible!;
  const of = (s: (typeof plan.scenes)[number]) => ({ scene3d: s.scene3d!, characters: s.characters, durationFrames: s.durationFrames, sceneId: s.id, revealAt: 0, fps: 30, width: plan.width, height: plan.height, cameraStyle: cameraStyleOf(b as never), people3d: true });
  const lunges: string[] = [];
  plan.scenes.forEach((s, i) => {
    const before = plan.scenes[i - 1]!, out = plan.scenes[i + 1]?.passage, into = s.passage;
    let last: readonly number[] | undefined;
    for (let t = 0; t < s.durationFrames + (out?.over ?? 0); t++) {
      let pose = cameraOf(of(s), t);
      if (s.continuesShot && joinProgress(t, s.durationFrames, 30) < 1) pose = joinedPose(of(before), pose, t, s.durationFrames, 30);
      if (into && t < into.over + into.settle) pose = arriving(into, pose, cameraOf(of(before), before.durationFrames + Math.min(t, into.over)), t);
      if (out && t > s.durationFrames - out.lead) pose = leaving(out, pose, t - s.durationFrames);
      if (last && Math.hypot(...pose.pos.map((v, k) => v - last![k]!)) > 0.75) lunges.push(`${s.id} frame ${t}`);
      last = pose.pos;
    }
  });
  expect(lunges).toEqual([]);
}, 60_000);

test("a photo head stays the same where a one-take continues or passes into another place", () => {
  const photoHead = { src: "heads/ben.png" };
  const plan = planOf(load(raw => {
    raw.characterStyle = "2d";
    // s4 continues s3 and leaves the clothes out, so the head has to carry over; s5 is another place.
    for (const s of raw.scenes) for (const c of s.characters ?? []) if (c.id === "ben") { if (s.continuesShot) delete c.appearance; else c.appearance.photoHead = photoHead; }
  }));
  const bens = plan.scenes.flatMap(s => s.characters.filter(c => c.id === "ben").map(c => [s.id, c.appearance?.photoHead?.src]));
  expect(bens).toEqual(["s3", "s4", "s5", "s6", "s7"].map(id => [id, photoHead.src]));
});
