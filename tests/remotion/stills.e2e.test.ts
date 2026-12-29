import { test, expect, onTestFinished } from "vitest";
import { tempBundle } from "../../src/render/tempBundle.js";
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { alignWords } from "../../src/render/align.js";
import { paginate } from "../../src/render/captions.js";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import type { RenderPlan, ScenePlan } from "../../src/render/types.js";
import { LAYOUT_9x16 } from "../../src/render/layout.js";
import { tmp } from "../render/helpers.js";

const SCENES: [string, Record<string, unknown>, string][] = [
  ["did-you-know", { text: "Why did Sega save its own reject?" }, "surprised"],
  ["stat-pop", { value: "$5T", label: "NVIDIA, 2025" }, "pointing"],
  ["title-card", { title: "A very long title that has to shrink and wrap to fit on a phone screen" }, "talking"],
  ["comparison-split", { left: "NVIDIA: Curves", right: "Microsoft: Triangles" }, "idle"],
  ["character-bullets", { bullets: ["Sega dropped the NV2 chip for its next console", "Huang laid off more than half of his whole team", "Six months of cash left in the company bank account", "Its next chip sold a million units in four months"] }, "talking"],
  ["timeline", { events: [{ date: "1993", label: "Founded at Denny's" }, { date: "1995", label: "NV1 flops" }, { date: "1997", label: "RIVA 128" }, { date: "2025", label: "$5T" }] }, "pointing"],
  ["map-pin", { place: "Pudding Lane, London" }, "surprised"],
  ["then-vs-now", { left: "$15M for Sega's shares", right: "$5 trillion company" }, "idle"],
  ["call-to-action", { text: "Follow for one more fact tomorrow." }, "talking"],
];

test.skipIf(process.env.RENDER_E2E !== "1")("every template, every pose and the thumbnail render", async () => {
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const pub = tmp();
  mkdirSync(join(pub, "voice"), { recursive: true });
  const scenes: ScenePlan[] = SCENES.map(([template, templateProps, pose], i) => {
    const wav = join(pub, "voice", `s${i + 1}.wav`);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "3", wav]);
    const words = alignWords("Sega dropped NVIDIA's chip, and Huang cut half the team.", [], 2800).words;
    return {
      id: `s${i + 1}`, role: i === 0 ? "hook" : i === 8 ? "outro" : "body", template, pose, templateProps,
      bgColor: DEFAULT_STYLE.palette[i % 6]!, startFrame: i * 90, durationFrames: 90, audioSrc: `voice/s${i + 1}.wav`,
      audioFrames: 84, words, pages: paginate(words, 3000),
      mouth: Array.from({ length: 84 }, (_, f) => Math.round(Math.abs(Math.sin(f / 3)) * 100) / 100),
      revealFrames: template === "character-bullets" ? [3, 20, 37, 54] : template === "timeline" ? [3, 23, 43, 63] : [3],
      characters: [],
    };
  });
  const plan: RenderPlan = {
    format: "short-9x16", layout: LAYOUT_9x16,
    width: 1080, height: 1920, fps: 30, durationFrames: 9 * 90, scenes, sfx: [], music: null, sfxVolume: 0,
    style: DEFAULT_STYLE, thumbnailText: "$15M vs $5 Trillion: the deal Sega regrets most of all time, really", tightenedPercent: 0,
  };
  const { serveUrl, remove } = await tempBundle({ entryPoint: "remotion/index.ts", publicDir: pub });
  onTestFinished(remove);
  const out = tmp(), keep = ".superpowers/sdd/2026-11-25-render-pipeline/stills";
  mkdirSync(keep, { recursive: true });
  const short = await selectComposition({ serveUrl, id: "Short", inputProps: plan });
  for (const s of scenes) {
    const file = join(out, `${s.id}-${s.template}.png`);
    await renderStill({ composition: short, serveUrl, output: file, frame: s.startFrame + 75, inputProps: plan });
    expect(statSync(file).size).toBeGreaterThan(10_000);
    copyFileSync(file, join(keep, `${s.id}-${s.template}.png`));
  }
  const thumb = await selectComposition({ serveUrl, id: "Thumbnail", inputProps: plan });
  const tfile = join(out, "thumbnail.png");
  await renderStill({ composition: thumb, serveUrl, output: tfile, inputProps: plan });
  expect(statSync(tfile).size).toBeGreaterThan(10_000);
  copyFileSync(tfile, join(keep, "thumbnail.png"));
}, 600_000);
