import { test, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main as newVideoMain } from "../../src/cli/new-video.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { checkScriptJson } from "../../src/script/checks.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";

test("new-video writes Mode: 2d by default and Mode: 3d with --mode 3d", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-3d-"));
  try {
    const out: string[] = [], err: string[] = [];
    expect(newVideoMain(["Roman Empire"], { root, today: "2026-11-26", log: s => out.push(s), err: s => err.push(s) })).toBe(0);
    expect(readFileSync(join(root, "videos/wizzy-en/roman-empire/brief.md"), "utf8")).toContain("Mode: 2d");

    expect(newVideoMain(["--mode", "3d", "Roman Empire"], { root, today: "2026-11-26", log: s => out.push(s), err: s => err.push(s) })).toBe(0);
    expect(readFileSync(join(root, "videos/wizzy-en/roman-empire-2/brief.md"), "utf8")).toContain("Mode: 3d");

    expect(newVideoMain(["--mode", "4d", "Roman Empire"], { root, today: "2026-11-26", log: s => out.push(s), err: s => err.push(s) })).toBe(1);
    expect(err.join(" ")).toMatch(/--mode/i);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("ScriptJsonSchema defaults visualMode to 2d and parses valid scene3d blocks", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const parsed2d = ScriptJsonSchema.parse(base);
  expect(parsed2d.visualMode).toBe("2d");

  const extended = structuredClone(base);
  extended.visualMode = "3d";
  extended.scenes[0].scene3d = {
    environment: "historic-town",
    lighting: "golden",
    camera: "orbit-left",
    props: [{ type: "building", x: -3, z: -2, scale: 1.5, color: "#D97706" }],
  };
  expect(ScriptJsonSchema.safeParse(extended).success).toBe(true);
});

test("checkScriptJson requires scene3d on hook and body scenes when visualMode is 3d", () => {
  const dir = "tests/fixtures/video-ok";
  const channel = loadChannel("channels/wizzy-en/channel.json");
  const templates = loadTemplates();
  const researchMd = readFileSync(`${dir}/research.md`, "utf8");
  const scriptMd = { ...parseScriptMd(readFileSync(`${dir}/script.md`, "utf8")), status: "approved" as const };
  const j = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  j.visualMode = "3d";

  const errs = checkScriptJson(j, { channel, templates, scriptMd, researchMd });
  expect(errs).toContainEqual(expect.stringMatching(/^scene s1: 3d mode requires scene3d/));
  expect(errs).toContainEqual(expect.stringMatching(/^scene s2: 3d mode requires scene3d/));
  expect(errs.some(e => e.includes("scene s5"))).toBe(false); // outro does not require scene3d
});

test("3d videos that use Blender must use it for every scene, outro included (no style mix)", () => {
  const dir = "tests/fixtures/video-ok";
  const scriptMd = { ...parseScriptMd(readFileSync(`${dir}/script.md`, "utf8")), status: "approved" as const };
  const ctx = { channel: loadChannel("channels/wizzy-en/channel.json"), templates: loadTemplates(), scriptMd, researchMd: readFileSync(`${dir}/research.md`, "utf8") };
  const j = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  j.visualMode = "3d";
  const fallback = { environment: "office", lighting: "day", camera: "dolly-in", props: [] };
  for (const s of j.scenes) s.scene3d = fallback;
  j.scenes[0].blender = { file: "scenes/s1.py" };
  const errs = checkScriptJson(j, ctx);
  expect(errs).toContainEqual(expect.stringMatching(/^scene s2: mix of Blender and non-Blender scenes/));
  expect(errs).toContainEqual(expect.stringMatching(/^scene s5: mix of Blender and non-Blender scenes/)); // outro too
  expect(errs.some(e => /^scene s1: mix/.test(e))).toBe(false);
  // all-Blender is fine; all-fallback is fine
  for (const s of j.scenes) s.blender = { file: `scenes/${s.id}.py` };
  expect(checkScriptJson(j, ctx).some(e => /mix of Blender/.test(e))).toBe(false);
  for (const s of j.scenes) delete s.blender;
  expect(checkScriptJson(j, ctx).some(e => /mix of Blender/.test(e))).toBe(false);
});
