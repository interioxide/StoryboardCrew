import { existsSync, readFileSync } from "node:fs";
import { load } from "js-yaml";

export type PronunciationMap = Record<string, string>;

export function loadPronunciationMap(path = "config/pronunciation.yaml"): PronunciationMap {
  if (!existsSync(path)) return {};
  const doc = load(readFileSync(path, "utf8")) as { terms?: Record<string, string> } | null;
  return doc?.terms && typeof doc.terms === "object" ? doc.terms : {};
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Applies case-insensitive word-boundary phonetic substitutions before TTS synthesis. */
export function applyPronunciation(text: string, terms: PronunciationMap): string {
  let out = text;
  // Sort longest phrases first so multi-word entries ("Hagia Sophia") match before single words
  const entries = Object.entries(terms).sort((a, b) => b[0].length - a[0].length);
  for (const [term, phonetic] of entries) {
    if (!term.trim()) continue;
    const re = new RegExp(`\\b${escapeRe(term)}\\b`, "gi");
    out = out.replace(re, phonetic);
  }
  return out;
}
