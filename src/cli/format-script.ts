import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { formatScriptJson } from "../script/formatScript.js";

const USAGE = "Usage: npm run format-script -- videos/<channel>/<slug>/script.json [more script.json files]";

/** Rewrites script.json files in the compact layout. The content never changes. */
export function main(argv: string[], deps: { log: (s: string) => void; err: (s: string) => void }): number {
  if (argv.length === 0 || argv.some(p => !p.endsWith(".json"))) {
    deps.err(USAGE);
    return 1;
  }
  let ok = true;
  for (const path of argv) {
    try {
      const before = readFileSync(path, "utf8");
      const after = formatScriptJson(JSON.parse(before));
      if (after !== before) writeFileSync(path, after);
      deps.log(`${path}: ${before.length} -> ${after.length} characters`);
    } catch (e) {
      deps.err(`${path}: ${(e as Error).message}`);
      ok = false;
    }
  }
  return ok ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = main(process.argv.slice(2), { log: console.log, err: console.error });
}
