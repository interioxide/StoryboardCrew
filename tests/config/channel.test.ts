import { test, expect } from "vitest";
import { writeFileSync, mkdtempSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadChannel } from "../../src/config/channel.js";

test("loads the shipped channel.json", () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  expect(c.voice.id).toBe("am_fenrir");
  expect(c.limits.hookSeconds).toEqual([1.0, 3.0]);
  expect(c.limits.narrationMaxSeconds).toBe(58);
  expect(c.mascot.poses).toEqual(["idle", "talking", "pointing", "surprised"]);
});

test("bad narration mode names the field", () => {
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  raw.mascot.narration = "robot";
  const tmp = join(mkdtempSync(join(tmpdir(), "ch-")), "channel.json");
  writeFileSync(tmp, JSON.stringify(raw));
  expect(() => loadChannel(tmp)).toThrow(/mascot\.narration/);
});

test("reversed limits are rejected", () => {
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  raw.limits.hookSeconds = [3, 1];
  const tmp = join(mkdtempSync(join(tmpdir(), "ch-")), "channel.json");
  writeFileSync(tmp, JSON.stringify(raw));
  expect(() => loadChannel(tmp)).toThrow(/limits\.hookSeconds/);
});

test("invalid JSON says which file", () => {
  const tmp = join(mkdtempSync(join(tmpdir(), "ch-")), "broken.json");
  writeFileSync(tmp, "{ nope");
  expect(() => loadChannel(tmp)).toThrow(/broken\.json/);
});

test("missing file says which file", () => {
  expect(() => loadChannel("nope.json")).toThrow(/nope\.json/);
});

test("outro defaults to the pill style with a Follow label and rejects unknown styles", () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  expect(c.outro).toEqual({ style: "pill", followLabel: "Follow", showLine: true });
  expect(loadChannel("channels/kahit-ano-tl/channel.json").outro.showLine).toBe(false);
  const raw = JSON.parse(readFileSync("channels/wizzy-en/channel.json", "utf8"));
  raw.outro = { style: "confetti" };
  const tmp = join(mkdtempSync(join(tmpdir(), "ch-")), "channel.json");
  writeFileSync(tmp, JSON.stringify(raw));
  expect(() => loadChannel(tmp)).toThrow(/outro\.style/);
});
