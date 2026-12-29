import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { loadChannel } from "../../src/config/channel.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { loadTemplates } from "../../src/config/templates.js";
import { evaluateActor3d, evaluateActorPose } from "../../remotion/lib/actor3d.js";
import { alignWords } from "../../src/render/align.js";
import { buildPlan } from "../../src/render/plan.js";
import { carryOverCharacters, withCarriedState } from "../../src/script/carryOver.js";
import { checkScriptJson, sceneWarnings } from "../../src/script/checks.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { parseScript } from "../scriptHelpers.js";

const ann = (extra: object = {}) => CharacterSpecSchema.parse({ id: "ann", role: "citizen", ...extra });
const scene = (c: object) => ({ characters: [ann(c)], durationSec: 4 });
const crying = scene({ reactions: [{ atPct: 0.5, action: "weep", expression: "crying", fx: "tears" }] });

test("a continuing character starts in the state the last scene ended on", () => {
  const [, two] = carryOverCharacters([crying, scene({ continues: true })]);
  expect(two![0]!.carry).toEqual({ action: "weep", expression: "crying", fx: "tears", elapsedSec: 2 });
  expect(evaluateActor3d(two![0]!, 0, 120, 30)).toMatchObject({ action: "weep", expression: "crying", fx: "tears", actionElapsedSec: 2 });
});

test("state passes through scenes, and an unmarked character starts fresh", () => {
  const [, , three, four] = carryOverCharacters([crying, scene({ continues: true }), scene({ continues: true }), scene({})]);
  expect(three![0]!.carry).toMatchObject({ action: "weep", elapsedSec: 6 });
  expect(evaluateActor3d(four![0]!, 0, 120, 30)).toMatchObject({ action: "standing", expression: "neutral" });
});

test("a fall carried into the next scene opens on the ground", () => {
  const [, two] = carryOverCharacters([scene({ action: "trip_fall" }), scene({ continues: true })]);
  const pose = evaluateActorPose(evaluateActor3d(two![0]!, 0, 120, 30), 0, false);
  expect(Math.abs(pose.rootRotZ)).toBeGreaterThan(1.3);
});

test("the scene's own action eases in from the carried one, and becomes what carries on", () => {
  const [, two, three] = carryOverCharacters([crying, scene({ continues: true, action: "hug" }), scene({ continues: true })]);
  expect(evaluateActor3d(two![0]!, 0, 120, 30)).toMatchObject({ action: "hug", prevAction: "weep", bodyBlend: 0, expression: "crying" });
  expect(evaluateActor3d(two![0]!, 60, 120, 30)).toMatchObject({ action: "hug", bodyBlend: 1 });
  expect(three![0]!.carry).toMatchObject({ action: "hug", expression: "crying" });
});

test("a reaction to standing ends the carried state", () => {
  const [, two, three] = carryOverCharacters([crying, scene({ continues: true, reactions: [{ atPct: 0.5, action: "standing", expression: "neutral" }] }), scene({ continues: true })]);
  expect(evaluateActor3d(two![0]!, 10, 120, 30).action).toBe("weep");
  expect(evaluateActor3d(two![0]!, 110, 120, 30)).toMatchObject({ action: "standing", expression: "neutral" });
  expect(three![0]!.carry!.action).toBe("standing");
});

const dir = "tests/fixtures/video-ok";
const json = () => JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
const withCast = (first: object | null, second: object) => {
  const j = json();
  j.scenes[0].characters = first ? [{ id: "ann", role: "citizen", ...first }] : [];
  j.scenes[1].characters = [{ id: "ann", role: "citizen", ...second }];
  return j;
};
const errors = (j: unknown) =>
  checkScriptJson(j, { channel: loadChannel("channels/wizzy-en/channel.json"), templates: loadTemplates(), scriptMd: { ...parseScriptMd(readFileSync(`${dir}/script.md`, "utf8")), status: "approved" } });
const continuity = (j: unknown) => errors(j).filter(e => /continues/.test(e));

test("the plan carries state using the spoken word times", () => {
  const script = parseScript(withCast({ reactions: [{ atWord: 1, action: "weep" }] }, { continues: true }));
  const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 3, words: alignWords(s.narration, [], 3000).words }));
  expect(buildPlan(script, DEFAULT_STYLE, audio, null).scenes[1]!.characters[0]!.carry).toMatchObject({ action: "weep" });
});

test("invalid continues is rejected", () => {
  expect(continuity(withCast({}, { continues: true }))).toEqual([]);
  expect(continuity(withCast(null, { continues: true }))).toEqual([expect.stringMatching(/"ann" has continues but is not in the previous scene/)]);
  expect(continuity(withCast({}, { continues: true, id: undefined }))).toEqual([expect.stringMatching(/no id/)]);
  expect(continuity(withCast({ continues: true }, {}))).toEqual([expect.stringMatching(/first scene/)]);
});

test("script checks see the carried state", () => {
  const dead = withCast({ expression: "dead", action: "lying" }, { continues: true, action: "wave" });
  dead.scenes[1].scene3d = { ...dead.scenes[1].scene3d, props: [] };
  delete dead.scenes[1].geoMap;
  expect(errors(dead)).toContainEqual(expect.stringMatching(/dead character "ann" cannot use upright action "wave"/));
  const s = withCarriedState(parseScript(withCast({ action: "selfie" }, { continues: true })));
  expect(s.scenes[1]!.characters![0]!.action).toBe("selfie");
  expect(withCarriedState(s)).toEqual(s);
});

test("carrying on across a time jump warns", () => {
  const j = withCast({}, { continues: true });
  j.scenes[1].transition = "memory_fade";
  expect(sceneWarnings(j)).toContainEqual(expect.stringMatching(/"ann" continues .* memory_fade marks a jump in time/));
});
