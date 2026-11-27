import { numberToWords } from "./numbers.js";
import type { WordTiming } from "./types.js";

const EDGE_PUNCT = /^[^\p{L}\p{N}$€£]+|[^\p{L}\p{N}%]+$/gu;

/** Lowercase comparison tokens for one written or transcribed word. */
export function normalizeTokens(word: string): string[] {
  const core = word.replace(EDGE_PUNCT, "");
  if (!core) return [];
  const out: string[] = [];
  for (const part of core.split(/[-‐–—]+/)) {
    const num = numberToWords(part);
    if (num.length) { out.push(...num); continue; }
    const t = part.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    if (t) out.push(t);
  }
  return out;
}

type Tok = { t: string; word: number; startMs: number; endMs: number };

/**
 * Give each written word of `narration` a timing taken from whisper's words.
 * Levenshtein alignment over normalized tokens; unmatched script tokens are interpolated.
 */
export function alignWords(narration: string, whisper: WordTiming[], audioMs: number): { words: WordTiming[]; matchRatio: number } {
  const display = narration.split(/\s+/).filter(Boolean);
  const script: { t: string; word: number }[] = [];
  display.forEach((w, i) => {
    const toks = normalizeTokens(w);
    // A word with no comparable tokens (e.g. "—") still needs a slot.
    (toks.length ? toks : [""]).forEach(t => script.push({ t, word: i }));
  });
  const heard: Tok[] = [];
  whisper.forEach((w, i) => {
    const toks = normalizeTokens(w.text);
    const span = (w.endMs - w.startMs) / Math.max(1, toks.length);
    toks.forEach((t, k) => heard.push({ t, word: i, startMs: w.startMs + k * span, endMs: w.startMs + (k + 1) * span }));
  });

  // Levenshtein DP
  const n = script.length, m = heard.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      const sub = d[i - 1]![j - 1]! + (script[i - 1]!.t === heard[j - 1]!.t ? 0 : 1);
      d[i]![j] = Math.min(sub, d[i - 1]![j]! + 1, d[i]![j - 1]! + 1);
    }
  const pairedTo: (number | null)[] = Array(n).fill(null);
  let equal = 0;
  for (let i = n, j = m; i > 0 || j > 0; ) {
    if (i > 0 && j > 0 && d[i]![j] === d[i - 1]![j - 1]! + (script[i - 1]!.t === heard[j - 1]!.t ? 0 : 1)) {
      pairedTo[i - 1] = j - 1;
      if (script[i - 1]!.t === heard[j - 1]!.t) equal++;
      i--; j--;
    } else if (i > 0 && d[i]![j] === d[i - 1]![j]! + 1) i--;
    else j--;
  }

  // token times
  const start: number[] = Array(n), end: number[] = Array(n);
  const heardUsed = new Set(pairedTo.filter((j): j is number => j != null));
  for (let i = 0; i < n; i++) {
    const j = pairedTo[i];
    if (j == null) continue;
    let lo = j, hi = j;
    // A mismatched token absorbs the extra whisper tokens next to it ("NVIDIA" ↔ "in video").
    if (script[i]!.t !== heard[j]!.t) {
      while (lo > 0 && !heardUsed.has(lo - 1)) lo--;
      while (hi < m - 1 && !heardUsed.has(hi + 1)) hi++;
    }
    start[i] = heard[lo]!.startMs; end[i] = heard[hi]!.endMs;
  }
  for (let i = 0; i < n; ) {
    if (pairedTo[i] != null) { i++; continue; }
    let k = i;
    while (k < n && pairedTo[k] == null) k++;
    const from = i > 0 ? end[i - 1]! : 0;
    const to = k < n ? start[k]! : audioMs;
    const step = (Math.max(to, from) - from) / (k - i);
    for (let q = i; q < k; q++) { start[q] = from + (q - i) * step; end[q] = from + (q - i + 1) * step; }
    i = k;
  }

  // per display word, monotonic, clamped
  const words: WordTiming[] = [];
  let prevEnd = 0;
  display.forEach((text, w) => {
    const idx = script.map((s, i) => (s.word === w ? i : -1)).filter(i => i >= 0);
    let s = Math.min(...idx.map(i => start[i]!)), e = Math.max(...idx.map(i => end[i]!));
    s = Math.min(Math.max(s, prevEnd, 0), audioMs);
    e = Math.min(Math.max(e, s), audioMs);
    words.push({ text, startMs: Math.round(s), endMs: Math.round(e) });
    prevEnd = e;
  });
  const scored = script.filter(s => s.t).length;
  return { words, matchRatio: scored ? equal / scored : 0 };
}
