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

const COUNTABLE_TL_NOUNS =
  "bansa|pulis|tao|bahay|barko|isla|lungsod|bayan|probinsya|lalawigan|sundalo|estudyante|pamilya|kumpanya|kompanya|proyekto|kaso|beses|piso";

/** Numbers written as digits before a Tagalog noun need the linker "na": "182 na bansa", not "182 bansa". */
function numberLinkerIssues(text: string): string[] {
  const re = new RegExp(`(?<![#$€£₱\\p{L}\\d-])(\\d{1,3}(?:,\\d{3})*)[ \\t]+(${COUNTABLE_TL_NOUNS})(?![\\p{L}-])`, "giu");
  const out: string[] = [];
  for (const m of text.matchAll(re)) {
    const [all, num, noun] = m as unknown as [string, string, string];
    // Skip 4-digit years (e.g. 1951..2099) if ever matched without comma
    const numericVal = Number(num.replace(/,/g, ""));
    if (!num.includes(",") && numericVal >= 1000 && numericVal <= 2099) continue;
    out.push(`"${all}": add the Tagalog linker "na" between a number and a Tagalog noun: "${num} na ${noun}" (${GUIDE} §7)`);
  }
  return out;
}

const TIME_UNIT_EN: Record<string, [string, string]> = {
  segundo: ["second", "seconds"], minuto: ["minute", "minutes"], oras: ["hour", "hours"], araw: ["day", "days"],
  linggo: ["week", "weeks"], buwan: ["month", "months"], taon: ["year", "years"],
};

/** Counted time is written and said in English ("42 days", not "42 na araw"); ages use "anyos" ("14 anyos"). */
function timeCountIssues(text: string): string[] {
  const num = "(?<![#$€£₱\\p{L}\\d.,-])(\\d+(?:,\\d{3})*(?:\\.\\d+)?)";
  const units = new RegExp(`${num}[ \\t]+(?:na[ \\t]+)?(${Object.keys(TIME_UNIT_EN).join("|")})(?![\\p{L}-])`, "giu");
  const ages = new RegExp(`${num}[ \\t]+(?:na[ \\t]+)?taong[ \\t]+gulang(?![\\p{L}-])`, "giu");
  return [
    ...[...text.matchAll(units)].map(([all, n, unit]) => {
      const [one, many] = TIME_UNIT_EN[unit!.toLowerCase()]!;
      return `"${all}": say counted time in English: "${n} ${n === "1" ? one : many}" (${GUIDE} §10)`;
    }),
    ...[...text.matchAll(ages)].map(([all, n]) => `"${all}": write ages with "anyos": "${n} anyos" (${GUIDE} §10)`),
  ];
}

/** Grammar issues in one piece of Tagalog text. */
export function tagalogIssues(text: string): string[] {
  return [...particleIssues(text), ...numberLinkerIssues(text), ...timeCountIssues(text), ...hyphenIssues(text), ...ctaIssues(text)];
}

const KNOWN_UNITS = new Set(["USD", "PHP", "SGD", "EUR", "GBP", "CEO", "CFO", "NBA", "USA", "DNA", "PDF", "AI", "TV", "OK", "AM", "PM", "PH", "SG"]);

/** Flags unexplained 3–5 letter uppercase acronyms (like CPIB) when not introduced with "o <ACRONYM>" or "(<ACRONYM>)". */
export function unexplainedAcronyms(fullText: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const m of fullText.matchAll(/\b([A-Z]{3,5})\b/g)) {
    const ac = m[1]!;
    if (KNOWN_UNITS.has(ac) || seen.has(ac)) continue;
    seen.add(ac);
    const explained = new RegExp(`(?:\\(${ac}\\)|\\bo\\s+${ac}\\b|\\bor\\s+${ac}\\b|\\bmeaning\\s+${ac}\\b)`, "i").test(fullText);
    if (!explained) {
      out.push(`acronym "${ac}" is unexplained: say what it does in plain words instead, or spell out its full meaning on first mention (e.g. "..., o ${ac}") (${GUIDE} §13)`);
    }
  }
  return out;
}

/** Issues for several labelled texts, each prefixed with its label (e.g. "beat b2: …"). */
export function tagalogWarnings(texts: [label: string, text: string][]): string[] {
  const perText = texts.flatMap(([label, text]) => tagalogIssues(text).map(i => `${label}: ${i}`));
  const narrationOnly = texts.filter(([label]) => label === "hook" || label.startsWith("beat ") || label.startsWith("scene ") && !label.includes("onScreenText")).map(([, t]) => t).join(" ");
  const acro = narrationOnly ? unexplainedAcronyms(narrationOnly).map(i => `narration: ${i}`) : [];
  return [...perText, ...acro];
}
