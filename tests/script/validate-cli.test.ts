import { test, expect } from "vitest";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { main } from "../../src/cli/validate.js";

function copyFixture(approve: boolean) {
  const dir = join(mkdtempSync(join(tmpdir(), "val-")), "v");
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  if (approve) {
    const p = join(dir, "script.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("Status: draft", "Status: approved"));
  }
  return dir;
}
const run = (path: string) => {
  const out: string[] = [], err: string[] = [];
  const code = main([path], { log: s => out.push(s), err: s => err.push(s) });
  return { code, out, err };
};

// The fixture's question hook breaks the reference hook DNA: advisory warnings, validation still passes.
const HOOK_DNA_WARNINGS = [
  "warn hook: hook asks a question; the reference hook DNA states a strange act someone did (docs/HOOK_FORMULA.md → 16. The Strange Act)",
  'warn hook: beat b1: land the twist and pivot to the why ("You see," / "because" / "Kasi" / "Pero") within its first 30 words (hook DNA)',
];

test("validates a draft script.md", () => {
  const dir = copyFixture(false);
  writeFileSync(join(dir, "brief.md"), "Channel: wizzy-en\n");
  expect(run(join(dir, "script.md"))).toMatchObject({ code: 0, out: ["channel: wizzy-en", ...HOOK_DNA_WARNINGS, "OK"] });
});
test("validates script.json against approved script.md", () => {
  // Shot-length warnings are advisory: printed, but validation still passes.
  const dir = copyFixture(true);
  const p = join(dir, "script.json");
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, "utf8")), channel: "wizzy-en" }));
  expect(run(p)).toMatchObject({
    code: 0,
    out: [
      "channel: wizzy-en",
      ...HOOK_DNA_WARNINGS,
      "warn scene: scene s1: sparse set (1 items; at least 8): dress it like a lived-in place (setPieces, dressing, props, practicals, animals)",
      "warn scene: scene s1 (hook): no one is on screen; the hook DNA opens on a person already doing the act",
      "warn scene: scene s1 (hook): first shot runs 2.9s; cut by 2.5s to the act's result (hook DNA)",
      "warn scene: scene s3: sparse set (0 items; at least 8): dress it like a lived-in place (setPieces, dressing, props, practicals, animals)",
      "warn scene: scene s4: sparse set (0 items; at least 8): dress it like a lived-in place (setPieces, dressing, props, practicals, animals)",
      "warn scene: video: shots average 6.5s (target 2.5–3.5s); add cuts",
      "OK",
    ],
  });
});
test("lists each automatic camera with its reason, without failing", () => {
  const dir = copyFixture(true);
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  const scene = j.scenes.find((s: { role: string; scene3d?: object }) => s.role === "body" && s.scene3d);
  delete scene.scene3d.camera;
  writeFileSync(p, JSON.stringify({ ...j, channel: "wizzy-en" }));
  const r = run(p);
  expect(r.code).toBe(0);
  expect(r.out.filter(l => l.startsWith("auto camera:"))).toEqual([expect.stringMatching(new RegExp(`^auto camera: scene ${scene.id} [a-z-]+ \\(.+\\)$`))]);
});
test("script.json against a draft script.md fails with one error per line", () => {
  const r = run(join(copyFixture(false), "script.json"));
  expect(r.code).toBe(1);
  expect(r.out.some(l => /not approved/.test(l))).toBe(true);
});
test("missing research.md is reported, not thrown", () => {
  const dir = copyFixture(false);
  rmSync(join(dir, "research.md"));
  const r = run(join(dir, "script.md"));
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/research\.md/);
});
test("broken script.json is reported, not thrown", () => {
  const dir = copyFixture(true);
  writeFileSync(join(dir, "script.json"), "{ nope");
  const r = run(join(dir, "script.json"));
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/script\.json/);
});
test("wrong extension prints usage", () => {
  expect(run("notes.txt").code).toBe(1);
});

