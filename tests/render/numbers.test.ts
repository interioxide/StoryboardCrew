import { test, expect } from "vitest";
import { expandNumbersForTts, numberToWords } from "../../src/render/numbers.js";

test.each([
  ["2025", ["twenty", "twenty", "five"]],
  ["2026", ["twenty", "twenty", "six"]],
  ["1946", ["nineteen", "forty", "six"]],
  ["1905", ["nineteen", "oh", "five"]],
  ["1666", ["sixteen", "sixty", "six"]],
  ["2005", ["two", "thousand", "five"]],
  ["2000", ["two", "thousand"]],
  ["40,000", ["forty", "thousand"]],
  ["13,200", ["thirteen", "thousand", "two", "hundred"]],
  ["$5", ["five", "dollars"]],
  ["$700", ["seven", "hundred", "dollars"]],
  ["$1.5M", ["one", "point", "five", "million", "dollars"]],
  ["₱0", ["zero", "pesos"]],
  ["₱1", ["one", "peso"]],
  ["₱500", ["five", "hundred", "pesos"]],
  ["₱13,873", ["thirteen", "thousand", "eight", "hundred", "seventy", "three", "pesos"]],
  ["₱130B", ["one", "hundred", "thirty", "billion", "pesos"]],
  ["15%", ["fifteen", "percent"]],
  ["15.5%", ["fifteen", "point", "five", "percent"]],
  ["50km", ["fifty", "kilometers"]],
  ["3nm", ["three", "nanometers"]],
  ["60mph", ["sixty", "miles", "per", "hour"]],
  ["100", ["one", "hundred"]],
  ["7", ["seven"]],
  ["hello", []],
])("numberToWords(%s)", (tok, expected) => expect(numberToWords(tok)).toEqual(expected));

test("expandNumbersForTts turns written figures into natural spoken English", () => {
  expect(expandNumbersForTts("In 2026, a $700 phone beats a 1946 machine with 18,000 tubes.")).toBe(
    "In twenty twenty six, a seven hundred dollars phone beats a nineteen forty six machine with eighteen thousand tubes.",
  );
  expect(expandNumbersForTts("It cost $5 million and ran 50km at 60mph with 3nm chips.")).toBe(
    "It cost five million dollars and ran fifty kilometers at sixty miles per hour with three nanometers chips.",
  );
  expect(expandNumbersForTts("CO2 levels in €50 sensors weighed *30* tons.")).toBe(
    "CO2 levels in fifty euros sensors weighed *thirty* tons.",
  );
  expect(
    expandNumbersForTts(
      "Sa 2025 budget, ₱130 billion ang ayuda, ₱0 sa PhilHealth, habang ₱41.16 billion sa MAIFIP at 15.5% ang nasa poverty line.",
    ),
  ).toBe(
    "Sa twenty twenty five budget, one hundred thirty billion pesos ang ayuda, zero pesos sa PhilHealth, habang forty one point one six billion pesos sa MAIFIP at fifteen point five percent ang nasa poverty line.",
  );
  expect(
    expandNumbersForTts("Umabot sa ₱130 bilyon at PHP 1,000 ang bigay sa 15.5 porsyento o 17.54 milyon na tao."),
  ).toBe(
    "Umabot sa one hundred thirty billion pesos at one thousand pesos ang bigay sa fifteen point five percent o seventeen point five four million na tao.",
  );
});

test("expandNumbersForTts pronounces Republic Act numbers digit-by-digit and dates/monetary/percentages in English", () => {
  expect(expandNumbersForTts("Sa ilalim ng Republic Act 123, bawal ito.")).toBe(
    "Sa ilalim ng Republic Act one two three, bawal ito.",
  );
  expect(expandNumbersForTts("Republic Act 7653 at Republic Act 11211.")).toBe(
    "Republic Act seven six five three at Republic Act one one two one one.",
  );
  expect(expandNumbersForTts("Republic Act No. 7653 at 11211.")).toBe(
    "Republic Act number seven six five three at one one two one one.",
  );
  expect(expandNumbersForTts("R.A. 9003 at RA 10173.")).toBe(
    "R A nine zero zero three at R A one zero one seven three.",
  );
  expect(expandNumbersForTts("Noong Hunyo 12, 1898 at Nobyembre 2008 hanggang 1942–1945.")).toBe(
    "Noong June twelfth, eighteen ninety eight at November two thousand eight hanggang nineteen forty two to nineteen forty five.",
  );
  expect(expandNumbersForTts("Mula Enero hanggang Marso, 12 Hunyo 1898, 2008-11-14, at noong 1920s.")).toBe(
    "Mula January hanggang March, June twelfth, eighteen ninety eight, November fourteenth, two thousand eight, at noong nineteen twenties.",
  );
  expect(expandNumbersForTts("Nasa 2–4% ang inflation at 75 piso ang itlog, EUR 200 ang bayad.")).toBe(
    "Nasa two to four percent ang inflation at seventy five pesos ang itlog, two hundred euros ang bayad.",
  );
});

test("expandNumbersForTts says Tagalog ages in Spanish-derived Filipino numbers", () => {
  expect(expandNumbersForTts("Mga 14 anyos siya.")).toBe("Mga katorse anyos siya.");
  expect(expandNumbersForTts("Wala pa siyang 20 anyos.")).toBe("Wala pa siyang bente anyos.");
  expect(expandNumbersForTts("Ang 18-anyos na dalaga at ang 35 anyos na kuya.")).toBe(
    "Ang disiotso anyos na dalaga at ang trenta y singko anyos na kuya.",
  );
  expect(expandNumbersForTts("Nasa 14–16 anyos, o 21 hanggang 22 anyos.")).toBe(
    "Nasa katorse hanggang disisais anyos, o bente uno hanggang bente dos anyos.",
  );
  expect(expandNumbersForTts("Sa edad na 14, noong 1982.")).toBe("Sa edad na katorse, noong nineteen eighty two.");
  expect(expandNumbersForTts("Umabot siya ng 101 anyos.")).toBe("Umabot siya ng siyento uno anyos.");
});

test("only ages change: durations, counts and years stay in English", () => {
  expect(expandNumbersForTts("42 days, 12 months at 3 years.")).toBe("forty two days, twelve months at three years.");
  // Tagalog "may" (there is) + a duration is not the date May 12
  expect(expandNumbersForTts("May 12 days pa sila.")).toBe("May twelve days pa sila.");
  expect(expandNumbersForTts("Sa 14 na pulis noong 1982.")).toBe("Sa fourteen na pulis noong nineteen eighty two.");
});

test("cardinalDates pronounces calendar day numbers as English cardinals for Tagalog channels", () => {
  const tl = (s: string) => expandNumbersForTts(s, { cardinalDates: true });
  expect(tl("Binura ang araw na December 31.")).toBe("Binura ang araw na December thirty one.");
  expect(tl("Pagkatapos ng December 30, 1844 ay January 1, 1845 na agad.")).toBe(
    "Pagkatapos ng December thirty, eighteen forty four ay January one, eighteen forty five na agad.",
  );
  expect(tl("Noong December 1, 12 Hunyo 1898, at 2008-11-14.")).toBe(
    "Noong December one, June twelve, eighteen ninety eight, at November fourteen, two thousand eight.",
  );
  expect(expandNumbersForTts("Noong January 1, 1845.", { markEnglishDates: true, cardinalDates: true })).toBe(
    "Noong ⟦January one, eighteen forty five⟧.",
  );
});
