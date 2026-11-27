import { test, expect } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadDotEnv } from "../../src/config/env.js";

test("loadDotEnv parses KEY=VALUE, strips quotes/comments, and does not overwrite existing env vars", () => {
  const dir = mkdtempSync(join(tmpdir(), "env-"));
  const file = join(dir, ".env");
  writeFileSync(
    file,
    [
      "# comment",
      "SC_TEST_PLAIN=hello # inline comment",
      'SC_TEST_QUOTED="quoted value"',
      "export SC_TEST_SINGLE='single value'",
      "SC_TEST_EXISTING=from_file",
    ].join("\n"),
  );
  process.env.SC_TEST_EXISTING = "from_shell";
  delete process.env.SC_TEST_PLAIN;
  delete process.env.SC_TEST_QUOTED;
  delete process.env.SC_TEST_SINGLE;

  try {
    const loaded = loadDotEnv(file);
    expect(process.env.SC_TEST_PLAIN).toBe("hello");
    expect(process.env.SC_TEST_QUOTED).toBe("quoted value");
    expect(process.env.SC_TEST_SINGLE).toBe("single value");
    expect(process.env.SC_TEST_EXISTING).toBe("from_shell");
    expect(loaded).toEqual({
      SC_TEST_PLAIN: "hello",
      SC_TEST_QUOTED: "quoted value",
      SC_TEST_SINGLE: "single value",
    });
  } finally {
    delete process.env.SC_TEST_PLAIN;
    delete process.env.SC_TEST_QUOTED;
    delete process.env.SC_TEST_SINGLE;
    delete process.env.SC_TEST_EXISTING;
  }
});

test("loadDotEnv returns empty object when file does not exist", () => {
  expect(loadDotEnv(join(tmpdir(), "definitely-missing-sc-env"))).toEqual({});
});
