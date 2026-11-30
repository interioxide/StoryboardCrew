import { test, expect } from "vitest";
import { applyPronunciation, expandRomanNumeralsForTts, loadPronunciationMap } from "../../src/tts/pronunciation.js";

test("loads channels/wizzy-en/pronunciation.yaml and substitutes historical names before TTS", () => {
  const map = loadPronunciationMap("channels/wizzy-en/pronunciation.yaml");
  expect(map.Caesar).toBe("See-zer");
  const out = applyPronunciation("Caesar visited Hagia Sophia in Constantinople in 50 BCE.", map);
  expect(out).toBe("See-zer visited Hah-yah So-fee-ah in Kon-stan-tih-no-pul in 50 B C E.");
});

test("expands Roman numerals on popes, monarchs, and historical figures for natural TTS", () => {
  expect(expandRomanNumeralsForTts("In January 897, Pope Stephen VI dug up Pope Formosus.")).toBe(
    "In January 897, Pope Stephen the Sixth dug up Pope Formosus.",
  );
  expect(expandRomanNumeralsForTts("King Henry VIII and Queen Elizabeth II ruled England.")).toBe(
    "King Henry the Eighth and Queen Elizabeth the Second ruled England.",
  );
  expect(expandRomanNumeralsForTts("Pope John IX confirmed Pope Theodore II and Guy IV.")).toBe(
    "Pope John the Ninth confirmed Pope Theodore the Second and Guy the Fourth.",
  );
  expect(expandRomanNumeralsForTts("During World War II, I went to Rome.")).toBe(
    "During World War Two, I went to Rome.",
  );
});
