import { test, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { validateSvg } from "../../src/script/svg.js";
import { buildPlan } from "../../src/render/plan.js";
import { alignWords } from "../../src/render/align.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { loadStyleBible } from "../../src/config/styleBible.js";
import type { SceneAudio } from "../../src/render/types.js";
import { tmp } from "./helpers.js";

const FIXTURE_DIR = "tests/fixtures/video-16x9";

function pngDimensions(file: string): { width: number; height: number } {
  const buf = readFileSync(file);
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test("16:9 fixture parses, validates SVG viewBox, and builds a 1920×1080 landscape plan", () => {
  const raw = JSON.parse(readFileSync(join(FIXTURE_DIR, "script.json"), "utf8"));
  const script = ScriptJsonSchema.parse(raw);
  expect(script.format).toBe("landscape-16x9");

  const svg = readFileSync(join(FIXTURE_DIR, "assets/s1.svg"), "utf8");
  expect(validateSvg(svg, "landscape-16x9")).toEqual([]);

  const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");
  const audio: SceneAudio[] = script.scenes.map(s => ({
    id: s.id,
    audioSeconds: 3,
    words: alignWords(s.narration, [], 2800).words,
  }));

  const plan = buildPlan(script, DEFAULT_STYLE, audio, null, { s1: svg }, null, styleBible);
  expect(plan.format).toBe("landscape-16x9");
  expect(plan.width).toBe(1920);
  expect(plan.height).toBe(1080);
  expect(plan.layout.orientation).toBe("landscape");
  expect(plan.followBadge).toBeUndefined();
});

test.skipIf(process.env.RENDER_E2E !== "1")("16:9 fixture renders a 1920×1080 still and 1280×720 wide thumbnail", async () => {
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");

  const script = ScriptJsonSchema.parse(JSON.parse(readFileSync(join(FIXTURE_DIR, "script.json"), "utf8")));
  const svg = readFileSync(join(FIXTURE_DIR, "assets/s1.svg"), "utf8");
  const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");

  const pub = tmp();
  mkdirSync(join(pub, "voice"), { recursive: true });
  const audio: SceneAudio[] = script.scenes.map(s => {
    const wav = join(pub, "voice", `${s.id}.wav`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "3", wav]);
    return {
      id: s.id,
      audioSeconds: 3,
      words: alignWords(s.narration, [], 2800).words,
    };
  });

  const plan = buildPlan(script, DEFAULT_STYLE, audio, null, { s1: svg }, null, styleBible);
  const serveUrl = await bundle({ entryPoint: "remotion/index.ts", publicDir: pub });
  const out = tmp();

  const short = await selectComposition({ serveUrl, id: "Short", inputProps: plan });
  const frameFile = join(out, "s1-16x9.png");
  await renderStill({ composition: short, serveUrl, output: frameFile, frame: 30, inputProps: plan });
  expect(pngDimensions(frameFile)).toEqual({ width: 1920, height: 1080 });

  const thumb = await selectComposition({ serveUrl, id: "ThumbnailWide", inputProps: plan });
  const thumbFile = join(out, "thumbnail-wide.png");
  await renderStill({ composition: thumb, serveUrl, output: thumbFile, inputProps: plan });
  expect(pngDimensions(thumbFile)).toEqual({ width: 1280, height: 720 });
}, 300_000);
