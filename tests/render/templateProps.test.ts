import { test, expect } from "vitest";
import { loadTemplates } from "../../src/config/templates.js";
import { TEMPLATE_PROPS, checkTemplateProps } from "../../src/render/templateProps.js";

test("every template in templates.json has a schema", () => {
  for (const t of loadTemplates().templates) expect(TEMPLATE_PROPS).toHaveProperty(t.name);
});
test("valid props pass", () => {
  expect(checkTemplateProps("stat-pop", { value: "$5T", label: "NVIDIA, 2025" })).toEqual([]);
  expect(checkTemplateProps("timeline", { events: [{ date: "1993", label: "Founded" }, { date: "1996", label: "Layoffs" }] })).toEqual([]);
});
test("bullets need 2..4", () => {
  expect(checkTemplateProps("character-bullets", { bullets: ["one"] })[0]).toMatch(/^templateProps\.bullets: /);
  expect(checkTemplateProps("character-bullets", { bullets: ["1", "2", "3", "4", "5"] })).not.toEqual([]);
});
test("empty props on title-card name the missing key", () => {
  expect(checkTemplateProps("title-card", {})[0]).toMatch(/^templateProps\.title: /);
});
test("timeline needs 2..5 events", () => {
  expect(checkTemplateProps("timeline", { events: [{ date: "1", label: "a" }] })).not.toEqual([]);
});
test("unknown template returns no props errors", () => {
  expect(checkTemplateProps("nope", {})).toEqual([]);
});
