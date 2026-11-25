import { test, expect } from "vitest";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { main } from "../../src/cli/validate.js";

function copyFixture(approve: boolean) {
  const dir = join(mkdtempSync(join(tmpdir(), "val-")), "v");
  cpSync("tests/fixtures/video-ok", dir, { recursive: true });
  if (approve) {
    const p = join(dir, "script.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("Status: draft", "Status: approved"));
  }
  return dir;
}
const run = (path: string) => {
  const out: string[] = [], err: string[] = [];
  const code = main([path], { log: s => out.push(s), err: s => err.push(s) });
  return { code, out, err };
};

test("validates a draft script.md", () => {
  expect(run(join(copyFixture(false), "script.md"))).toMatchObject({ code: 0, out: ["OK"] });
});
test("validates script.json against approved script.md", () => {
  expect(run(join(copyFixture(true), "script.json"))).toMatchObject({ code: 0, out: ["OK"] });
});
test("script.json against a draft script.md fails with one error per line", () => {
  const r = run(join(copyFixture(false), "script.json"));
  expect(r.code).toBe(1);
  expect(r.out.some(l => /not approved/.test(l))).toBe(true);
});
test("missing research.md is reported, not thrown", () => {
  const dir = copyFixture(false);
  rmSync(join(dir, "research.md"));
  const r = run(join(dir, "script.md"));
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/research\.md/);
});
test("broken script.json is reported, not thrown", () => {
  const dir = copyFixture(true);
  writeFileSync(join(dir, "script.json"), "{ nope");
  const r = run(join(dir, "script.json"));
  expect(r.code).toBe(1);
  expect(r.err.join()).toMatch(/script\.json/);
});
test("wrong extension prints usage", () => {
  expect(run("notes.txt").code).toBe(1);
});
