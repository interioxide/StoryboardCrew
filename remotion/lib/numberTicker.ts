import type { NumberTickerPosition, NumberTickerSpec } from "../../src/script/scriptJson.js";

export type PlannedNumberTickerInput = Omit<NumberTickerSpec, "from" | "durationS" | "position"> & {
  from: number;
  durationS: number;
  position: NumberTickerPosition;
  startFrame: number;
  durationFrames: number;
  holdFrames?: number;
  endFrame?: number;
};

export type TickerPart =
  | { kind: "sign"; char: "-" }
  | { kind: "sep"; char: "," | "." }
  | {
      kind: "digit";
      /** Power of 10 for this digit column (e.g. 0 for ones, 1 for tens, -1 for tenths). */
      place: number;
      /** Current floor digit 0..9. */
      digit: number;
      /** Next digit 0..9 in the roll direction. */
      nextDigit: number;
      /** Fractional progress 0..1 between `digit` and `nextDigit`. */
      fraction: number;
      /** +1 when rolling upward (counting up), -1 when rolling downward (counting down). */
      direction: 1 | -1;
    };

export type EvaluatedNumberTicker = {
  visible: boolean;
  opacity: number;
  scale: number;
  progress: number;
  currentValue: number;
  parts: TickerPart[];
};

const FADE_FRAMES = 6;
const MAX_ODOMETER_STEPS = 15;

/** Critically-damped / expo-out easing matching NumberFlow's crisp deceleration, exact at 0 and 1. */
export function tickerEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const raw = 1 - Math.pow(2, -10 * t);
  const max = 1 - Math.pow(2, -10);
  return Math.min(1, Math.max(0, raw / max));
}

export function resolveDecimals(from: number, value: number, decimals?: number): number {
  if (decimals !== undefined) return Math.max(0, Math.min(4, Math.round(decimals)));
  const count = (n: number) => {
    const s = String(n);
    const dot = s.indexOf(".");
    return dot < 0 ? 0 : Math.min(4, s.length - dot - 1);
  };
  return Math.max(count(from), count(value));
}

export type FormattedNumberToken =
  | { kind: "sign"; char: "-" }
  | { kind: "sep"; char: "," | "." }
  | { kind: "digit"; place: number; char: string };

/** Splits a number into structured sign, thousands comma, decimal dot, and place-tagged digit tokens. */
export function formatNumberParts(value: number, decimals: number): FormattedNumberToken[] {
  const safeDecimals = Math.max(0, Math.min(4, Math.round(decimals)));
  const neg = value < 0 && Math.abs(value) > 1e-9;
  const abs = Math.abs(value);
  const fixed = abs.toFixed(safeDecimals);
  const [intStr, fracStr] = fixed.split(".");
  const tokens: FormattedNumberToken[] = [];
  if (neg) tokens.push({ kind: "sign", char: "-" });

  const n = intStr!.length;
  for (let i = 0; i < n; i++) {
    const place = n - 1 - i;
    tokens.push({ kind: "digit", place, char: intStr![i]! });
    if (place > 0 && place % 3 === 0) tokens.push({ kind: "sep", char: "," });
  }
  if (fracStr && fracStr.length > 0) {
    tokens.push({ kind: "sep", char: "." });
    for (let i = 0; i < fracStr.length; i++) {
      tokens.push({ kind: "digit", place: -(i + 1), char: fracStr[i]! });
    }
  }
  return tokens;
}

const clamp01 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v);

