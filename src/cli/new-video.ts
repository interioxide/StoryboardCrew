import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { slugify, uniqueSlug } from "../video/slug.js";

export type NewVideoDeps = { root: string; today: string; log: (s: string) => void; err: (s: string) => void };

export function main(argv: string[], deps: NewVideoDeps): number {
  const topic = argv.join(" ").trim();
  const base = slugify(topic);
  if (!topic || !base) {
    deps.err('Usage: npm run new-video -- "<topic>"  (topic must contain letters or numbers)');
    return 1;
  }
  const videos = join(deps.root, "videos");
  const slug = uniqueSlug(base, s => existsSync(join(videos, s)));
  const dir = join(videos, slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "brief.md"), `# Brief\n\nTopic: ${topic}\nDate: ${deps.today}\n`);
  deps.log(slug);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const today = new Date().toLocaleDateString("en-CA");
  process.exit(main(process.argv.slice(2), { root: process.cwd(), today, log: console.log, err: console.error }));
}
