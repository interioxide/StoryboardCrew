import { RenderFailedError, ToolUnavailableError } from "./errors.js";
import { tempBundle } from "./tempBundle.js";
import type { RenderPlan } from "./types.js";

export type RenderOpts = {
  publicDir: string;
  outMp4: string;
  outPng: string;
  log: (s: string) => void;
  thumbnailOnly?: boolean;
  /** Optional output scale factor (e.g. 720 / 1080 for fast 720p draft renders). */
  scale?: number;
  /** Still composition for the thumbnail: the 1280×720 wide still for 16:9, else the vertical one. */
  thumbnailId?: "Thumbnail" | "ThumbnailWide";
};

/** Bundle the Remotion project and render the Short (MP4) and the Thumbnail (PNG) from the plan. */
export async function renderVideo(plan: RenderPlan, o: RenderOpts): Promise<void> {
  const { ensureBrowser, renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  try {
    await ensureBrowser();
  } catch (e) {
    throw new ToolUnavailableError(`Remotion browser unavailable: ${(e as Error).message} (run npm run setup-render)`);
  }
  let made: Awaited<ReturnType<typeof tempBundle>> | undefined;
  try {
    o.log("render: bundling…");
    made = await tempBundle({ entryPoint: "remotion/index.ts", publicDir: o.publicDir });
    const { serveUrl } = made;
    const inputProps = plan as unknown as Record<string, unknown>;
    const chromiumOptions = { gl: "angle" as const };
    if (!o.thumbnailOnly) {
      const short = await selectComposition({ serveUrl, id: "Short", inputProps, chromiumOptions });
      let lastTenth = -1;
      await renderMedia({
        composition: short, serveUrl, codec: "h264", outputLocation: o.outMp4, inputProps, chromiumOptions,
        ...(o.scale ? { scale: o.scale } : {}),
        onProgress: ({ progress }) => {
          const tenth = Math.floor(progress * 10);
          if (tenth > lastTenth) { lastTenth = tenth; o.log(`render: ${tenth * 10}%`); }
        },
      });
    }
    const thumb = await selectComposition({ serveUrl, id: o.thumbnailId ?? "Thumbnail", inputProps, chromiumOptions });
    await renderStill({ composition: thumb, serveUrl, output: o.outPng, inputProps, chromiumOptions });
  } catch (e) {
    throw new RenderFailedError(`Remotion render failed: ${(e as Error).message}`);
  } finally {
    made?.remove();
  }
}
