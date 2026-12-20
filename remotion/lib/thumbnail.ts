const STOPWORDS = new Set([
  // English stopwords
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "did", "do", "for",
  "from", "had", "has", "have", "he", "her", "his", "how", "i", "if", "in",
  "into", "is", "it", "its", "of", "on", "or", "our", "she", "so", "than",
  "that", "the", "their", "them", "they", "this", "to", "was", "we", "were",
  "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your",
  // Tagalog / Taglish stopwords
  "ng", "nang", "ang", "mga", "sa", "na", "ni", "kay", "at", "ay", "para",
  "pero", "dahil", "kung", "ba", "pa", "lang", "din", "rin", "ito", "iyon",
  "dito", "doon", "si", "sina", "sila", "tayo", "natin", "nila", "mo", "ko",
  "ka", "naman", "kasi", "eh", "yung", "ung", "mga", "pala",
]);

const PUNCH_WORDS = new Set([
  // English punch words
  "no", "not", "never", "zero", "fake", "dead", "lost", "gone", "banned",
  "secret", "trap", "lie", "lies", "myth", "end", "wrong", "worst", "first",
  "last", "only", "real", "true", "dark", "wild", "million", "billion", "trillion",
  "wait", "way", "nobody", "older", "bigger", "closer", "longer", "faster",
  // Tagalog / Taglish punch words
  "hindi", "wala", "walang", "bawal", "binawal", "sinuway", "lihim", "mali",
  "peke", "totoo", "patay", "pinatay", "nawala", "hari", "prayle", "bilyon",
  "milyon", "taon", "itinago", "ipinagkait", "binura", "pinigil", "huli",
  "banta", "kalayaan", "gyera", "himagsikan", "sekreto", "kasinungalingan",
]);

const NEGATION_OR_CONTRAST_WORDS = new Set([
  "no", "not", "never", "zero", "hindi", "wala", "walang", "bawal", "binawal",
  "sinuway", "lihim", "mali", "fake", "peke",
]);

const cleanWord = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, "");

const MONTH_WORD = /^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sept?(ember)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?$/i;

/** Penalty for breaking between a month name and its day number (e.g. "December" | "25"). */
function dateBreakPenalty(words: string[], splitAt: number): number {
  const prev = words[splitAt - 1];
  const next = words[splitAt];
  if (prev && next && MONTH_WORD.test(prev) && /^\d/.test(next)) return 500;
  return 0;
}

/** Penalty for stranding short glue stopwords at the end of a line on longer (5+ word) headlines. */
function orphanGluePenalty(words: string[], splitAt: number): number {
  if (words.length < 5) return 0;
  const trailing = words[splitAt - 1];
  if (trailing && STOPWORDS.has(cleanWord(trailing))) return 45;
  return 0;
}

