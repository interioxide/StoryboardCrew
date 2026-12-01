import { test, expect } from "vitest";
import { loadTemplates } from "../../src/config/templates.js";

test("loads all core and studio templates", () => {
  const names = loadTemplates().templates.map(t => t.name);
  expect(names).toHaveLength(16);
  expect(names).toContain("host_plus_map");
  expect(names).toContain("myth_vs_fact");
  expect(names).toContain("data-chart");
});
