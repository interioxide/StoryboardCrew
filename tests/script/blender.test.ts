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
