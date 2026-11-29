import { test, expect, beforeEach } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main, type CheckScenesDeps } from "../../src/cli/check-scenes.js";
import { renderBlenderScenes } from "../../src/render/blender.js";
import { RenderFailedError } from "../../src/render/errors.js";
import type { Run } from "../../src/render/ffmpeg.js";

let dir: string;
const PY = "import studio\nargs = studio.parse_args()\nstudio.reset_scene(frames=args.frames)\nstudio.render_scene(args.out, args.still)\n";

/** A copy of the fixture video where s1 and s2 have Blender scripts. */
function blenderFixture(): string {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  mkdirSync(join(dir, "scenes"), { recursive: true });
  for (const s of j.scenes.slice(0, 2)) {
    writeFileSync(join(dir, `scenes/${s.id}.py`), PY);
    s.blender = { file: `scenes/${s.id}.py`, engine: "eevee", samples: 8 };
  }
  writeFileSync(p, JSON.stringify(j, null, 2));
  return p;
}

function deps(run: Run) {
  const out: string[] = [], errs: string[] = [];
  const d: CheckScenesDeps = { run, log: s => out.push(s), err: s => errs.push(s), blenderBin: "blender-test" };
  return { d, out, errs };
}
const ok: Run = async () => ({ code: 0, stderr: "" });

beforeEach(() => { dir = ""; });

test("audits every Blender scene with --audit-only and prints OK", async () => {
  const p = blenderFixture();
  const calls: string[][] = [];
  const t = deps(async (_c, a) => { calls.push(a); return { code: 0, stderr: "" }; });
  expect(await main([p], t.d)).toBe(0);
  expect(calls).toHaveLength(2);
  expect(calls[0]).toContain("--audit-only");
  expect(t.out.at(-1)).toBe("OK");
});

test("audit failures are listed per scene and exit 1", async () => {
  const p = blenderFixture();
  const t = deps(async (_c, a) => a.join(" ").includes("s2.py")
    ? { code: 1, stderr: "noise\nAUDIT FAILED s2: Hero is floating 40 cm above the surface below\nAUDIT WARNING s2: 6 props not in story(shows)\n" }
    : { code: 0, stderr: "" });
  expect(await main([p], t.d)).toBe(1);
  expect(t.out).toContain("blender (scene s2): Hero is floating 40 cm above the surface below");
  expect(t.out).toContain("warning (scene s2): 6 props not in story(shows)");
});

test("missing Blender exits 2, bad input exits 3", async () => {
  const p = blenderFixture();
  const enoent: Run = async () => { throw Object.assign(new Error("spawn"), { code: "ENOENT" }); };
  expect(await main([p], deps(enoent).d)).toBe(2);
  expect(await main(["nope/script.json"], deps(ok).d)).toBe(3);
  expect(await main([], deps(ok).d)).toBe(3);
});

test("--sheet renders review stills and tiles them into render/review/sheet.png with an index", async () => {
  const p = blenderFixture();
  const calls: [string, string[]][] = [];
  const t = deps(async (c, a) => { calls.push([c, a]); return { code: 0, stderr: "" }; });
  expect(await main([p, "--sheet"], t.d)).toBe(0);
  const blender = calls.filter(([c]) => c === "blender-test").map(([, a]) => a);
  expect(blender.filter(a => a.includes("--review-dir"))).toHaveLength(2);
  const ff = calls.find(([c]) => c === "ffmpeg");
  expect(ff?.[1].at(-1)).toBe(join(dir, "render/review/sheet.png"));
  const index = readFileSync(join(dir, "render/review/index.md"), "utf8");
  expect(index).toMatch(/Row 1: s1/);
  expect(index).toMatch(/Row 2: s2/);
});

