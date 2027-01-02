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
  eur: ["euro", "euros"],
  gbp: ["pound", "pounds"],
  jpy: ["yen", "yen"],
};

const ORDINALS_1_TO_31 = [
  "", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth",
  "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth",
  "twenty first", "twenty second", "twenty third", "twenty fourth", "twenty fifth", "twenty sixth", "twenty seventh", "twenty eighth", "twenty ninth", "thirtieth",
  "thirty first",
];

// Filipinos say ages in Spanish-derived numbers ("14 anyos" -> "katorse anyos").
const AGE_TL_0_TO_30 = ["", "uno", "dos", "tres", "kuwatro", "singko", "sais", "siyete", "otso", "nuwebe", "diyes",
  "onse", "dose", "trese", "katorse", "kinse", "disisais", "disisiyete", "disiotso", "disinuwebe", "bente",
  "bente uno", "bente dos", "bente tres", "bente kuwatro", "bente singko", "bente sais", "bente siyete", "bente otso", "bente nuwebe", "trenta"];
const AGE_TL_TENS = ["", "", "bente", "trenta", "kuwarenta", "singkuwenta", "sisenta", "setenta", "otsenta", "nobenta"];

/** An age in spoken Filipino (1–199); returns the digits unchanged outside that range. */
export function ageInTagalog(digits: string): string {
  const n = Number(digits);
  if (n < 1 || n > 199) return digits;
  if (n >= 100) return n === 100 ? "siyento" : `siyento ${ageInTagalog(String(n - 100))}`;
  if (n <= 30) return AGE_TL_0_TO_30[n]!;
  const ones = n % 10;
  return AGE_TL_TENS[Math.floor(n / 10)]! + (ones ? ` y ${AGE_TL_0_TO_30[ones]!}` : "");
}

const MONTH_TO_EN: Record<string, string> = {
  january: "January", enero: "January",
  february: "February", pebrero: "February",
  march: "March", marso: "March",
  april: "April", abril: "April",
  may: "May", mayo: "May",
  june: "June", hunyo: "June",
  july: "July", hulyo: "July",
  august: "August", agosto: "August",
  september: "September", setyembre: "September",
  october: "October", oktubre: "October",
  november: "November", nobyembre: "November",
  december: "December", disyembre: "December",
};

const TAGALOG_MONTH_TO_EN: Record<string, string> = {
  enero: "January",
  pebrero: "February",
  marso: "March",
  abril: "April",
  mayo: "May",
  hunyo: "June",
  hulyo: "July",
  agosto: "August",
  setyembre: "September",
  oktubre: "October",
  nobyembre: "November",
  disyembre: "December",
};

const TAGALOG_MONTH_RE = new RegExp(`\\b(${Object.keys(TAGALOG_MONTH_TO_EN).join("|")})\\b`, "gi");

