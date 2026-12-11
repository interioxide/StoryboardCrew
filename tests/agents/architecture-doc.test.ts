import { expect, test } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const doc = readFileSync("docs/ARCHITECTURE.md", "utf8");

test("every file and folder named in docs/ARCHITECTURE.md exists", () => {
  const paths = [...doc.matchAll(/`((?:src|remotion|config|tests|\.claude|\.agents)\/[\w./-]*)`/g)].map(m => m[1]!);
  expect(paths.length).toBeGreaterThan(30);
  for (const p of paths) expect(existsSync(p), p).toBe(true);
});

test("every schema it points to is still in scriptJson.ts", () => {
  const schema = readFileSync("src/script/scriptJson.ts", "utf8");
  const names = [...doc.matchAll(/`([A-Za-z0-9]+Schema|[A-Z0-9]+(?:_[A-Z0-9]+)+)`/g)].map(m => m[1]!)
    .filter(n => /Schema$/.test(n) || /_(KINDS|SHAPES|SPECIES|BEHAVIORS)$/.test(n));
  expect(names.length).toBeGreaterThan(10);
  for (const n of names) expect(schema, n).toContain(`const ${n} `);
});