test("renderBlenderScenes reports audit failures as a readable RenderFailedError", async () => {
  const p = blenderFixture();
  const j = JSON.parse(readFileSync(p, "utf8"));
  const plan = { fps: 30, scenes: j.scenes.map((s: { id: string }) => ({ id: s.id, durationFrames: 60 })) } as never;
  const run: Run = async () => ({ code: 1, stderr: "Blender 5\nAUDIT FAILED s1: Coin is floating 30 cm in the air\n" });
  const err = await renderBlenderScenes(j.scenes, plan, { videoDir: dir, publicDir: join(dir, "pub"), run, force: true, log: () => {} })
    .catch(e => e);
  expect(err).toBeInstanceOf(RenderFailedError);
  expect(err.message).toMatch(/scene s1 failed its pre-render audit/);
  expect(err.message).toMatch(/- Coin is floating 30 cm in the air/);
  expect(existsSync(join(dir, "pub/blender/s1.mp4"))).toBe(false);
});

test("2D mode audits SVGs and builds render/review/sheet.png with --sheet", async () => {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-2d-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  mkdirSync(join(dir, "assets"), { recursive: true });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><rect width="100" height="100"/></g></svg>';
  for (const s of j.scenes.slice(0, 2)) {
    writeFileSync(join(dir, `assets/${s.id}.svg`), svg);
    s.illustration = { file: `assets/${s.id}.svg`, alt: "test", motion: "impact-zoom" };
  }
  writeFileSync(p, JSON.stringify(j, null, 2));

  const calls: [string, string[]][] = [];
  const t = deps(async (c, a) => { calls.push([c, a]); return { code: 0, stderr: "" }; });
  t.d.render2dStills = async (_s, _d, stillsDir) => [join(stillsDir, "s1_mid.png"), join(stillsDir, "s2_mid.png")];
  expect(await main([p, "--sheet"], t.d)).toBe(0);
  const ff = calls.find(([c]) => c === "ffmpeg");
  expect(ff?.[1].at(-1)).toBe(join(dir, "render/review/sheet.png"));
  expect(readFileSync(join(dir, "render/review/index.md"), "utf8")).toContain("Scene review sheet (2D)");
});

test("2D scenes can be checked before the publisher adds metadata (make-video runs check-scenes before step 6)", async () => {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-nometa-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  delete j.metadata;
  mkdirSync(join(dir, "assets"), { recursive: true });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><rect width="100" height="100"/></g></svg>';
  writeFileSync(join(dir, "assets/s1.svg"), svg);
  j.scenes[0].illustration = { file: "assets/s1.svg", alt: "test", motion: "impact-zoom" };
  writeFileSync(p, JSON.stringify(j, null, 2));
  let seen: { metadata?: unknown } | undefined;
  const t = deps(ok);
  t.d.render2dStills = async (s, _d, stillsDir) => { seen = s; return [join(stillsDir, "s1_mid.png")]; };
  expect(await main([p, "--sheet"], t.d)).toBe(0);
  expect(t.errs).toEqual([]);
  expect(seen?.metadata).toBeDefined();
  expect(JSON.parse(readFileSync(p, "utf8")).metadata).toBeUndefined();
});

