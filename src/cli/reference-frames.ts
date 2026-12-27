/**
 * npm run ref:frames -- --save | --check — renders one still per scene of the reference fixtures. `--save` keeps them
 * in .cache/reference-frames/; `--check` renders them again and fails when any decoded pixel differs. Offline.
 *
 * Use it to prove a renderer change leaves existing scenes unchanged: save before the change, check after.
 */
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { main as checkScenes } from "./check-scenes.js";
import { runCommand } from "../render/ffmpeg.js";

const FIXTURES = ["reference-scenes", "video-ok", "video-16x9", "bench-set-pieces", "engineering-proof-9x16", "engineering-proof-16x9", "bench-engineering"];
const SAVED = ".cache/reference-frames";

async function render(fixture: string, out: string): Promise<void> {
  const code = await checkScenes(
    [join("tests/fixtures", fixture, "script.json"), "--sheet", "--out", out],
    { run: runCommand, log: () => undefined, err: s => console.error(s) },
  );
  if (code !== 0) throw new Error(`ref-frames: rendering ${fixture} failed (exit ${code})`);
}

async function pixels(png: string): Promise<string> {
  const res = await runCommand("ffmpeg", ["-v", "error", "-i", png, "-pix_fmt", "rgba", "-f", "md5", "-"]);
  if (res.code !== 0) throw new Error(`ref-frames: cannot read ${png}: ${res.stderr.slice(-200)}`);
  return (res.stdout ?? "").trim();
}

async function main(argv: string[]): Promise<number> {
  const save = argv.includes("--save");
  if (save === argv.includes("--check")) {
    console.error("Usage: npm run ref:frames -- --save | --check");
    return 3;
  }
  let changed = 0;
  for (const fixture of FIXTURES) {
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
