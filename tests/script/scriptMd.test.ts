import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseScriptMd, narrationParts, ScriptFormatError } from "../../src/script/scriptMd.js";

const md = readFileSync("tests/fixtures/video-ok/script.md", "utf8");

test("parses the fixture script.md", () => {
  const s = parseScriptMd(md);
  expect(s.topic).toBe("The Great Fire of London");
  expect(s.status).toBe("draft");
  expect(s.hook).toBe("Why did London's great fire spread so fast?");
  expect(s.beats).toHaveLength(3);
  expect(s.beats[0]).toMatchObject({ id: "b1", sources: [expect.stringMatching(/^https:/), expect.stringMatching(/^https:/)] });
  expect(s.beats[0].text).not.toMatch(/Sources/);
  expect(s.outro).toBe("Follow for one more fact tomorrow.");
  expect(s.checks.hookSeconds).toBeCloseTo(2.64);
  expect(s.checks.narrationSeconds).toBeCloseTo(41.2);
});

test("narrationParts is hook, beats, outro in order", () => {
  const parts = narrationParts(parseScriptMd(md));
  expect(parts).toHaveLength(5);
  expect(parts[0]).toMatch(/\?$/);
  expect(parts[4]).toBe("Follow for one more fact tomorrow.");
});

test("approved status is read", () => {
  expect(parseScriptMd(md.replace("Status: draft", "Status: approved")).status).toBe("approved");
});

test("missing Hook section is named", () => {
  expect(() => parseScriptMd("# Script: x\n\nStatus: draft\n\n## Beats\n### b1\nHi.\nSources: https://a.org\n")).toThrow(/Hook/);
});

test("unknown status is rejected", () => {
  expect(() => parseScriptMd(md.replace("Status: draft", "Status: done"))).toThrow(ScriptFormatError);
});

test("missing outro and checks are allowed", () => {
  const s = parseScriptMd(md.replace(/## Outro[\s\S]*$/, ""));
  expect(s.outro).toBeNull();
  expect(s.checks).toEqual({});
});

test("narrationHash is parsed and matches the computed hash of the fixture", async () => {
  const { computeNarrationHash } = await import("../../src/script/scriptMd.js");
  const s = parseScriptMd(md);
  expect(s.narrationHash).toMatch(/^[0-9a-f]{12}$/);
  expect(s.narrationHash).toBe(computeNarrationHash(s));
});

test("Direction lines are parsed onto beat.direction and excluded from narration and hash", async () => {
  const { computeNarrationHash } = await import("../../src/script/scriptMd.js");
  const base = parseScriptMd(md);
  const withDir = parseScriptMd(md.replace("### b1\n", "### b1\nDirection: Tense close-up, silence before the spark.\n"));
  expect(withDir.beats[0]?.direction).toBe("Tense close-up, silence before the spark.");
  expect(withDir.beats[0]?.text).toBe(base.beats[0]?.text);
  expect(narrationParts(withDir)).toEqual(narrationParts(base));
  expect(computeNarrationHash(withDir)).toBe(computeNarrationHash(base));
});
