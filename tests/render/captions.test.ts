import { test, expect } from "vitest";
import { paginate } from "../../src/render/captions.js";
import { words } from "./helpers.js";

test("pages hold up to 3 words and break after sentence punctuation", () => {
  const p = paginate(words("That reject was NVIDIA! In twenty"), 5000);
  expect(p.map(x => x.words.map(w => w.text).join(" "))).toEqual(["That reject was", "NVIDIA!", "In twenty"]);
});
test("a page lasts until the next page starts; the last until scene end", () => {
  const p = paginate(words("a b c d"), 5000);
  expect(p[0].endMs).toBe(p[1].startMs);
  expect(p.at(-1)!.endMs).toBe(5000);
  expect(p[0].startMs).toBe(0);
});
test("breaks after commas and ellipses too", () => {
  const p = paginate(words("And Sega? It sold, for... fifteen"), 9000);
  expect(p.map(x => x.words.length)).toEqual([2, 2, 1, 1]);
});
test("no words, no pages", () => expect(paginate([], 1000)).toEqual([]));
