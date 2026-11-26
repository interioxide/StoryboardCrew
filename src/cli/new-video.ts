import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { slugify, uniqueSlug } from "../video/slug.js";

export type NewVideoDeps = { root: string; today: string; log: (s: string) => void; err: (s: string) => void };

export function main(argv: string[], deps: NewVideoDeps): number {
  let mode: "2d" | "3d" = "2d";
  const topicArgs: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "--mode") {
      const val = argv[++i]?.toLowerCase();
      if (val !== "2d" && val !== "3d") {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d]  (--mode must be 2d or 3d)');
        return 1;
      }
      mode = val;
    } else if (a.startsWith("--mode=")) {
      const val = a.slice(7).toLowerCase();
      if (val !== "2d" && val !== "3d") {
        deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d]  (--mode must be 2d or 3d)');
        return 1;
      }
      mode = val;
    } else {
      topicArgs.push(a);
    }
  }
  const topic = topicArgs.join(" ").trim();
  const base = slugify(topic);
  if (!topic || !base) {
    deps.err('Usage: npm run new-video -- "<topic>" [--mode 2d|3d]  (topic must contain letters or numbers)');
    return 1;
  }
  const videos = join(deps.root, "videos");
  const slug = uniqueSlug(base, s => existsSync(join(videos, s)));
  const dir = join(videos, slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "brief.md"), `# Brief\n\nTopic: ${topic}\nMode: ${mode}\nDate: ${deps.today}\n`);
  deps.log(slug);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const today = new Date().toLocaleDateString("en-CA");
  process.exit(main(process.argv.slice(2), { root: process.cwd(), today, log: console.log, err: console.error }));
}
