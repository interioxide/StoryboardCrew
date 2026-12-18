import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_STYLE } from "../../src/config/style.js";
import { alignWords } from "../../src/render/align.js";
import { buildPlan } from "../../src/render/plan.js";
import type { SceneAudio } from "../../src/render/types.js";
import { sceneWarnings } from "../../src/script/checks.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import {
  evaluateNumberTicker,
  formatNumberParts,
  tickerEase,
  type PlannedNumberTickerInput,
} from "../../remotion/lib/numberTicker.js";

test("formatNumberParts handles integers, thousands separators, decimals, and negatives", () => {
  expect(formatNumberParts(15, 0)).toEqual([
    { kind: "digit", place: 1, char: "1" },
    { kind: "digit", place: 0, char: "5" },
  ]);
  expect(formatNumberParts(12500, 0)).toEqual([
    { kind: "digit", place: 4, char: "1" },
    { kind: "digit", place: 3, char: "2" },
    { kind: "sep", char: "," },
    { kind: "digit", place: 2, char: "5" },
    { kind: "digit", place: 1, char: "0" },
    { kind: "digit", place: 0, char: "0" },
  ]);
  expect(formatNumberParts(-79.6, 1)).toEqual([
    { kind: "sign", char: "-" },
    { kind: "digit", place: 1, char: "7" },
    { kind: "digit", place: 0, char: "9" },
    { kind: "sep", char: "." },
    { kind: "digit", place: -1, char: "6" },
  ]);
});

test("tickerEase is clamped and monotonic between 0 and 1", () => {
  expect(tickerEase(-0.5)).toBe(0);
  expect(tickerEase(0)).toBe(0);
  expect(tickerEase(1)).toBe(1);
  expect(tickerEase(1.5)).toBe(1);
  expect(tickerEase(0.5)).toBeGreaterThan(tickerEase(0.2));
});

test("evaluateNumberTicker lands on exact from/value, rolls smoothly, and fades out at endFrame", () => {
  const ticker: PlannedNumberTickerInput = {
    from: 0,
    value: 15,
    durationS: 0.9,
    position: "upper-center",
    startFrame: 10,
    durationFrames: 27,
    endFrame: 50,
  };

  expect(evaluateNumberTicker(ticker, 9, 30).visible).toBe(false);

  const atStart = evaluateNumberTicker(ticker, 10, 30);
  expect(atStart.visible).toBe(true);
  expect(atStart.currentValue).toBe(0);
  expect(atStart.parts.filter(p => p.kind === "digit").map(p => p.digit)).toEqual([0]);

  const mid = evaluateNumberTicker(ticker, 18, 30);
  expect(mid.visible).toBe(true);
  expect(mid.currentValue).toBeGreaterThan(0);
  expect(mid.currentValue).toBeLessThan(15);

  const atDone = evaluateNumberTicker(ticker, 37, 30);
  expect(atDone.visible).toBe(true);
  expect(atDone.currentValue).toBe(15);
  expect(atDone.opacity).toBe(1);
  expect(atDone.parts.filter(p => p.kind === "digit").map(p => p.digit)).toEqual([1, 5]);

  const fadingOut = evaluateNumberTicker(ticker, 48, 30);
  expect(fadingOut.visible).toBe(true);
  expect(fadingOut.opacity).toBeLessThan(1);

  expect(evaluateNumberTicker(ticker, 50, 30).visible).toBe(false);
});

test("evaluateNumberTicker caps spin for huge deltas to avoid strobing", () => {
  const big: PlannedNumberTickerInput = {
    from: 0,
    value: 50000,
    durationS: 0.9,
    position: "upper-center",
    startFrame: 0,
    durationFrames: 27,
  };
  const mid = evaluateNumberTicker(big, 13, 30);
  const ones = mid.parts.find(p => p.kind === "digit" && p.place === 0);
  expect(ones?.kind).toBe("digit");
  expect(evaluateNumberTicker(big, 27, 30).currentValue).toBe(50000);
});

