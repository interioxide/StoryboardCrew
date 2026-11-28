import { test, expect } from "vitest";
import { createKokoroSynthesizer } from "../../src/tts/synthesize.js";
import { measureText } from "../../src/tts/measure.js";
import { loadChannel } from "../../src/config/channel.js";

test.skipIf(!process.env.KOKORO_E2E)("real kokoro measures a short hook", async () => {
  const synth = createKokoroSynthesizer(loadChannel("channels/wizzy-en/channel.json").voice);
  const s = await measureText("Why did the Titanic carry so few lifeboats?", synth);
  console.log(`measured: ${s}`);
  expect(s).toBeGreaterThan(1.0);
  expect(s).toBeLessThan(3.5);
}, 600000);

import { spawnSync } from "node:child_process";

test.skipIf(!process.env.KOKORO_E2E)("real CLI exits cleanly with code 1 on a long hook", () => {
  const r = spawnSync("npx", ["tsx", "src/cli/measure-hook.ts", "Why did the great fire of London spread so fast across the whole old city?"], { encoding: "utf8" });
  expect(r.stderr).not.toMatch(/libc\+\+abi|mutex/);
  expect(r.status).toBe(1);
}, 600000);

test.skipIf(!process.env.KOKORO_E2E)("real CLI exits cleanly with code 0 on a short hook", () => {
  const r = spawnSync("npx", ["tsx", "src/cli/measure-hook.ts", "Why did London burn?"], { encoding: "utf8" });
  expect(r.stderr).not.toMatch(/libc\+\+abi|mutex/);
  expect(r.status).toBe(0);
}, 600000);
