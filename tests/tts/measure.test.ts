import { describe, test, expect, vi } from "vitest";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { measureText, measureScript } from "../../src/tts/measure.js";
import { TtsUnavailableError, type Synthesizer } from "../../src/tts/synthesize.js";
import { EXIT, main } from "../../src/cli/measure-hook.js";
import { loadChannel, ConfigError } from "../../src/config/channel.js";

const fakeSynth: Synthesizer = { toWav: vi.fn(async () => {}) };
const parsed = parseScriptMd(readFileSync("tests/fixtures/video-ok/script.md", "utf8"));
const channel = loadChannel("channels/wizzy-en/channel.json");

function run(argv: string[], seconds: (p: string) => Promise<number>, synth: Synthesizer = fakeSynth, getChannel: () => typeof channel = () => channel) {
  const out: string[] = [], err: string[] = [];
  return main(argv, { synth: () => synth, seconds, channel: getChannel, log: s => out.push(s), err: s => err.push(s) }).then(code => ({ code, out, err }));
}

test("measureText returns the wav duration", async () => {
  expect(await measureText("Hello?", fakeSynth, async () => 1.7)).toBe(1.7);
});

test("measureScript sums parts", async () => {
  const secs = vi.fn().mockResolvedValueOnce(2.5).mockResolvedValue(10);
  expect(await measureScript(parsed, fakeSynth, secs)).toEqual({ hookSeconds: 2.5, narrationSeconds: 42.5 });
});

test("CLI prints seconds and exits 0 in range", async () => {
  const r = await run(["Why so fast?"], async () => 2.641);
  expect(r).toMatchObject({ code: 0, out: ["2.64"] });
});

test("CLI exits 1 when hook too long", async () => {
  const r = await run(["Why so fast?"], async () => 3.41);
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/3\.41 s; limit 1\.0–3\.0 s/);
});

test("CLI exits 1 when hook too short", async () => {
  expect((await run(["Why?"], async () => 0.6)).code).toBe(1);
});

test("CLI exits 2 when TTS unavailable", async () => {
  const broken: Synthesizer = { toWav: async () => { throw new TtsUnavailableError("model download failed"); } };
  const r = await run(["Why so fast?"], async () => 2, broken);
  expect(r.code).toBe(2);
  expect(r.err.join()).toMatch(/Kokoro unavailable: model download failed/);
});

test("CLI --full reports both numbers", async () => {
  const secs = vi.fn().mockResolvedValueOnce(2.5).mockResolvedValue(10);
  const r = await run(["--full", "tests/fixtures/video-ok/script.md"], secs);
  expect(r.code).toBe(0);
  expect(r.out.slice(0, 2)).toEqual(["hookSeconds: 2.50", "narrationSeconds: 42.50"]);
});

test("CLI --full exits 1 over 58 s", async () => {
  const secs = vi.fn().mockResolvedValueOnce(2.5).mockResolvedValue(15);
  const r = await run(["--full", "tests/fixtures/video-ok/script.md"], secs);
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/58/);
});

test("CLI with no text prints usage and exits 3", async () => {
  expect((await run([], async () => 2)).code).toBe(3);
});

test("CLI --full also prints words and narrationHash", async () => {
  const secs = vi.fn().mockResolvedValueOnce(2.5).mockResolvedValue(10);
  const r = await run(["--full", "tests/fixtures/video-ok/script.md"], secs);
  expect(r.out[2]).toBe("words: 78");
  expect(r.out[3]).toMatch(/^narrationHash: [0-9a-f]{12}$/);
});

// --- final review #2: config/input problems are exit 3, never exit 1
test("CLI exits 3 with the field path when channel.json is invalid", async () => {
  const bad = () => { throw new ConfigError("channels/wizzy-en/channel.json is invalid:\n  mascot.narration: bad"); };
  const r = await run(["Why so fast?"], async () => 2, fakeSynth, bad);
  expect(r.code).toBe(3);
  expect(r.err.join()).toMatch(/mascot\.narration/);
});
test("CLI --full exits 3 when script.md is missing", async () => {
  expect((await run(["--full", "nope/script.md"], async () => 2)).code).toBe(3);
});
test("CLI --full exits 3 when script.md is malformed", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const p = join(mkdtempSync(join(tmpdir(), "mh-")), "script.md");
  writeFileSync(p, "# Script: x\n\nStatus: draft\n");
  const r = await run(["--full", p], async () => 2);
  expect(r.code).toBe(3);
  expect(r.err.join()).toMatch(/Hook/);
});

