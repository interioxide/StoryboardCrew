import { describe, expect, test } from "vitest";
import { thumbnailWarnings } from "../../src/script/checks.js";

describe("thumbnailWarnings filler & clarity checks", () => {
  test("flags English and Tagalog throat-clearing filler lead-ins", () => {
    const cases = [
      "Did You Know Rome Built Concrete That Heals?",
      "Here's Why Tondo Datus Used an Egg",
      "Watch Why Rome Never Fell",
      "Alam Mo Ba Kung Bakit Nagpahid ng Itlog?",
      "Alamin Kung Bakit Nawala ang Espanyol",
      "Hindi Mo Aakalain ang Ginawa ng mga Datu",
      "Ito ang Dahilan ng Lihim na Himagsikan",
    ];
    for (const thumbnailText of cases) {
      const warns = thumbnailWarnings({ metadata: { thumbnailText } });
      expect(warns.some(w => w.includes("throat-clearing filler"))).toBe(true);
    }
  });

  test("passes tight, concrete, topic-focused thumbnail captions with zero warnings", () => {
    const clean = [
      "Isang Itlog ang Simula ng Lihim na Himagsikan",
      "100,000 Enemies Dropped Their Guns for Christmas",
      "Bakit Nagpahid ng Itlog ang mga Datu Noong 1587?",
    ];
    for (const thumbnailText of clean) {
      expect(thumbnailWarnings({ metadata: { thumbnailText } })).toEqual([]);
    }
  });
});
