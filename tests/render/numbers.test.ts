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
  ["15%", ["fifteen", "percent"]],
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
});
