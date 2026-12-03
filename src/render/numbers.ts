const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: [number, string][] = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];

const CURRENCY_NAME: Record<string, [string, string]> = {
  $: ["dollar", "dollars"],
  "€": ["euro", "euros"],
  "£": ["pound", "pounds"],
  "₱": ["peso", "pesos"],
  "¥": ["yen", "yen"],
  php: ["peso", "pesos"],
  usd: ["dollar", "dollars"],
};

const SCALE_WORD: Record<string, string> = {
  thousand: "thousand",
  libo: "thousand",
  million: "million",
  milyon: "million",
  billion: "billion",
  bilyon: "billion",
  trillion: "trillion",
  trilyon: "trillion",
};

const MAG_SUFFIX: Record<string, string> = {
  k: "thousand",
  m: "million",
  b: "billion",
  t: "trillion",
};

const UNIT_SUFFIX: Record<string, [string, string]> = {
  km: ["kilometer", "kilometers"],
  mi: ["mile", "miles"],
  m: ["meter", "meters"],
  cm: ["centimeter", "centimeters"],
  mm: ["millimeter", "millimeters"],
  nm: ["nanometer", "nanometers"],
  ft: ["foot", "feet"],
  in: ["inch", "inches"],
  kg: ["kilogram", "kilograms"],
  lb: ["pound", "pounds"],
  lbs: ["pound", "pounds"],
  mph: ["mile per hour", "miles per hour"],
  kph: ["kilometer per hour", "kilometers per hour"],
};

function under1000(n: number): string[] {
  const out: string[] = [];
  if (n >= 100) { out.push(ONES[Math.floor(n / 100)]!, "hundred"); n %= 100; }
  if (n >= 20) { out.push(TENS[Math.floor(n / 10)]!); n %= 10; if (n) out.push(ONES[n]!); }
  else if (n > 0) out.push(ONES[n]!);
  return out;
}

export function cardinal(n: number): string[] {
  if (n === 0) return ["zero"];
  const out: string[] = [];
  for (const [v, name] of SCALES) {
    if (n >= v) { out.push(...under1000(Math.floor(n / v)), name); n %= v; }
  }
  out.push(...under1000(n));
  return out;
}

/**
 * Spoken words for a numeric token ("2026", "1946", "1905", "40,000", "$700", "₱130B", "$1.5M", "15%", "50km", "3nm");
 * returns [] if not numeric.
 */
export function numberToWords(token: string): string[] {
  const m = /^([$€£₱¥])?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(%|[KMBT]|km|mi|cm|mm|nm|ft|kg|lbs?|mph|kph|m)?$/i.exec(token);
  if (!m) return [];
  const [, curr, intPart, frac, rawSuffix] = m;
  const digits = intPart!.replace(/,/g, "");
  const n = Number(digits);
  if (!Number.isFinite(n)) return [];

  const suffix = rawSuffix ?? "";
  const suffixLower = suffix.toLowerCase();
  const isPct = suffix === "%";
  const magWord = !isPct && /^[kmbt]$/i.test(suffix) && (curr || suffix === suffix.toUpperCase())
    ? MAG_SUFFIX[suffixLower]
    : undefined;
  const unitPair = !isPct && !magWord && suffixLower ? UNIT_SUFFIX[suffixLower] : undefined;

  // Reject single lowercase "k"/"b"/"t" without currency (unless known unit like "m")
  if (rawSuffix && !isPct && !magWord && !unitPair) return [];

  let words: string[];
  const yearLike = !intPart!.includes(",") && !frac && !curr && !rawSuffix && digits.length === 4 && n >= 1100 && n <= 2099;
  if (yearLike && n % 100 >= 10) words = [...cardinal(Math.floor(n / 100)), ...cardinal(n % 100)];
  else if (yearLike && n % 100 === 0 && n % 1000 !== 0) words = [...cardinal(n / 100), "hundred"];
  else if (yearLike && n % 100 > 0 && n % 100 < 10 && Math.floor(n / 100) !== 20)
    words = [...cardinal(Math.floor(n / 100)), "oh", ...cardinal(n % 100)];
  else words = cardinal(n);

  if (frac) words.push("point", ...[...frac].map(d => ONES[Number(d)]!));
  if (magWord) words.push(magWord);
  if (isPct) words.push("percent");
  if (curr && CURRENCY_NAME[curr]) {
    const [sing, plur] = CURRENCY_NAME[curr]!;
    words.push(n === 1 && !frac && !magWord ? sing : plur);
  }
  if (unitPair) {
    const [sing, plur] = unitPair;
    words.push(...(n === 1 && !frac ? sing : plur).split(" "));
  }
  return words;
}