describe("channel resolution", () => {
  const channelsRoot = mkdtempSync(join(tmpdir(), "mh-ch-"));
  cpSync("channels/wizzy-en", join(channelsRoot, "wizzy-en"), { recursive: true });
  cpSync("channels/wizzy-en", join(channelsRoot, "wizzy-tl"), { recursive: true });
  writeFileSync(join(channelsRoot, "index.json"), JSON.stringify({ default: "wizzy-en" }));
  const seen: string[] = [];
  const rec = (id: string) => { seen.push(id); return channel; };
  const runWith = (argv: string[]) => {
    const out: string[] = [], err: string[] = [];
    return main(argv, { synth: () => fakeSynth, seconds: async () => 2, channel: rec, log: s => out.push(s), err: s => err.push(s), channelsRoot }).then(code => ({ code, out, err }));
  };
  test("--full reads Channel: from the script's brief.md", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "mh-")), "v");
    cpSync("tests/fixtures/video-ok", dir, { recursive: true });
    writeFileSync(join(dir, "brief.md"), "Channel: wizzy-tl\n");
    seen.length = 0;
    await runWith(["--full", join(dir, "script.md")]);
    expect(seen).toEqual(["wizzy-tl"]);
  });
  test("--channel <id> picks the channel for plain text", async () => {
    seen.length = 0;
    const r = await runWith(["--channel", "wizzy-tl", "Hello", "there"]);
    expect(seen).toEqual(["wizzy-tl"]);
    expect(r.code).toBe(0);
    expect(r.err).toEqual(["channel: wizzy-tl"]);
    expect(fakeSynth.toWav).toHaveBeenLastCalledWith("Hello there", expect.anything());
  });
  test("plain text uses the default channel", async () => {
    seen.length = 0;
    await runWith(["Hello"]);
    expect(seen).toEqual(["wizzy-en"]);
  });
  test("--channel after the text is still the channel, not hook text", async () => {
    seen.length = 0;
    const r = await runWith(["Hello", "there", "--channel", "wizzy-tl"]);
    expect(seen).toEqual(["wizzy-tl"]);
    expect(fakeSynth.toWav).toHaveBeenLastCalledWith("Hello there", expect.anything());
    expect(r.code).toBe(0);
  });
  test("--channel that disagrees with the --full script's channel is bad input", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "mh-")), "v");
    cpSync("tests/fixtures/video-ok", dir, { recursive: true });
    writeFileSync(join(dir, "brief.md"), "Channel: wizzy-tl\n");
    const r = await runWith(["--channel", "wizzy-en", "--full", join(dir, "script.md")]);
    expect(r.code).toBe(EXIT.BAD_INPUT);
    expect(r.err.join()).toContain('--channel wizzy-en does not match the script\'s channel "wizzy-tl"');
  });
  test("--voice overrides the channel voice for a bare hook line", async () => {
    const voices: unknown[] = [];
    const r = await main(["--channel", "wizzy-tl", "--voice", "edge-tts:fil-PH-BlessicaNeural", "Kumusta?"], {
      synth: v => { voices.push(v); return fakeSynth; }, seconds: async () => 2, channel: () => channel, log: () => {}, err: () => {}, channelsRoot,
    });
    expect(r).toBe(0);
    expect(voices).toEqual([{ engine: "edge-tts", id: "fil-PH-BlessicaNeural", speed: 1 }]);
  });
  test("--full uses the brief's Voice: line", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "mh-")), "v");
    cpSync("tests/fixtures/video-ok", dir, { recursive: true });
    writeFileSync(join(dir, "brief.md"), "Voice: kokoro:af_heart@1.1\n");
    const voices: unknown[] = [];
    await main(["--full", join(dir, "script.md")], {
      synth: v => { voices.push(v); return fakeSynth; }, seconds: async () => 2, channel: id => loadChannel(`channels/${id}/channel.json`), log: () => {}, err: () => {},
    });
    expect(voices).toEqual([{ engine: "kokoro", id: "af_heart", speed: 1.1 }]);
  });
  test("--full on a 16:9 brief uses the 16:9 hook limit (5 s)", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "mh-")), "v");
    cpSync("tests/fixtures/video-ok", dir, { recursive: true });
    const run = async () => {
      const err: string[] = [];
      const code = await main(["--full", join(dir, "script.md")], {
        synth: () => fakeSynth, seconds: async () => 4.5, channel: id => loadChannel(`channels/${id}/channel.json`), log: () => {}, err: s => err.push(s),
      });
      return { code, err: err.filter(e => /hook is/.test(e)) };
    };
    writeFileSync(join(dir, "brief.md"), "Channel: wizzy-en\n");
    expect(await run()).toEqual({ code: EXIT.OUT_OF_RANGE, err: ["hook is 4.50 s; limit 1.0–3.0 s"] });
    writeFileSync(join(dir, "brief.md"), "Channel: wizzy-en\nFormat: 16:9\n");
    expect(await run()).toEqual({ code: EXIT.OK, err: [] });
  });
  test("unknown --channel is bad input", async () => {
    const r = await runWith(["--channel", "nope", "Hi"]);
    expect(r.code).toBe(EXIT.BAD_INPUT);
    expect(r.err.join()).toContain('channel "nope" not found');
  });
});

test("a measure cache skips TTS for text already measured with the same voice, and persists to disk", async () => {
  const { createMeasureCache } = await import("../../src/tts/measure.js");
  const path = join(mkdtempSync(join(tmpdir(), "mcache-")), "measure.json");
  const calls: string[] = [];
  const synth: Synthesizer = { async toWav(t) { calls.push(t); } };
  const voice = { engine: "elevenlabs", id: "abc", speed: 1 } as const;
  const cache = createMeasureCache(path, voice);
  expect(await measureText("Hello there.", synth, async () => 2.2, cache)).toBe(2.2);
  expect(await measureText("Hello there.", synth, async () => 9, cache)).toBe(2.2);
  expect(calls).toEqual(["Hello there."]);
  expect(await measureText("Hello there.", synth, async () => 9, createMeasureCache(path, voice))).toBe(2.2);
  expect(await measureText("Hello there.", synth, async () => 3.1, createMeasureCache(path, { ...voice, speed: 1.1 }))).toBe(3.1);
  expect(calls).toHaveLength(2);
});

test("measureScript uses the cache for unchanged parts", async () => {
  const { createMeasureCache } = await import("../../src/tts/measure.js");
  const cache = createMeasureCache(join(mkdtempSync(join(tmpdir(), "mcache-")), "m.json"), channel.voice);
  const synth: Synthesizer = { toWav: vi.fn(async () => {}) };
  await measureScript(parsed, synth, async () => 3, cache);
  const n = (synth.toWav as ReturnType<typeof vi.fn>).mock.calls.length;
  await measureScript(parsed, synth, async () => 3, cache);
  expect((synth.toWav as ReturnType<typeof vi.fn>).mock.calls.length).toBe(n);
});