/** Splits a thumbnail headline (1–10 words) into 1, 2, or 3 visually balanced lines. */
export function splitThumbnailLines(text: string): string[][] {
  if (text.includes("\n")) {
    return text.split("\n").map(l => l.trim().split(/\s+/).filter(Boolean)).filter(l => l.length > 0);
  }
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words.length ? [words] : [];
  const totalChars = words.join(" ").length;
  if (words.length === 2 && totalChars <= 10) return [words];

  // For long topic headlines (6+ words and >30 chars), split into 3 balanced lines.
  if (words.length >= 6 && totalChars > 30) {
    let bestI = 1, bestJ = 2, bestScore = Infinity;
    for (let i = 1; i < words.length - 1; i++) {
      for (let j = i + 1; j < words.length; j++) {
        const l1 = words.slice(0, i).join(" ").length;
        const l2 = words.slice(i, j).join(" ").length;
        const l3 = words.slice(j).join(" ").length;
        const maxL = Math.max(l1, l2, l3);
        const minL = Math.min(l1, l2, l3);
        const score =
          maxL * 10 +
          (maxL - minL) +
          dateBreakPenalty(words, i) +
          dateBreakPenalty(words, j) +
          orphanGluePenalty(words, i) +
          orphanGluePenalty(words, j);
        if (score < bestScore) {
          bestScore = score;
          bestI = i;
          bestJ = j;
        }
      }
    }
    return [words.slice(0, bestI), words.slice(bestI, bestJ), words.slice(bestJ)];
  }

  // Pick the split point that minimizes the longer line's character length
  // (preferring a slightly shorter top line on ties for pyramid framing, never breaking month + day).
  let bestIdx = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const top = words.slice(0, i).join(" ").length;
    const bot = words.slice(i).join(" ").length;
    const score =
      Math.max(top, bot) * 10 +
      (top > bot ? 2 : 0) +
      Math.abs(top - bot) +
      dateBreakPenalty(words, i) +
      orphanGluePenalty(words, i);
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

/**
 * Picks up to 2 highlighted word indices so a number+unit ("333 TAON") or
 * negation+subject ("WALANG ESPANYOL?!") pops together as one punch phrase.
 */
export function pickThumbnailAccentIndices(words: string[]): Set<number> {
  const out = new Set<number>();
  const primary = pickThumbnailAccentIndex(words);
  if (primary < 0) return out;
  out.add(primary);

  const primaryWord = words[primary]!;
  const nextIdx = primary + 1;
  if (nextIdx < words.length) {
    const nextClean = cleanWord(words[nextIdx]!);
    const primaryClean = cleanWord(primaryWord);
    const primaryIsNum = /\d/.test(primaryWord);
    const primaryIsNeg = NEGATION_OR_CONTRAST_WORDS.has(primaryClean);
    if ((primaryIsNum || primaryIsNeg) && nextClean && !STOPWORDS.has(nextClean)) {
      out.add(nextIdx);
    }
  }
  return out;
}

export interface ThumbnailLineSpec {
  role: "kicker" | "hero" | "body";
  scaleBoost: number;
  badge: "crimson" | "gold" | null;
}

/**
 * Builds visual hierarchy for each split headline line: short 2-line setups with
 * a crisp top kicker above a climax/question get a bold editorial crimson kicker ribbon
 * paired with a larger hero bottom line.
 */
export function getThumbnailLinePlan(lines: string[][], accentIndices: Set<number>): ThumbnailLineSpec[] {
  if (lines.length === 0) return [];
  if (lines.length === 1) {
    return [{ role: "hero", scaleBoost: 1, badge: null }];
  }

  let cursor = 0;
  const lineHasAccent = lines.map(line => {
    const hit = line.some((_, idx) => accentIndices.has(cursor + idx));
    cursor += line.length;
    return hit;
  });

  if (lines.length === 2) {
    const l0Text = lines[0]!.join(" ");
    const l1Text = lines[1]!.join(" ");
    const shortTop = lines[0]!.length <= 3 && l0Text.length <= 20;
    const hasHeroClimax =
      /[?!]$/.test(l1Text) ||
      lineHasAccent[1] ||
      lines[1]!.some(w => PUNCH_WORDS.has(cleanWord(w)) || NEGATION_OR_CONTRAST_WORDS.has(cleanWord(w)));

    if (shortTop && hasHeroClimax) {
      return [
        { role: "kicker", scaleBoost: 0.86, badge: null },
        { role: "hero", scaleBoost: 1.12, badge: null },
      ];
    }

    return [
      { role: lineHasAccent[0] ? "hero" : "body", scaleBoost: lineHasAccent[0] ? 1.05 : 0.94, badge: null },
      { role: lineHasAccent[1] || !lineHasAccent[0] ? "hero" : "body", scaleBoost: lineHasAccent[1] || !lineHasAccent[0] ? 1.06 : 0.94, badge: null },
    ];
  }

  return lines.map((_, li) => ({
    role: lineHasAccent[li] ? "hero" : "body",
    scaleBoost: lineHasAccent[li] ? 1.04 : 0.95,
    badge: null,
  }));
}
