import { test, expect, beforeEach } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main, type CheckScenesDeps } from "../../src/cli/check-scenes.js";
import type { Run } from "../../src/render/ffmpeg.js";

let dir: string;

function fixture(mut?: (j: any) => void): string {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  if (mut) {
    const j = JSON.parse(readFileSync(p, "utf8"));
    mut(j);
    writeFileSync(p, JSON.stringify(j, null, 2));
  }
  return p;
}

function deps(run: Run, renderStills?: CheckScenesDeps["renderStills"]) {
  const out: string[] = [], errs: string[] = [];
  const d: CheckScenesDeps = { run, log: s => out.push(s), err: s => errs.push(s), renderStills };
  return { d, out, errs };
}
const ok: Run = async () => ({ code: 0, stderr: "" });

beforeEach(() => { dir = ""; });

test("audits Three.js/GeoMap scenes and prints OK", async () => {
  const p = fixture();
  const t = deps(ok);
  expect(await main([p], t.d)).toBe(0);
  expect(t.out.at(-1)).toBe("OK");
});

test("fails with exit 1 if a non-outro scene lacks scene3d and geoMap", async () => {
  const p = fixture(j => { delete j.scenes[0].scene3d; });
  const t = deps(ok);
  expect(await main([p], t.d)).toBe(1);
  expect(t.out).toContain("scene s1: missing scene3d or geoMap");
});

test("bad input exits 3", async () => {
  expect(await main(["nope/script.json"], deps(ok).d)).toBe(3);
  expect(await main([], deps(ok).d)).toBe(3);
});

test("--sheet renders stills and tiles them into render/review/sheet.png (9:16 and 16:9)", async () => {
  const p916 = fixture();
  const calls916: [string, string[]][] = [];
  const t916 = deps(
    async (c, a) => { calls916.push([c, a]); return { code: 0, stderr: "" }; },
    async (script, _d, stillsDir) => script.scenes.map(s => join(stillsDir, `${s.id}_mid.png`)),
  );
  expect(await main([p916, "--sheet"], t916.d)).toBe(0);
  const ff916 = calls916.find(([c]) => c === "ffmpeg")?.[1] ?? [];
  expect(ff916.join(" ")).toContain("0_0|270_0|540_0|810_0|0_480");
  expect(readFileSync(join(dir, "render/review/index.md"), "utf8")).toMatch(/Tile 1: s1/);

  const p169 = fixture(j => { j.format = "landscape-16x9"; j.targetDurationSeconds = 60; });
  const calls169: [string, string[]][] = [];
  const t169 = deps(
    async (c, a) => { calls169.push([c, a]); return { code: 0, stderr: "" }; },
    async (script, _d, stillsDir) => script.scenes.map(s => join(stillsDir, `${s.id}_mid.png`)),
  );
  expect(await main([p169, "--sheet"], t169.d)).toBe(0);
  const ff169 = calls169.find(([c]) => c === "ffmpeg")?.[1] ?? [];
  expect(ff169.join(" ")).toContain("0_0|480_0|960_0|1440_0|0_270");
});

test("stillFrames picks startFrame + floor(duration × fraction) per fraction", async () => {
  const { stillFrames } = await import("../../src/cli/check-scenes.js");
  expect(stillFrames({ startFrame: 100, durationFrames: 90 }, [0.15, 0.85])).toEqual([100 + 13, 100 + 76]);
  expect(stillFrames({ startFrame: 0, durationFrames: 90 }, [0.5])).toEqual([45]);
});

test("--frames and --out render several stills per scene into another folder", async () => {
  const p = fixture();
  const out = mkdtempSync(join(tmpdir(), "check-scenes-out-"));
  let gotFractions: number[] = [];
  let gotStillsDir = "";
  const calls: [string, string[]][] = [];
  const t = deps(
    async (c, a) => { calls.push([c, a]); return { code: 0, stderr: "" }; },
    async (script, _d, stillsDir, fractions) => {
      gotFractions = fractions;
      gotStillsDir = stillsDir;
      return script.scenes.flatMap(s => fractions.map(f => join(stillsDir, `${s.id}_${Math.round(f * 100)}.png`)));
    },
  );
  expect(await main([p, "--sheet", "--frames", "0.15,0.85", "--out", out], t.d)).toBe(0);
  expect(gotFractions).toEqual([0.15, 0.85]);
  expect(gotStillsDir.startsWith(out)).toBe(true);
  const ff = calls.find(([c]) => c === "ffmpeg")?.[1] ?? [];
  const n = JSON.parse(readFileSync(p, "utf8")).scenes.length * 2;
  expect(ff.join(" ")).toContain(`xstack=inputs=${n}`);
  expect(ff.at(-1)).toBe(join(out, "sheet.png"));
  expect(readFileSync(join(out, "index.md"), "utf8")).toMatch(/s1 @ 15%/);
});

test("accepts a living world, and rejects one that cannot happen", async () => {
  expect(await main(["tests/fixtures/living-world/script.json"], deps(ok).d)).toBe(0);
  const d2 = mkdtempSync(join(tmpdir(), "check-scenes-"));
  cpSync("tests/fixtures/living-world", d2, { recursive: true });
  const p = join(d2, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.world.events[0].thing = "nothing";
  writeFileSync(p, JSON.stringify(j));
  const t = deps(ok);
  expect(await main([p], t.d)).toBe(1);
  expect(t.out.join("\n")).toMatch(/there is no "nothing"/);
});

test("--sheet of a living world shows its camera stops and failures, labelled", async () => {
  dir = mkdtempSync(join(tmpdir(), "check-world-"));
  cpSync("tests/fixtures/living-world", dir, { recursive: true });
  // Stills of an earlier version go; anything else in the folder stays.
  const old = join(dir, "render/review/stills");
  mkdirSync(old, { recursive: true });
  for (const f of ["01_s1_7.png", "notes.png"]) writeFileSync(join(old, f), "");
  let seen = 0;
  const t = deps(ok, async (_s, _d, stillsDir, _f, shots) => { seen = shots!.length; return shots!.map((_, i) => join(stillsDir, `${i}.png`)); });
  expect(await main([join(dir, "script.json"), "--sheet"], t.d)).toBe(0);
  const index = readFileSync(join(dir, "render/review/index.md"), "utf8");
  expect(readdirSync(old)).toEqual(["notes.png"]);
  expect(seen).toBeGreaterThan(15);
  expect(index.match(/^- Tile /gm)).toHaveLength(seen);
  expect(index).toMatch(/s2 at \d+\.\d s, on ".+": .*collapse log/);
});