test("evaluateNumberTicker never overshoots higher-place digits past target", () => {
  const ticker: PlannedNumberTickerInput = {
    from: 0,
    value: 15,
    durationS: 0.9,
    position: "upper-center",
    startFrame: 0,
    durationFrames: 27,
  };
  for (let f = 0; f <= 27; f++) {
    const ev = evaluateNumberTicker(ticker, f, 30);
    const tens = ev.parts.find(p => p.kind === "digit" && p.place === 1);
    if (tens && tens.kind === "digit") {
      expect(tens.digit).toBeLessThanOrEqual(1);
      expect(tens.nextDigit).toBeLessThanOrEqual(1);
    }
  }

  const unchangedTens: PlannedNumberTickerInput = {
    from: 12,
    value: 15,
    durationS: 0.5,
    position: "upper-center",
    startFrame: 0,
    durationFrames: 15,
  };
  const mid = evaluateNumberTicker(unchangedTens, 7, 30);
  const tens = mid.parts.find(p => p.kind === "digit" && p.place === 1);
  expect(tens).toEqual({ kind: "digit", place: 1, digit: 1, nextDigit: 1, fraction: 0, direction: 1 });
});

test("evaluateNumberTicker rolls smoothly downward for both small and large negative deltas", () => {
  const smallDown: PlannedNumberTickerInput = {
    from: 15,
    value: 0,
    durationS: 0.9,
    position: "upper-center",
    startFrame: 0,
    durationFrames: 27,
  };
  const early = evaluateNumberTicker(smallDown, 1, 30);
  const onesEarly = early.parts.find(p => p.kind === "digit" && p.place === 0);
  expect(onesEarly?.kind).toBe("digit");
  if (onesEarly?.kind === "digit") {
    expect(onesEarly.direction).toBe(-1);
    expect(onesEarly.nextDigit).toBe((onesEarly.digit + 9) % 10);
  }
  expect(evaluateNumberTicker(smallDown, 27, 30).currentValue).toBe(0);

  const bigDown: PlannedNumberTickerInput = {
    from: 200,
    value: 3,
    durationS: 1.1,
    position: "upper-center",
    startFrame: 0,
    durationFrames: 33,
  };
  for (let f = 1; f < 33; f++) {
    const ev = evaluateNumberTicker(bigDown, f, 30);
    const ones = ev.parts.find(p => p.kind === "digit" && p.place === 0);
    expect(ones?.kind).toBe("digit");
    if (ones?.kind === "digit") {
      expect(ones.direction).toBe(-1);
      expect(ones.nextDigit).toBe((ones.digit + 9) % 10);
      expect(ones.fraction).toBeGreaterThanOrEqual(0);
      expect(ones.fraction).toBeLessThan(1);
    }
  }
  const done = evaluateNumberTicker(bigDown, 33, 30);
  expect(done.currentValue).toBe(3);
  expect(done.parts.filter(p => p.kind === "digit").map(p => p.digit)).toEqual([3]);
});

test("buildPlan resolves numberTickers atWord timing and hands off same-position tickers", () => {
  const script = ScriptJsonSchema.parse(JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8")));
  script.scenes[1]!.numberTickers = [
    { from: 0, value: 16, suffix: " boto", atWord: 1, durationS: 0.8, position: "upper-center" },
    { from: 16, value: 15, suffix: " boto", atWord: 4, durationS: 0.8, position: "upper-center" },
  ];
  const audio: SceneAudio[] = script.scenes.map(s => ({
    id: s.id,
    audioSeconds: 4,
    words: alignWords(s.narration, [], 4000).words,
  }));
  const plan = buildPlan(script, DEFAULT_STYLE, audio, null);
  const tickers = plan.scenes[1]!.numberTickers!;
  expect(tickers).toHaveLength(2);
  expect(tickers[0]!.startFrame).toBeGreaterThan(0);
  expect(tickers[1]!.startFrame).toBeGreaterThan(tickers[0]!.startFrame);
  expect(tickers[0]!.endFrame).toBe(tickers[1]!.startFrame);
});

test("sceneWarnings flags out-of-bounds numberTickers.atWord", () => {
  const script = ScriptJsonSchema.parse(JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8")));
  script.scenes[1]!.numberTickers = [{ from: 0, value: 15, atWord: 99, durationS: 0.9, position: "upper-center" }];
  const warns = sceneWarnings(script);
  expect(warns.some(w => w.includes("numberTickers[0].atWord=99"))).toBe(true);
});
