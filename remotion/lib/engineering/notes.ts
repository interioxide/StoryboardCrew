/** The on-screen notes that tell a viewer how the picture differs from real size. Pure. */
import type { EngineeringNotes } from "../../../src/config/engineeringNotes.js";

export type Exaggeration = { of: "height" | "sway" | "bending" | "movement" | "slip"; times: number };

const EXAGGERATION_NOTE = {
  height: "exaggeratedHeight", sway: "exaggeratedSway", bending: "exaggeratedBending", movement: "exaggeratedMovement", slip: "exaggeratedSlip",
} as const;

const number = (n: number) => Number(n.toPrecision(3)).toLocaleString("en-US");

/** How much faster or slower than real a process of `realS` seconds runs when shown in `shownS`. */
export function timeNotes(realS: number, shownS: number, notes: EngineeringNotes): string[] {
  const factor = realS / shownS;
  if (factor >= 1.5) return [notes.spedUp.replace("{n}", number(factor))];
  if (factor <= 1 / 1.5) return [notes.slowed.replace("{n}", number(1 / factor))];
  return [];
}

/** A process known only as a range: the sourced span is stated instead of a factor. */
export const spanNote = (from: string, to: string, notes: EngineeringNotes) => notes.takes.replace("{from}", from).replace("{to}", to);

/** Nothing at life size; "Shown 6× life size" when enlarged; "Scale 1:500" when reduced. */
export function scaleNotes(displayScale: number, exaggerate: Exaggeration | undefined, notes: EngineeringNotes): string[] {
  const out: string[] = [];
  if (displayScale > 1) out.push(notes.scale.replace("{n}", number(displayScale)));
  if (displayScale < 1) out.push(notes.reduced.replace("{n}", number(1 / displayScale)));
  if (exaggerate) out.push(notes[EXAGGERATION_NOTE[exaggerate.of]].replace("{n}", number(exaggerate.times)));
  return out;
}
