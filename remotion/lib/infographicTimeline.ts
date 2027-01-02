/**
 * Infographic element timing: when each bar, series, event, step, side or value of an infographic
 * template starts its entrance, and when the template exits. Pure (no React, no DOM) so the planner
 * (`src/render/plan.ts`) resolves it once per scene and tests can check it in Node.
 */

/** The infographic template category (mirrors `"category": "infographic"` in config/templates.json). */
export const INFOGRAPHIC_TEMPLATES = new Set([
  "data-chart",
  "size_comparison",
  "stat-pop",
  "timeline",
  "comparison-split",
  "then-vs-now",
  "myth_vs_fact",
  "did-you-know",
  "map-pin",
  "ranking-race",
  "gauge",
  "process-flow",
  "pictogram",
]);

/** Templates added by the cinematic infographic change; they draw in `full` + `cinematic` like data-chart. */
export const NEW_INFOGRAPHIC_TEMPLATES = new Set(["ranking-race", "gauge", "process-flow", "pictogram"]);

export type InfographicTiming = {
  /** Scene-local frame the card itself reveals on. */
  reveal: number;
  /** Scene-local start frame of each element entrance, keyed like `item:2`, `series:0`, `event:3`, `step:1`, `side:right`, `value`, `grid`, `highlight`, `card`. */
  elements: Record<string, number>;
  /** Scene-local frame the exit starts on (`null` = no exit: the next scene joins this one as one shot, or exits are off). */
  exitStart: number | null;
};

export type TimingInput = {
  template: string;
  props: Record<string, unknown>;
  /** Scene-local reveal frame (from `revealAtWord`, else the planner's default). */
  revealFrame: number;
  /** Frames of spoken voice in the scene. */
  audioFrames: number;
  durationFrames: number;
  /** Scene-local start frame of word `atWord` (tags not counted); `null` when there are no word timings. */
  wordFrame: (atWord: number) => number | null;
  staggerFrames: number;
  enterFrames: number;
  countUpFrames: number;
  exitFrames: number;
  /** The next scene plays on from this one as one shot: no exit. */
  nextJoined?: boolean;
};

type Slot = { key: string; atWord?: number };
type Mode = "stagger" | "spread" | "split";

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The ordered elements of a template and how their default frames are laid out. */
export function infographicSlots(template: string, props: Record<string, unknown>): { slots: Slot[]; mode: Mode; trailing?: Slot } {
  switch (template) {
    case "data-chart": {
      const type = String(props.chartType ?? "bar");
      const highlight = props.highlight ? { key: "highlight", atWord: num(obj(props.highlight).atWord) } : undefined;
      if (type === "line" || type === "area") {
        const slots = arr(props.series).map((s, j) => ({ key: `series:${j}`, atWord: num(obj(s).atWord) }));
        return { slots, mode: "stagger", ...(highlight ? { trailing: highlight } : {}) };
      }
      const words = arr(props.labelAtWords);
      const slots = arr(props.labels).map((_, i) => ({ key: `item:${i}`, atWord: num(words[i]) }));
      return { slots, mode: "stagger", ...(highlight ? { trailing: highlight } : {}) };
    }
    case "size_comparison":
    case "stat-pop":
    case "gauge":
      return { slots: [{ key: "value", atWord: num(props.atWord) }], mode: "stagger" };
    case "pictogram":
      return {
        slots: [{ key: "grid", atWord: num(props.atWord) }],
        mode: "stagger",
        ...(num(props.highlightCount) ? { trailing: { key: "highlight", atWord: num(props.highlightAtWord) } } : {}),
      };
    case "timeline":
      return { slots: arr(props.events).map((e, i) => ({ key: `event:${i}`, atWord: num(obj(e).atWord) })), mode: "spread" };
    case "process-flow":
      return { slots: arr(props.steps).map((e, i) => ({ key: `step:${i}`, atWord: num(obj(e).atWord) })), mode: "spread" };
    case "ranking-race": {
      const words = arr(props.stepAtWords);
      return { slots: arr(props.steps).map((_, i) => ({ key: `step:${i}`, atWord: num(words[i]) })), mode: "spread" };
    }
    case "comparison-split":
    case "then-vs-now":
    case "myth_vs_fact":
      return {
        slots: [
          { key: "side:left", atWord: num(props.leftAtWord) },
          { key: "side:right", atWord: num(props.rightAtWord) },
        ],
        mode: "split",
      };
    default:
      return { slots: [{ key: "card" }], mode: "stagger" };
  }
}

/** Resolves every element's start frame. No element starts before the reveal; elements without `atWord` follow in order. */
export function resolveInfographicTiming(input: TimingInput): InfographicTiming {
  const { template, props, audioFrames, durationFrames, staggerFrames, enterFrames, countUpFrames, exitFrames } = input;
  const last = Math.max(0, durationFrames - 1);
  const reveal = Math.max(0, Math.min(Math.round(input.revealFrame), last));
  const exitStart = exitFrames > 0 && !input.nextJoined ? Math.max(reveal, durationFrames - exitFrames) : null;
  const clampFrame = (f: number) => Math.max(reveal, Math.min(Math.round(f), exitStart !== null ? Math.max(reveal, exitStart - 1) : last));
  const { slots, mode, trailing } = infographicSlots(template, props);
  const elements: Record<string, number> = {};
  const speechEnd = Math.max(reveal + slots.length * staggerFrames, Math.round(audioFrames * 0.85));
  let prev: number | null = null;
  slots.forEach((slot, k) => {
    const explicit = slot.atWord !== undefined ? input.wordFrame(slot.atWord) : null;
    let def: number;
    if (prev === null) def = reveal;
    else if (mode === "spread") def = Math.max(reveal + (k * (speechEnd - reveal)) / Math.max(1, slots.length), prev + staggerFrames);
    else if (mode === "split") def = Math.max(prev + staggerFrames * 3, reveal + 0.4 * (Math.max(audioFrames, reveal) - reveal));
    else def = prev + staggerFrames;
    const f = clampFrame(explicit ?? def);
    elements[slot.key] = f;
    prev = f;
  });
  if (trailing) {
    const explicit = trailing.atWord !== undefined ? input.wordFrame(trailing.atWord) : null;
    const after = (prev ?? reveal) + (template === "pictogram" ? countUpFrames : enterFrames + staggerFrames);
    elements[trailing.key] = clampFrame(explicit ?? after);
  }
  return { reveal, elements, exitStart };
}

/** Every `atWord` an infographic's props name, with a readable element label (for out-of-range warnings). */
export function infographicWordRefs(template: string, props: Record<string, unknown>): { element: string; atWord: number }[] {
  const { slots, trailing } = infographicSlots(template, props);
  return [...slots, ...(trailing ? [trailing] : [])]
    .filter((s): s is Slot & { atWord: number } => s.atWord !== undefined)
    .map(s => ({ element: s.key, atWord: s.atWord }));
}
