import { test, expect } from "vitest";
import { cpSync, existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { main, type VideoDeps } from "../../src/cli/video.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadStyleBible } from "../../src/config/styleBible.js";
import { validateScriptJsonFile } from "../../src/cli/validate.js";
import { TtsUnavailableError, type Synthesizer } from "../../src/tts/synthesize.js";
import type { Run } from "../../src/render/ffmpeg.js";
import { tmp, wt } from "./helpers.js";

/** A temp copy of the fixture video folder; returns the script.json path. */
const fixture = () => {
  const d = join(tmp(), "video-ok");
  cpSync("tests/fixtures/video-ok", d, { recursive: true });
  // the CLI requires an approved script.md, as after the owner's approval
  const md = join(d, "script.md");
  writeFileSync(md, readFileSync(md, "utf8").replace("Status: draft", "Status: approved"));
  const p = join(d, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.channel = "wizzy-en";
  writeFileSync(p, JSON.stringify(j, null, 2));
  return p;
};

const PROBE = JSON.stringify({ streams: [{ codec_type: "video", width: 1080, height: 1920 }, { codec_type: "audio" }], format: { duration: "31.5" } });

function deps(over: Partial<VideoDeps> = {}) {
  const out: string[] = [];
  let synthCalls = 0, transcribeCalls = 0, renderCalls = 0, studioCalls: string[] = [];
  const run: Run = async (cmd, args) => {
    if (cmd === "ffprobe") return { code: 0, stderr: "", stdout: PROBE };
    const o = args.at(-1)!;
    if (o !== "-") {
      mkdirSync(dirname(o), { recursive: true });
      const i = args.indexOf("-i");
      if (i >= 0 && existsSync(args[i + 1]!)) copyFileSync(args[i + 1]!, o); else writeFileSync(o, "stub");
    }
    return { code: 0, stderr: "" };
  };
  const synth: Synthesizer = { async toWav(_t, p) { synthCalls++; mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, "RIFF"); } };
  const sfxDir = tmp();
  const musicDir = tmp();
  const d: VideoDeps = {
    log: s => out.push(s), err: s => out.push(s),
    channel: () => loadChannel("channels/wizzy-en/channel.json"),
    validate: validateScriptJsonFile,
    synth: () => synth,
    run,
    seconds: async () => 3,
    ensureWhisper: async () => {},
    transcribe: async () => { transcribeCalls++; return [wt("x", 0, 100)]; },
    render: async (_plan, o) => { renderCalls++; writeFileSync(o.outMp4, "mp4"); writeFileSync(o.outPng, "png"); },
    studio: async plan => { studioCalls.push(plan); return 0; },
    listMusic: () => [],
    musicDir,
    sfx: async () => {
      for (const n of ["pop", "whoosh", "blip"]) writeFileSync(join(sfxDir, `${n}.wav`), "RIFF");
      return { pop: join(sfxDir, "pop.wav"), whoosh: join(sfxDir, "whoosh.wav"), blip: join(sfxDir, "blip.wav") };
    },
    ...over,
  };
  return { d, out: () => out.join("\n"), synthCalls: () => synthCalls, transcribeCalls: () => transcribeCalls, renderCalls: () => renderCalls, studioCalls, musicDir };
}

test("usage error is exit 3", async () => {
  const t = deps();
  expect(await main([], t.d)).toBe(3);
  expect(t.out()).toMatch(/Usage: npm run video/);
});
test("validation errors stop with exit 3 and are printed", async () => {
  const t = deps({ validate: () => ["scene s3: templateProps.bullets: Too small"] });
  expect(await main([fixture()], t.d)).toBe(3);
  expect(t.out()).toMatch(/templateProps\.bullets/);
  expect(t.out()).toMatch(/doesn't validate/);
  expect(t.synthCalls()).toBe(0);
});
test("missing file is exit 3", async () => {
  expect(await main(["nope/script.json"], deps().d)).toBe(3);
});
test("undrawable pose in channel.json is exit 3", async () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  const t = deps({ channel: () => ({ ...c, narrator: { ...c.narrator, poses: [...c.narrator.poses, "waving"] } }) });
  expect(await main([fixture()], t.d)).toBe(3);
  expect(t.out()).toMatch(/pose 'waving' isn't supported; drawable: idle, talking, pointing, surprised/);
});
test("Kokoro unavailable is exit 2", async () => {
  const t = deps({ synth: () => ({ async toWav() { throw new TtsUnavailableError("no model"); } }) });
  expect(await main([fixture()], t.d)).toBe(2);
  expect(t.out()).toMatch(/Kokoro unavailable/);
});
test("narration over 60 s is exit 1 before rendering", async () => {
  const t = deps({ seconds: async () => 13 });
  expect(await main([fixture()], t.d)).toBe(1);
  expect(t.out()).toMatch(/over the 60 s Shorts limit/);
  expect(t.renderCalls()).toBe(0);
});
test("output over 60 s fails the output check with exit 1", async () => {
  const t = deps();
  const run = t.d.run;
  t.d.run = async (cmd, args) => (cmd === "ffprobe" ? { code: 0, stderr: "", stdout: PROBE.replace("31.5", "61.0") } : run(cmd, args));
  expect(await main([fixture()], t.d)).toBe(1);
  expect(t.out()).toMatch(/61\.0 s/);
});
test("happy path writes mp4, thumbnail, upload.txt and prints summary", async () => {
  const t = deps(), p = fixture(), dir = dirname(p);
  expect(await main([p], t.d)).toBe(0);
  expect(existsSync(join(dir, "the-great-fire-of-london.mp4"))).toBe(true);
  expect(existsSync(join(dir, "thumbnail.png"))).toBe(true);
  expect(readFileSync(join(dir, "upload.txt"), "utf8")).toMatch(/^TITLE\n/);
  expect(existsSync(join(dir, "render/plan.json"))).toBe(true);
  expect(existsSync(join(dir, "render/public/sfx/pop.wav"))).toBe(true);
  expect(t.out()).toMatch(/music: none \(add tracks to assets\/music\/\)/);
  expect(t.out()).toMatch(/duration 31\.5 s/);
});
test.each([["normal", true], ["hide-dates", false], ["hide-all", false]])("Names: %s puts the raw topic in the upload title: %s", async (names, usesTopic) => {
  const t = deps(), p = fixture(), dir = dirname(p);
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.topic = "Great Fire of 1666";
  j.metadata.title = "The Fire That Ate a City";
  writeFileSync(p, JSON.stringify(j, null, 2));
  writeFileSync(join(dir, "brief.md"), `# Brief\n\nNames: ${names}\n`);
  expect(await main([p], t.d)).toBe(0);
  const title = readFileSync(join(dir, "upload.txt"), "utf8").split("\n")[1]!;
  expect(title.includes("1666")).toBe(usesTopic);
  if (!usesTopic) expect(title).toBe("The Fire That Ate a City");
});
test("--draft suffixes output mp4 with -draft.mp4", async () => {
  const t = deps(), p = fixture(), dir = dirname(p);
  t.d.run = async (cmd, args) => {
    if (cmd === "ffprobe") return { code: 0, stderr: "", stdout: JSON.stringify({ format: { duration: "31.5" }, streams: [{ codec_type: "video", width: 720, height: 1280 }, { codec_type: "audio" }] }) };
    if (cmd === "ffmpeg") { const out = args.at(-1)!; if (out !== "-") { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, "mp4"); } }
    return { code: 0, stderr: "" };
  };
  expect(await main(["--draft", p], t.d)).toBe(0);
  expect(existsSync(join(dir, "the-great-fire-of-london-draft.mp4"))).toBe(true);
});
test("second run skips voice and timings", async () => {
  const t = deps(), p = fixture();
  await main([p], t.d);
  await main([p], t.d);
  expect(t.synthCalls()).toBe(5);
  expect(t.transcribeCalls()).toBe(5);
  expect(t.out()).toMatch(/5 reused/);
});
test("--force redoes voice and timings", async () => {
  const t = deps(), p = fixture();
  await main([p], t.d);
  await main([p, "--force"], t.d);
  expect(t.synthCalls()).toBe(10);
  expect(t.transcribeCalls()).toBe(10);
});
test("--preview opens studio and does not render", async () => {
  const t = deps(), p = fixture();
  expect(await main([p, "--preview"], t.d)).toBe(0);
  expect(t.studioCalls).toEqual([join(dirname(p), "render/plan.json")]);
  expect(t.renderCalls()).toBe(0);
});
test("music pick is pinned across runs and copied into the public dir", async () => {
  const t = deps(), p = fixture(), dir = dirname(p);
  writeFileSync(join(t.musicDir, "a.mp3"), "a");
  writeFileSync(join(t.musicDir, "0.mp3"), "0");
  t.d.listMusic = () => ["a.mp3"];
  await main([p], t.d);
  t.d.listMusic = () => ["0.mp3", "a.mp3"];
  await main([p], t.d);
  expect(readFileSync(join(dir, "render/music.txt"), "utf8").trim()).toBe("a.mp3");
  expect(existsSync(join(dir, "render/public/music/a.mp3"))).toBe(true);
  expect(JSON.parse(readFileSync(join(dir, "render/plan.json"), "utf8")).music).toEqual({ src: "music/a.mp3", volume: 0.12 });
  expect(t.out()).toMatch(/music: a\.mp3/);
});

// --- lip sync: mouth values come from the voice audio
import { wav, tone, silence } from "./helpers.js";
test("plan.json has per-frame mouth values from the voice audio", async () => {
  const synth: Synthesizer = { async toWav(_t, p) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, wav([...tone(0.5, 0.5), ...silence(0.5)])); } };
  const t = deps({ synth: () => synth }), p = fixture();
  expect(await main([p], t.d)).toBe(0);
  const plan = JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8"));
  const m: number[] = plan.scenes[0].mouth;
  expect(m.length).toBe(plan.scenes[0].audioFrames);
  expect(Math.max(...m.slice(0, 15))).toBeGreaterThan(0.7);
  expect(m.slice(20, 30).every((v: number) => v === 0)).toBe(true);
});
test("unreadable voice audio falls back to word timing (no mouth values)", async () => {
  const t = deps(), p = fixture();
  expect(await main([p], t.d)).toBe(0);
  expect(JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8")).scenes[0].mouth).toEqual([]);
});

const channelInfo = (over: Partial<NonNullable<VideoDeps["channelInfo"]>> = {}): NonNullable<VideoDeps["channelInfo"]> =>
  ({ id: "wizzy-tl", logoPath: null, pronunciation: {}, ...over });

test("logs the video's channel first", async () => {
  const t = deps({ channelInfo: channelInfo() });
  expect(await main([fixture()], t.d)).toBe(0);
  expect(t.out().split("\n")[0]).toBe("channel: wizzy-tl");
});
test("no channel logo means no watermark", async () => {
  const t = deps({ channelInfo: channelInfo({ logoPath: null }) }), p = fixture();
  expect(await main([p], t.d)).toBe(0);
  expect(JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8")).channelLogo).toBeUndefined();
});
test("the channel's logo is copied into the public dir", async () => {
  const logo = join(tmp(), "logo.png");
  writeFileSync(logo, "PNG");
  const t = deps({ channelInfo: channelInfo({ logoPath: logo }) }), p = fixture();
  expect(await main([p], t.d)).toBe(0);
  expect(JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8")).channelLogo).toBe("logo.png");
  expect(readFileSync(join(dirname(p), "render/public/logo.png"), "utf8")).toBe("PNG");
});
test("the channel's outro style, follow label and tagline reach plan.json", async () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  const t = deps({ channel: () => ({ ...c, outro: { style: "logo", followLabel: "I-follow", showLine: true } }) }), p = fixture();
  expect(await main([p], t.d)).toBe(0);
  const plan = JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8"));
  expect(plan.outro).toMatchObject({ style: "logo", followLabel: "I-follow", tagline: c.channel.tagline });
});

const elevenlabs = () => {
  const c = loadChannel("channels/wizzy-en/channel.json");
  return () => ({ ...c, voice: { engine: "elevenlabs" as const, id: "nPczCjzI2devNBz1zQrb", speed: 1 } });
};
test("ElevenLabs: scenes to voice stop the render with exit 4 and a credit preview, and nothing is synthesized", async () => {
  const t = deps({ channel: elevenlabs() }), p = fixture();
  expect(await main([p], t.d)).toBe(4);
  expect(t.synthCalls()).toBe(0);
  expect(t.out()).toMatch(/ElevenLabs credits: 5 scene\(s\), \d+ characters/);
  expect(t.out()).toMatch(/--spend-credits/);
});
test("ElevenLabs: --spend-credits voices them; a re-render with nothing changed needs no flag", async () => {
  const t = deps({ channel: elevenlabs() }), p = fixture();
  expect(await main([p, "--spend-credits"], t.d)).toBe(0);
  expect(t.synthCalls()).toBe(5);
  expect(await main([p], t.d)).toBe(0);
  expect(t.synthCalls()).toBe(5);
});
test("ElevenLabs: editing one scene's line bills only that scene", async () => {
  const t = deps({ channel: elevenlabs() }), p = fixture();
  await main([p, "--spend-credits"], t.d);
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.scenes[1].narration = `${j.scenes[1].narration} Really.`;
  writeFileSync(p, JSON.stringify(j, null, 2));
  t.d.validate = () => [];
  expect(await main([p], t.d)).toBe(4);
  expect(t.out()).toMatch(new RegExp(`ElevenLabs credits: 1 scene\\(s\\)[\\s\\S]*${j.scenes[1].id}`));
});

/** Same fixture, switched to the 16:9 format (target duration is required there). */
const wideFixture = () => {
  const p = fixture();
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.format = "landscape-16x9";
  j.targetDurationSeconds = 45;
  j.metadata.hashtags = ["#history", "#london", "#GreatFireOfLondon"];
  writeFileSync(p, JSON.stringify(j, null, 2));
  return p;
};
const probeOf = (w: number, h: number) => JSON.stringify({ streams: [{ codec_type: "video", width: w, height: h }, { codec_type: "audio" }], format: { duration: "31.5" } });
function capture(probe: string) {
  const seen: { thumbnailId?: string; scale?: number }[] = [];
  const t = deps({
    run: async (cmd, args) => {
      if (cmd === "ffprobe") return { code: 0, stderr: "", stdout: probe };
      const o = args.at(-1)!;
      if (o !== "-") {
        mkdirSync(dirname(o), { recursive: true });
        const i = args.indexOf("-i");
        if (i >= 0 && existsSync(args[i + 1]!)) copyFileSync(args[i + 1]!, o); else writeFileSync(o, "stub");
      }
      return { code: 0, stderr: "" };
    },
    render: async (_plan, o) => { seen.push({ thumbnailId: o.thumbnailId, scale: o.scale }); writeFileSync(o.outMp4, "mp4"); writeFileSync(o.outPng, "png"); },
  });
  return { t, seen };
}

test("16:9 render uses the wide thumbnail and 1280x720 draft scale", async () => {
  const c = capture(probeOf(1280, 720));
  expect(await main([wideFixture(), "--draft"], c.t.d)).toBe(0);
  expect(c.seen[0]!.thumbnailId).toBe("ThumbnailWide");
  expect(c.seen[0]!.scale).toBeCloseTo(720 / 1080);
});
test("16:9 full render expects 1920x1080 output", async () => {
  const c = capture(probeOf(1920, 1080));
  expect(await main([wideFixture()], c.t.d)).toBe(0);
  expect(c.seen[0]!.thumbnailId).toBe("ThumbnailWide");
  expect(c.seen[0]!.scale).toBeUndefined();
});
test("9:16 render keeps the vertical thumbnail and 720/1080 draft scale", async () => {
  const c = capture(probeOf(720, 1280));
  expect(await main([fixture(), "--draft"], c.t.d)).toBe(0);
  expect(c.seen[0]!.thumbnailId).toBe("Thumbnail");
  expect(c.seen[0]!.scale).toBeCloseTo(720 / 1080);
});

test("per-video script.json pronunciation overrides TTS text while keeping caption spelling", async () => {
  const spoken: string[] = [];
  const synth: Synthesizer = {
    async toWav(text, p) {
      spoken.push(text);
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, "stub");
    },
  };
  const p = fixture();
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.pronunciation = { Baste: "Bas-te", shared: "video-override" };
  j.scenes[0].narration = "Si Mayor Baste at shared.";
  writeFileSync(p, JSON.stringify(j, null, 2));

  const t = deps({
    validate: () => [],
    synth: () => synth,
    styleBible: () => loadStyleBible("channels/wizzy-en/style_bible.yaml"),
    channelInfo: channelInfo({ pronunciation: { shared: "channel-default", other: "kept" } }),
  });
  expect(await main([p], t.d)).toBe(0);
  expect(spoken[0]).toBe("Si Mayor Bas-te at video-override.");
  const plan = JSON.parse(readFileSync(join(dirname(p), "render/plan.json"), "utf8"));
  const captionText = plan.scenes[0].pages
    .flatMap((pg: { words: { text: string }[] }) => pg.words.map(w => w.text))
    .join(" ");
  expect(captionText).toBe("Si Mayor Baste at shared.");
});
