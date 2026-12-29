/**
 * npm run bench:infographics — renders 60 frames of each infographic template from the gallery and compares the
 * time per frame with a baseline measured on the same machine before the cinematic infographic change.
 *
 *   npm run bench:infographics                     compare against config/infographic-bench-baseline.json (fails over 1.5×)
 *   npm run bench:infographics -- --write-baseline write the baseline (run on the pre-change code with --entry)
 *   npm run bench:infographics -- --entry <dir>/remotion/index.ts
 *   npm run bench:infographics -- --only 1,7 --ig mid_layer=false   try a style-bible override on some templates
 *
 * The baseline is machine-specific: re-measure it when the machine changes. Offline: no network is used.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { GALLERY_SCENE_FRAMES, galleryPlan } from "../../remotion/infographicGallery.ts";
import { tempBundle } from "../render/tempBundle.js";

const MAX_RATIO = 1.5;
const FRAMES = 60;
const argv = process.argv.slice(2);
const arg = (f: string) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : undefined);
const entry = resolve(arg("--entry") ?? "remotion/index.ts");
const baselinePath = arg("--baseline") ?? "config/infographic-bench-baseline.json";
const writeBaseline = argv.includes("--write-baseline");

async function main(): Promise<number> {
  const { ensureBrowser, renderFrames, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  // Same picture in old and new code: every template draws (non-cinematic, full overlays).
  const gallery = galleryPlan("short-9x16");
  // --ig key=value (repeatable): try style-bible infographics overrides, e.g. --ig mid_layer=false --ig depth=0.
  const overrides = Object.fromEntries(argv.flatMap((a, i) => (a === "--ig" ? [argv[i + 1]!.split("=")] : [])).map(([k, v]) => [k, v === "true" ? true : v === "false" ? false : Number(v)]));
  const only = arg("--only")?.split(",").map(Number);
  // --no-draw: same frames with no template drawn (measures the cost of everything else).
  const noDraw = argv.includes("--no-draw");
  const plan = {
    ...gallery, presentation: "infographic" as const, captionsOnly: noDraw,
    // A non-infographic template hides in captions-only, so nothing is drawn over the frame.
    scenes: noDraw ? gallery.scenes.map(sc => ({ ...sc, template: "title-card" })) : gallery.scenes,
    styleBible: { ...gallery.styleBible!, infographics: { ...gallery.styleBible!.infographics, ...overrides } },
  };
  const inputProps = plan as unknown as Record<string, unknown>;
  console.log(`bench: bundling ${entry}`);
  const { serveUrl, remove } = await tempBundle({ entryPoint: entry });
  const composition = await selectComposition({ serveUrl, id: "Short", inputProps });
  const out = mkdtempSync(join(tmpdir(), "ig-bench-"));
  const results: Record<string, number> = {};
  try {
    for (const [i, scene] of plan.scenes.entries()) {
      if (only && !only.includes(i + 1)) continue;
      const key = `${i + 1}:${scene.template}`;
      const from = i * GALLERY_SCENE_FRAMES + 30;
      const t0 = performance.now();
      await renderFrames({
        composition, serveUrl, inputProps, outputDir: out, imageFormat: "jpeg", concurrency: 1,
        frameRange: [from, from + FRAMES - 1], onStart: () => undefined, onFrameUpdate: () => undefined,
      });
      results[key] = (performance.now() - t0) / FRAMES;
      console.log(`bench: ${key.padEnd(22)} ${results[key]!.toFixed(1)} ms/frame`);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
    remove();
  }
  if (writeBaseline) {
    writeFileSync(baselinePath, JSON.stringify({ $comment: "ms per frame, pre-change templates, this machine (npm run bench:infographics)", msPerFrame: results }, null, 2) + "\n");
    console.log(`bench: wrote ${baselinePath}`);
    return 0;
  }
  if (!existsSync(baselinePath)) {
    console.error(`bench: no baseline at ${baselinePath}; measure the pre-change code with --write-baseline first`);
    return 1;
  }
  const base = (JSON.parse(readFileSync(baselinePath, "utf8")) as { msPerFrame: Record<string, number> }).msPerFrame;
  // New templates had no pre-change version: compare them with the old data-chart.
  const chartBase = base["1:data-chart"];
  let failed = 0;
  for (const [key, ms] of Object.entries(results)) {
    const ref = base[key] && !/ranking-race|gauge|process-flow|pictogram/.test(key) ? base[key]! : chartBase!;
    const ratio = ms / ref;
    const ok = ratio <= MAX_RATIO;
    if (!ok) failed++;
    console.log(`${ok ? "OK  " : "FAIL"} ${key.padEnd(22)} ${ms.toFixed(1)} ms vs ${ref.toFixed(1)} ms (${ratio.toFixed(2)}×)`);
  }
  console.log(failed ? `bench: ${failed} template(s) over ${MAX_RATIO}×` : `bench: all templates within ${MAX_RATIO}×`);
  return failed ? 1 : 0;
}

main().then(code => process.exit(code), e => { console.error(e); process.exit(1); });
