import { existsSync, readFileSync } from "node:fs";
import { load } from "js-yaml";

export type PronunciationMap = Record<string, string>;

export function loadPronunciationMap(path: string): PronunciationMap {
  if (!existsSync(path)) return {};
  const doc = load(readFileSync(path, "utf8")) as { terms?: Record<string, string> } | null;
  return doc?.terms && typeof doc.terms === "object" ? doc.terms : {};
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ORDINAL_WORDS: Record<number, string> = {
  1: "the First", 2: "the Second", 3: "the Third", 4: "the Fourth", 5: "the Fifth",
  6: "the Sixth", 7: "the Seventh", 8: "the Eighth", 9: "the Ninth", 10: "the Tenth",
  11: "the Eleventh", 12: "the Twelfth", 13: "the Thirteenth", 14: "the Fourteenth",
  15: "the Fifteenth", 16: "the Sixteenth", 17: "the Seventeenth", 18: "the Eighteenth",
  19: "the Nineteenth", 20: "the Twentieth", 21: "the Twenty-First", 22: "the Twenty-Second",
  23: "the Twenty-Third", 24: "the Twenty-Fourth", 25: "the Twenty-Fifth",
};

const CARDINAL_WORDS: Record<number, string> = {
  1: "One", 2: "Two", 3: "Three", 4: "Four", 5: "Five",
  6: "Six", 7: "Seven", 8: "Eight", 9: "Nine", 10: "Ten",
};

/** Parses a strict uppercase Roman numeral (1..39) or returns null. */
export function parseRomanNumeral(raw: string): number | null {
  if (!/^(?:X{0,3})(?:IX|IV|V?I{0,3})$/.test(raw) || !raw) return null;
  const vals: Record<string, number> = { I: 1, V: 5, X: 10 };
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const cur = vals[raw[i]!]!;
    const next = vals[raw[i + 1] ?? ""] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total >= 1 && total <= 39 ? total : null;
}

const REGNAL_TITLES =
  "Pope|King|Queen|Emperor|Empress|Tsar|Czar|Kaiser|Sultan|Pharaoh|Duke|Duchess|Prince|Princess|Archduke|Count|Marquis|Lord|Saint|Patriarch";

const MONARCH_NAMES =
  "Henry|Louis|Charles|George|Edward|Philip|Richard|James|William|Elizabeth|Victoria|Frederick|Alexander|Nicholas|Peter|Paul|John|Benedict|Gregory|Innocent|Leo|Pius|Clement|Urban|Stephen|Boniface|Theodore|Sergius|Napoleon|Ivan|Ferdinand|Isabella|Alfonso|Baldwin|Constantine|Justinian|Otto|Conrad|Maximilian|Francis|Albert|Leopold|Gustav|Christian|Rameses|Ramses|Ptolemy|Cleopatra|Guy|Lambert|Arnulf|Charlemagne|Ferdinand";

// Title + Name + Roman numeral (e.g. "Pope Stephen VI", "King Henry VIII", "Guy IV")
const TITLE_NAME_ROMAN_RE = new RegExp(
  `\\b((?:${REGNAL_TITLES})\\s+[A-Z][a-z]+|(?:${MONARCH_NAMES}))\\s+([IVX]{1,6})\\b`,
  "g",
);

// Event / series cardinal Roman numerals (e.g. "World War II", "Apollo XI", "Part III")
const CARDINAL_SERIES_RE = /\b(World War|Act|Part|Chapter|Book|Volume|Stage|Phase|Tier)\s+([IVX]{1,4})\b/g;

/** Expands Roman numerals on regnal/historical names ("Pope Stephen VI" → "Pope Stephen the Sixth") and numbered series for natural TTS pronunciation. */
export function expandRomanNumeralsForTts(text: string): string {
  let out = text.replace(TITLE_NAME_ROMAN_RE, (full, prefix: string, roman: string) => {
    const n = parseRomanNumeral(roman);
    if (!n || !ORDINAL_WORDS[n]) return full;
    return `${prefix} ${ORDINAL_WORDS[n]}`;
  });
  out = out.replace(CARDINAL_SERIES_RE, (full, prefix: string, roman: string) => {
    const n = parseRomanNumeral(roman);
    if (!n || !CARDINAL_WORDS[n]) return full;
    return `${prefix} ${CARDINAL_WORDS[n]}`;
  });
  return out;
}

/** Applies Roman numeral expansion + case-insensitive word-boundary phonetic substitutions before TTS synthesis. */
export function applyPronunciation(text: string, terms: PronunciationMap): string {
  let out = expandRomanNumeralsForTts(text);
  // Sort longest phrases first so multi-word entries ("Hagia Sophia") match before single words
  const entries = Object.entries(terms).sort((a, b) => b[0].length - a[0].length);
  for (const [term, phonetic] of entries) {
    if (!term.trim()) continue;
    const re = new RegExp(`\\b${escapeRe(term)}\\b`, "gi");
    out = out.replace(re, phonetic);
  }
  return out;
}
