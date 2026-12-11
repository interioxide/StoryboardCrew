import { expect, test } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { formatScriptJson, SCRIPT_LINE_WIDTH } from "../../src/script/formatScript.js";
import { main } from "../../src/cli/format-script.js";

const sample = {
  version: 1,
  topic: "Sayaw “ñ” \"quoted\" \n newline",
  empty: [],
  nothing: null,
  scenes: Array.from({ length: 4 }, (_, i) => ({
    id: `s${i}`,
    characters: [{ id: "a", appearance: { headwear: { style: "cap", color: "#AABBCC" }, upperClothing: { style: "robe", color: "#112233" } } }],
    scene3d: { setPieces: Array.from({ length: 5 }, (_, k) => ({ name: `piece ${k}`, pos: [k, 0, -1.5], parts: [{ shape: "box", size: [1, 2, 3] }] })) },
  })),
};

test("keeps the content exactly and is stable", () => {
  const out = formatScriptJson(sample);
  expect(JSON.parse(out)).toEqual(sample);
  expect(formatScriptJson(JSON.parse(out))).toBe(out);
});

test("is much smaller than two-space JSON but still split into short lines", () => {
  const out = formatScriptJson(sample);
  expect(out.length).toBeLessThan(JSON.stringify(sample, null, 2).length * 0.6);
  expect(Math.max(...out.split("\n").map(l => l.length))).toBeLessThanOrEqual(SCRIPT_LINE_WIDTH);
  expect(out.split("\n").length).toBeGreaterThan(10);
});

test("the command rewrites a file, and leaves broken JSON alone", () => {
  const dir = mkdtempSync(join(tmpdir(), "format-script-"));
  const good = join(dir, "script.json");
  const bad = join(dir, "bad.json");
  writeFileSync(good, JSON.stringify(sample, null, 2));
  writeFileSync(bad, "{ nope");
  const deps = { log: () => {}, err: () => {} };
  expect(main([good], deps)).toBe(0);
  expect(readFileSync(good, "utf8")).toBe(formatScriptJson(sample));
  expect(main([bad], deps)).toBe(1);
  expect(readFileSync(bad, "utf8")).toBe("{ nope");
  expect(main([], deps)).toBe(1);
});
