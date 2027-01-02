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

/** 1–10 as Tagalog words: [alone, before a noun]. */
const SMALL_TL: Record<string, [string, string]> = {
  "1": ["isa", "isang"], "2": ["dalawa", "dalawang"], "3": ["tatlo", "tatlong"], "4": ["apat", "apat na"], "5": ["lima", "limang"],
  "6": ["anim", "anim na"], "7": ["pito", "pitong"], "8": ["walo", "walong"], "9": ["siyam", "siyam na"], "10": ["sampu", "sampung"],
};
/** What follows a digit that stays a figure: money and scales, percent, measurements, ages, clock times, months. */
const FIGURE_AFTER_RE =
  /^(?:%|\s*(?:percent|porsyento|porsiyento|piso|pesos?|dollars?|euros?|thousand|libo|million|milyon|billion|bilyon|trillion|trilyon|km|kilometers?|kilometro|miles?|meters?|metro|m|cm|centimeters?|mm|millimeters?|nm|ft|feet|foot|inch(?:es)?|kg|kilos?|kilograms?|kilo|grams?|lbs?|tons?|tonelada|liters?|litro|mph|kph|degrees|°[CF]?|[AP]\.?M\.?|anyos|january|february|march|april|may|june|july|august|september|october|november|december)(?![\p{L}]))/iu;
/** What comes before a digit that names something ("Apollo 8", "episode 3") or tells an age, a year or the time. */
const LABEL_BEFORE_RE = /(?:^|[^\p{L}])(?:no\.?|number|numero|episode|part|step|level|chapter|edad(?:\s+na)?|taong|alas|ala)\s+$/iu;
/** Capitalised words that open a sentence before a count, unlike a name. */
const TL_OPENERS = new Set(["ang", "mga", "sa", "ng", "nang", "may", "mayroon", "halos", "higit", "mahigit", "isa", "pero", "kasi", "kaya", "dahil", "at", "o", "noong", "pagkatapos", "makalipas", "matapos", "loob", "lahat", "umabot", "mula", "bago", "kahit", "kapag", "kung", "nasa", "wala", "lang", "tig"]);

/** Narration writes 1–10 as Tagalog words, so the voice and captions say "tatlo", not "three". */
function smallNumberIssues(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/(?<![#$€£₱\p{L}\d.,:°–—-])(10|[1-9])(?![\p{L}\d:–—-]|[.,]\d)/gu)) {
    const n = m[1]!;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + n.length);
    const prev = before.match(/([\p{L}'’-]+)\s+$/u)?.[1];
    const next = after.match(/^\s+(?:na\s+)?(\p{L}+)/u)?.[1]?.toLowerCase() ?? "";
    const time = Object.entries(TIME_UNIT_EN).find(([tl, en]) => tl === next || en.includes(next))?.[0];
    if (FIGURE_AFTER_RE.test(after) || LABEL_BEFORE_RE.test(before) || /(?:PHP|USD|EUR|GBP|JPY)\s+$/.test(before)) continue;
    // "May 5" is a date unless something is counted; any other capitalised word is a name ("Apollo 8", "March 5").
    if (prev === "May" && !time && !/^\s+na\s/.test(after)) continue;
    if (prev && /^\p{Lu}/u.test(prev) && !TL_OPENERS.has(prev.toLowerCase())) continue;
    const [alone, linked] = SMALL_TL[n]!;
    if (time) out.push(`"${n}${after.match(/^\s+(?:na\s+)?\p{L}+/u)![0]}": say 1–10 in Tagalog: "${linked} ${time}" (${GUIDE} §10)`);
    else out.push(`"${n}": write 1–10 as a Tagalog word: "${alone}", or "${linked}" before a noun (${GUIDE} §10)`);
  }
  return out;
}

/** Numbers written as digits before a Tagalog noun need the linker "na": "182 na bansa", not "182 bansa". */
function numberLinkerIssues(text: string, narration: boolean): string[] {
  const re = new RegExp(`(?<![#$€£₱\\p{L}\\d-])(\\d{1,3}(?:,\\d{3})*)[ \\t]+(${COUNTABLE_TL_NOUNS})(?![\\p{L}-])`, "giu");
  const out: string[] = [];
  for (const m of text.matchAll(re)) {
    const [all, num, noun] = m as unknown as [string, string, string];
    if (narration && isSmall(num)) continue; // smallNumberIssues asks for the word instead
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

const isSmall = (n: string) => n in SMALL_TL;

/** Counted time above 10 is written and said in English ("42 days", not "42 na araw"); ages use "anyos" ("14 anyos"). */
function timeCountIssues(text: string): string[] {
  const num = "(?<![#$€£₱\\p{L}\\d.,-])(\\d+(?:,\\d{3})*(?:\\.\\d+)?)";
  const units = new RegExp(`${num}[ \\t]+(?:na[ \\t]+)?(${Object.keys(TIME_UNIT_EN).join("|")})(?![\\p{L}-])`, "giu");
  const ages = new RegExp(`${num}[ \\t]+(?:na[ \\t]+)?taong[ \\t]+gulang(?![\\p{L}-])`, "giu");
  return [
    ...[...text.matchAll(units)].filter(([, n]) => !isSmall(n!)).map(([all, n, unit]) => {
      return `"${all}": say counted time above 10 in English: "${n} ${TIME_UNIT_EN[unit!.toLowerCase()]![1]}" (${GUIDE} §10)`;
    }),
    ...[...text.matchAll(ages)].map(([all, n]) => `"${all}": write ages with "anyos": "${n} anyos" (${GUIDE} §10)`),
  ];
}

/** Grammar issues in one piece of Tagalog text. Spoken text (`narration`) also writes 1–10 as words; labels and titles may keep figures. */
export function tagalogIssues(text: string, opts: { narration?: boolean } = {}): string[] {
  const narration = opts.narration ?? false;
  return [...particleIssues(text), ...(narration ? smallNumberIssues(text) : []), ...numberLinkerIssues(text, narration), ...timeCountIssues(text), ...hyphenIssues(text), ...ctaIssues(text)];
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
  const spoken = (label: string) => /^(?:hook|shoutout|outro|beat .*)$/.test(label);
  const perText = texts.flatMap(([label, text]) => tagalogIssues(text, { narration: spoken(label) }).map(i => `${label}: ${i}`));
  const narrationOnly = texts.filter(([label]) => label === "hook" || label.startsWith("beat ") || label.startsWith("scene ") && !label.includes("onScreenText")).map(([, t]) => t).join(" ");
  const acro = narrationOnly ? unexplainedAcronyms(narrationOnly).map(i => `narration: ${i}`) : [];
  return [...perText, ...acro];
}
