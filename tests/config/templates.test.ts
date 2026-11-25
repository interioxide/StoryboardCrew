import { test, expect } from "vitest";
import { loadTemplates } from "../../src/config/templates.js";

test("loads nine templates", () => {
  expect(loadTemplates().templates.map(t => t.name)).toHaveLength(9);
});
