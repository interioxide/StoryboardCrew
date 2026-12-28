/** Accuracy rules for `scene3d.machine`. They run in `npm run validate`, so a wrong value blocks the render. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DIMENSION_VALUES, FORCE_PARTS, TORQUE_PARTS } from "../../remotion/lib/engineering/annotations.js";
import type * as THREE from "three";
import { partBounds } from "../../remotion/lib/engineering/bounds.js";
import { valvePistonContact, type EngineDims } from "../../remotion/lib/engineering/kinematics.js";
import { maxShownRpm } from "../../remotion/lib/engineering/motion.js";
import { CAR_ENGINE_PARTS, ENGINE_PARTS } from "../../remotion/lib/engineering/parts.js";
import { firingError } from "../../remotion/lib/engineering/carEngine.js";
import { carBounds } from "../../remotion/lib/engineering/carBounds.js";
import {
  checkMachineSheet, ENGINE_UNITS, MACHINE_SHEET_FILE, MachineSheetSchema, resolveSheet, type MachineSheet, type ResolvedValue,
} from "./machineSheet.js";
import type { MachineSpec } from "./scriptJson.js";
import { convert, unitKind } from "./units.js";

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
  return Object.fromEntries(DIMS.map(id => {
    const { value, unit } = values[id]!;
    const want = ENGINE_UNITS[unitKind(unit)];
    return [id, want ? convert(value, unit, want) : value];
  })) as unknown as EngineDims;
}

const MEASUREMENT = /\d[\d.,]*\s*(?:(?:nm|µm|um|mm|cm³|cm3|cc|cm|km\/h|km|m³|m|in|inch(?:es)?|cu in|ft|mi|rpm|Pa|kPa|MPa|GPa|bar|psi|N|kN|MN|Nm|N·m|W|kW|MW|GW|hp|PS|J|kJ|MJ|kWh|g|kg|lb|V|kV|mA|kA|A|ohm|mAh|Ah|Hz|kHz|MHz|GHz|ms|deg)\b|[ΩµÅ]|°[CF]?|%|:\s*1\b)/i;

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

type Scene = { id: string; narration?: string; scene3d?: { machine?: MachineSpec; model?: SubjectSpec } };
type Timed = { atWord?: number | undefined; atPct?: number | undefined; untilWord?: number | undefined; untilPct?: number | undefined };

const countWords = (s: string | undefined) => (s ?? "").split(/\s+/).filter(Boolean).length;

/** A timed item's start and end as fractions of its scene, estimated from word positions before there is audio. */
function span(t: Timed, words: number): [number, number] {
  const at = (word: number | undefined, pct: number | undefined, none: number) =>
    pct ?? (word === undefined ? none : Math.min(1, word / Math.max(1, words)));
  return [at(t.atWord, t.atPct, 0), at(t.untilWord, t.untilPct, 1)];
}

/** Every box of text a scene puts beside the machine, with its wording. */
const boxes = (m: Pick<MachineSpec, "labels" | "dimensions" | "arrows">) => [
  ...m.labels.map(l => ({ ...l, name: l.text ?? l.value! })),
  ...m.dimensions.map(d => ({ ...d, name: d.value })),
  ...m.arrows.flatMap(a => (a.value ? [{ ...a, name: a.value }] : [])),
];