test("channelConsistencyErrors compares script.json channel with brief.md", async () => {
  const { channelConsistencyErrors } = await import("../../src/cli/validate.js");
  expect(channelConsistencyErrors("wizzy-en", "wizzy-tl")).toEqual(['script.json channel "wizzy-en" does not match brief.md Channel: wizzy-tl']);
  expect(channelConsistencyErrors(undefined, "wizzy-tl")).toEqual(['script.json is missing "channel": "wizzy-tl" (brief.md names it)']);
  expect(channelConsistencyErrors(undefined, undefined)).toEqual([]);
  expect(channelConsistencyErrors("wizzy-en", undefined)).toEqual([]);
  // the video's folder (videos/<channel>/<slug>) must agree with the channel it names
  expect(channelConsistencyErrors("wizzy-en", "wizzy-en", "wizzy-tl")).toEqual(["video folder is under videos/wizzy-tl/ but its channel is wizzy-en: move it to videos/wizzy-en/"]);
  expect(channelConsistencyErrors(undefined, undefined, "wizzy-tl")).toEqual([]);
  expect(channelConsistencyErrors("wizzy-tl", "wizzy-tl", "wizzy-tl")).toEqual([]);
});
test("brief.md Channel: wizzy-tl validates against the Tagalog voice", () => {
  const channelsRoot = mkdtempSync(join(tmpdir(), "ch-"));
  cpSync("channels/wizzy-en", join(channelsRoot, "wizzy-tl"), { recursive: true });
  const chPath = join(channelsRoot, "wizzy-tl", "channel.json");
  const ch = JSON.parse(readFileSync(chPath, "utf8"));
  ch.channel.language = "tl";
  ch.voice = { engine: "edge-tts", id: "fil-PH-AngeloNeural", speed: 1.05 };
  writeFileSync(chPath, JSON.stringify(ch));
  writeFileSync(join(channelsRoot, "index.json"), JSON.stringify({ default: "wizzy-tl" }));
  const dir = copyFixture(true);
  writeFileSync(join(dir, "brief.md"), "Channel: wizzy-tl\n");
  const out: string[] = [], err: string[] = [];
  const code = main([join(dir, "script.json")], { log: s => out.push(s), err: s => err.push(s), channelsRoot });
  expect(code).toBe(1);
  expect(out[0]).toBe("channel: wizzy-tl");
  expect(out.join("\n")).toContain('does not match channel.json voice "fil-PH-AngeloNeural"');
  expect(out.join("\n")).toContain('script.json is missing "channel": "wizzy-tl"');
});
test("script.json naming an unknown channel is reported", () => {
  const dir = copyFixture(true);
  const p = join(dir, "script.json");
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, "utf8")), channel: "wizzy-tll" }));
  const r = run(p);
  expect(r.code).toBe(1);
  expect(r.err.join()).toContain('channel "wizzy-tll" not found');
});
test("ScriptJsonSchema accepts a kebab-case channel id and rejects others", async () => {
  const { ScriptJsonSchema } = await import("../../src/script/scriptJson.js");
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  expect(ScriptJsonSchema.safeParse({ ...base, channel: "wizzy-tl" }).success).toBe(true);
  expect(ScriptJsonSchema.safeParse({ ...base, channel: "Wizzy TL" }).success).toBe(false);
});
test("a brief.md Voice: line is the voice script.json must match", () => {
  const dir = copyFixture(true);
  writeFileSync(join(dir, "brief.md"), "Voice: kokoro:af_heart\n");
  const r = run(join(dir, "script.json"));
  expect(r.out.join("\n")).toContain('does not match channel.json voice "af_heart"');
  const p = join(dir, "script.json");
  writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, "utf8")), voice: "af_heart" }));
  expect(run(p).out.join("\n")).not.toContain("does not match channel.json voice");
});
test("Tagalog channels print grammar warnings (non-blocking) from docs/TAGALOG_GUIDE.md", () => {
  const channelsRoot = mkdtempSync(join(tmpdir(), "ch-"));
  cpSync("channels/wizzy-en", join(channelsRoot, "tl-test"), { recursive: true });
  const chPath = join(channelsRoot, "tl-test", "channel.json");
  const ch = JSON.parse(readFileSync(chPath, "utf8"));
  ch.channel.language = "tl";
  writeFileSync(chPath, JSON.stringify(ch));
  writeFileSync(join(channelsRoot, "index.json"), JSON.stringify({ default: "tl-test" }));
  const dir = copyFixture(false);
  const p = join(dir, "script.md");
  writeFileSync(p, readFileSync(p, "utf8").replace("## Outro\n", "## Outro\nLike, Share and Follow. "));
  const out: string[] = [];
  main([p], { log: s => out.push(s), err: s => out.push(s), channelsRoot });
  expect(out.join("\n")).toMatch(/^warn tagalog: outro: "Like, Share and Follow"/m);
  // English channels get no Tagalog warnings
  writeFileSync(join(dir, "brief.md"), "Channel: wizzy-en\n");
  const out2: string[] = [];
  main([p], { log: s => out2.push(s), err: s => out2.push(s) });
  expect(out2.join("\n")).not.toContain("warn tagalog");
});
test("formatConsistencyErrors compares script.json format with brief.md", async () => {
  const { formatConsistencyErrors } = await import("../../src/cli/validate.js");
  expect(formatConsistencyErrors("short-9x16", "landscape-16x9")).toEqual(['script.json format "short-9x16" does not match brief.md Format: 16:9']);
  expect(formatConsistencyErrors("landscape-16x9", "short-9x16")).toEqual(['script.json format "landscape-16x9" does not match brief.md Format: 9:16']);
  expect(formatConsistencyErrors("landscape-16x9", "landscape-16x9")).toEqual([]);
  expect(formatConsistencyErrors("short-9x16", undefined)).toEqual([]);
});
test("brief.md Format: 16:9 with a 9:16 script.json is reported", () => {
  const dir = copyFixture(true);
  writeFileSync(join(dir, "brief.md"), "Format: 16:9\n");
  const r = run(join(dir, "script.json"));
  expect(r.code).toBe(1);
  expect(r.out).toContain('script.json format "short-9x16" does not match brief.md Format: 16:9');
});

test("accepts a living world without scene pictures, and prints the camera stops it chose", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "val-")), "v");
  cpSync("tests/fixtures/living-world", dir, { recursive: true });
  const p = join(dir, "script.json");
  expect(run(p)).toMatchObject({ code: 0, out: ["channel: kahit-ano-tl", "OK"] });
  const j = JSON.parse(readFileSync(p, "utf8"));
  writeFileSync(p, JSON.stringify({ ...j, world: { ...j.world, stops: [] } }));
  expect(run(p).out).toContainEqual(expect.stringMatching(/^world camera: 0\.0 s, scene s1, act of log \(it arrives\)$/));
  writeFileSync(p, JSON.stringify({ ...j, world: undefined }));
  expect(run(p).out).toContain("scene s2: must include scene3d or geoMap");
});
test("script.json is held to the camera choice in brief.md", () => {
  const dir = copyFixture(true);
  const check = (camera: string) => { writeFileSync(join(dir, "brief.md"), `Channel: wizzy-en\n${camera}`); return run(join(dir, "script.json")).out.join("\n"); };
  expect(check("Camera: one-take\n")).toMatch(/no "world" or "oneTake", and brief\.md Camera: one-take needs one of them/);
  for (const ok of ["Camera: scenes\n", ""]) expect(check(ok)).not.toMatch(/Camera/);
});
