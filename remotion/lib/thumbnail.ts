const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "did", "do", "for",
  "from", "had", "has", "have", "he", "her", "his", "how", "i", "if", "in",
  "into", "is", "it", "its", "of", "on", "or", "our", "she", "so", "than",
  "that", "the", "their", "them", "they", "this", "to", "was", "we", "were",
  "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your",
]);

const PUNCH_WORDS = new Set([
  "no", "not", "never", "zero", "fake", "dead", "lost", "gone", "banned",
  "secret", "trap", "lie", "lies", "myth", "end", "wrong", "worst", "first",
  "last", "only", "real", "true", "dark", "wild", "million", "billion", "trillion",
]);

const cleanWord = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Splits a 1–4 word thumbnail headline into 1 or 2 visually balanced lines (never 3). */
export function splitThumbnailLines(text: string): string[][] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words.length ? [words] : [];
  const totalChars = words.join(" ").length;
  if (words.length === 2 && totalChars <= 10) return [words];

  // Pick the split point that minimizes the longer line's character length
  // (preferring a slightly shorter top line on ties for pyramid framing).
  let bestIdx = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const top = words.slice(0, i).join(" ").length;
    const bot = words.slice(i).join(" ").length;
    const score = Math.max(top, bot) * 10 + (top > bot ? 2 : 0) + Math.abs(top - bot);
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return [words.slice(0, bestIdx), words.slice(bestIdx)];
}

/** Picks the single word index to highlight in accent color for instant visual pop. */
export function pickThumbnailAccentIndex(words: string[]): number {
  if (words.length === 0) return -1;
  if (words.length === 1) return 0;

  // 1. Any number, year, or currency amount wins immediately.
  const numIdx = words.findIndex(w => /\d/.test(w));
  if (numIdx !== -1) return numIdx;

  // 2. Strong negation/contrast/shock word.
  const punchIdx = words.findIndex(w => PUNCH_WORDS.has(cleanWord(w)));
  if (punchIdx !== -1) return punchIdx;

  // 3. Strongest (longest) non-stopword, preferring later words on ties.
  let best = words.length - 1;
  let bestLen = -1;
  for (let i = 0; i < words.length; i++) {
    const c = cleanWord(words[i]!);
    if (!c || STOPWORDS.has(c)) continue;
    if (c.length >= bestLen) {
      bestLen = c.length;
      best = i;
    }
  }
  return best;
}
