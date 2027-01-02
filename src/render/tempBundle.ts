import { rmSync } from "node:fs";
import type { BundleOptions } from "@remotion/bundler";

/** Folders this run made and has not yet removed. */
const made = new Set<string>();
let watching = false;

const remove = (dir: string) => {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    made.delete(dir);
  } catch { /* A temp folder that will not go must not fail a finished render; the exit handler tries once more. */ }
};
const removeAll = () => [...made].forEach(remove);

/** Also clears up after a crash, an early exit or Ctrl-C. */
function watch(): void {
  if (watching) return;
  watching = true;
  process.once("exit", removeAll);
  for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]] as const) {
    process.once(signal, () => { removeAll(); process.exit(code); });
  }
}

/**
 * Bundles the Remotion project for one run. Remotion never deletes the folder it writes (about 80 MB): `remove` does,
 * and anything left when the process ends goes then.
 */
export async function tempBundle(options: Pick<BundleOptions, "entryPoint"> & Partial<Pick<BundleOptions, "publicDir">>): Promise<{ serveUrl: string; remove: () => void }> {
  const { bundle } = await import("@remotion/bundler");
  watch();
  const serveUrl = await bundle({ ...options, onDirectoryCreated: dir => { made.add(dir); } });
  return { serveUrl, remove: () => remove(serveUrl) };
}
