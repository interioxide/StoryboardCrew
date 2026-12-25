import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { headingAnchor, main, withToc } from "../../src/cli/style-toc.js";

const DOC = `# Style Bible: Topic

## Locations
### 1. Tondo Shop / Talyer (Hook, \`b1\`)
\`\`\`md
## Not a heading
\`\`\`
## Characters
### Eduardo "Danding" Cojuangco Jr.
### Look
### Look
#### Too deep
`;

test("anchors match GitHub's for dashes, quotes, slashes, backticks and accents", () => {
  expect(headingAnchor("1. Ramon Ang — Young (1970s & 1980s)")).toBe("1-ramon-ang--young-1970s--1980s");
  expect(headingAnchor("2. Malacañang Room (`b1`)")).toBe("2-malacañang-room-b1");
});

test("lists ## and ### sections under the title and keeps the rest unchanged", () => {
  const out = withToc(DOC);
  expect(out).toContain(`## Table of Contents

- [Locations](#locations)
  - [1. Tondo Shop / Talyer (Hook, \`b1\`)](#1-tondo-shop--talyer-hook-b1)
- [Characters](#characters)
  - [Eduardo "Danding" Cojuangco Jr.](#eduardo-danding-cojuangco-jr)
  - [Look](#look)
  - [Look](#look-1)
<!-- /toc -->

## Locations`);
  expect(out.startsWith("# Style Bible: Topic\n\n<!-- toc")).toBe(true);
  expect(out.endsWith(DOC.slice(DOC.indexOf("## Locations")))).toBe(true);
});

test("running again changes nothing, and a renamed section is refreshed", () => {
  const once = withToc(DOC);
  expect(withToc(once)).toBe(once);
  const renamed = withToc(once.replace("\n## Characters", "\n## Cast"));
  expect(renamed).toContain("- [Cast](#cast)");
  expect(renamed).not.toContain("#characters");
  expect(renamed.match(/## Table of Contents/g)).toHaveLength(1);
});

test("CLI writes the file and reports a missing one", () => {
  const dir = mkdtempSync(join(tmpdir(), "style-toc-"));
  const deps = { log: () => {}, err: () => {} };
  expect(main([dir], deps)).toBe(3);
  writeFileSync(join(dir, "style-bible.md"), DOC);
  expect(main([dir], deps)).toBe(0);
  expect(readFileSync(join(dir, "style-bible.md"), "utf8")).toBe(withToc(DOC));
});
