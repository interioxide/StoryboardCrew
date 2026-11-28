import { test, expect } from "vitest";
import { applyPronunciation, loadPronunciationMap } from "../../src/tts/pronunciation.js";

test("loads channels/wizzy-en/pronunciation.yaml and substitutes historical names before TTS", () => {
  const map = loadPronunciationMap("channels/wizzy-en/pronunciation.yaml");
  expect(map.Caesar).toBe("See-zer");
  const out = applyPronunciation("Caesar visited Hagia Sophia in Constantinople in 50 BCE.", map);
  expect(out).toBe("See-zer visited Hah-yah So-fee-ah in Kon-stan-tih-no-pul in 50 B C E.");
});
