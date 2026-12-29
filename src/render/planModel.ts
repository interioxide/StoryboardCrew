/** Puts everything the renderer needs from the model file and fact sheet into the plan, so rendering reads no extra files. */
import { selection } from "../../remotion/lib/model/selection.js";
import { assemble, sizeOf } from "../../remotion/lib/model/assemble.js";
import { slowdown } from "../../remotion/lib/model/time.js";
import { fitScale, gridFor, instanceBounds, union } from "../../remotion/lib/model/view.js";
import { spanNote, timeNotes } from "../../remotion/lib/engineering/notes.js";
import { EngineeringNotesSchema, type EngineeringNotes } from "../config/engineeringNotes.js";
import { resolveSheet, type MachineSheet } from "../script/machineSheet.js";
import { modelRefs, modelValues } from "../script/modelChecks.js";
import type { Model, ModelFile } from "../script/modelFile.js";
import type { ModelSpec } from "../script/scriptJson.js";
import { subjectPlanner } from "./planMachine.js";

/** How long a trip takes on screen: long enough to see, short enough to feel sudden. */
const MIN_TRIP_SHOWN_S = 0.6;
const MAX_TRIP_SHOWN_S = 2;

/** `atWord` is already a scene fraction here; `untilWord` and `holdAtWord` are resolved by the same rule. */
export function planModel(
  view: ModelSpec | Omit<ModelSpec, "displayScale"> & { displayScale?: number | undefined },
  file: ModelFile,
  sheet: MachineSheet,
  words: { startMs: number }[],
  durationFrames: number,
  fps: number,
  imperial: boolean,
  notes: EngineeringNotes = EngineeringNotesSchema.parse({}),
): ModelSpec {
  const model: Model | undefined = file.models[view.name];
  if (!model) throw new Error(`there is no model "${view.name}"; run npm run validate`);
  const resolved = resolveSheet(sheet);
  const values = modelValues(resolved);
  // Pad gaps are too small to see, so a scene that enlarges movement draws the gap itself larger.
  if (view.exaggerate?.of === "movement") {
    for (const ref of new Set(model.connect.filter(c => c.kind === "hydraulic" || c.kind === "pad-gap").map(c => c.offset))) {
      if (typeof ref === "string") values[ref] = values[ref]! * view.exaggerate.times;
    }
  }
  const { wordToPct, ends, texts, numbers } = subjectPlanner(resolved, words, durationFrames, fps, imperial);
  const assembly = assemble(model, values);
  if (assembly.errors.length) throw new Error(`model "${view.name}" cannot be assembled; run npm run validate`);

  const extent = assembly.instances.map(instanceBounds).reduce(union);
  const displayScale = view.displayScale ?? fitScale(Math.max(...[0, 1, 2].map(k => extent.max[k]! - extent.min[k]!)));
  const { holdAtWord, processTime, processSpan, ...motion } = view.motion;
  const holdAtPct = holdAtWord !== undefined ? wordToPct(holdAtWord) : motion.holdAtPct;
  const durationS = durationFrames / fps;
  const shownS = ((holdAtPct ?? 1) - (motion.atPct ?? 0)) * durationS;
  const rpms = model.drives.filter(d => d.action === "turn").map(d => sizeOf(d.value, values));
  const slow = slowdown(rpms);
  const processNotes = processSpan
    ? [spanNote(numbers[processSpan[0]]!, numbers[processSpan[1]]!, notes)]
    : processTime ? timeNotes(values[processTime]!, shownS, notes)
      : slow !== 1 ? [notes.slowed.replace("{n}", Number(slow.toPrecision(3)).toLocaleString("en-US"))] : [];

  // Each state adds to what the ones before it set.
  const switched = view.states.map(s => ({
    atPct: s.atWord !== undefined ? wordToPct(s.atWord) : s.atPct ?? 0,
    set: model.states.find(m => m.id === s.state)?.set ?? {},
  })).sort((a, b) => a.atPct - b.atPct);
  let settings = {};
  const solve = (atPct: number) => {
    const { errors, ...chosen } = selection(model, values, settings, view.loadPath);
    if (errors.length) throw new Error(`model "${view.name}" cannot take that state; run npm run validate`);
    return { atPct, ...chosen };
  };
  const wired = model.parts.some(p => p.kind === "supply" || p.kind === "cell");
  const celled = model.parts.some(p => p.kind === "cell");
  const routed = model.parts.some(p => p.kind === "datapath");
  const selections: ReturnType<typeof solve>[] = [];
  const tripNotes: string[] = [];
  const starts = switched.length || view.loadPath || wired || routed ? [{ atPct: 0, set: {} }, ...switched] : [];
  starts.forEach((s, n) => {
    // A reset puts a tripped breaker back, once; a fault still there trips it again.
    settings = { ...Object.fromEntries(Object.entries(settings).filter(([key]) => !key.endsWith(".reset"))), ...s.set };
    for (const key of Object.keys(s.set)) if (key.endsWith(".reset")) delete (settings as Record<string, unknown>)[key.replace(/reset$/, "tripped")];
    selections.push(solve(s.atPct));
    // A breaker that is overloaded trips a moment later, unless the next state comes first.
    for (let at = s.atPct; ;) {
      const trip = selections.at(-1)!.circuit?.trips[0];
      if (!trip) break;
      const shown = Math.min(MAX_TRIP_SHOWN_S, Math.max(MIN_TRIP_SHOWN_S, trip.afterS));
      at += shown / durationS;
      if (at >= (starts[n + 1]?.atPct ?? 1)) break;
      const times = shown / trip.afterS;
      if (times >= 1.5) tripNotes.push(notes.slowed.replace("{n}", Number(times.toPrecision(2)).toLocaleString("en-US")));
      else if (times <= 1 / 1.5) tripNotes.push(notes.spedUp.replace("{n}", Number((1 / times).toPrecision(2)).toLocaleString("en-US")));
      settings = { ...settings, [`${trip.part}.tripped`]: true };
      selections.push(solve(at));
    }
  });
  const circuitNotes = selections.some(s => s.circuit) ? [celled ? notes.cellMarkers : notes.currentMarkers, ...new Set(tripNotes)] : [];

  const began = <T extends { atWord?: number | undefined; atPct?: number | undefined }>(e: T): T => (e.atWord !== undefined ? { ...e, atPct: wordToPct(e.atWord) } : e);
  const used = new Set(modelRefs(model).map(r => r.id));
  return {
    ...view,
    displayScale,
    ...(view.explode ? { explode: ends(view.explode) } : {}),
    motion: { ...motion, ...(holdAtPct !== undefined ? { holdAtPct } : {}) },
    ...(view.forces ? { forces: { atPct: view.forces.atWord !== undefined ? wordToPct(view.forces.atWord) : view.forces.atPct ?? 0 } } : {}),
    ...(view.shake ? { shake: { ...view.shake, atPct: view.shake.atWord !== undefined ? wordToPct(view.shake.atWord) : view.shake.atPct ?? 0 } } : {}),
    ...(view.pressure ? { pressure: { atPct: view.pressure.atWord !== undefined ? wordToPct(view.pressure.atWord) : view.pressure.atPct ?? 0 } } : {}),
    ...(view.water ? { water: { ...view.water, atPct: view.water.atWord !== undefined ? wordToPct(view.water.atWord) : view.water.atPct ?? 0 } } : {}),
    ...(view.section ? { section: { ...view.section, show: view.section.show.map(ends) } } : {}),
    ...(view.works ? { works: { ...view.works, show: view.works.show.map(ends) } } : {}),
    ...(view.volcano ? { volcano: {
      ...view.volcano, show: view.volcano.show.map(ends),
      shots: view.volcano.shots.map(s => ({ ...s, atPct: s.atWord !== undefined ? wordToPct(s.atWord) : s.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct),
    } } : {}),
    ...(view.fireworks ? { fireworks: {
      ...view.fireworks,
      // An event with no timing keeps none: it began before the scene.
      show: view.fireworks.show.map(began), bursts: view.fireworks.bursts.map(began),
      shots: view.fireworks.shots.map(s => ({ ...s, atPct: began(s).atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct),
    } } : {}),
    ...(view.bore ? { bore: { ...view.bore, atPct: view.bore.atWord !== undefined ? wordToPct(view.bore.atWord) : view.bore.atPct ?? 0 } } : {}),
    ...(view.quake ? { quake: {
      strainAt: view.quake.strainAtWord !== undefined ? wordToPct(view.quake.strainAtWord) : view.quake.strainAt ?? 0,
      breakAt: view.quake.breakAtWord !== undefined ? wordToPct(view.quake.breakAtWord) : view.quake.breakAt ?? 1,
    } } : {}),
    ...(view.waves ? { waves: { ...view.waves, atPct: view.waves.atWord !== undefined ? wordToPct(view.waves.atWord) : view.waves.atPct ?? 0 } } : {}),
    ...(view.drift ? { drift: { years: view.drift.years, atPct: view.drift.atWord !== undefined ? wordToPct(view.drift.atWord) : view.drift.atPct ?? 0 } } : {}),
    ...(view.erupt ? { erupt: { ...view.erupt, atPct: view.erupt.atWord !== undefined ? wordToPct(view.erupt.atWord) : view.erupt.atPct ?? 0 } } : {}),
    ...(view.tsunami ? { tsunami: { ...view.tsunami, atPct: view.tsunami.atWord !== undefined ? wordToPct(view.tsunami.atWord) : view.tsunami.atPct ?? 0 } } : {}),
    ...(view.erode ? { erode: { years: view.erode.years, atPct: view.erode.atWord !== undefined ? wordToPct(view.erode.atWord) : view.erode.atPct ?? 0 } } : {}),
    ...(view.dissolve ? { dissolve: { atPct: view.dissolve.atWord !== undefined ? wordToPct(view.dissolve.atWord) : view.dissolve.atPct ?? 0 } } : {}),
    ...(view.collapse ? { collapse: { atPct: view.collapse.atWord !== undefined ? wordToPct(view.collapse.atWord) : view.collapse.atPct ?? 0 } } : {}),
    peel: view.peel.map(b => ({ parts: b.parts, atPct: b.atWord !== undefined ? wordToPct(b.atWord) : b.atPct ?? 0 })),
    build: view.build.map(b => ({ parts: b.parts, atPct: b.atWord !== undefined ? wordToPct(b.atWord) : b.atPct ?? 0 })),
    highlight: view.highlight.map(h => ({ parts: h.parts, atPct: h.atWord !== undefined ? wordToPct(h.atWord) : h.atPct ?? 0 })).sort((a, b) => a.atPct - b.atPct),
    labels: view.labels.map(ends),
    arrows: view.arrows.map(ends),
    dimensions: view.dimensions.map(ends),
    data: {
      model,
      values,
      illustrativeSizes: modelRefs(model).some(r => r.length && resolved[r.id]?.basis === "illustrative"),
      texts,
      numbers,
      notes,
      slowdown: slow,
      grid: gridFor(displayScale),
      typicalValues: [...used].some(id => resolved[id]?.basis === "typical"),
      processNotes: [...processNotes, ...circuitNotes],
      ...(sheet.wiring ? { wiring: sheet.wiring } : {}),
      selections,
    },
  };
}
