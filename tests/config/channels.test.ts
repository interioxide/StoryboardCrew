import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  defaultChannelId,
  listChannelIds,
  loadChannelBundle,
  readBriefChannel,
  resolveChannelId,
} from "../../src/config/channels.js";
import { applyHostLook } from "../../src/config/host.js";

/** Temp channels root with real wizzy-en files copied into the given channel ids. */
function tempRoot(ids: string[], def = ids[0], opts: { minimal?: boolean } = {}): string {
  const root = mkdtempSync(join(tmpdir(), "channels-"));
  for (const id of ids) {
    mkdirSync(join(root, id));
    copyFileSync("channels/wizzy-en/channel.json", join(root, id, "channel.json"));
    copyFileSync("channels/wizzy-en/style_bible.yaml", join(root, id, "style_bible.yaml"));
    if (!opts.minimal) {
      copyFileSync("channels/wizzy-en/logo.png", join(root, id, "logo.png"));
      copyFileSync("channels/wizzy-en/host.json", join(root, id, "host.json"));
      copyFileSync("channels/wizzy-en/pronunciation.yaml", join(root, id, "pronunciation.yaml"));
    }
  }
  writeFileSync(join(root, "index.json"), JSON.stringify({ default: def }));
  return root;
}

function videoDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "video-"));
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return dir;
}

test("lists the real channels and the default", () => {
  expect(listChannelIds()).toEqual(expect.arrayContaining(["wizzy-en", "wizzy-tl"]));
  expect(listChannelIds()).toEqual([...listChannelIds()].sort());
  expect(defaultChannelId()).toBe("wizzy-en");
});

test("index default pointing at a missing folder is a config error naming index.json", () => {
  const root = tempRoot(["a"], "gone");
  expect(() => defaultChannelId(root)).toThrow(/index\.json/);
});

test("resolveChannelId precedence: script.json > brief.md > default", () => {
  const root = tempRoot(["a", "b", "c"], "c");
  expect(resolveChannelId(videoDir({ "script.json": JSON.stringify({ channel: "a" }), "brief.md": "Channel: b\n" }), root)).toBe("a");
  expect(resolveChannelId(videoDir({ "brief.md": "Duration: 45s\nChannel: b\n" }), root)).toBe("b");
  expect(resolveChannelId(videoDir({}), root)).toBe("c");
  expect(resolveChannelId(undefined, root)).toBe("c");
});

test("an unknown named channel is an error, never a fallback", () => {
  const dir = videoDir({ "script.json": JSON.stringify({ channel: "wizzy-tll" }) });
  expect(() => resolveChannelId(dir)).toThrow(`channel "wizzy-tll" not found (channels: ${listChannelIds().join(", ")})`);
});

test("readBriefChannel reads the Channel: line", () => {
  expect(readBriefChannel("Duration: 45s\nChannel: wizzy-tl\n")).toBe("wizzy-tl");
  expect(readBriefChannel("Duration: 45s\n")).toBeUndefined();
  expect(readBriefChannel(undefined)).toBeUndefined();
});

test("loads the Tagalog bundle", () => {
  const b = loadChannelBundle("wizzy-tl");
  expect(b.id).toBe("wizzy-tl");
  expect(b.channel.voice.engine).toBe("edge-tts");
  expect(b.logoPath?.endsWith(join("channels", "wizzy-tl", "logo.png"))).toBe(true);
});

test("optional files may be missing", () => {
  const root = tempRoot(["bare"], "bare", { minimal: true });
  const b = loadChannelBundle("bare", root);
  expect(b.logoPath).toBeNull();
  expect(b.host).toEqual({});
  expect(b.pronunciation).toEqual({});
});

test("two channels with different style bibles load their own values", () => {
  const root = tempRoot(["x", "y"]);
  const yPath = join(root, "y", "style_bible.yaml");
  const x = loadChannelBundle("x", root).styleBible;
  writeFileSync(yPath, readFileSync(yPath, "utf8").replace(/main: "#[0-9A-Fa-f]{6}"/, 'main: "#123456"'));
  const y = loadChannelBundle("y", root).styleBible;
  expect(y.character.palette.main).toBe("#123456");
  expect(x.character.palette.main).not.toBe("#123456");
});

test("applyHostLook fills host characters; scene values win", () => {
  const [host, other] = applyHostLook(
    [
      { role: "narrator", host: true, expression: "neutral", action: "standing", prop: "none", position: "center", palette: { hair: "#111111" } },
      { role: "worker", expression: "neutral", action: "standing", prop: "none", position: "left" },
    ],
    { costume: "suit", palette: { hair: "#222222", skin: "#333333" } },
  );
  expect(host.costume).toBe("suit");
  expect(host.palette).toEqual({ hair: "#111111", skin: "#333333" });
  expect(other).toEqual({ role: "worker", expression: "neutral", action: "standing", prop: "none", position: "left" });
});

test("every channel folder loads", () => {
  for (const id of listChannelIds()) expect(() => loadChannelBundle(id)).not.toThrow();
});

test("validate-channel: unknown id exits 1, all real channels exit 0", async () => {
  const { main } = await import("../../src/cli/validate-channel.js");
  const errs: string[] = [];
  expect(main(["nope"], { log: () => {}, err: e => errs.push(e) })).toBe(1);
  expect(errs[0]).toContain('channel "nope" not found');
  const logs: string[] = [];
  expect(main([], { log: l => logs.push(l), err: () => {} })).toBe(0);
  expect(logs).toEqual(["default: wizzy-en", ...listChannelIds().map(id => `OK ${id}`)]);
});

test("a Channel: line that isn't a bare id is an error, not a silent default", () => {
  for (const bad of ["Channel: wizzy_tl", "Channel: wizzy-tl  # Tagalog", "Channel: wizzy-tl."])
    expect(() => readBriefChannel(`Mode: 2d\n${bad}\n`), bad).toThrow(/brief\.md: Channel:/);
  expect(readBriefChannel("**Channel:** wizzy-tl\n")).toBe("wizzy-tl");
  expect(() => readBriefChannel("Channel:\nfoo\n")).toThrow(/Channel: ""/); // empty line never captures the next line
});