const TOKEN_NUM_RE = /(^|[\s(["'“‘—–*-])([$€£₱¥]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:%|[KMBT]|km|mi|cm|mm|nm|ft|kg|lbs?|mph|kph|m)?)(?=$|[\s.,!?;:)"'”’…—–*-])/gi;

/**
 * Expands numeric tokens inside a sentence into spoken English for TTS (e.g. "2026" -> "twenty twenty six",
 * "$700" -> "seven hundred dollars", "₱130 billion" -> "one hundred thirty billion pesos", "15.5%" -> "fifteen point five percent"),
 * while leaving written scripts & captions numeric.
 */
export function expandNumbersForTts(text: string): string {
  // Handle "$5 million" / "₱130 billion" / "₱130 bilyon" / "PHP 1.5 billion" so currency lands after the scale ("one hundred thirty billion pesos")
  let out = text.replace(
    /([$€£₱¥]|\b(?:PHP|USD)\s+)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s+(thousand|libo|million|milyon|billion|bilyon|trillion|trilyon)\b/gi,
    (_m, rawCurr: string, intPart: string, frac: string | undefined, rawScale: string) => {
      const base = numberToWords(frac ? `${intPart}.${frac}` : intPart);
      const currKey = rawCurr.trim().toLowerCase();
      const currWords = CURRENCY_NAME[currKey] ?? CURRENCY_NAME[rawCurr.trim()];
      const scale = SCALE_WORD[rawScale.toLowerCase()];
      if (!base.length || !currWords || !scale) return _m;
      return `${base.join(" ")} ${scale} ${currWords[1]}`;
    },
  );
  // Handle "PHP 1,000" / "USD 500" without a scale word
  out = out.replace(
    /\b(PHP|USD)\s+(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?([KMBT])?\b/gi,
    (_m, rawCurr: string, intPart: string, frac: string | undefined, mag: string | undefined) => {
      const sym = rawCurr.toLowerCase() === "php" ? "₱" : "$";
      const words = numberToWords(`${sym}${intPart}${frac ? `.${frac}` : ""}${mag ?? ""}`);
      return words.length ? words.join(" ") : _m;
    },
  );
  // Handle spaced percentages & Tagalog percentage words ("15.5 %", "15.5 porsyento", "15 porsiyento")
  out = out.replace(
    /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(?:%|\b(?:porsyento|porsiyento)\b)/gi,
    (_m, intPart: string, frac: string | undefined) => {
      const words = numberToWords(`${intPart}${frac ? `.${frac}` : ""}%`);
      return words.length ? words.join(" ") : _m;
    },
  );
  // Handle Tagalog scale words after plain numbers ("17.54 milyon" -> "seventeen point five four million")
  out = out.replace(
    /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s+(libo|milyon|bilyon|trilyon)\b/gi,
    (_m, intPart: string, frac: string | undefined, rawScale: string) => {
      const base = numberToWords(frac ? `${intPart}.${frac}` : intPart);
      const scale = SCALE_WORD[rawScale.toLowerCase()];
      if (!base.length || !scale) return _m;
      return `${base.join(" ")} ${scale}`;
    },
  );
  out = out.replace(TOKEN_NUM_RE, (_m, lead: string, tok: string) => {
    const words = numberToWords(tok);
    return words.length ? `${lead}${words.join(" ")}` : `${lead}${tok}`;
  });
  return out;
}
