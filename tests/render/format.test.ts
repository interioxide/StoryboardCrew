import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { frameFor, FORMAT } from "../../src/render/format.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";

const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));

test("frameFor resolves each format", () => {
  expect(frameFor("short-9x16")).toEqual({ width: 1080, height: 1920, fps: 30 });
  expect(frameFor("landscape-16x9")).toEqual({ width: 1920, height: 1080, fps: 30 });
  expect(FORMAT).toEqual(frameFor("short-9x16"));
});
test("format defaults to short-9x16 and rejects unknown values", () => {
  const { format: _f, ...noFormat } = raw();
  expect(ScriptJsonSchema.parse(noFormat).format).toBe("short-9x16");
  expect(() => ScriptJsonSchema.parse({ ...raw(), format: "square" })).toThrow();
});