const MONTH_BY_NUM = [
  "", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const DECADE_PLURAL: Record<number, string> = {
  0: "hundreds", 20: "twenties", 30: "thirties", 40: "forties",
  50: "fifties", 60: "sixties", 70: "seventies", 80: "eighties", 90: "nineties",
};

const MONTH_RE_PART = Object.keys(MONTH_TO_EN).join("|");

/** Spell a numeric string digit-by-digit in English ("7653" -> "seven six five three", "11211" -> "one one two one one"). */
export function spellDigits(digits: string): string {
  return [...digits.replace(/\D/g, "")].map(d => ONES[Number(d)]!).join(" ");
}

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
/** Wraps a date that must be spoken in English (see `markEnglishDates`). The ElevenLabs synthesizer voices it as its own English request. */
export const EN_OPEN = "⟦";
export const EN_CLOSE = "⟧";
export const stripEnglishMarks = (text: string): string => text.replace(/[⟦⟧]/g, "");

export type ExpandOpts = {
  /** Wrap month dates ("March 2025", "March 5, 2025", "5 March 2025", "2025-03-05") in EN_OPEN/EN_CLOSE so a Tagalog voice
   * can't localize them ("Marso dalawang libo...") — the text is otherwise identical. */
  markEnglishDates?: boolean;
  /** Pronounce calendar day numbers as cardinals instead of ordinals ("December 1" -> "December one",
   * "December 31" -> "December thirty one"), matching natural spoken Filipino Taglish. */
  cardinalDates?: boolean;
};

export function expandNumbersForTts(text: string, opts: ExpandOpts = {}): string {
  const en = (s: string) => (opts.markEnglishDates ? `${EN_OPEN}${s}${EN_CLOSE}` : s);
  const dayWord = (day: number) => (opts.cardinalDates ? cardinal(day).join(" ") : ORDINALS_1_TO_31[day]!);
  // 0. Ages in Filipino, before any English expansion (captions keep the figure):
  //    "14 anyos" / "14-anyos" -> "katorse anyos", "14–16 anyos" -> "katorse hanggang disisais anyos", "edad na 14" -> "edad na katorse"
  text = text
    .replace(
      /(?<![\p{L}\d.,$€£₱¥-])(\d{1,3})(?:(\s*[–-]\s*|\s+(?:hanggang|o|at)\s+)(\d{1,3}))?(?:\s+|-)(anyos)(?!\p{L})/giu,
      (_m, a: string, sep: string | undefined, b: string | undefined, noun: string) =>
        `${ageInTagalog(a)}${b ? `${/[–-]/.test(sep!) ? " hanggang " : sep}${ageInTagalog(b)}` : ""} ${noun}`,
    )
    .replace(/(?<!\p{L})(edad\s+(?:na\s+)?)(\d{1,3})(?![\p{L}\d%–-]|[.,]\d)/giu, (_m, lead: string, a: string) => `${lead}${ageInTagalog(a)}`);

  // 1. Republic Act numbers are pronounced digit-by-digit in English:
  //    "Republic Act 123" -> "Republic Act one two three"
  //    "Republic Act No. 7653 at 11211" -> "Republic Act number seven six five three at one one two one one"
  //    "R.A. 7653" / "RA 11211" -> "R A seven six five three" / "R A one one two one one"
  let out = text.replace(
    /\b(Republic\s+Act|R\.?A\.?)(\s+No\.?)?\s+(\d+)(?:(\s+(?:at|and|&)\s+|\s*,\s*)(\d+))?\b/gi,
    (_m, rawPrefix: string, rawNo: string | undefined, firstNum: string, sep: string | undefined, secondNum: string | undefined) => {
      const prefix = /^r/i.test(rawPrefix) && rawPrefix.length <= 4 ? "R A" : "Republic Act";
      const noPart = rawNo ? " number" : "";
      const firstSpoken = spellDigits(firstNum);
      const secondPart = sep && secondNum ? `${sep}${spellDigits(secondNum)}` : "";
      return `${prefix}${noPart} ${firstSpoken}${secondPart}`;
    },
  );

  // 2. Dates in English:
  //    - ISO dates: "2008-11-14" -> "November fourteenth, two thousand eight"
  out = out.replace(
    /\b((?:1[1-9]|20)\d{2})-(\d{2})-(\d{2})\b/g,
    (m, y: string, mo: string, d: string) => {
      const mNum = Number(mo);
      const dNum = Number(d);
      if (mNum < 1 || mNum > 12 || dNum < 1 || dNum > 31) return m;
      return en(`${MONTH_BY_NUM[mNum]!} ${dayWord(dNum)}, ${numberToWords(y).join(" ")}`);
    },
  );
  //    - Decades: "1920s" -> "nineteen twenties", "2000s" -> "two thousands"
  out = out.replace(
    /\b((?:1[1-9]|20)\d)0s\b/g,
    (m, prefix: string) => {
      const yr = Number(`${prefix}0`);
      const cent = Math.floor(yr / 100);
      const dec = yr % 100;
      if (yr === 2000) return "two thousands";
      const decWord = DECADE_PLURAL[dec];
      return decWord ? `${cardinal(cent).join(" ")} ${decWord}` : m;
    },
  );
  //    - Year ranges: "1942–1945" / "1942-1945" -> "nineteen forty two to nineteen forty five"
  out = out.replace(
    /\b((?:1[1-9]|20)\d{2})\s*[–-]\s*((?:1[1-9]|20)\d{2})\b/g,
    (_m, y1: string, y2: string) => `${numberToWords(y1).join(" ")} to ${numberToWords(y2).join(" ")}`,
  );
  //    - Day-first dates: "12 June 1898" / "12 Hunyo 1898" -> "June twelfth, eighteen ninety eight"
  out = out.replace(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_RE_PART})\\s+((?:1[1-9]|20)\\d{2})\\b`, "gi"),
    (m, rawDay: string, rawMonth: string, year: string) => {
      const day = Number(rawDay);
      if (day < 1 || day > 31) return m;
      const monthEn = MONTH_TO_EN[rawMonth.toLowerCase()] ?? rawMonth;
      return en(`${monthEn} ${dayWord(day)}, ${numberToWords(year).join(" ")}`);
    },
  );
  //    - Month + Day + Year as one marked span (same words as the two rules below): "March 5, 2025" -> "March fifth, twenty twenty five"
  if (opts.markEnglishDates) {
    out = out.replace(
      new RegExp(`\\b(${MONTH_RE_PART})\\s+(\\d{1,2})(?:st|nd|rd|th)?(,?)\\s+((?:1[1-9]|20)\\d{2})\\b`, "gi"),
      (m, rawMonth: string, rawDay: string, comma: string, year: string) => {
        const day = Number(rawDay);
        if (day < 1 || day > 31) return m;
        return en(`${MONTH_TO_EN[rawMonth.toLowerCase()] ?? rawMonth} ${dayWord(day)}${comma} ${numberToWords(year).join(" ")}`);
      },
    );
  }
  //    - Month + Day (+ optional Year): "June 12, 1898" / "Enero 15, 2009" -> "June twelfth, eighteen ninety eight"
  out = out.replace(
    new RegExp(`\\b(${MONTH_RE_PART})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\s+(?:second|minute|hour|day|week|month|year)s?\\b)(?=\\s*,|\\s+(?:1[1-9]|20)\\d{2}\\b|$|[\\s.,!?;:])`, "gi"),
    (m, rawMonth: string, rawDay: string) => {
      const day = Number(rawDay);
      if (day < 1 || day > 31) return m;
      const monthEn = MONTH_TO_EN[rawMonth.toLowerCase()] ?? rawMonth;
      return en(`${monthEn} ${dayWord(day)}`);
    },
  );
  //    - Month + Year (without day): "Nobyembre 2008" / "November 2008" -> "November two thousand eight"
  out = out.replace(
    new RegExp(`\\b(${MONTH_RE_PART})\\s+((?:1[1-9]|20)\\d{2})\\b`, "gi"),
    (_m, rawMonth: string, year: string) => en(`${MONTH_TO_EN[rawMonth.toLowerCase()] ?? rawMonth} ${numberToWords(year).join(" ")}`),
  );
  //    - Any remaining standalone Tagalog month names -> English ("mula Enero hanggang Marso" -> "mula January hanggang March")
  out = out.replace(TAGALOG_MONTH_RE, (m) => TAGALOG_MONTH_TO_EN[m.toLowerCase()] ?? m);

  // 3. Numeric monetary figures in English:
  //    "$5 million" / "₱130 billion" / "₱130 bilyon" / "PHP 1.5 billion" -> "one hundred thirty billion pesos"
  out = out.replace(
    /([$€£₱¥]|\b(?:PHP|USD|EUR|GBP|JPY)\s+)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s+(thousand|libo|million|milyon|billion|bilyon|trillion|trilyon)\b/gi,
    (_m, rawCurr: string, intPart: string, frac: string | undefined, rawScale: string) => {
      const base = numberToWords(frac ? `${intPart}.${frac}` : intPart);
      const currKey = rawCurr.trim().toLowerCase();
      const currWords = CURRENCY_NAME[currKey] ?? CURRENCY_NAME[rawCurr.trim()];
      const scale = SCALE_WORD[rawScale.toLowerCase()];
      if (!base.length || !currWords || !scale) return _m;
      return `${base.join(" ")} ${scale} ${currWords[1]}`;
    },
  );
  //    "PHP 1,000" / "USD 500" / "EUR 200" without a scale word
  out = out.replace(
    /\b(PHP|USD|EUR|GBP|JPY)\s+(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?([KMBT])?\b/gi,
    (_m, rawCurr: string, intPart: string, frac: string | undefined, mag: string | undefined) => {
      const symMap: Record<string, string> = { php: "₱", usd: "$", eur: "€", gbp: "£", jpy: "¥" };
      const sym = symMap[rawCurr.toLowerCase()] ?? "$";
      const words = numberToWords(`${sym}${intPart}${frac ? `.${frac}` : ""}${mag ?? ""}`);
      return words.length ? words.join(" ") : _m;
    },
  );
  //    Numeric + Tagalog "piso" -> English "peso"/"pesos" ("75 piso" -> "seventy five pesos")
  out = out.replace(
    /\b(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s+piso\b/gi,
    (_m, intPart: string, frac: string | undefined) => {
      const words = numberToWords(`₱${intPart}${frac ? `.${frac}` : ""}`);
      return words.length ? words.join(" ") : _m;
    },
  );

  // 4. Numeric percentages in English:
  //    Percentage ranges: "2–4%" / "2-4%" -> "two to four percent"
  out = out.replace(
    /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*[–-]\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(?:%|\b(?:percent|porsyento|porsiyento)\b)/gi,
    (_m, i1: string, f1: string | undefined, i2: string, f2: string | undefined) => {
      const w1 = numberToWords(f1 ? `${i1}.${f1}` : i1);
      const w2 = numberToWords(f2 ? `${i2}.${f2}` : i2);
      return w1.length && w2.length ? `${w1.join(" ")} to ${w2.join(" ")} percent` : _m;
    },
  );
  //    Spaced percentages & Tagalog percentage words ("15.5 %", "15.5 porsyento", "15 porsiyento")
  out = out.replace(
    /(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?\s*(?:%|\b(?:porsyento|porsiyento)\b)/gi,
    (_m, intPart: string, frac: string | undefined) => {
      const words = numberToWords(`${intPart}${frac ? `.${frac}` : ""}%`);
      return words.length ? words.join(" ") : _m;
    },
  );

  // 5. Tagalog scale words after plain numbers ("17.54 milyon" -> "seventeen point five four million")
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