test("2D check also runs the joint check on illustration.actors (a detached hand fails before step 7)", async () => {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-joints-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  mkdirSync(join(dir, "assets"), { recursive: true });
  const S = 'stroke="#1D1D1F" stroke-width="7"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><g id="layer-main"><rect width="1080" height="1920" fill="#123"/>
  <g id="char-1"><g id="char-1-body">
    <g id="char-1-arm-l" data-pivot="420 730"><path d="M430 720 L380 740 L340 900 L360 980 L390 975 L400 900 L440 790 Z" fill="#EEE" ${S}/><circle cx="250" cy="1060" r="30" fill="#C88" ${S}/></g>
    <g id="char-1-arm-r" data-pivot="660 730"><path d="M650 720 L700 740 L740 900 L720 980 L690 975 L680 900 L640 790 Z" fill="#EEE" ${S}/></g>
    <g id="char-1-torso"><path d="M420 700 L660 700 L680 1100 L400 1100 Z" fill="#EEE" ${S}/></g>
    <g id="char-1-head" data-pivot="540 700"><rect x="515" y="640" width="50" height="80" fill="#C88" ${S}/><circle cx="540" cy="560" r="90" fill="#C88" ${S}/></g>
  </g></g></g></svg>`;
  writeFileSync(join(dir, "assets/s1.svg"), svg);
  j.scenes[0].illustration = { file: "assets/s1.svg", alt: "test", motion: "impact-zoom", actors: [{ id: "char-1" }] };
  writeFileSync(p, JSON.stringify(j, null, 2));
  const t = deps(ok);
  expect(await main([p], t.d)).toBe(1);
  expect(t.out.join("\n")).toMatch(/illustration \(scene s1\): char-1-arm-l has 1 detached piece/);
});

function fixture2d(format: "short-9x16" | "landscape-16x9"): string {
  dir = mkdtempSync(join(tmpdir(), "check-scenes-2d-"));
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  const p = join(dir, "script.json");
  const j = JSON.parse(readFileSync(p, "utf8"));
  j.format = format;
  if (format === "landscape-16x9") j.targetDurationSeconds = 45;
  mkdirSync(join(dir, "assets"), { recursive: true });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#123"/></svg>';
  for (const s of j.scenes.slice(0, 3)) {
    writeFileSync(join(dir, `assets/${s.id}.svg`), svg);
    s.illustration = { file: `assets/${s.id}.svg`, alt: "test" };
  }
  writeFileSync(p, JSON.stringify(j, null, 2));
  return p;
}
async function sheetLayout(format: "short-9x16" | "landscape-16x9"): Promise<string | undefined> {
  const p = fixture2d(format);
  const calls: string[][] = [];
  const t = deps(async (_c, a) => { calls.push(a); return { code: 0, stderr: "" }; });
  t.d.render2dStills = async (_s, _d, stillsDir) => ["a", "b", "c"].map(n => join(stillsDir, `${n}.png`));
  const code = await main([p, "--sheet"], t.d);
  if (code !== 0) throw new Error(`exit ${code}: ${[...t.out, ...t.errs].join(" / ")}`);
  const fc = calls.find(a => a.includes("-filter_complex"));
  return fc?.[fc.indexOf("-filter_complex") + 1];
}
test("2D review sheet tiles 480x270 for 16:9 and 270x480 for 9:16", async () => {
  expect(await sheetLayout("landscape-16x9")).toContain("layout=0_0|480_0|960_0");
  expect(await sheetLayout("short-9x16")).toContain("layout=0_0|270_0|540_0");
});

test("Blender gets the frame size of the video format: 9:16 1080x1920, 16:9 1920x1080", async () => {
  const at = (a: string[], f: string) => a[a.indexOf(f) + 1];
  const p = blenderFixture();
  const calls: string[][] = [];
  const t = deps(async (_c, a) => { calls.push(a); return { code: 0, stderr: "" }; });
  expect(await main([p], t.d)).toBe(0);
  expect([at(calls[0]!, "--width"), at(calls[0]!, "--height")]).toEqual(["1080", "1920"]);

  const j = JSON.parse(readFileSync(p, "utf8"));
  j.format = "landscape-16x9";
  writeFileSync(p, JSON.stringify(j, null, 2));
  calls.length = 0;
  expect(await main([p], t.d)).toBe(0);
  expect([at(calls[0]!, "--width"), at(calls[0]!, "--height")]).toEqual(["1920", "1080"]);
});

test("renderBlenderScenes passes the plan's frame size to Blender", async () => {
  const p = blenderFixture();
  const j = JSON.parse(readFileSync(p, "utf8"));
  const plan = { fps: 30, width: 1920, height: 1080, scenes: j.scenes.map((s: { id: string }) => ({ id: s.id, durationFrames: 60 })) } as never;
  const seen: string[][] = [];
  const run: Run = async (_c, a) => { seen.push(a); return { code: 1, stderr: "boom" }; };
  await renderBlenderScenes(j.scenes, plan, { videoDir: dir, publicDir: join(dir, "pub"), run, force: true, log: () => {} }).catch(() => {});
  const a = seen[0]!;
  expect([a[a.indexOf("--width") + 1], a[a.indexOf("--height") + 1]]).toEqual(["1920", "1080"]);
});
