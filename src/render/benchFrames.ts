/** Times how long this machine takes to render frames of one fixture script. Used by the benchmark CLIs. Offline. */
import { readMachineSheet } from "../script/engineeringChecks.js";
import { readModelFile } from "../script/modelChecks.js";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadVideoChannel } from "../config/channels.js";
import { withStandInMetadata } from "../script/checks.js";
import { resolveAutoCameras } from "../script/autoCamera.js";
import type { VideoFinish } from "../../remotion/lib/finish.js";
import { DEFAULT_OVERLAYS, ScriptJsonSchema, type VideoLook } from "../script/scriptJson.js";
import { buildPlan } from "./plan.js";
import { tempBundle } from "./tempBundle.js";

/** A frame benchmark bundles Remotion once, then times any number of fixtures against that bundle. */
export async function createFrameBench(frames = 60): Promise<(fixtureDir: string, look?: VideoLook, finish?: VideoFinish, sceneId?: string) => Promise<number>> {
  const { ensureBrowser, renderFrames, selectComposition } = await import("@remotion/renderer");
  await ensureBrowser();
  // Every fixture uses it, so it goes when the process ends.
  const { serveUrl } = await tempBundle({ entryPoint: "remotion/index.ts" });

  /** Times the first scene, or the one named. */
  return async (fixtureDir, look, finish, sceneId): Promise<number> => {
    const raw = { ...JSON.parse(readFileSync(join(fixtureDir, "script.json"), "utf8")), ...(look ? { look } : {}), ...(finish ? { finish } : {}) };
    const b = loadVideoChannel(resolve(fixtureDir));
    const { script } = resolveAutoCameras(ScriptJsonSchema.parse(withStandInMetadata(raw) ?? raw), b.styleBible?.camera);
    const ch = b.channel;
    const audio = script.scenes.map(s => ({ id: s.id, audioSeconds: 4, words: [] }));
    const plan = buildPlan({ ...script, overlays: DEFAULT_OVERLAYS, ending: ch.ending }, ch.style, audio, null, {}, ch.channel.name, b.styleBible, { ...ch.outro, tagline: ch.channel.tagline }, { commentLabel: ch.cta.commentLabel }, ch.sourceCredit, { sheet: readMachineSheet(fixtureDir).sheet, models: readModelFile(fixtureDir).file, imperial: ch.units.imperial, notes: ch.engineeringNotes });
    const inputProps = plan as unknown as Record<string, unknown>;
    const composition = await selectComposition({ serveUrl, id: "Short", inputProps, chromiumOptions: { gl: "angle" } });
    const start = sceneId ? plan.scenes.find(s => s.id === sceneId)?.startFrame : 0;
    if (start === undefined) throw new Error(`${fixtureDir} has no scene "${sceneId}"`);
    const out = mkdtempSync(join(tmpdir(), "frame-bench-"));
    try {
      const t0 = performance.now();
      await renderFrames({
        composition, serveUrl, inputProps, outputDir: out, imageFormat: "jpeg", concurrency: 1, muted: true,
        chromiumOptions: { gl: "angle" }, frameRange: [start + 10, start + 10 + frames - 1], onStart: () => undefined, onFrameUpdate: () => undefined,
      });
      return (performance.now() - t0) / frames;
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  };
}
