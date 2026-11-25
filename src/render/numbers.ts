const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const SCALES: [number, string][] = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];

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

/** Spoken words for a numeric token as whisper might write it ("2025", "40,000", "$5", "15%", "1.5"); [] if not numeric. */
export function numberToWords(token: string): string[] {
  const m = /^(\$)?(\d[\d,]*)(?:\.(\d+))?(%)?$/.exec(token);
  if (!m) return [];
  const [, dollar, intPart, frac, pct] = m;
  const digits = intPart!.replace(/,/g, "");
  const n = Number(digits);
  let words: string[];
  const yearLike = !intPart!.includes(",") && !frac && !dollar && !pct && digits.length === 4 && n >= 1100 && n <= 2099;
  if (yearLike && n % 100 >= 10) words = [...cardinal(Math.floor(n / 100)), ...cardinal(n % 100)];
  else if (yearLike && n % 100 === 0 && n % 1000 !== 0) words = [...cardinal(n / 100), "hundred"];
  else words = cardinal(n);
  if (frac) words.push("point", ...[...frac].map(d => ONES[Number(d)]!));
  if (pct) words.push("percent");
  if (dollar) words.push(n === 1 && !frac ? "dollar" : "dollars");
  return words;
}
