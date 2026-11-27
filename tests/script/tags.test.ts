import { test, expect } from "vitest";
import { parseTaggedNarration, stripScriptTags } from "../../src/script/tags.js";

test("parses inline expression, pose, audio, ambience, control tags and *emphasis*", () => {
  const r = parseTaggedNarration("[smug][point_viewer] Obviously, the Romans *loved* this. [sting][ambience:market]");
  expect(r.spokenText).toBe("Obviously, the Romans loved this.");
  expect(r.emphasisWordIndices).toEqual([3]);
  expect(r.cues).toEqual([
    { kind: "expression", value: "smug", wordIndex: 0 },
    { kind: "pose", value: "point_viewer", wordIndex: 0 },
    { kind: "audio", value: "sting", wordIndex: 5 },
    { kind: "ambience", value: "market", wordIndex: 5 },
  ]);
});

test("detects [freeze], [pause], and [reveal] flags while stripping tags for TTS", () => {
  const r = parseTaggedNarration("[shocked] Wait [pause] — [freeze][reveal] Rome *survived*!");
  expect(r.hasPause).toBe(true);
  expect(r.hasFreeze).toBe(true);
  expect(r.hasReveal).toBe(true);
  expect(stripScriptTags("[shocked] Wait [pause] — Rome *survived*!")).toBe("Wait — Rome survived!");
});