export function engineeringWarnings(scenes: Scene[], pace: { wordsPerSecond: number; readWps: number }): string[] {
  return scenes.flatMap(s => {
    const m = s.scene3d?.machine ?? s.scene3d?.model;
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

/** What the shared checks need to know about the thing a scene shows. */
export type CheckSubject = {
  /** How errors name it, e.g. "the engine". */
  name: string;
  parts: readonly string[];
  /** Null while the sheet cannot give the subject its sizes. */
  bounds: Record<string, THREE.Box3> | null;
  /** Parts that may carry each kind of arrow. */
  arrowParts: { force: readonly string[]; torque: readonly string[] };
  /** Sheet values with something to measure on the subject. */
  dimensions: readonly string[];
};

/** The fields every subject's scene settings share. */
type SubjectSpec = Pick<MachineSpec, "labels" | "dimensions" | "arrows" | "cut" | "seeThrough" | "explode">;

/** A cut plane that misses every part it names shows nothing. */
function cutRangeError(cut: NonNullable<SubjectSpec["cut"]>, bounds: Record<string, THREE.Box3>): string | null {
  const named = cut.parts.filter(p => p in bounds);
  if (!named.length) return null;
  const spans = named.map(p => [bounds[p]!.min[cut.axis], bounds[p]!.max[cut.axis]] as const);
  if (spans.some(([lo, hi]) => cut.at > lo && cut.at < hi)) return null;
  const lo = Math.ceil(Math.min(...spans.map(s => s[0])));
  const hi = Math.floor(Math.max(...spans.map(s => s[1])));
  return `the cut at ${cut.axis} = ${cut.at} mm misses every part it names; use ${lo} to ${hi} mm`;
}

/** A number on screen must be a fact about the subject. */
function shownValueError(values: Record<string, ResolvedValue>, id: string, where: string): string | null {
  const v = values[id];
  if (!v) return `${where} names "${id}", which the machine sheet does not have`;
  if (v.basis === "typical" || v.basis === "illustrative") return `${where} may not show "${id}": it is ${v.basis}, not a fact about this machine`;
  return null;
}

/** Checks that hold for any subject: part names, cuts, labels, arrows and dimensions. */
export function subjectErrors(at: string, m: SubjectSpec, subject: CheckSubject, values: Record<string, ResolvedValue>): string[] {
  const out: string[] = [];
  const shown = (id: string, where: string) => {
    const error = shownValueError(values, id, where);
    if (error) out.push(error);
  };
  const parts = [...(m.seeThrough?.parts ?? []), ...(m.explode?.parts ?? []), ...(m.cut?.parts ?? []), ...(m.cut?.allowWhole ?? []), ...m.labels.map(l => l.part)];
  for (const part of new Set(parts)) {
    if (!subject.parts.includes(part)) {
      out.push(`${at}: ${subject.name} has no part "${part}" (closest: ${closest(part, subject.parts).join(", ")})`);
    }
  }
  if (m.cut && subject.bounds) {
    const miss = cutRangeError(m.cut, subject.bounds);
    if (miss) out.push(`${at}: ${miss}`);
  }
  for (const label of m.labels) {
    if (label.text && MEASUREMENT.test(label.text)) {
      out.push(`${at}: label "${label.text}" types a measurement; use \`value\` to reference the machine sheet`);
    }
    if (label.value !== undefined) shown(label.value, `${at}: label on ${label.part}`);
  }
  for (const a of m.arrows) {
    const allowed = subject.arrowParts[a.kind];
    if (!allowed.includes(a.part)) out.push(`${at}: a ${a.kind} arrow goes on ${allowed.join(", ")}, not "${a.part}"`);
    if (a.value !== undefined) shown(a.value, `${at}: ${a.kind} arrow on ${a.part}`);
  }
  for (const dim of m.dimensions) {
    if (!subject.dimensions.includes(dim.value)) {
      out.push(`${at}: there is nothing to measure for "${dim.value}"; dimensions are ${subject.dimensions.join(", ")}`);
    } else shown(dim.value, `${at}: dimension`);
  }
  return out;
}

/** Text may not crowd the subject. */
export function crowdingError(at: string, m: SubjectSpec, words: number, maxLabels: number): string | null {
  const timed = boxes(m).map(b => ({ name: b.name, span: span(b, words) }));
  const crowded = timed.map(a => timed.filter(b => b.span[0] <= a.span[0] && a.span[0] < b.span[1]))
    .find(together => together.length > maxLabels);
  return crowded
    ? `${at}: ${crowded.length} labels and dimensions show at once (at most ${maxLabels}): ${crowded.map(c => c.name).join(", ")}`
    : null;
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
  const type = machines[0]!.m.type;
  if (file.sheet.machine !== type) out.push(`machine sheet: a scene shows the engine, so set "machine": "${type}"`);
  for (const { id, m } of machines) if (m.type !== type) out.push(`scene ${id}: one video shows one kind of engine`);
  const resolved = resolveSheet(file.sheet);
  const values = file.sheet.engine?.fuel === "diesel" && resolved.injectionBtdc ? { ...resolved, sparkBtdc: resolved.injectionBtdc } : resolved;
  const car = type === "car-engine";
  if (car) for (const { id, m } of machines) {
    if (m.motorcycle || m.exhaust) out.push(`scene ${id}: ${m.motorcycle ? "motorcycle" : "exhaust"} only goes with a four-stroke-engine; a car engine has no motorcycle round it`);
  }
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
  for (const sc of scenes) {
    const m = sc.scene3d?.machine;
    if (!m) continue;
    const crowded = crowdingError(`scene ${sc.id}`, m, countWords(sc.narration), maxLabels);
    if (crowded) out.push(crowded);
  }

  const engine: CheckSubject = {
    name: "the engine",
    parts: car ? CAR_ENGINE_PARTS : ENGINE_PARTS,
    bounds: !dims || dims.rodLength <= dims.stroke / 2 ? null
      : !car ? partBounds(dims) : file.sheet.engine && !firingError(file.sheet.engine) ? carBounds(dims, file.sheet.engine) : null,
    arrowParts: car ? { force: ["piston"], torque: ["crankshaft"] } : { force: FORCE_PARTS, torque: TORQUE_PARTS },
    dimensions: car ? ["bore", "stroke", "rodLength"] : DIMENSION_VALUES,
  };
  for (const { id, m } of machines) {
    const at = `scene ${id}`;
    if (m.motion.shownRpm > fastest) {
      out.push(`${at}: shownRpm ${m.motion.shownRpm} is too fast to read; the highest usable speed at ${fps} fps is ${fastest}`);
    }
    if (m.explode && m.motion.shownRpm > 0) {
      const { holdAtWord, holdAtPct } = m.motion;
      const { atWord, atPct } = m.explode;
      const held = (holdAtWord !== undefined && atWord !== undefined && holdAtWord <= atWord)
        || (holdAtPct !== undefined && holdAtPct <= (atPct ?? 0));
      if (!held) out.push(`${at}: an exploded view needs the engine to hold first; set motion.holdAtWord at or before explode.atWord, or shownRpm 0`);
    }
    out.push(...subjectErrors(at, m, engine, values));
  }
  return out;
}
