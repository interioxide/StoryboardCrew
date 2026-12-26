/** Accuracy rules for `scene3d.machine`. They run in `npm run validate`, so a wrong value blocks the render. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DIMENSION_VALUES, FORCE_PARTS, TORQUE_PARTS } from "../../remotion/lib/engineering/annotations.js";
import { partBounds } from "../../remotion/lib/engineering/bounds.js";
import { valvePistonContact, type EngineDims } from "../../remotion/lib/engineering/kinematics.js";
import { maxShownRpm } from "../../remotion/lib/engineering/motion.js";
import { ENGINE_PARTS, type EnginePart } from "../../remotion/lib/engineering/parts.js";
import {
  checkMachineSheet, MACHINE_SHEET_FILE, MachineSheetSchema, resolveSheet, type MachineSheet, type ResolvedValue,
} from "./machineSheet.js";
import type { MachineSpec } from "./scriptJson.js";

export type SheetFile = { sheet?: MachineSheet; error?: string };

/** The video folder's fact sheet: empty when there is none, `error` when it cannot be read. */
export function readMachineSheet(videoDir: string): SheetFile {
  const path = join(videoDir, MACHINE_SHEET_FILE);
  if (!existsSync(path)) return {};
  try {
    const parsed = MachineSheetSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    if (parsed.success) return { sheet: parsed.data };
    return { error: parsed.error.issues.map(i => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ") };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const DIMS = [
  "bore", "stroke", "rodLength", "compressionRatio", "ivoBtdc", "ivcAbdc", "evoBbdc", "evcAtdc", "sparkBtdc",
  "valveLift", "intakeValveDiameter", "exhaustValveDiameter",
] as const;

/** The dimensions that drive the mechanism, or null while any is missing. */
export function engineDims(values: Record<string, ResolvedValue>): EngineDims | null {
  if (DIMS.some(id => !values[id])) return null;
  return Object.fromEntries(DIMS.map(id => [id, values[id]!.value])) as unknown as EngineDims;
}

const MEASUREMENT = /\d[\d.,]*\s*(?:(?:mm|cm³|cm3|cc|cm|m|in|inch(?:es)?|cu in|rpm|kPa|MPa|bar|psi|N|Nm|N·m|kW|hp|PS|kg|g|deg)\b|°[CF]?|%|:\s*1\b)/i;

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

const closest = (name: string, names: readonly string[]) =>
  [...names].sort((a, b) => Number(!a.includes(name)) - Number(!b.includes(name)) || distance(name, a) - distance(name, b)).slice(0, 3);

/** Parts a section drawing leaves whole: shafts, pins, valves, springs and the connecting rod. */
const WHOLE_BY_CONVENTION = ["crankshaft", "camshaft", "piston-pin", "connecting-rod", "intake-valve", "exhaust-valve", "valve-springs"];

type Scene = { id: string; narration?: string; scene3d?: { machine?: MachineSpec } };
type Timed = { atWord?: number | undefined; atPct?: number | undefined; untilWord?: number | undefined; untilPct?: number | undefined };

const countWords = (s: string | undefined) => (s ?? "").split(/\s+/).filter(Boolean).length;

/** A timed item's start and end as fractions of its scene, estimated from word positions before there is audio. */
function span(t: Timed, words: number): [number, number] {
  const at = (word: number | undefined, pct: number | undefined, none: number) =>
    pct ?? (word === undefined ? none : Math.min(1, word / Math.max(1, words)));
  return [at(t.atWord, t.atPct, 0), at(t.untilWord, t.untilPct, 1)];
}

/** Every box of text a scene puts beside the machine, with its wording. */
const boxes = (m: MachineSpec) => [
  ...m.labels.map(l => ({ ...l, name: l.text ?? l.value! })),
  ...m.dimensions.map(d => ({ ...d, name: d.value })),
  ...m.arrows.flatMap(a => (a.value ? [{ ...a, name: a.value }] : [])),
];

export function engineeringWarnings(scenes: Scene[], pace: { wordsPerSecond: number; readWps: number }): string[] {
  return scenes.flatMap(s => {
    const m = s.scene3d?.machine;
    if (!m) return [];
    const words = countWords(s.narration);
    const out: string[] = [];
    for (const box of boxes(m)) {
      const [from, to] = span(box, words);
      const shown = ((to - from) * words) / pace.wordsPerSecond;
      // A value reads as its name plus a number.
      const needed = (countWords(box.name) + (box.name === (box as { value?: string }).value ? 1 : 0)) / pace.readWps;
      if (shown < needed) {
        out.push(`scene ${s.id}: "${box.name}" shows for about ${shown.toFixed(1)} s but needs ${needed.toFixed(1)} s to read`);
      }
    }
    const cut = m.cut;
    if (!cut) return out;
    return out.concat(cut.parts
      .filter(p => WHOLE_BY_CONVENTION.includes(p) && !cut.allowWhole?.includes(p))
      .map(p => `scene ${s.id}: section drawings leave the ${p} whole; remove it from cut.parts, or list it in cut.allowWhole if the slice is intended`));
  });
}

/** A cut plane that misses every part it names shows nothing. */
function cutRangeError(m: MachineSpec, dims: EngineDims): string | null {
  const bounds = partBounds(dims);
  const named = m.cut!.parts.filter((p): p is EnginePart => p in bounds);
  if (!named.length) return null;
  const spans = named.map(p => [bounds[p].min[m.cut!.axis], bounds[p].max[m.cut!.axis]] as const);
  if (spans.some(([lo, hi]) => m.cut!.at > lo && m.cut!.at < hi)) return null;
  const lo = Math.ceil(Math.min(...spans.map(s => s[0])));
  const hi = Math.floor(Math.max(...spans.map(s => s[1])));
  return `the cut at ${m.cut!.axis} = ${m.cut!.at} mm misses every part it names; use ${lo} to ${hi} mm`;
}

export function engineeringErrors(
  scenes: Scene[],
  file: SheetFile,
  research: string,
  fps: number,
  maxLabels = 4,
): string[] {
  const machines = scenes.flatMap(s => (s.scene3d?.machine ? [{ id: s.id, m: s.scene3d.machine }] : []));
  if (!machines.length) return [];
  if (file.error) return [`${MACHINE_SHEET_FILE}: ${file.error}`];
  if (!file.sheet) return [`scene ${machines[0]!.id} shows a machine, so the video folder needs ${MACHINE_SHEET_FILE}`];

  const out = checkMachineSheet(file.sheet, research);
  const values = resolveSheet(file.sheet);
  const dims = engineDims(values);
  if (dims) {
    if (dims.rodLength <= dims.stroke / 2) {
      out.push(`machine sheet: rod length ${dims.rodLength} mm is not longer than the crank radius ${dims.stroke / 2} mm`);
    } else {
      const hit = valvePistonContact(dims);
      if (hit) out.push(`machine sheet: the ${hit.valve} valve hits the piston at ${hit.deg}° of crank rotation`);
    }
  }

  const fastest = maxShownRpm(fps);
  const hidden = (v: ResolvedValue | undefined, id: string, where: string) => {
    if (!v) out.push(`${where} names "${id}", which the machine sheet does not have`);
    else if (v.basis === "typical" || v.basis === "illustrative") {
      out.push(`${where} may not show "${id}": it is ${v.basis}, not a fact about this machine`);
    }
  };

  for (const s of scenes) {
    const m = s.scene3d?.machine;
    if (!m) continue;
    const words = countWords(s.narration);
    const timed = boxes(m).map(b => ({ name: b.name, span: span(b, words) }));
    const crowded = timed.map(a => timed.filter(b => b.span[0] <= a.span[0] && a.span[0] < b.span[1]))
      .find(together => together.length > maxLabels);
    if (crowded) {
      out.push(`scene ${s.id}: ${crowded.length} labels and dimensions show at once (at most ${maxLabels}): ${crowded.map(c => c.name).join(", ")}`);
    }
  }

  for (const { id, m } of machines) {
    const at = `scene ${id}`;
    if (m.motion.shownRpm > fastest) {
      out.push(`${at}: shownRpm ${m.motion.shownRpm} is too fast to read; the highest usable speed at ${fps} fps is ${fastest}`);
    }
    const parts = [...(m.seeThrough?.parts ?? []), ...(m.explode?.parts ?? []), ...(m.cut?.parts ?? []), ...(m.cut?.allowWhole ?? []), ...m.labels.map(l => l.part)];
    for (const part of new Set(parts)) {
      if (!(ENGINE_PARTS as readonly string[]).includes(part)) {
        out.push(`${at}: the engine has no part "${part}" (closest: ${closest(part, ENGINE_PARTS).join(", ")})`);
      }
    }
    if (m.explode && m.motion.shownRpm > 0) {
      const { holdAtWord, holdAtPct } = m.motion;
      const { atWord, atPct } = m.explode;
      const held = (holdAtWord !== undefined && atWord !== undefined && holdAtWord <= atWord)
        || (holdAtPct !== undefined && holdAtPct <= (atPct ?? 0));
      if (!held) out.push(`${at}: an exploded view needs the engine to hold first; set motion.holdAtWord at or before explode.atWord, or shownRpm 0`);
    }
    if (m.cut && dims && dims.rodLength > dims.stroke / 2) {
      const miss = cutRangeError(m, dims);
      if (miss) out.push(`${at}: ${miss}`);
    }
    for (const label of m.labels) {
      if (label.text && MEASUREMENT.test(label.text)) {
        out.push(`${at}: label "${label.text}" types a measurement; use \`value\` to reference the machine sheet`);
      }
      if (label.value !== undefined) hidden(values[label.value], label.value, `${at}: label on ${label.part}`);
    }
    for (const a of m.arrows) {
      const allowed: readonly string[] = a.kind === "force" ? FORCE_PARTS : TORQUE_PARTS;
      if (!allowed.includes(a.part)) out.push(`${at}: a ${a.kind} arrow goes on ${allowed.join(", ")}, not "${a.part}"`);
      if (a.value !== undefined) hidden(values[a.value], a.value, `${at}: ${a.kind} arrow on ${a.part}`);
    }
    for (const dim of m.dimensions) {
      if (!(DIMENSION_VALUES as readonly string[]).includes(dim.value)) {
        out.push(`${at}: there is nothing to measure for "${dim.value}"; dimensions are ${DIMENSION_VALUES.join(", ")}`);
      } else hidden(values[dim.value], dim.value, `${at}: dimension`);
    }
  }
  return out;
}
