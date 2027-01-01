/**
 * npm run build-people [-- --from <folder>] — prepares the free human model that 3D people are made from, and saves it as
 * assets/models/people/people.bin. Only needed when the model itself changes: the file is kept in the repo.
 *
 * It reads the CC0 files listed in config/people-model.json, downloading any that are not in .cache/people-source/ yet, and
 * stops at a file that is not listed, has changed or is not CC0. `--lock` writes the list again for a new commit.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { assertCc0, checkSource, pack, sourceFiles, type SourceList } from "../people/buildModel.js";
import { PEOPLE_MODEL } from "../people/model.js";

const LIST = "config/people-model.json", CACHE = ".cache/people-source";

async function main(argv: string[]): Promise<number> {
  const list = JSON.parse(readFileSync(LIST, "utf8")) as SourceList;
  const own = argv.includes("--from") ? argv[argv.indexOf("--from") + 1] : undefined;
  if (argv.includes("--from") && !own) { console.error("Usage: npm run build-people [-- --from <folder>] [--lock]"); return 3; }
  const dir = own ?? join(CACHE, list.commit);
  if (!own) {
    const missing = sourceFiles().filter(f => !existsSync(join(dir, f)));
    if (missing.length) console.log(`build-people: downloading ${missing.length} files`);
    for (let i = 0; i < missing.length; i += 8) await Promise.all(missing.slice(i, i + 8).map(async f => {
      const res = await fetch(`${list.source}/${list.commit}/makehuman/data/${f}`);
      if (!res.ok) throw new Error(`cannot download ${f} (${res.status})`);
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      writeFileSync(join(dir, f), Buffer.from(await res.arrayBuffer()));
    }));
  }
  const read = (p: string) => readFileSync(join(dir, p));
  if (argv.includes("--lock")) {
    list.files = Object.fromEntries(sourceFiles().map(f => { const d = read(f); assertCc0(f, d); return [f, createHash("sha256").update(d).digest("hex")]; }));
    writeFileSync(LIST, `${JSON.stringify(list, null, 1)}\n`);
  }
  const out = pack(checkSource(list, read), list);
  mkdirSync(dirname(PEOPLE_MODEL), { recursive: true });
  writeFileSync(PEOPLE_MODEL, out);
  console.log(`build-people: ${PEOPLE_MODEL}, ${(out.length / 1e6).toFixed(1)} MB`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  main(process.argv.slice(2)).then(c => process.exit(c), e => { console.error(`build-people: ${(e as Error).message}`); process.exit(1); });
