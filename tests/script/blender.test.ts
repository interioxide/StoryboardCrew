import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { validateBlenderPath, validateBlenderScript } from "../../src/script/blender.js";
import { BlenderSpecSchema } from "../../src/script/scriptJson.js";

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
  });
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
  for (const s of ["npm run -s check-scenes -- videos/<slug>/script.json", "--sheet", ".claude/agents/scene-reviewer.md"]) expect(md).toContain(s);
  expect(readFileSync("AGENTS.md", "utf8")).toContain("npm run check-scenes");
});
