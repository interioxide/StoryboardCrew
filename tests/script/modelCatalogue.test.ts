import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATALOGUE_PATH, catalogueMarkdown } from "../../src/script/modelCatalogue.js";

describe("model catalogue", () => {
  it("is up to date", () => {
    expect(readFileSync(CATALOGUE_PATH, "utf8"), "run `npm run model-catalogue`").toBe(catalogueMarkdown());
  });

  it("lists every part, connection and ready-made model", () => {
    const text = catalogueMarkdown();
    for (const heading of ["### shaft", "### pipe", "- `bearing`", "### shaft-drive", "### tank-and-pipe"]) expect(text).toContain(heading);
  });
});
