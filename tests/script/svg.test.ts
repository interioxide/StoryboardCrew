import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { validateIllustrationPath, validateSvg, scopeSvgIds } from "../../src/script/svg.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";

test("validateIllustrationPath accepts clean assets/*.svg paths", () => {
  expect(validateIllustrationPath("assets/s2.svg")).toBeNull();
  expect(validateIllustrationPath("assets/s10-hero.svg")).toBeNull();
});

test("validateIllustrationPath rejects traversal, absolute, nested, and non-svg paths", () => {
  expect(validateIllustrationPath("../evil.svg")).not.toBeNull();
  expect(validateIllustrationPath("/abs/a.svg")).not.toBeNull();
  expect(validateIllustrationPath("assets/sub/a.svg")).not.toBeNull();
  expect(validateIllustrationPath("assets/a.png")).not.toBeNull();
  expect(validateIllustrationPath("assets/../a.svg")).not.toBeNull();
});

test("validateSvg accepts clean layered SVG with viewBox", () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"><rect width="10" height="10"/></g></svg>`;
  expect(validateSvg(svg)).toEqual([]);
});

test("validateSvg rejects missing root, missing viewBox, scripts, handlers, foreignObject, and external URLs", () => {
  expect(validateSvg("<div>not svg</div>").length).toBeGreaterThan(0);
  expect(validateSvg(`<svg xmlns="http://www.w3.org/2000/svg"><rect/></svg>`).join(" ")).toMatch(/viewBox/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><script>alert(1)</script></svg>`).join(" ")).toMatch(/script/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><rect onload="x()"/></svg>`).join(" ")).toMatch(/event handler/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><foreignObject></foreignObject></svg>`).join(" ")).toMatch(/foreignObject/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><image href="https://evil.com/x.png"/></svg>`).join(" ")).toMatch(/external URL/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><a href="javascript:alert(1)"></a></svg>`).join(" ")).toMatch(/javascript:/i);
  // HTML5 / CSS active-content bypasses
  expect(validateSvg(`<iframe src="//evil.com"></iframe><svg viewBox="0 0 10 10"></svg>`).length).toBeGreaterThan(0);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><rect x="1"onload="alert(1)"/></svg>`).join(" ")).toMatch(/event handler/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><rect/onload=alert(1)></svg>`).join(" ")).toMatch(/event handler/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><image href=https://evil.com/x.png /></svg>`).join(" ")).toMatch(/external URL/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><image href="//evil.com/x.png"/></svg>`).join(" ")).toMatch(/external URL/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><image href="file:///etc/passwd"/></svg>`).join(" ")).toMatch(/external URL/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><style>@import url(https://evil.com/a.css);</style></svg>`).join(" ")).toMatch(/external URL|@import/i);
  expect(validateSvg(`<svg viewBox="0 0 10 10"><a href="data:text/html,<script>alert(1)</script>"></a></svg>`).join(" ")).toMatch(/data:/i);
});

test("scopeSvgIds prefixes ids and url/href references per scene", () => {
  const raw = `<svg viewBox="0 0 10 10"><defs><linearGradient id = "grad1"/></defs><g id="layer-main"><rect fill="url(#grad1)" stroke="url('#grad1')"/><use href="#grad1" xlink:href="#grad1"/></g></svg>`;
  const scoped = scopeSvgIds(raw, "s2");
  expect(scoped).toContain('id="s2-grad1"');
  expect(scoped).toContain('id="s2-layer-main"');
  expect(scoped).toContain('fill="url(#s2-grad1)"');
  expect(scoped).toContain("stroke=\"url('#s2-grad1')\"");
  expect(scoped).toContain('href="#s2-grad1"');
  expect(scoped).toContain('xlink:href="#s2-grad1"');
});

test("ScriptJsonSchema parses legacy fixture and extended illustration/characters fields", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  expect(ScriptJsonSchema.safeParse(base).success).toBe(true);

  const extended = structuredClone(base);
  extended.metadata.heroSceneId = "s2";
  extended.scenes[1].illustration = { file: "assets/s2.svg", alt: "London bakery on fire", motion: "zoom-in" };
  extended.scenes[1].characters = [
    { role: "citizen", label: "Baker", expression: "worried", action: "pointing", prop: "none", position: "left", palette: { outfit: "#4A6FA5" } },
  ];
  expect(ScriptJsonSchema.safeParse(extended).success).toBe(true);

  const tooMany = structuredClone(extended);
  tooMany.scenes[1].characters = Array(4).fill({ role: "citizen" });
  expect(ScriptJsonSchema.safeParse(tooMany).success).toBe(false);

  const badHex = structuredClone(extended);
  badHex.scenes[1].characters[0].palette = { outfit: "red" };
  expect(ScriptJsonSchema.safeParse(badHex).success).toBe(false);
});
