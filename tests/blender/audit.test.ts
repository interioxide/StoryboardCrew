import { test, expect, beforeAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolveBlenderBin } from "../../src/render/blender.js";

// Runs real Blender when it is installed (skipped otherwise).
const bin = resolveBlenderBin();
const hasBlender = (() => {
  try { execFileSync(bin, ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
})();

type Case = { errors: string[]; warnings: string[]; probe: Record<string, unknown> | null };
let cases: Record<string, Case> = {};

beforeAll(() => {
  if (!hasBlender) return;
  const out = execFileSync(bin, [
    "--background", "--factory-startup", "--python-exit-code", "1",
    "--python-expr", `import sys; sys.path.insert(0, ${JSON.stringify(resolve("assets/blender"))})`,
    "--python", resolve("tests/fixtures/blender/audit_cases.py"),
  ], { encoding: "utf8", maxBuffer: 50 * 1024 * 1024 });
  const line = out.split("\n").find(l => l.startsWith("AUDIT_CASES "));
  if (!line) throw new Error("no AUDIT_CASES line:\n" + out.slice(-2000));
  cases = JSON.parse(line.slice("AUDIT_CASES ".length));
}, 300000);

const t = hasBlender ? test : test.skip;
const errs = (n: string) => cases[n]!.errors.join("\n");

t("a well-built scene passes (held coin at nose, jug on table, steam may float)", () => {
  expect(cases.good!.errors).toEqual([]);
});
t("a prop hanging in mid-air fails", () => expect(errs("floating_prop")).toMatch(/Coin.*floating/));
t("a character sunk into the floor fails", () => expect(errs("sunk_character")).toMatch(/Hero.*sunk/));
t("a character standing on air fails", () => expect(errs("floating_character")).toMatch(/Hero.*floating/));
t("a character standing inside a solid block fails", () => expect(errs("inside_solid")).toMatch(/Hero.*inside.*Block/));
t("a character standing in an open tub passes", () => expect(cases.in_open_tub!.errors).toEqual([]));
t("a subject leaving the frame fails", () => expect(errs("off_frame")).toMatch(/Hero.*out of frame/));
t("a scene without studio.story() fails", () => expect(errs("no_story")).toMatch(/story\(/));
t("story() naming a missing object fails", () => expect(errs("unknown_show")).toMatch(/Ghost/));
t("filler props warn but don't fail", () => {
  expect(cases.filler!.errors).toEqual([]);
  expect(cases.filler!.warnings.join("\n")).toMatch(/not in story/);
});
t("a bowl whose base sits inside its stand counts as supported", () => expect(cases.embedded_bowl!.errors).toEqual([]));
t("a jar resting on a shelf (coplanar base) counts as supported", () => expect(cases.on_shelf!.errors).toEqual([]));
t("a jar sunk into a counter counts as supported", () => expect(cases.dolium_in_counter!.errors).toEqual([]));
t("standing in a tub's liquid is not 'sunk': the feet are on the tub floor", () => expect(cases.tub_with_liquid!.errors).toEqual([]));
t("a building named in story(shows) only needs to be partly in frame", () => expect(cases.building_in_shows!.errors).toEqual([]));
t("pose 'waving' raises the hand above the head for the outro, and passes the audit", () => {
  expect(cases.waving!.errors).toEqual([]);
  expect(cases.waving!.probe).toEqual({ hand_above_head: true });
});
test("fixture exists", () => expect(existsSync("tests/fixtures/blender/audit_cases.py")).toBe(true));

t("render_scene audits first: a broken scene exits 1 with AUDIT FAILED and writes the report", () => {
  const out = resolve(".cache/test-blender/bad.mp4");
  let code = 0, stderr = "";
  try {
    execFileSync(bin, [
      "--background", "--factory-startup", "--python-exit-code", "1",
      "--python-expr", `import sys; sys.path.insert(0, ${JSON.stringify(resolve("assets/blender"))})`,
      "--python", resolve("tests/fixtures/blender/bad_scene.py"), "--", "--frames", "10", "--out", out, "--audit-only",
    ], { encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    code = (e as { status: number }).status; stderr = String((e as { stderr: string }).stderr);
  }
  expect(code).toBe(1);
  expect(stderr).toMatch(/AUDIT FAILED bad: Hero is floating/);
  expect(JSON.parse(readFileSync(resolve(".cache/test-blender/bad.audit.json"), "utf8")).errors.length).toBeGreaterThan(0);
  expect(existsSync(out)).toBe(false);
});
