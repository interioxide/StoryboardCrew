import { expect, test } from "vitest";
import { showsInfographicCredit, templateDraws } from "../../remotion/lib/templateGate.js";

test("infographic templates draw by default in both full and captions-only modes", () => {
  expect(templateDraws({ template: "comparison-split", role: "body", captionsOnly: true, cinematic: true })).toBe(true);
  expect(templateDraws({ template: "timeline", role: "body", captionsOnly: false, cinematic: true })).toBe(true);
  expect(templateDraws({ template: "stat-pop", role: "body", captionsOnly: true, cinematic: false })).toBe(true);
});

test("hideInfographics suppresses all infographic templates and their captions-only credits while keeping outro/shoutout", () => {
  expect(templateDraws({ template: "comparison-split", role: "body", captionsOnly: true, cinematic: true, hideInfographics: true })).toBe(false);
  expect(templateDraws({ template: "timeline", role: "body", captionsOnly: false, cinematic: true, hideInfographics: true })).toBe(false);
  expect(templateDraws({ template: "map-pin", role: "body", captionsOnly: true, cinematic: false, hideInfographics: true })).toBe(false);
  expect(templateDraws({ template: "call-to-action", role: "outro", captionsOnly: true, cinematic: true, hideInfographics: true })).toBe(true);
  expect(templateDraws({ template: "shoutout", role: "shoutout", captionsOnly: true, cinematic: true, hideInfographics: true })).toBe(true);

  expect(showsInfographicCredit({ template: "data-chart", role: "body", captionsOnly: true, cinematic: true, hideInfographics: false }, "Source: PSA")).toBe(true);
  expect(showsInfographicCredit({ template: "data-chart", role: "body", captionsOnly: true, cinematic: true, hideInfographics: true }, "Source: PSA")).toBe(false);
});
