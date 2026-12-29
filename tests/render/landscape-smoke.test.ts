import { test, expect, onTestFinished } from "vitest";
import { tempBundle } from "../../src/render/tempBundle.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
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

test("16:9 Three.js + GeoMap fixture parses and builds a 1920×1080 landscape plan", () => {
  const raw = JSON.parse(readFileSync(join(FIXTURE_DIR, "script.json"), "utf8"));
  const script = ScriptJsonSchema.parse(raw);
  expect(script.format).toBe("landscape-16x9");
  expect(script.scenes[0]!.scene3d?.setPieces).toHaveLength(1);
  expect(script.scenes[1]!.geoMap?.highlightCountries).toEqual(["United Kingdom"]);

  const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");
  const audio: SceneAudio[] = script.scenes.map(s => ({
    id: s.id,
    audioSeconds: 3,
    words: alignWords(s.narration, [], 2800).words,
  }));

  const plan = buildPlan(script, DEFAULT_STYLE, audio, null, {}, null, styleBible);
  expect(plan.format).toBe("landscape-16x9");
  expect(plan.width).toBe(1920);
  expect(plan.height).toBe(1080);
  expect(plan.layout.orientation).toBe("landscape");
  expect(plan.followBadge).toBeUndefined();
  expect(plan.heroScene3d?.scene3d.ground?.kind).toBe("asphalt");
});

test.skipIf(process.env.RENDER_E2E !== "1")("16:9 and 9:16 Three.js + GeoMap fixtures render exact frame dimensions", async () => {
  const { renderStill, selectComposition } = await import("@remotion/renderer");

  const script16 = ScriptJsonSchema.parse(JSON.parse(readFileSync(join(FIXTURE_DIR, "script.json"), "utf8")));
  const script9 = ScriptJsonSchema.parse({ ...script16, format: "short-9x16" });
  const styleBible = loadStyleBible("channels/wizzy-en/style_bible.yaml");

  const pub = tmp();
  mkdirSync(join(pub, "voice"), { recursive: true });
  const audio: SceneAudio[] = script16.scenes.map(s => {
    const wav = join(pub, "voice", `${s.id}.wav`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "3", wav]);
    return {
      id: s.id,
      audioSeconds: 3,
      words: alignWords(s.narration, [], 2800).words,
    };
  });

  const plan16 = buildPlan(script16, DEFAULT_STYLE, audio, null, {}, null, styleBible);
  const plan9 = buildPlan(script9, DEFAULT_STYLE, audio, null, {}, null, styleBible);
  const { serveUrl, remove } = await tempBundle({ entryPoint: "remotion/index.ts", publicDir: pub });
  onTestFinished(remove);
  const out = tmp();
  const chromiumOptions = { gl: "angle" as const };

  // 16:9 Three.js scene + GeoMap scene + ThumbnailWide
  const comp16 = await selectComposition({ serveUrl, id: "Short", inputProps: plan16, chromiumOptions });
  const f16Three = join(out, "s1-16x9.png");
  await renderStill({ composition: comp16, serveUrl, output: f16Three, frame: 30, inputProps: plan16, chromiumOptions });
  expect(pngDimensions(f16Three)).toEqual({ width: 1920, height: 1080 });

  const f16Map = join(out, "s2-16x9-map.png");
  await renderStill({ composition: comp16, serveUrl, output: f16Map, frame: plan16.scenes[1]!.startFrame + 30, inputProps: plan16, chromiumOptions });
  expect(pngDimensions(f16Map)).toEqual({ width: 1920, height: 1080 });

  const thumb16 = await selectComposition({ serveUrl, id: "ThumbnailWide", inputProps: plan16, chromiumOptions });
  const t16File = join(out, "thumb-wide.png");
  await renderStill({ composition: thumb16, serveUrl, output: t16File, inputProps: plan16, chromiumOptions });
  expect(pngDimensions(t16File)).toEqual({ width: 1280, height: 720 });

  // 9:16 Three.js scene
  const comp9 = await selectComposition({ serveUrl, id: "Short", inputProps: plan9, chromiumOptions });
  const f9Three = join(out, "s1-9x16.png");
  await renderStill({ composition: comp9, serveUrl, output: f9Three, frame: 30, inputProps: plan9, chromiumOptions });
  expect(pngDimensions(f9Three)).toEqual({ width: 1080, height: 1920 });
}, 300_000);
