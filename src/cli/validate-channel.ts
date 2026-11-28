import { pathToFileURL } from "node:url";
import { CHANNELS_DIR, defaultChannelId, listChannelIds, loadChannelBundle } from "../config/channels.js";

export type ValidateChannelDeps = { log: (s: string) => void; err: (s: string) => void; root?: string };

/** `npm run validate-channel [-- <id>]`: checks one channel (or all of them plus channels/index.json). */
export function main(argv: string[], deps: ValidateChannelDeps): number {
  const root = deps.root ?? CHANNELS_DIR;
  let ok = true;
  if (!argv[0]) {
    try {
      deps.log(`default: ${defaultChannelId(root)}`);
    } catch (e) {
      deps.err((e as Error).message);
      ok = false;
    }
  }
  for (const id of argv[0] ? [argv[0]] : listChannelIds(root)) {
    try {
      loadChannelBundle(id, root);
      deps.log(`OK ${id}`);
    } catch (e) {
      deps.err(`${id}: ${(e as Error).message}`);
      ok = false;
    }
  }
  return ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2), { log: console.log, err: console.error });
}
