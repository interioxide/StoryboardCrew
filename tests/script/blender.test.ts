import { test, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { validateBlenderModule, validateBlenderPath, validateBlenderScript } from "../../src/script/blender.js";
import { blenderArgs, resolveBlenderBin } from "../../src/render/blender.js";
import { frameFor } from "../../src/render/format.js";
import { toModelId } from "../../src/cli/catalog-models.js";
import { BlenderSpecSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";

test("validateBlenderPath allows scenes/*.py and rejects traversal/external paths", () => {
  expect(validateBlenderPath("scenes/s1.py")).toBeNull();
  expect(validateBlenderPath("scenes/hook_01.py")).toBeNull();
  expect(validateBlenderPath("../evil.py")).toMatch(/invalid/);
  expect(validateBlenderPath("/abs/s1.py")).toMatch(/invalid/);
  expect(validateBlenderPath("assets/s1.py")).toMatch(/scenes\//);
  expect(validateBlenderPath("scenes/s1.txt")).toMatch(/\.py/);
});

test("validateBlenderScript accepts clean studio scripts and blocks unsafe primitives", () => {
  const good = `
import studio
args = studio.parse_args()
studio.reset_scene(frames=args.frames, fps=args.fps)
studio.story("a beat", shows=["Hero"])
studio.render_scene(args.out, args.still)
`;
  expect(validateBlenderScript(good)).toEqual([]);
  expect(validateBlenderScript("")).toEqual(["Blender scene script is empty"]);
  expect(validateBlenderScript("import subprocess\nstudio.render_scene(a)")).toContain(
    "subprocess is not allowed in Blender scene scripts",
  );
  expect(validateBlenderScript("import requests\nstudio.render_scene(a)")).toContain(
    "network modules are not allowed in Blender scene scripts",
  );
  expect(validateBlenderScript("import studio\nx = 1")).toContain(
    "Blender scene script must call studio.render_scene(...) or bpy.ops.render.render(...)",
  );
});

test("BlenderSpecSchema applies defaults", () => {
  expect(BlenderSpecSchema.parse({ file: "scenes/s1.py" })).toEqual({
    file: "scenes/s1.py",
    engine: "eevee",
    samples: 24,
    resolution: "720p",
  });
});

test("validateBlenderModule allows world.py without render_scene and blocks unsafe modules", () => {
  expect(validateBlenderModule("import studio\ndef build():\n    studio.setup_world('test-grid')\n")).toEqual([]);
  expect(validateBlenderModule("import subprocess\n")).toContain("subprocess is not allowed in Blender scene scripts");
});

test("blenderArgs prepends scene directory for world.py imports and passes resolution", () => {
  const args = blenderArgs({
    scriptPath: "videos/demo/scenes/s1.py",
    frames: 60,
    fps: 30,
    engine: "eevee",
    samples: 12,
    resolution: "1080p",
    out: "out.mp4",
    width: 1080, height: 1920,
  });
  const exprIdx = args.indexOf("--python-expr");
  expect(args[exprIdx + 1]).toContain("videos/demo/scenes");
  expect(args).toContain("--resolution");
  expect(args).toContain("1080p");
});

test("toModelId normalizes filenames and CharacterSpecSchema accepts action poses & costumes", () => {
  expect(toModelId("CesiumMan_v2.glb")).toBe("cesiumman-v2");
  const parsed = CharacterSpecSchema.parse({ role: "citizen", action: "pulling", costume: "toga" });
  expect(parsed.action).toBe("pulling");
  expect(parsed.costume).toBe("toga");
});

test("blender-artist agent prompt documents contract and has no Bash tool", () => {
  const md = readFileSync(".claude/agents/blender-artist.md", "utf8");
  expect(md).toContain("name: blender-artist");
  expect(md).toContain("tools: Read, Write");
  expect(md).toContain("assets/blender/studio.py");
  expect(md).toContain("studio.render_scene");
  expect(md).not.toContain("Bash");
});

test("validateBlenderScript requires studio.story(...) so the audit knows what the scene shows", () => {
  const noStory = "import studio\nargs = studio.parse_args()\nstudio.render_scene(args.out, args.still)\n";
  expect(validateBlenderScript(noStory)).toContain(
    "Blender scene script must call studio.story(beat, shows=[...]) naming what the scene shows",
  );
  expect(validateBlenderScript(noStory.replace("studio.render_scene", 'studio.story("x", shows=["A"])\nstudio.render_scene'))).toEqual([]);
});

test("blender-artist prompt teaches the safe helpers, story(), the audit and one look per video", () => {
  const md = readFileSync(".claude/agents/blender-artist.md", "utf8");
  for (const s of ["studio.story(", "place_on(", "stand_on=", "studio.hold(", "add_tub(", "add_dolium(", "add_fountain(", "studio.tag(", "AUDIT FAILED", "npm run check-scenes"]) expect(md).toContain(s);
  expect(md).toMatch(/delete .*scene3d/i);
  expect(md).toMatch(/every scene.*including.*outro/i);
  expect(md).toMatch(/filler/i);
  expect(md).toMatch(/## The outro scene/);
  expect(md).toContain('pose="waving"');
});

test("scene-reviewer agent reviews the sheet with Read/Write only", () => {
  const md = readFileSync(".claude/agents/scene-reviewer.md", "utf8");
  expect(md).toContain("name: scene-reviewer");
  expect(md).toContain("tools: Read, Write");
  for (const s of ["render/review/sheet.png", "render/review/index.md", "render/review/review.md", "PASS", "FIX"]) expect(md).toContain(s);
  expect(md).not.toContain("Bash");
});

test("coordinator runs check-scenes, the review sheet and the scene-reviewer in 3D mode", () => {
  const md = readFileSync(".agents/skills/make-video/SKILL.md", "utf8");
  for (const s of ["npm run -s check-scenes -- videos/<channel>/<slug>/script.json", "--sheet", ".claude/agents/scene-reviewer.md"]) expect(md).toContain(s);
  expect(readFileSync("AGENTS.md", "utf8")).toContain("npm run check-scenes");
});

const argsFor = (format: "short-9x16" | "landscape-16x9") => {
  const { width, height, fps } = frameFor(format);
  return blenderArgs({ scriptPath: "videos/demo/scenes/s1.py", frames: 60, fps, engine: "eevee", samples: 8, out: "o.mp4", width, height });
};
const after = (a: string[], flag: string) => a[a.indexOf(flag) + 1];

test("blenderArgs passes the frame size: 16:9 is 1920x1080, 9:16 is 1080x1920", () => {
  const wide = argsFor("landscape-16x9");
  expect(after(wide, "--width")).toBe("1920");
  expect(after(wide, "--height")).toBe("1080");
  const tall = argsFor("short-9x16");
  expect(after(tall, "--width")).toBe("1080");
  expect(after(tall, "--height")).toBe("1920");
  // the frame flags come after the "--" that hands them to the scene script
  expect(wide.indexOf("--width")).toBeGreaterThan(wide.indexOf("--"));
});

// Real Blender smoke (skipped when Blender is not installed).
const bin = resolveBlenderBin();
const hasBlender = (() => {
  try { execFileSync(bin, ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
})();
const bt = hasBlender ? test : test.skip;

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function reviewStills(tag: string, frame: string[]): string {
  const dir = resolve(`.cache/test-blender/frame-${tag}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  execFileSync(bin, [
    "--background", "--factory-startup", "--python-exit-code", "1",
    "--python-expr", `import sys; sys.path.insert(0, ${JSON.stringify(resolve("assets/blender"))})`,
    "--python", resolve("tests/fixtures/blender/frame_scene.py"), "--",
    "--frames", "6", "--samples", "4", "--out", `${dir}/frame.mp4`, "--review-dir", dir, ...frame,
  ], { encoding: "utf8", stdio: "pipe", maxBuffer: 50 * 1024 * 1024 });
  return dir;
}

bt("a 16:9 review still of the fixture scene is 480x270", () => {
  const dir = reviewStills("wide", ["--width", "1920", "--height", "1080"]);
  for (const i of [0, 1, 2]) {
    expect(existsSync(`${dir}/frame_${i}.png`)).toBe(true);
    expect(pngSize(`${dir}/frame_${i}.png`)).toEqual([480, 270]);
  }
}, 300000);

bt("without --width/--height the review still stays 270x480 (9:16 unchanged)", () => {
  const dir = reviewStills("tall", []);
  expect(pngSize(`${dir}/frame_0.png`)).toEqual([270, 480]);
}, 300000);

bt("a 16:9 render writes a 1920x1080 thumbnail still and a 1280x720 draft MP4", () => {
  const dir = resolve(".cache/test-blender/frame-wide-render");
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  execFileSync(bin, [
    "--background", "--factory-startup", "--python-exit-code", "1",
    "--python-expr", `import sys; sys.path.insert(0, ${JSON.stringify(resolve("assets/blender"))})`,
    "--python", resolve("tests/fixtures/blender/frame_scene.py"), "--",
    "--frames", "4", "--samples", "2", "--out", `${dir}/frame.mp4`, "--still", `${dir}/frame.png`,
    "--width", "1920", "--height", "1080",
  ], { encoding: "utf8", stdio: "pipe", maxBuffer: 50 * 1024 * 1024 });
  expect(pngSize(`${dir}/frame.png`)).toEqual([1920, 1080]);
  const probe = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", `${dir}/frame.mp4`], { encoding: "utf8" });
  expect(probe.trim()).toBe("1280,720");
}, 300000);
