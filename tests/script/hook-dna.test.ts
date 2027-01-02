import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { hookDnaWarnings, sceneWarnings, scriptMarkupWarnings } from "../../src/script/checks.js";
import { loadChannel } from "../../src/config/channel.js";

const md = (hook: string, b1: string) => parseScriptMd(`# Script: X\n\nStatus: draft\n\n## Hook\n${hook}\n\n## Beats\n### b1\n${b1}\n`);

test("hook DNA: a strange act plus an early twist and pivot passes", () => {
  expect(hookDnaWarnings(md("He loaded a shotgun with gold and fired it into a mine.", "His buddy just watches the gold vanish. You see, he was selling the mine."))).toEqual([]);
  expect(hookDnaWarnings(md("Binaril niya ng ginto ang pader ng minahan.", "Nawala ang ginto sa bato. Kasi, ibebenta niya ang minahan."))).toEqual([]);
});

test("hook DNA: a question hook and a b1 with no pivot are flagged", () => {
  const w = hookDnaWarnings(md("Why did London's great fire spread so fast?", "In September 1666, a fire started in a bakery on Pudding Lane."));
  expect(w).toHaveLength(2);
  expect(w[0]).toMatch(/hook asks a question/);
  expect(w[1]).toMatch(/^beat b1: land the twist and pivot/);
});

test("hook scene with no one in it, or opening aerial, or holding one shot too long, is flagged", () => {
  const j = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  j.scenes[0].narration = "He loaded a shotgun with gold and fired it straight into the mine wall.";
  j.hook.text = j.scenes[0].narration;
  j.scenes[0].scene3d.camera = "drone-reveal";
  const w = sceneWarnings(j).filter(x => x.includes("(hook)"));
  expect(w.some(x => /no one is on screen/.test(x))).toBe(true);
  expect(w.some(x => /opens wide or aerial/.test(x))).toBe(true);
  expect(w.some(x => /first shot runs .*cut by 2.5s/.test(x))).toBe(true);
});

test("a captions-only video is not asked for a TitleCard", () => {
  const channel = loadChannel("channels/wizzy-en/channel.json");
  const s = md("He drilled 82 holes in a cart.", "Because an army was coming.");
  expect(scriptMarkupWarnings(s, { channel }).some(w => /TitleCard/.test(w))).toBe(true);
  expect(scriptMarkupWarnings(s, { channel, overlays: "captions-only" }).some(w => /TitleCard/.test(w))).toBe(false);
});

test("grab rules: a hook that warms up with a time or setup, or leans on a flat verb, is flagged", () => {
  const slow = hookDnaWarnings(md("In 1849, a miner fired gold dust into a rock.", "You see, he was selling the mine."));
  expect(slow.some(w => /warms up with a time, place or setup/.test(w))).toBe(true);
  const tl = hookDnaWarnings(md("Noong unang panahon, binaril niya ng ginto ang minahan.", "Kasi, ibebenta niya ito."));
  expect(tl.some(w => /warms up/.test(w))).toBe(true);
  const flat = hookDnaWarnings(md("He decided to put gold in his shotgun.", "You see, he was selling the mine."));
  expect(flat.some(w => /flat verb \("decided"\)/.test(w))).toBe(true);
  expect(hookDnaWarnings(md("He drilled 82 holes in a cart.", "Because an army was coming."))).toEqual([]);
});

test("grab rules: a hook scene on a static camera with everyone posing is flagged; a working actor passes", () => {
  const j = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  j.scenes[0].narration = "He drilled 82 holes in a cart.";
  j.hook.text = j.scenes[0].narration;
  j.scenes[0].scene3d.camera = "static";
  j.scenes[0].characters = [{ role: "worker", action: "standing" }];
  const w = sceneWarnings(j).filter(x => x.includes("(hook)"));
  expect(w.some(x => /opens on a static camera/.test(x))).toBe(true);
  expect(w.some(x => /no one is mid-act at frame 0/.test(x))).toBe(true);
  j.scenes[0].scene3d.camera = "low-angle-push";
  j.scenes[0].characters = [{ role: "worker", action: "work_tool" }];
  const ok = sceneWarnings(j).filter(x => x.includes("(hook)"));
  expect(ok.some(x => /static camera|mid-act at frame 0/.test(x))).toBe(false);
  j.scenes[0].characters = [{ role: "worker", action: "standing", reactions: [{ atWord: 0, action: "slam_desk" }] }];
  expect(sceneWarnings(j).some(x => /mid-act at frame 0/.test(x))).toBe(false);
});
