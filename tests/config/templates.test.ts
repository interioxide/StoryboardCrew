import { test, expect } from "vitest";
import { loadTemplates } from "../../src/config/templates.js";

test("loads all core and studio templates", () => {
  const names = loadTemplates().templates.map(t => t.name);
  expect(names).toHaveLength(22);
  expect(names).toContain("shoutout");
  expect(names).toContain("whiteboard-sketch");
  expect(names).toContain("host_plus_map");
  expect(names).toContain("myth_vs_fact");
  expect(names).toContain("data-chart");
});

test("tags the infographic templates and only them", () => {
  const t = loadTemplates().templates;
  const infographic = t.filter(x => x.category === "infographic").map(x => x.name).sort();
  expect(infographic).toEqual([
    "comparison-split", "data-chart", "did-you-know", "gauge", "map-pin", "myth_vs_fact", "pictogram",
    "process-flow", "ranking-race", "size_comparison", "stat-pop", "then-vs-now", "timeline",
  ]);
  for (const n of ["title-card", "call-to-action", "shoutout", "full_cutaway", "whiteboard-sketch"]) {
    expect(t.find(x => x.name === n)?.category).toBeUndefined();
  }
});
