/**
 * npm run bench:set-pieces — renders 60 frames of a scene full of set pieces and compares the time per frame with
 * the baseline measured on this machine before the drawing changes (fails over 1.25×). Offline.
 *
 *   npm run bench:set-pieces -- --write-baseline   write the baseline
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadVideoChannel } from "../config/channels.js";
import { withStandInMetadata } from "../script/checks.js";
import { resolveAutoCameras } from "../script/autoCamera.js";
import { DEFAULT_OVERLAYS, ScriptJsonSchema } from "../script/scriptJson.js";
import { buildPlan } from "../render/plan.js";
import { tempBundle } from "../render/tempBundle.js";

const MAX_RATIO = 1.25;
const FRAMES = 60;
const FIXTURE = "tests/fixtures/bench-set-pieces";
const BASELINE = "config/set-piece-bench-baseline.json";

async function main(): Promise<number> {
  const { ensureBrowser, renderFrames, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  const raw = JSON.parse(readFileSync(join(FIXTURE, "script.json"), "utf8"));
  const b = loadVideoChannel(resolve(FIXTURE));
  const { script } = resolveAutoCameras(ScriptJsonSchema.parse(withStandInMetadata(raw) ?? raw), b.styleBible?.camera);
  const ch = b.channel;
  const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 4, words: [] }));
  const plan = buildPlan({ ...script, overlays: DEFAULT_OVERLAYS, ending: ch.ending }, ch.style, audio, null, {}, ch.channel.name, b.styleBible, { ...ch.outro, tagline: ch.channel.tagline }, { commentLabel: ch.cta.commentLabel }, ch.sourceCredit);
  const inputProps = plan as unknown as Record<string, unknown>;
  const { serveUrl, remove } = await tempBundle({ entryPoint: "remotion/index.ts" });
  const composition = await selectComposition({ serveUrl, id: "Short", inputProps, chromiumOptions: { gl: "angle" } });
  const out = mkdtempSync(join(tmpdir(), "sp-bench-"));
  let ms: number;
  try {
    const t0 = performance.now();
    await renderFrames({
      composition, serveUrl, inputProps, outputDir: out, imageFormat: "jpeg", concurrency: 1, muted: true,
      chromiumOptions: { gl: "angle" }, frameRange: [10, 10 + FRAMES - 1], onStart: () => undefined, onFrameUpdate: () => undefined,
    });
    ms = (performance.now() - t0) / FRAMES;
  } finally {
    rmSync(out, { recursive: true, force: true });
    remove();
  }
  console.log(`bench: ${ms.toFixed(1)} ms/frame`);
  if (process.argv.includes("--write-baseline")) {
    writeFileSync(BASELINE, JSON.stringify({ $comment: "ms per frame before the set-piece drawing changes, this machine (npm run bench:set-pieces)", msPerFrame: ms }, null, 2) + "\n");
    return 0;
  }
  if (!existsSync(BASELINE)) {
    console.error(`bench: no baseline at ${BASELINE}; run with --write-baseline on the old code first`);
    return 1;
  }
  const ratio = ms / (JSON.parse(readFileSync(BASELINE, "utf8")) as { msPerFrame: number }).msPerFrame;
  console.log(`bench: ${ratio.toFixed(2)}× the baseline (limit ${MAX_RATIO}×)`);
  return ratio <= MAX_RATIO ? 0 : 1;
}

main().then(code => process.exit(code), e => { console.error(e); process.exit(1); });
