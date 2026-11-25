import { test, expect } from "vitest";
import { normalizeUrl, urlsIn } from "../../src/script/urls.js";

test("trailing slash / fragment / http / host case still match", () => {
  expect(normalizeUrl("http://Example.org/a/#x")).toBe(normalizeUrl("https://example.org/a"));
});
test("path case is kept", () => {
  expect(normalizeUrl("https://x.org/Great_Fire")).not.toBe(normalizeUrl("https://x.org/great_fire"));
});
test("urlsIn extracts urls from markdown, dropping trailing punctuation", () => {
  const md = "See https://a.org/x. And [link](https://b.org/y), plus <https://c.org/z>";
  expect(urlsIn(md)).toEqual(new Set(["https://a.org/x", "https://b.org/y", "https://c.org/z"]));
});
