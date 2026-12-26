/** Puts everything the renderer needs from the fact sheet into the plan, so rendering reads no extra files. */
import { EngineeringNotesSchema, type EngineeringNotes } from "../config/engineeringNotes.js";
import { slowedFactor } from "../../remotion/lib/engineering/motion.js";
import { engineDims } from "../script/engineeringChecks.js";
import { formatSheetValue, resolveSheet, type MachineSheet } from "../script/machineSheet.js";
import type { MachineSpec } from "../script/scriptJson.js";

const TIMING = ["ivoBtdc", "ivcAbdc", "evoBbdc", "evcAtdc", "sparkBtdc", "rodLength"];

/**
 * `atWord` is already a scene fraction here (the planner resolves it for every scene3d item);
 * `untilWord` and `holdAtWord` are resolved by the same rule.
 */
export function planMachine(
  machine: MachineSpec,
  sheet: MachineSheet,
  words: { startMs: number }[],
  durationFrames: number,
  fps: number,
  imperial: boolean,
  notes: EngineeringNotes = EngineeringNotesSchema.parse({}),
): MachineSpec {
  const wordToPct = (atWord: number) => {
    const w = words[Math.min(atWord, words.length - 1)];
    return w ? Math.max(0, Math.min(1, ((w.startMs / 1000) * fps) / Math.max(1, durationFrames - 1))) : 0;
  };
  const values = resolveSheet(sheet);
  const dims = engineDims(values);
  if (!dims) throw new Error("machine sheet is incomplete; run npm run validate");

  const texts: Record<string, string> = {};
  const numbers: Record<string, string> = {};
  for (const [id, v] of Object.entries(values)) {
    if (v.basis !== "sourced" && v.basis !== "derived") continue;
    numbers[id] = formatSheetValue(v, { imperial });
    texts[id] = `${v.label}: ${numbers[id]}`;
  }

  const ends = <T extends { untilWord?: number | undefined; untilPct?: number | undefined }>({ untilWord, ...item }: T) =>
    ({ ...item, ...(untilWord !== undefined ? { untilPct: wordToPct(untilWord) } : {}) });

  const { holdAtWord, ...motion } = machine.motion;
  const { untilWord: explodeUntil, ...explode } = machine.explode ?? { guides: true };
  return {
    ...machine,
    ...(machine.explode ? { explode: { ...explode, ...(explodeUntil !== undefined ? { untilPct: wordToPct(explodeUntil) } : {}) } } : {}),
    motion: { ...motion, ...(holdAtWord !== undefined ? { holdAtPct: wordToPct(holdAtWord) } : {}) },
    labels: machine.labels.map(ends),
    arrows: machine.arrows.map(ends),
    dimensions: machine.dimensions.map(ends),
    data: {
      dims,
      texts,
      numbers,
      notes,
      materials: sheet.materials,
      slowed: values.speed ? slowedFactor(values.speed.value, machine.motion.shownRpm) : null,
      typicalTiming: TIMING.some(id => values[id]?.basis === "typical"),
    },
  };
}
