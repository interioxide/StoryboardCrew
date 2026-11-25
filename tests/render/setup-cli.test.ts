import { test, expect } from "vitest";
import { join } from "node:path";
import { main } from "../../src/cli/setup-render.js";
import { ToolUnavailableError } from "../../src/render/errors.js";
import { recordingRun } from "./helpers.js";

const deps = (over: object = {}) => {
  const out: string[] = [];
  return { out, d: { log: (s: string) => out.push(s), err: (s: string) => out.push(s), whisper: async () => {}, browser: async () => {}, run: recordingRun(), ...over } };
};
test("whisper failure is exit 2", async () => {
  const { d, out } = deps({ whisper: async () => { throw new ToolUnavailableError("whisper.cpp setup failed: no make"); } });
  expect(await main([], d)).toBe(2);
  expect(out.join("\n")).toMatch(/no make/);
});
test("browser failure is exit 2", async () => {
  const { d } = deps({ browser: async () => { throw new Error("offline"); } });
  expect(await main([], d)).toBe(2);
});
