import { pathToFileURL } from "node:url";
import { ensureWhisper } from "../render/whisper.js";
import { ensureSfx } from "../render/sfx.js";
import { runCommand, type Run } from "../render/ffmpeg.js";
import { ToolUnavailableError } from "../render/errors.js";

export type SetupDeps = {
  log: (s: string) => void;
  err: (s: string) => void;
  whisper: (log: (s: string) => void) => Promise<void>;
  browser: () => Promise<void>;
  run: Run;
};

export async function main(_argv: string[], deps: SetupDeps): Promise<number> {
  try {
    deps.log("1/3 whisper.cpp + model");
    await deps.whisper(deps.log);
    deps.log("2/3 Remotion headless browser");
    try {
      await deps.browser();
    } catch (e) {
      throw new ToolUnavailableError(`Remotion browser download failed: ${(e as Error).message}`);
    }
    deps.log("3/3 sound effects");
    await ensureSfx(deps.run);
    deps.log("Render setup done.");
    return 0;
  } catch (e) {
    deps.err((e as Error).message);
    return e instanceof ToolUnavailableError ? 2 : 1;
  }
}

export const ensureRemotionBrowser = async () => {
  const { ensureBrowser } = await import("@remotion/renderer");
  await ensureBrowser();
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(2), {
    log: console.log, err: console.error, whisper: ensureWhisper, browser: ensureRemotionBrowser, run: runCommand,
  });
}
