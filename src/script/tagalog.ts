/**
 * Mechanical Tagalog grammar checks (docs/TAGALOG_GUIDE.md) for channels with language "tl".
 * They only catch what a rule can decide; the agents follow the full guide. Reported as warnings, never errors.
 */

const GUIDE = "docs/TAGALOG_GUIDE.md";
const PAIRS: Record<string, { d: string; r: string }> = {};
for (const [d, r] of [["din", "rin"], ["daw", "raw"], ["dito", "rito"], ["doon", "roon"], ["diyan", "riyan"]] as const) {
  PAIRS[d] = { d, r };
  PAIRS[r] = { d, r };
}

const lastSound = (word: string) => word.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’-]+$/, "").slice(-1).toLowerCase();

/** rin/din, raw/daw, rito/dito, roon/doon: the r form after a vowel, w or y; the d form after any other consonant. */
function particleIssues(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/([\p{L}'’-]+)[ \t]+(din|rin|daw|raw|dito|rito|doon|roon|diyan|riyan)(?![\p{L}-])/giu)) {
    const [, word, particle] = m as unknown as [string, string, string];
    const pair = PAIRS[particle.toLowerCase()]!;
    const s = lastSound(word);
    const wantsR = /[aeiouwy]/.test(s);
    const want = wantsR ? pair.r : pair.d;
    if (particle.toLowerCase() !== want)
      out.push(`"${word} ${particle}": after ${wantsR ? "a vowel, w or y" : "a consonant"} write "${want}" (${GUIDE} §3)`);
  }
  return out;
}

const ENGLISH_VERBS = "follow|share|like|viral|comment|post|subscribe|search|download|upload|check|text|chat|save";

/** Tagalog prefixes on English words need a hyphen: nag-viral, i-follow. */
function hyphenIssues(text: string): string[] {
  const re = new RegExp(`(?<![\\p{L}-])(maki|naki|mag|nag|pag|na|pa|ma|i)(${ENGLISH_VERBS})(?![\\p{L}-])`, "giu");
  return [...text.matchAll(re)].map(
    ([all, prefix, root]) => `"${all}": hyphenate the Tagalog prefix on an English word: "${prefix}-${root}" (${GUIDE} §10)`,
  );
}

/** A bare English call to action ("Like, Share and Follow") instead of "I-like, i-share at i-follow". */
function ctaIssues(text: string): string[] {
  const verb = "(?:like|share|follow|subscribe)";
  const re = new RegExp(`(?<![\\p{L}-])${verb}(?:[ \\t]*(?:,|&|\\band\\b|\\bat\\b)[ \\t]*${verb}(?![\\p{L}-]))+`, "giu");
  return [...text.matchAll(re)].map(([all]) => `"${all}": use Tagalog affixes, e.g. "I-like, i-share at i-follow" (${GUIDE} §10)`);
}

/** Grammar issues in one piece of Tagalog text. */
export function tagalogIssues(text: string): string[] {
  return [...particleIssues(text), ...hyphenIssues(text), ...ctaIssues(text)];
}

/** Issues for several labelled texts, each prefixed with its label (e.g. "beat b2: …"). */
export function tagalogWarnings(texts: [label: string, text: string][]): string[] {
  return texts.flatMap(([label, text]) => tagalogIssues(text).map(i => `${label}: ${i}`));
}
