import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { channelUsage, main } from "../../src/cli/channel-usage.js";

/** Temp project: channels a (default) and b, three videos, a license ledger. */
function project() {
  const root = mkdtempSync(join(tmpdir(), "usage-"));
  const channels = join(root, "channels");
  for (const id of ["a", "b"]) {
    mkdirSync(join(channels, id), { recursive: true });
    copyFileSync("channels/wizzy-en/channel.json", join(channels, id, "channel.json"));
    copyFileSync("channels/wizzy-en/style_bible.yaml", join(channels, id, "style_bible.yaml"));
  }
  writeFileSync(join(channels, "index.json"), JSON.stringify({ default: "a" }));
  const video = (slug: string, files: Record<string, string>) => {
    mkdirSync(join(root, "videos", slug), { recursive: true });
    for (const [f, body] of Object.entries(files)) writeFileSync(join(root, "videos", slug, f), body);
  };
  video("uses-b-brief", { "brief.md": "Channel: b\n" });
  video("uses-b-script", { "brief.md": "Topic: x\n", "script.json": JSON.stringify({ channel: "b" }) });
  video("no-channel", { "brief.md": "Topic: y\n" });
  // the videos/<channel>/<slug>/ layout: the folder names the channel even without a Channel line
  video("b/in-b-folder", { "brief.md": "Channel: b\n" });
  video("b/folder-only", { "brief.md": "Topic: z\n" });
  mkdirSync(join(root, "assets"));
  writeFileSync(join(root, "assets", "LICENSES.csv"), "file,source_url,license,attribution\nchannels/b/logo.png,https://x,CC0-1.0,Logo\nconfig/rig.json,https://y,CC0-1.0,Rig\n");
  return { root, channels };
}

test("a non-default channel reports the videos naming it and its license rows", () => {
  const { root, channels } = project();
  expect(channelUsage("b", { root, channelsRoot: channels })).toEqual({
    id: "b",
    isDefault: false,
    videos: ["b/folder-only", "b/in-b-folder", "uses-b-brief", "uses-b-script"],
    implicitVideos: [],
    licenseRows: ["channels/b/logo.png,https://x,CC0-1.0,Logo"],
  });
});

test("the default channel also reports videos that name no channel", () => {
  const { root, channels } = project();
  expect(channelUsage("a", { root, channelsRoot: channels })).toMatchObject({ isDefault: true, videos: [], implicitVideos: ["no-channel"] });
});

test("CLI: unknown channel exits 1; the default is blocked (2); videos never block removal (0)", () => {
  const { root, channels } = project();
  const out: string[] = [];
  const deps = { root, channelsRoot: channels, log: (s: string) => out.push(s), err: (s: string) => out.push(s) };
  expect(main(["nope"], deps)).toBe(1);
  expect(out.join("\n")).toContain('channel "nope" not found');
  expect(main(["a"], deps)).toBe(2);
  expect(out.join("\n")).toContain("default channel");
  out.length = 0;
  expect(main(["b"], deps)).toBe(0);
  const text = out.join("\n");
  expect(text).toContain("uses-b-brief");
  expect(text).toContain("safe to remove");
  expect(text).toContain("videos keep their files");
});
