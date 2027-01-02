/**
 * npm run ref:frames -- --save | --check [fixture ...] — renders one still per scene of the reference fixtures. `--save` keeps them
 * in .cache/reference-frames/; `--check` renders them again and fails when any decoded pixel differs. Offline.
 *
 * Name fixtures to do only those; separate fixtures can run at the same time.
 * Use it to prove a renderer change leaves existing scenes unchanged: save before the change, check after.
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { main as checkScenes } from "./check-scenes.js";
import { runCommand } from "../render/ffmpeg.js";

const FIXTURES = ["reference-scenes", "video-ok", "video-16x9", "bench-set-pieces", "engineering-proof-9x16", "engineering-proof-16x9", "bench-engineering"];
/** Rendered in the realistic look with the standard finish, which later finishes must leave alone. */
const REALISTIC = ["realistic-look", "realistic-interiors", "realistic-effects", "realistic-rest", "geo-v-cutaway", "fireworks-view", "geo-r-river", "civil-gravity-dam", "living-world", "world-tsunami", "world-worker", "people-2d"];
const SAVED = ".cache/reference-frames";

async function render(fixture: string, out: string): Promise<void> {
  let dir = join("tests/fixtures", fixture), copy: string | undefined;
  if (REALISTIC.includes(fixture)) {
    copy = mkdtempSync(join(tmpdir(), "ref-look-"));
    cpSync(dir, copy, { recursive: true });
    dir = copy;
    const path = join(copy, "script.json");
    writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), look: "realistic" }));
  }
  try {
    const said: string[] = [];
    const code = await checkScenes(
      [join(dir, "script.json"), "--sheet", "--out", out],
      { run: runCommand, softwareGl: true, log: s => said.push(s), err: s => console.error(s) },
    );
    if (code !== 0) throw new Error(`ref-frames: rendering ${fixture} failed (exit ${code})\n${said.join("\n")}`);
  } finally {
    if (copy) rmSync(copy, { recursive: true, force: true });
  }
}

async function pixels(png: string): Promise<string> {
  const res = await runCommand("ffmpeg", ["-v", "error", "-i", png, "-pix_fmt", "rgba", "-f", "md5", "-"]);
  if (res.code !== 0) throw new Error(`ref-frames: cannot read ${png}: ${res.stderr.slice(-200)}`);
  return (res.stdout ?? "").trim();
}

async function main(argv: string[]): Promise<number> {
  const save = argv.includes("--save");
  if (save === argv.includes("--check")) {
    console.error("Usage: npm run ref:frames -- --save | --check [fixture ...]");
    return 3;
  }
  const all = [...FIXTURES, ...REALISTIC], named = argv.filter(a => !a.startsWith("--"));
  const unknown = named.filter(n => !all.includes(n));
  if (unknown.length) { console.error(`ref-frames: unknown fixture ${unknown.join(", ")} (use ${all.join(", ")})`); return 3; }
  let changed = 0;
  for (const fixture of named.length ? named : all) {
    const saved = resolve(SAVED, fixture);
    if (save) {
      rmSync(saved, { recursive: true, force: true });
      await render(fixture, saved);
      console.log(`ref-frames: saved ${fixture}`);
      continue;
    }
    if (!existsSync(saved)) { console.error(`ref-frames: nothing saved for ${fixture}; run --save first`); return 1; }
    const tmp = mkdtempSync(join(tmpdir(), "ref-frames-"));
    try {
      await render(fixture, tmp);
      for (const name of readdirSync(join(saved, "stills")).filter(n => n.endsWith(".png"))) {
        const same = (await pixels(join(saved, "stills", name))) === (await pixels(join(tmp, "stills", name)));
        console.log(`ref-frames: ${fixture}/${name} ${same ? "same" : "CHANGED"}`);
        if (!same) changed++;
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  return changed ? 1 : 0;
}

main(process.argv.slice(2)).then(code => process.exit(code), e => { console.error(e); process.exit(1); });
