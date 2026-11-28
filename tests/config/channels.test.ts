import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  defaultChannelId,
  folderChannel,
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
  expect(listChannelIds()).toContain("wizzy-en");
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

test("a video in videos/<channel>/<slug>/ with no Channel line uses its folder's channel", () => {
  const root = tempRoot(["a", "b"], "a");
  const dir = join(mkdtempSync(join(tmpdir(), "proj-")), "videos", "b", "some-video");
  mkdirSync(dir, { recursive: true });
  expect(resolveChannelId(dir, root)).toBe("b");
  expect(folderChannel(dir)).toBe("b");
  // a folder that isn't under videos/ says nothing
  expect(folderChannel(videoDir({}))).toBeUndefined();
});

test("an unknown named channel is an error, never a fallback", () => {
  const dir = videoDir({ "script.json": JSON.stringify({ channel: "wizzy-tll" }) });
  expect(() => resolveChannelId(dir)).toThrow(`channel "wizzy-tll" not found (channels: ${listChannelIds().join(", ")})`);
});

test("a video naming a removed channel says how to fix it", () => {
  const dir = videoDir({ "brief.md": "Channel: gone-tl\n" });
  expect(() => resolveChannelId(dir)).toThrow(/If it was removed, switch this video to another channel/);
});

test("readBriefChannel reads the Channel: line", () => {
  expect(readBriefChannel("Duration: 45s\nChannel: wizzy-tl\n")).toBe("wizzy-tl");
  expect(readBriefChannel("Duration: 45s\n")).toBeUndefined();
  expect(readBriefChannel(undefined)).toBeUndefined();
});

test("loads the Tagalog bundle", () => {
  const root = tempRoot(["wizzy-tl"], "wizzy-tl");
  const p = join(root, "wizzy-tl", "channel.json");
  const ch = JSON.parse(readFileSync(p, "utf8"));
  ch.channel.language = "tl";
  ch.voice = { engine: "edge-tts", id: "fil-PH-AngeloNeural", speed: 1.05 };
  writeFileSync(p, JSON.stringify(ch));
  const b = loadChannelBundle("wizzy-tl", root);
  expect(b.id).toBe("wizzy-tl");
  expect(b.channel.voice.engine).toBe("edge-tts");
  expect(b.logoPath?.endsWith(join("wizzy-tl", "logo.png"))).toBe(true);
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

describe("per-video voice", () => {
  test("readBriefVoice parses engine:id[@speed] and rejects junk", async () => {
    const { readBriefVoice } = await import("../../src/config/channels.js");
    expect(readBriefVoice("Voice: edge-tts:fil-PH-BlessicaNeural@1.05\n")).toEqual({ engine: "edge-tts", id: "fil-PH-BlessicaNeural", speed: 1.05 });
    expect(readBriefVoice("Voice: kokoro:af_heart\n")).toEqual({ engine: "kokoro", id: "af_heart" });
    expect(readBriefVoice("Mode: 2d\n")).toBeUndefined();
    for (const bad of ["Voice: af_heart", "Voice: gtts:x", "Voice: kokoro:af_heart@fast"])
      expect(() => readBriefVoice(bad), bad).toThrow(/brief\.md: Voice:/);
  });
  test("loadVideoChannel uses the channel default voice when brief has no Voice line", async () => {
    const { loadVideoChannel } = await import("../../src/config/channels.js");
    const root = tempRoot(["wizzy-tl"], "wizzy-tl");
    const dir = videoDir({ "brief.md": "Channel: wizzy-tl\n" });
    expect(loadVideoChannel(dir, root).channel.voice).toEqual(loadChannelBundle("wizzy-tl", root).channel.voice);
  });
  test("loadVideoChannel applies the brief's voice; a matching voiceOptions entry keeps its extra settings", async () => {
    const { loadVideoChannel } = await import("../../src/config/channels.js");
    const root = tempRoot(["v"]);
    const p = join(root, "v", "channel.json");
    const ch = JSON.parse(readFileSync(p, "utf8"));
    ch.voiceOptions = [{ engine: "elevenlabs", id: "abc123", speed: 1, modelId: "eleven_turbo_v2_5" }];
    writeFileSync(p, JSON.stringify(ch));
    const a = loadVideoChannel(videoDir({ "brief.md": "Channel: v\nVoice: elevenlabs:abc123\n" }), root).channel.voice;
    expect(a).toEqual({ engine: "elevenlabs", id: "abc123", speed: 1, modelId: "eleven_turbo_v2_5" });
    const b = loadVideoChannel(videoDir({ "brief.md": "Channel: v\nVoice: kokoro:af_heart@1.1\n" }), root).channel.voice;
    expect(b).toEqual({ engine: "kokoro", id: "af_heart", speed: 1.1 });
    const c = loadVideoChannel(videoDir({ "brief.md": "Channel: v\nVoice: kokoro:af_heart\n" }), root).channel.voice;
    expect(c.speed).toBe(1);
  });
});
