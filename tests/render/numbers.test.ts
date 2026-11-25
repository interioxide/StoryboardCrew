import { test, expect } from "vitest";
import { numberToWords } from "../../src/render/numbers.js";

test.each([
  ["2025", ["twenty", "twenty", "five"]],
  ["1666", ["sixteen", "sixty", "six"]],
  ["2005", ["two", "thousand", "five"]],
  ["2000", ["two", "thousand"]],
  ["40,000", ["forty", "thousand"]],
  ["13,200", ["thirteen", "thousand", "two", "hundred"]],
  ["$5", ["five", "dollars"]],
  ["15%", ["fifteen", "percent"]],
  ["100", ["one", "hundred"]],
  ["7", ["seven"]],
  ["hello", []],
])("numberToWords(%s)", (tok, expected) => expect(numberToWords(tok)).toEqual(expected));
