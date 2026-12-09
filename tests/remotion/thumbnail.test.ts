import { test, expect } from "vitest";
import { pickThumbnailAccentIndex, splitThumbnailLines } from "../../remotion/lib/thumbnail.js";

test("splitThumbnailLines keeps 1–4 word headlines on at most 2 balanced lines", () => {
  expect(splitThumbnailLines("ROME?")).toEqual([["ROME?"]]);
  expect(splitThumbnailLines("NO TECH?")).toEqual([["NO", "TECH?"]]);
  expect(splitThumbnailLines("NO MODERN WORLD?")).toEqual([["NO", "MODERN"], ["WORLD?"]]);
  expect(splitThumbnailLines("ROME NEVER FELL?")).toEqual([["ROME", "NEVER"], ["FELL?"]]);
  expect(splitThumbnailLines("1,000 YEARS OF ROME")).toEqual([["1,000", "YEARS"], ["OF", "ROME"]]);
  expect(splitThumbnailLines("WHY GTA VI TOOK 13 YEARS")).toEqual([["WHY", "GTA", "VI"], ["TOOK", "13", "YEARS"]]);
});

test("splitThumbnailLines balances 6–10 word story hooks across 3 lines", () => {
  const lines = splitThumbnailLines("100,000 ENEMIES DROPPED THEIR GUNS FOR CHRISTMAS");
  expect(lines).toHaveLength(3);
  expect(lines.flat()).toEqual(["100,000", "ENEMIES", "DROPPED", "THEIR", "GUNS", "FOR", "CHRISTMAS"]);
});

test("pickThumbnailAccentIndex highlights numbers, punch words, or the strongest noun", () => {
  expect(pickThumbnailAccentIndex(["1,000", "YEARS", "LATER"])).toBe(0);
  expect(pickThumbnailAccentIndex(["ROME", "NEVER", "FELL?"])).toBe(1);
  expect(pickThumbnailAccentIndex(["NO", "MODERN", "WORLD?"])).toBe(0);
  expect(pickThumbnailAccentIndex(["THE", "ROMAN", "TRAP"])).toBe(2);
  expect(pickThumbnailAccentIndex(["SHOCKING"])).toBe(0);
  expect(pickThumbnailAccentIndex(["NOT", "ABOUT", "MONEY"])).toBe(0);
  expect(pickThumbnailAccentIndex(["ONLY", "4", "COLORS"])).toBe(1);
  expect(pickThumbnailAccentIndex(["WAIT,", "WHAT?!"])).toBe(0);
});
