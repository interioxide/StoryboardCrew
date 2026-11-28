import { test, expect } from "vitest";
import { cpSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { main, openStudio } from "../../src/cli/video.js";
import { loadChannel } from "../../src/config/channel.js";
import { validateScriptJsonFile } from "../../src/cli/validate.js";
import { createKokoroSynthesizer } from "../../src/tts/synthesize.js";
import { wavSeconds } from "../../src/tts/duration.js";
import { runCommand } from "../../src/render/ffmpeg.js";
import { ensureWhisper, whisperTranscribe } from "../../src/render/whisper.js";
import { renderVideo } from "../../src/render/remotion.js";
import { ensureSfx } from "../../src/render/sfx.js";
import { probe } from "../../src/render/finish.js";
import { tmp } from "./helpers.js";

test.skipIf(process.env.RENDER_E2E !== "1")("renders the fixture video end to end", async () => {
  const dir = join(tmp(), "video-ok");
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const md = join(dir, "script.md");
  writeFileSync(md, readFileSync(md, "utf8").replace("Status: draft", "Status: approved"));
  const code = await main([join(dir, "script.json")], {
    log: console.log, err: console.error, channel: () => loadChannel("channels/wizzy-en/channel.json"), validate: validateScriptJsonFile,
    synth: v => createKokoroSynthesizer(v), run: runCommand, seconds: wavSeconds, ensureWhisper, transcribe: whisperTranscribe,
    render: renderVideo, studio: openStudio, listMusic: () => [], musicDir: tmp(), sfx: () => ensureSfx(runCommand),
  });
  expect(code).toBe(0);
  const p = await probe(runCommand, join(dir, "the-great-fire-of-london-2d.mp4"));
  expect(p.durationSeconds).toBeLessThanOrEqual(60);
  expect([p.width, p.height, p.audioStreams, p.videoStreams]).toEqual([1080, 1920, 1, 1]);
  expect(statSync(join(dir, "thumbnail.png")).size).toBeGreaterThan(10_000);
  const meta = JSON.parse(readFileSync(join(dir, "script.json"), "utf8")).metadata;
  expect(readFileSync(join(dir, "upload.txt"), "utf8")).toContain(meta.title);
}, 900_000);