function evaluateColumnRoll(
  fromAbsSteps: number,
  targetAbsSteps: number,
  localProgress: number,
): { digit: number; nextDigit: number; fraction: number; direction: 1 | -1 } {
  const stepDelta = targetAbsSteps - fromAbsSteps;
  if (stepDelta === 0) {
    const d = ((fromAbsSteps % 10) + 10) % 10;
    return { digit: d, nextDigit: d, fraction: 0, direction: 1 };
  }

  const rollDir: 1 | -1 = stepDelta > 0 ? 1 : -1;
  const totalSteps = Math.abs(stepDelta);

  let continuousRoll: number;
  if (totalSteps <= MAX_ODOMETER_STEPS) {
    continuousRoll = fromAbsSteps + stepDelta * localProgress;
  } else {
    const startDigit = ((fromAbsSteps % 10) + 10) % 10;
    const targetDigit = ((targetAbsSteps % 10) + 10) % 10;
    const signedWrapDelta =
      rollDir === 1
        ? (targetDigit - startDigit + 10) % 10
        : (startDigit - targetDigit + 10) % 10;
    const cappedSteps = 10 + signedWrapDelta;
    continuousRoll = startDigit + rollDir * cappedSteps * localProgress;
  }

  if (rollDir === 1) {
    const floorStep = Math.floor(continuousRoll);
    const fraction = continuousRoll - floorStep;
    const digit = ((floorStep % 10) + 10) % 10;
    const nextDigit = (digit + 1) % 10;
    return { digit, nextDigit, fraction, direction: 1 };
  }

  const ceilStep = Math.ceil(continuousRoll);
  const fraction = ceilStep - continuousRoll;
  const digit = ((ceilStep % 10) + 10) % 10;
  const nextDigit = (digit + 9) % 10;
  return { digit, nextDigit, fraction, direction: -1 };
}

/**
 * Evaluates a planned NumberTicker deterministically from the scene-local frame.
 * Returns per-digit rolling reel offsets with an anti-strobe cap for large deltas.
 */
export function evaluateNumberTicker(
  ticker: PlannedNumberTickerInput,
  frame: number,
  _fps: number,
): EvaluatedNumberTicker {
  const decimals = resolveDecimals(ticker.from, ticker.value, ticker.decimals);
  const endFrame = ticker.endFrame ?? (ticker.holdFrames !== undefined ? ticker.startFrame + ticker.holdFrames : undefined);

  if (frame < ticker.startFrame || (endFrame !== undefined && frame >= endFrame)) {
    return {
      visible: false,
      opacity: 0,
      scale: 0.88,
      progress: 0,
      currentValue: ticker.from,
      parts: [],
    };
  }

  const age = frame - ticker.startFrame;
  const enterT = clamp01(age / FADE_FRAMES);
  const enterOpacity = enterT;
  const enterScale = 0.88 + 0.12 * (1 - Math.pow(1 - enterT, 3));

  let exitOpacity = 1;
  if (endFrame !== undefined) {
    const remaining = endFrame - frame;
    if (remaining < FADE_FRAMES) {
      exitOpacity = clamp01(remaining / FADE_FRAMES);
    }
  }

  const rawT = ticker.durationFrames <= 0 ? 1 : clamp01(age / ticker.durationFrames);
  const progress = tickerEase(rawT);
  const currentValue = ticker.from + (ticker.value - ticker.from) * progress;

  // Determine the displayed token structure from the rounded current value at intermediate frames,
  // snapping cleanly to `from` at progress=0 and `value` at progress=1.
  const displayValue = progress <= 0 ? ticker.from : progress >= 1 ? ticker.value : currentValue;
  const tokens = formatNumberParts(displayValue, decimals);
  const delta = ticker.value - ticker.from;
  const crossesZero = ticker.from * ticker.value < 0;
  const zeroProgress = crossesZero ? Math.abs(ticker.from) / Math.abs(delta) : 0;

  const parts: TickerPart[] = tokens.map(tok => {
    if (tok.kind !== "digit") return tok;

    if (progress <= 0 || progress >= 1 || Math.abs(delta) < 1e-9) {
      const d = Number(tok.char);
      return { kind: "digit", place: tok.place, digit: d, nextDigit: d, fraction: 0, direction: delta >= 0 ? 1 : -1 };
    }

    const stepSize = Math.pow(10, tok.place);
    const startAbsSteps = Math.floor(Math.abs(ticker.from) / stepSize + 1e-9);
    const targetAbsSteps = Math.floor(Math.abs(ticker.value) / stepSize + 1e-9);

    const roll = crossesZero
      ? progress < zeroProgress
        ? evaluateColumnRoll(startAbsSteps, 0, clamp01(progress / zeroProgress))
        : evaluateColumnRoll(0, targetAbsSteps, clamp01((progress - zeroProgress) / (1 - zeroProgress)))
      : evaluateColumnRoll(startAbsSteps, targetAbsSteps, progress);

    return {
      kind: "digit",
      place: tok.place,
      ...roll,
    };
  });

  return {
    visible: true,
    opacity: enterOpacity * exitOpacity,
    scale: enterScale,
    progress,
    currentValue: displayValue,
    parts,
  };
}
