import type { CaptionPage, WordTiming } from "./types.js";

const BREAK_AFTER = /[.!?,;:…]["'”’)]*$/;

/** Words on one caption page: the style bible's most, but never over 3, so a page reads at a glance. */
export const captionPageWords = (max = 3): number => Math.min(3, max);

/** Group words into caption pages of up to `maxWords`, breaking after punctuation. */
export function paginate(words: WordTiming[], sceneEndMs: number, maxWords = 3): CaptionPage[] {
  const groups: WordTiming[][] = [];
  let cur: WordTiming[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || BREAK_AFTER.test(w.text)) { groups.push(cur); cur = []; }
  }
  if (cur.length) groups.push(cur);
  return groups.map((g, i) => ({
    startMs: g[0]!.startMs,
    endMs: i + 1 < groups.length ? groups[i + 1]![0]!.startMs : Math.max(sceneEndMs, g.at(-1)!.endMs),
    words: g,
  }));
}
