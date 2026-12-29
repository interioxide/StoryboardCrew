/** Rules for model.json and `scene3d.model`. They run in `npm run validate`, so a broken model blocks the render. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { collision } from "../../remotion/lib/model/collide.js";
import { climbs } from "../../remotion/lib/model/water.js";
import { DISSOLVES, type Rock } from "../../remotion/lib/model/terrain.js";
import { styleMismatch } from "../../remotion/lib/model/volcano.js";
import { olderOnTop } from "../../remotion/lib/model/terrain.js";
import { PIER_SHOTS, PIER_SPOTS, pierErrors, pierFigures } from "../../remotion/lib/model/pierSection.js";
import { CUT_PLACES, volcanoErrors, volcanoFigures } from "../../remotion/lib/model/volcanoSection.js";
import { fireworksErrors, fireworksFigures, FIREWORK_SPOTS, FLAT, INSIDE } from "../../remotion/lib/model/fireworksSite.js";
import { SECTION_SPOTS } from "../../remotion/lib/model/damSection.js";
import { gravityCheck } from "../../remotion/lib/model/dam.js";
import { hasStructure, structureAt } from "../../remotion/lib/model/structure.js";
import { crowdingError, subjectErrors, type CheckSubject, type SheetFile } from "./engineeringChecks.js";
import { checkSheetValues, MACHINE_SHEET_FILE, resolveSheet, type ResolvedValue } from "./machineSheet.js";
import { MODEL_FILE, ModelFileSchema, type Model, type ModelFile, type SizeRef } from "./modelFile.js";
import type { ModelViewSchema } from "./scriptJson.js";
import { expandReadyMade, readReadyMade, readyMadeNames, type RealisticView, UseSchema } from "./modelLibrary.js";
import { selection, type Settings } from "../../remotion/lib/model/selection.js";
import { convert, unitKind, UNITS } from "./units.js";
import { normalizeUrl, urlsIn } from "./urls.js";
import { z } from "zod";

/** `views` names the full realistic view of each model taken from the library. */
export type ModelFileRead = { file?: ModelFile; error?: string; views?: Record<string, RealisticView> };

/** The video folder's model file: empty when there is none, `error` when it cannot be read. */
export function readModelFile(videoDir: string): ModelFileRead {
  const path = join(videoDir, MODEL_FILE);
  if (!existsSync(path)) return {};
  try {
    return expandModelFile(JSON.parse(readFileSync(path, "utf8")));
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const problems = (e: z.ZodError, at: string) => e.issues.map(i => `${[at, ...i.path].join(".")}: ${i.message}`);

/** Reads a model file's contents, turning each ready-made model it uses into an ordinary one. */
export function expandModelFile(raw: unknown): ModelFileRead {
  const outer = z.strictObject({ version: z.literal(1), models: z.record(z.string(), z.unknown()) }).safeParse(raw);
  if (!outer.success) return { error: problems(outer.error, "model.json").join("; ") };
  const errors: string[] = [];
  const models: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(outer.data.models)) {
    if (!(entry && typeof entry === "object" && "use" in entry)) {
      models[name] = entry;
      continue;
    }
    const use = UseSchema.safeParse(entry);
    if (!use.success) {
      errors.push(...problems(use.error, `models.${name}`));
      continue;
    }
    const out = expandReadyMade(use.data);
    errors.push(...out.errors.map(e => `model "${name}": ${e}`));
    if (out.model) models[name] = out.model;
  }
  if (errors.length) return { error: errors.join("; ") };
  const parsed = ModelFileSchema.safeParse({ version: 1, models });
  const views = realisticViews(outer.data.models);
  if (parsed.success) return { file: parsed.data, ...(Object.keys(views).length ? { views } : {}) };
  return { error: parsed.error.issues.map(i => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ") };
}

const SHEET_ID = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

/** The part a point or a setting belongs to. */
const partOf = (point: string) => point.split(/[.[]/)[0]!;

function typedSize(ref: SizeRef): boolean {
  return typeof ref === "number" || !SHEET_ID.test(typeof ref === "string" ? ref : ref.ref);
}

function modelErrorsFor(name: string, model: Model): string[] {
  const out: string[] = [];
  const at = `model "${name}"`;
  const ids = new Set<string>();
  for (const p of model.parts) {
    if (ids.has(p.id)) out.push(`${at}: two parts are called "${p.id}"`);
    ids.add(p.id);
  }
  const typed = (where: string, sizes: Record<string, SizeRef>) => {
    for (const [key, ref] of Object.entries(sizes)) {
      if (typedSize(ref)) out.push(`${at}: ${where} "${key}" is typed (${JSON.stringify(ref)}); name a fact-sheet value instead`);
    }
  };
  for (const p of model.parts) {
    typed(`part ${p.id} size`, p.size);
    typed(`part ${p.id} value`, p.values);
    for (const item of p.items ?? []) {
      typed(`layer ${p.id}.${item.id} size`, item.size);
      typed(`layer ${p.id}.${item.id} value`, item.values);
    }
  }
  const known = (point: string, where: string) => {
    if (!ids.has(partOf(point))) out.push(`${at}: ${where} names "${partOf(point)}", which is not a part (parts: ${[...ids].join(", ")})`);
  };
  model.connect.forEach(c => {
    known(c.from, `a ${c.kind} connection`);
    known(c.to, `a ${c.kind} connection`);
    typed(`${c.kind} connection ${c.from} to ${c.to}`, {
      ...(c.offset !== undefined ? { offset: c.offset } : {}),
      ...(c.rise !== undefined ? { rise: c.rise } : {}),
      ...(c.forward !== undefined ? { forward: c.forward } : {}),
    });
  });
  for (const p of model.parts) for (const end of p.ends ?? []) known(end, `part ${p.id}`);
  for (const d of model.drives) {
    known(d.part, `drive ${d.id}`);
    typed(`drive ${d.id}`, { value: d.value });
  }
  for (const s of model.states) for (const key of Object.keys(s.set)) known(key, `state ${s.id}`);

  // Every part is fixed, reachable from a fixed part, stretched between such parts, or declared separate.
  const reached = new Set(model.parts.filter(p => p.fixed || p.separate).map(p => p.id));
  if (!model.parts.some(p => p.fixed)) out.push(`${at}: no part is \`fixed\`, so nothing says where the model is`);
  for (let before = -1; before !== reached.size;) {
    before = reached.size;
    for (const c of model.connect) {
      const [a, b] = [partOf(c.from), partOf(c.to)];
      if (reached.has(a)) reached.add(b);
      if (reached.has(b)) reached.add(a);
    }
    for (const p of model.parts) if (p.ends?.every(end => reached.has(partOf(end)))) reached.add(p.id);
  }
  for (const p of model.parts) {
    if (!reached.has(p.id)) out.push(`${at}: part "${p.id}" is not connected to the rest; connect it or mark it \`separate\``);
  }
  return out;
}

const refId = (ref: SizeRef) => (typeof ref === "object" ? ref.ref : String(ref));

/** Every sheet value a model uses, with what uses it and whether it has to be a length. */
export function modelRefs(model: Model): { id: string; by: string; length: boolean }[] {
  const out: { id: string; by: string; length: boolean }[] = [];
  const add = (sizes: Record<string, SizeRef>, by: string, length: boolean) => {
    for (const [key, ref] of Object.entries(sizes)) if (!typedSize(ref)) out.push({ id: refId(ref), by: `${by} ${key}`, length });
  };
  for (const p of model.parts) {
    add(p.size, `part ${p.id} size`, true);
    add(p.values, `part ${p.id} value`, false);
    for (const item of p.items ?? []) {
      add(item.size, `layer ${p.id}.${item.id} size`, true);
      add(item.values, `layer ${p.id}.${item.id} value`, false);
    }
    if (typeof p.repeat === "string") add({ count: p.repeat }, `part ${p.id} repeat`, false);
  }
  for (const c of model.connect) {
    add({ ...(c.offset !== undefined ? { offset: c.offset } : {}), ...(c.rise !== undefined ? { rise: c.rise } : {}), ...(c.forward !== undefined ? { forward: c.forward } : {}) }, `${c.kind} connection ${c.from} to ${c.to}`, true);
  }
  for (const d of model.drives) add({ value: d.value }, `drive ${d.id}`, false);
  for (const m of model.motions) add({ value: m.value }, `motion ${m.id}`, false);
  if (model.dam) {
    const d = model.dam;
    add({ depth: d.depth, width: d.width, sill: d.sill, base: d.base, crest: d.crest }, "dam", true);
    add({ ...(d.weight ? { weight: d.weight } : {}), ...(d.flow ? { area: d.flow.area, inflow: d.flow.inflow, gatesFlow: d.flow.gates, turbinesFlow: d.flow.turbines } : {}) }, "dam", false);
    if (d.flow) add({ top: d.flow.top }, "dam", true);
  }
  if (model.pier) {
    const { pileRow, ...lengths } = model.pier;
    add(lengths, "pier", true);
    add({ pileRow }, "pier", false);
  }
  if (model.tbm) {
    add({ ringWidth: model.tbm.ringWidth, diameter: model.tbm.diameter }, "tbm", true);
    add({ loosening: model.tbm.loosening }, "tbm", false);
  }
  if (model.volcano) {
    add({ silica: model.volcano.silica, gas: model.volcano.gas }, "volcano", false);
    add({ column: model.volcano.column }, "volcano", true);
  }
  if (model.fireworks) add({ height: model.fireworks.height, width: model.fireworks.width }, "fireworks", true);
  if (model.river) {
    add({ rate: model.river.rate }, "river", false);
    add(Object.fromEntries(model.river.hardness.map((h, i) => [`h${i}`, h])), "river", false);
  }
  if (model.waterfall) add({ rate: model.waterfall.rate }, "waterfall", false);
  if (model.karst?.table) add({ left: model.karst.table[0], right: model.karst.table[1] }, "karst", true);
  if (model.tsunami) {
    add({ source: model.tsunami.source, height: model.tsunami.height }, "tsunami", true);
    add({ waveTall: model.tsunami.waveTall }, "tsunami", false);
  }
  if (model.terrain) {
    const t = model.terrain;
    for (const l of t.layers) if (l.age) add({ age: l.age }, "terrain", false);
    if (t.fault) {
      add({ faultAt: t.fault.at, slip: t.fault.slip }, "terrain", true);
      add({ dip: t.fault.dip }, "terrain", false);
    }
    if (t.boundary) add({ speed: t.boundary.speed }, "terrain", false);
    if (t.waves) add({ pSpeed: t.waves.pSpeed, sSpeed: t.waves.sSpeed }, "terrain", false);
  }
  if (model.sway) {
    const s = model.sway;
    add({ storeys: s.storeys, period: s.period, damping: s.damping, floorMass: s.floorMass, groundPeriod: s.ground.period, ...(s.damper ? { damperMass: s.damper.mass } : {}), ...(s.isolator ? { isolatorPeriod: s.isolator.period } : {}) }, "sway", false);
    add({ storeyHeight: s.storeyHeight, groundMovement: s.ground.movement }, "sway", true);
  }
  return out;
}

/** The sheet must hold everything the model names, in the right kind of unit, with its defining values published. */
function sheetErrors(name: string, model: Model, values: Record<string, ResolvedValue>): string[] {
  const out: string[] = [];
  const at = `model "${name}"`;
  for (const ref of modelRefs(model)) {
    const v = values[ref.id];
    if (!v) out.push(`${at}: ${ref.by} needs "${ref.id}", which the machine sheet does not have`);
    else if (ref.length && unitKind(v.unit) !== "length") out.push(`${at}: ${ref.by} needs a length, but "${ref.id}" is in ${v.unit} (${unitKind(v.unit)})`);
  }
  for (const id of model.defining) {
    const v = values[id];
    if (!v) out.push(`${at}: defining value "${id}" is not in the machine sheet`);
    else if (v.basis !== "sourced" && v.basis !== "derived") out.push(`${at}: "${id}" defines the subject, so it needs a published source, not "${v.basis}"`);
  }
  return out;
}

/** Lengths in millimetres, everything else in its kind's base unit: what the assembly works in. */
export function modelValues(values: Record<string, ResolvedValue>): Record<string, number> {
  return Object.fromEntries(Object.entries(values).map(([id, v]) =>
    [id, unitKind(v.unit) === "length" ? convert(v.value, v.unit, "mm") : v.value * UNITS[v.unit].to]));
}

/** What a drive's value must be, by what it does. */
const DRIVE_KIND = { turn: "rotation", slide: "length", move: "length" } as const;

/** Placing, motion and collisions. Run once the model's names and values are known to be good. */
function assemblyErrors(name: string, model: Model, values: Record<string, ResolvedValue>, research: string): string[] {
  const at = `model "${name}"`;
  const out: string[] = [];
  for (const d of model.drives) {
    const v = values[refId(d.value)];
    if (v && unitKind(v.unit) !== DRIVE_KIND[d.action]) out.push(`${at}: drive ${d.id} needs a value of ${DRIVE_KIND[d.action]}, but "${refId(d.value)}" is in ${v.unit}`);
  }
  const assembly = assemble(model, modelValues(values));
  out.push(...assembly.errors.map(e => `${at}: ${e}`));

  const cited = urlsIn(research);
  for (const m of model.motions) {
    const where = `${at}: motion ${m.id} of ${m.part}`;
    if (m.basis !== "illustrative") out.push(`${where} is authored by hand, so it needs "basis": "illustrative"`);
    if (!m.source) out.push(`${where} needs a source URL for what it depicts`);
    else if (!cited.has(normalizeUrl(m.source))) out.push(`${where} cites a page that research.md does not list: ${m.source}`);
    const computed = assembly.motion[m.part];
    if (computed && (computed.rpm !== 0 || computed.slide.some(Boolean))) {
      out.push(`${where} replaces what can be computed (${computed.path}); remove it`);
    }
  }
  if (out.length) return out;
  out.push(...[...damErrors(model, modelValues(values)), ...terrainErrors(model, modelValues(values)), ...waterErrors(model, modelValues(values))].map(e => `${at}: ${e}`));
  if (model.pier) {
    const known = modelValues(values);
    out.push(...pierErrors(pierFigures(k => known[model.pier![k]]!)).map(e => `${at}: ${e}`));
  }
  if (hasStructure(assembly) && structureAt(assembly).unstable) out.push(`${at}: the structure is unstable; it needs another support or a brace`);
  const hit = collision(assembly);
  if (hit) out.push(`${at}: ${hit.a} and ${hit.b} pass through each other ${hit.at ? `${Math.round(hit.at * 100)}% into the motion` : "where they are placed"}`);
  return out;
}

/** How labels, cuts and dimensions may refer to a model: its parts, their copies and their layers. */
function checkSubject(name: string, model: Model, values: Record<string, ResolvedValue>): CheckSubject {
  const parts = model.parts.flatMap(p => {
    const count = typeof p.repeat === "number" ? p.repeat : p.repeat ? values[p.repeat]?.value ?? 0 : 0;
    const copies = Array.from({ length: Math.min(200, Math.floor(count)) }, (_, i) => `${p.id}[${i}]`);
    return [p.id, ...copies, ...(p.items ?? []).map(i => `${p.id}.${i.id}`)];
  });
  return {
    name: `model "${name}"`,
    parts,
    bounds: null,
    arrowParts: { force: parts, torque: parts },
    dimensions: [...new Set(modelRefs(model).map(r => r.id))],
  };
}

type View = z.infer<typeof ModelViewSchema>;
type Scene = { id: string; narration?: string; characters?: unknown[]; scene3d?: { machine?: unknown; model?: View } };

export function modelErrors(scenes: Scene[], read: ModelFileRead, sheet: SheetFile, research: string, maxLabels = 4): string[] {
  const shown = scenes.flatMap(s => (s.scene3d?.model ? [{ id: s.id, m: s.scene3d.model, narration: s.narration, characters: s.characters }] : []));
  if (!shown.length) return [];
  if (read.error) return [`${MODEL_FILE}: ${read.error}`];
  if (!read.file) return [`scene ${shown[0]!.id} shows a model, so the video folder needs ${MODEL_FILE}`];
  // A scene with the engine already reports the sheet's own problems.
  const engineToo = scenes.some(s => s.scene3d?.machine);
  if (sheet.error) return engineToo ? [] : [`${MACHINE_SHEET_FILE}: ${sheet.error}`];
  if (!sheet.sheet) return engineToo ? [] : [`scene ${shown[0]!.id} shows a model, so the video folder needs ${MACHINE_SHEET_FILE}`];

  const models = read.file.models;
  const values = resolveSheet(sheet.sheet);
  const out = engineToo ? [] : checkSheetValues(sheet.sheet, research);
  for (const [name, model] of Object.entries(models)) {
    const basic = [...modelErrorsFor(name, model), ...sheetErrors(name, model, values)];
    out.push(...(basic.length ? basic : assemblyErrors(name, model, values, research)));
  }

  for (const { id, m, narration, characters } of shown) {
    const scene = { characters };
    const at = `scene ${id}`;
    const model = models[m.name];
    if (!model) {
      out.push(`${at}: there is no model "${m.name}"; ${MODEL_FILE} defines ${Object.keys(models).join(", ")}`);
      continue;
    }
    for (const { state } of m.states) {
      if (!model.states.some(s => s.id === state)) {
        out.push(`${at}: model "${m.name}" has no state "${state}" (states: ${model.states.map(s => s.id).join(", ") || "none"})`);
      }
    }
    if (m.loadPath && !model.parts.some(p => p.id === m.loadPath)) out.push(`${at}: loadPath names "${m.loadPath}", which is not a part`);
    if (m.zoom && !(m.works && (PIER_SHOTS as readonly string[]).includes(m.zoom.part)) && !model.parts.some(p => p.id === m.zoom!.part)) out.push(`${at}: zoom names "${m.zoom.part}", which is not a part`);
    for (const part of m.highlight.flatMap(h => h.parts)) {
      if (!model.parts.some(p => p.id === part.replace(/\[\d+\]$/, ""))) out.push(`${at}: highlight names "${part}", which is not a part`);
    }
    for (const part of [...m.build, ...m.peel].flatMap(b => b.parts)) {
      if (!model.parts.some(p => p.id === part.replace(/\[\d+\]$/, ""))) out.push(`${at}: build or peel names "${part}", which is not a part`);
    }
    out.push(...[...buildErrors(model, m.build), ...peelErrors(model, m.peel)].map(e => `${at}: ${e}`));
    if ((m.pressure || m.water) && !model.dam) out.push(`${at}: model "${m.name}" holds back no water; it has no \`dam\` block`);
    if (m.water && model.dam) {
      if (!model.dam.flow) out.push(`${at}: model "${m.name}" has no reservoir figures for the level to move`);
      if (m.water.gates && !model.dam.gate) out.push(`${at}: model "${m.name}" has no gate to open`);
    }
    if (m.section) {
      if (model.dam?.type !== "gravity" || !model.dam.flow || !model.dam.gate || !model.dam.outlet) {
        out.push(`${at}: \`section\` needs a gravity dam with a gate, an outlet and reservoir figures; model "${m.name}" is not one`);
      }
      if (m.cut || m.explode || m.heat) out.push(`${at}: \`section\` is already a cut view; remove cut, explode and heat`);
      const items = m.section.show.map(s => s.item);
      if (m.section.through === "spillway" && items.some(i => i === "penstock" || i === "turbine" || i === "lights")) {
        out.push(`${at}: the machines are not in a section through the spillway; use through "powerhouse"`);
      }
      if (m.section.through === "powerhouse" && m.water?.gates) out.push(`${at}: water passes the gate in a section through "spillway"`);
      const measured = [model.dam?.base, model.dam?.crest, model.dam?.depth];
      for (const d of m.dimensions) if (!measured.includes(d.value)) out.push(`${at}: a dam section measures only ${measured.join(", ")}, not "${d.value}"`);
    }
    if (m.works) {
      if (!model.pier) out.push(`${at}: \`works\` needs a bridge pier model; model "${m.name}" has no \`pier\` block`);
      if (m.section || m.cut || m.explode || m.heat) out.push(`${at}: \`works\` is already a cut view; remove section, cut, explode and heat`);
      const items = m.works.show.map(s => s.item);
      for (const [item, first] of [["pump", "sheets"], ["pump", "seal"], ["brace", "sheets"], ["push", "sheets"], ["uplift", "seal"], ["cage", "drill"], ["tremie", "drill"], ["pier", "cap"], ["deck", "pier"], ["traffic", "deck"]] as const) {
        if (items.includes(item) && !items.includes(first)) out.push(`${at}: "${item}" comes after "${first}"; list "${first}" too, without timing if it already stands`);
      }
      const measured = model.pier ? [model.pier.depth, model.pier.pileLength, model.pier.pileDiameter, model.pier.seal] : [];
      for (const d of m.dimensions) if (!measured.includes(d.value)) out.push(`${at}: a pier cutaway measures only ${measured.join(", ")}, not "${d.value}"`);
    }
    if (m.volcano) {
      const known = modelValues(values);
      const figures = model.volcano ? volcanoFigures(assemble(model, known).instances, known[model.volcano.column] ?? 0) : { missing: "a `volcano` block" };
      if ("missing" in figures) out.push(`${at}: the \`volcano\` view needs a stratovolcano; model "${m.name}" has no ${figures.missing.replace(/^an? /, "")}`);
      else out.push(...volcanoErrors(figures).map(e => `${at}: ${e}`));
      if (m.exaggerate) out.push(`${at}: the \`volcano\` view draws true proportions; remove exaggerate`);
      const clash = (["section", "works", "cut", "explode", "heat", "erupt", "zoom", "seeThrough"] as const).filter(k => m[k]);
      if (clash.length) out.push(`${at}: the \`volcano\` view has its own cut, events and camera; remove ${clash.join(", ")}`);
      if (m.labels.length || m.arrows.length || m.dimensions.length) out.push(`${at}: the \`volcano\` view prints nothing; remove labels, arrows and dimensions`);
      const open = m.volcano.show.some(s => s.item === "open");
      for (const s of m.volcano.shots) if (!open && CUT_PLACES.includes(s.look)) out.push(`${at}: a shot of the ${s.look} looks inside the volcano; add { "item": "open" } to show`);
      if (m.volcano.shots[0]?.join) out.push(`${at}: the first shot has none before it to join`);
      for (const [a, b] of [["erupt", "lava"], ["gas", "trap"]] as const) {
        if (m.volcano.show.some(s => s.item === a) && m.volcano.show.some(s => s.item === b)) out.push(`${at}: "${a}" and "${b}" do not go together in one scene`);
      }
    }
    if (m.fireworks) {
      const known = modelValues(values);
      const f = model.fireworks;
      const figures = f ? fireworksFigures(assemble(model, known).instances, f, known[f.height] ?? 0, known[f.width] ?? 0) : { missing: "a `fireworks` block" };
      if ("missing" in figures) out.push(`${at}: the \`fireworks\` view needs an aerial shell in its mortar; model "${m.name}" has no ${figures.missing.replace(/^an? /, "")}`);
      else out.push(...fireworksErrors(figures).map(e => `${at}: ${e}`));
      if (m.exaggerate) out.push(`${at}: the \`fireworks\` view draws true proportions; remove exaggerate`);
      const clash = (["section", "works", "volcano", "cut", "explode", "heat", "zoom", "seeThrough"] as const).filter(k => m[k]);
      if (clash.length) out.push(`${at}: the \`fireworks\` view has its own cut, events and camera; remove ${clash.join(", ")}`);
      if (m.arrows.length || m.dimensions.length) out.push(`${at}: the \`fireworks\` view shows labels only; remove arrows and dimensions`);
      const has = (item: string) => m.fireworks!.show.some(s => s.item === item);
      for (const s of m.fireworks.shots) {
        if (!has("open") && INSIDE.includes(s.look)) out.push(`${at}: a shot of the ${s.look} looks inside the mortar or shell; add { "item": "open" } to show`);
        if (s.look === "pattern" && !FLAT.includes(m.fireworks.pattern)) out.push(`${at}: only a ring or heart shell has a pattern laid out inside; set pattern to "ring" or "heart"`);
      }
      if (has("bleach") && !m.fireworks.colours.includes("blue")) out.push(`${at}: "bleach" fades a blue star; add "blue" to colours`);
      if (has("bleach") && !has("glow")) out.push(`${at}: "bleach" fades a burning star; add { "item": "glow" } to show`);
      for (const l of m.labels) {
        const star = /^star-(\d)$/.exec(l.spot ?? "")?.[1];
        if (star && Number(star) > m.fireworks.colours.length) out.push(`${at}: label spot "${l.spot}" needs ${star} colours; there are ${m.fireworks.colours.length}`);
        if (l.spot === "card" && (!has("open") || !FLAT.includes(m.fireworks.pattern))) out.push(`${at}: label spot "card" needs a ring or heart shell with { "item": "open" } in show`);
        const inside = !l.spot && f && [f.lift, f.fuse, f.charge, f.stars].includes(l.part);
        if (inside && !has("open")) out.push(`${at}: "${l.part}" is inside the shell or mortar; add { "item": "open" } to show`);
      }
      if (m.fireworks.shots[0]?.join) out.push(`${at}: the first shot has none before it to join`);
    }
    for (const l of m.labels) {
      if (!l.spot) continue;
      const spots: readonly string[] = m.works ? PIER_SPOTS : m.fireworks ? FIREWORK_SPOTS : SECTION_SPOTS;
      if (!m.section && !m.works && !m.fireworks) out.push(`${at}: label spot "${l.spot}" needs a dam \`section\` view, a pier \`works\` view or a \`fireworks\` view`);
      else if (!spots.includes(l.spot)) out.push(`${at}: there is no spot "${l.spot}" in this view (there are: ${spots.join(", ")})`);
    }
    if (m.quake && !model.terrain?.fault) out.push(`${at}: model "${m.name}" has no fault to break`);
    if (m.waves && !model.terrain?.waves) out.push(`${at}: model "${m.name}" has no quake focus and station for waves`);
    if (m.drift && !model.terrain?.boundary) out.push(`${at}: model "${m.name}" has no plates to move`);
    if (m.erode && !model.river && !model.waterfall) out.push(`${at}: model "${m.name}" has no river or waterfall to wear`);
    if ((m.dissolve || m.collapse) && !model.karst) out.push(`${at}: model "${m.name}" has no cave`);
    if (m.tsunami && !model.tsunami) out.push(`${at}: model "${m.name}" has no sea for a tsunami`);
    if (m.erupt && !model.volcano) out.push(`${at}: model "${m.name}" has no volcano to erupt`);
    if (m.bore && !model.tbm) out.push(`${at}: model "${m.name}" bores nothing; it has no \`tbm\` block`);
    if (m.shake) {
      const s = model.sway;
      if (!s) out.push(`${at}: model "${m.name}" cannot be shaken; it has no \`sway\` block`);
      if (s && m.shake.damper && !s.damper) out.push(`${at}: model "${m.name}" has no damper to show`);
      if (s && m.shake.isolated && !s.isolator) out.push(`${at}: model "${m.name}" has no base isolators to show`);
    }
    // A building shaking or failing is shown empty.
    if (model.sway && (scene?.characters?.length ?? 0) > 0) out.push(`${at}: a scene with a building that can shake or fail shows no people`);
    if (m.forces && !model.parts.some(p => p.kind === "beam" || p.kind === "main-cable")) out.push(`${at}: model "${m.name}" has no structure whose forces could be shown`);
    // Every selection the scene passes through must be one the gears can be in.
    let settings: Settings = {};
    for (const { state } of m.states) {
      const found = model.states.find(x => x.id === state);
      if (!found) continue;
      settings = { ...settings, ...found.set };
      const errors = selection(model, modelValues(values), settings).errors;
      out.push(...errors.map(e => `${at}: state "${state}": ${e}`));
    }
    if (model.parts.some(p => p.kind === "supply" || p.kind === "cell")) out.push(...selection(model, modelValues(values), {}).errors.map(e => `${at}: ${e}`));
    out.push(...wiringErrors(model, sheet.sheet.wiring).map(e => `${at}: ${e}`));
    out.push(...subjectErrors(at, m, checkSubject(m.name, model, values), values));
    const { processTime, processSpan, ...timing } = m.motion;
    if (Object.keys(timing).length && !model.drives.length && !model.motions.length) {
      out.push(`${at}: model "${m.name}" has motion settings but nothing moves it; give it a drive or an illustrative motion`);
    }
    if (processTime && processSpan) out.push(`${at}: give processTime or processSpan, not both`);
    for (const id of [...(processTime ? [processTime] : []), ...(processSpan ?? [])]) {
      const v = values[id];
      if (!v) out.push(`${at}: the process length names "${id}", which the machine sheet does not have`);
      else if (unitKind(v.unit) !== "time") out.push(`${at}: the process length needs a time, but "${id}" is in ${v.unit}`);
      else if (v.basis !== "sourced" && v.basis !== "derived") out.push(`${at}: "${id}" is ${v.basis}; the process length needs a published source`);
    }
    const crowded = crowdingError(at, m, (narration ?? "").split(/\s+/).filter(Boolean).length, maxLabels);
    if (crowded) out.push(crowded);
  }
  return out;
}

/** A model scene longer than this with only the camera moving looks frozen. */
const STILL_LIMIT_S = 4;

/** Separately drawn pieces beyond which a render is likely to pass the benchmark's limit. */
const MAX_PIECES = 400;
/** Copies in total, however they are drawn. */
const MAX_COPIES = 1500;

function budgetWarning(sceneId: string, view: View, model: Model): string | null {
  const copies = model.parts.map(p => ({ id: p.id, n: typeof p.repeat === "number" ? p.repeat : p.repeat ? 100 : 1 }));
  const total = copies.reduce((sum, c) => sum + c.n, 0);
  // Still copies are drawn as one; an exploded view, or copies that each turn, draw every one.
  const turning = new Set(model.drives.map(d => d.part));
  const pieces = view.explode ? total : copies.reduce((sum, c) => sum + (turning.has(c.id) ? c.n : 1), 0);
  if (pieces <= MAX_PIECES && total <= MAX_COPIES) return null;
  const heaviest = [...copies].sort((a, b) => b.n - a.n).slice(0, 3).map(c => `${c.id} (${c.n})`).join(", ");
  return `scene ${sceneId}: model "${view.name}" has ${total} parts and may render too slowly; the most numerous are ${heaviest}`;
}

/** The full realistic view of each model a video uses from the library, by the model's name in model.json. */
function realisticViews(raw: Record<string, unknown>): Record<string, RealisticView> {
  const views: Record<string, RealisticView> = {};
  for (const [name, entry] of Object.entries(raw)) {
    const use = entry && typeof entry === "object" && "use" in entry ? String(entry.use) : undefined;
    const view = use && readyMadeNames().includes(use) ? readReadyMade(use).realisticView : undefined;
    if (view) views[name] = view;
  }
  return views;
}

/** In a realistic video a subject with a full realistic view is shown with it, not on the plain stage. */
export function realisticViewWarnings(scenes: Scene[], read: ModelFileRead): string[] {
  return scenes.flatMap(s => {
    const m = s.scene3d?.model;
    const view = m && read.views?.[m.name];
    return m && view && !m[view]
      ? [`scene ${s.id}: "${m.name}" has a full realistic view; show it with \`${view}\` instead of the plain stage (docs/SCRIPT_SYNTAX.md, Model scenes)`]
      : [];
  });
}

export function modelWarnings(scenes: Scene[], read: ModelFileRead, wordsPerSecond: number, values: Record<string, number> = {}): string[] {
  return scenes.flatMap(s => {
    const m = s.scene3d?.model;
    const model = m && read.file?.models[m.name];
    if (!m || !model) return [];
    const budget = budgetWarning(s.id, m, model);
    const seconds = (s.narration ?? "").split(/\s+/).filter(Boolean).length / wordsPerSecond;
    // A shaft turns for as long as it is not held from the very start.
    const turning = model.drives.length > 0 && m.motion.holdAtPct !== 0 && m.motion.holdAtWord !== 0;
    const volcano = model.volcano;
    const silica = volcano && values[volcano.silica];
    const mismatch = volcano && m.erupt?.style && silica !== undefined ? styleMismatch(m.erupt.style, silica, values[volcano.gas]!, m.erupt.cause) : null;
    const bursts = volcano && silica !== undefined && m.volcano?.show.some(e => e.item === "erupt") ? styleMismatch("explode", silica, values[volcano.gas]!) : null;
    const moving = Boolean(m.erode || m.dissolve || m.collapse || m.tsunami || m.quake || m.waves || m.drift || m.erupt || m.shake || m.water || m.bore || m.section?.show.length || m.works?.show.length || m.volcano || m.fireworks || m.pressure) || turning || model.motions.length > 0 || m.flow || Boolean(m.explode) || m.states.length > 0;
    return [
      ...(budget ? [budget] : []),
      ...(mismatch ? [`scene ${s.id}: ${mismatch}`] : []),
      ...(bursts ? [`scene ${s.id}: ${bursts}`] : []),
      ...(!moving && seconds > STILL_LIMIT_S
        ? [`scene ${s.id}: nothing but the camera moves for about ${seconds.toFixed(0)} s; add a drive, flow, an exploded view or a state change`]
        : []),
    ];
  });
}

/** Regional wire colours come from the sheet's sourced `wiring` block, and earth is there only where the region has it. */
export function wiringErrors(model: Model, wiring: NonNullable<SheetFile["sheet"]>["wiring"]): string[] {
  const regional = model.parts.filter(p => p.kind === "wire" && p.options.insulation === "region");
  if (!regional.length) return [];
  if (!wiring) return ["wires take a region's colours, so the machine sheet needs a `wiring` block: region, live, neutral, earth and the source of the standard"];
  const earthed = regional.some(p => p.options.role === "earth");
  if (wiring.earth && !earthed) return [`${wiring.region} uses protective earth: add a wire with options.role "earth"`];
  return !wiring.earth && earthed ? [`${wiring.region} lists no earth colour, so the model's earth wire needs one in \`wiring\``] : [];
}

/** No part may go up before what holds it, unless something temporary is already holding it. */
export function buildErrors(model: Model, build: View["build"]): string[] {
  if (!build.length) return [];
  const step = (id: string) => build.findIndex(b => b.parts.includes(id));
  return model.parts.flatMap(p => {
    const propped = (p.restsOn ?? []).some(r => model.parts.find(x => x.id === r)?.temporary && step(r) <= step(p.id));
    if (propped) return [];
    return (p.restsOn ?? []).filter(r => !model.parts.find(x => x.id === r)?.temporary && step(r) > step(p.id))
      .map(r => `the build puts ${p.id} up before ${r}, which holds it`);
  });
}

/** A layer may not come off while something that rests on it is still in place. */
export function peelErrors(model: Model, peel: View["peel"]): string[] {
  const step = (id: string) => {
    const found = peel.findIndex(p => p.parts.includes(id));
    return found < 0 ? peel.length : found;
  };
  return model.parts.flatMap(p => (p.restsOn ?? []).filter(r => step(r) < step(p.id))
    .map(r => `the peel takes ${r} off while ${p.id}, which rests on it, is still there`));
}

/** A gravity dam has to hold its own water. Lengths arrive in millimetres, forces in newtons. */
export function damErrors(model: Model, values: Record<string, number>): string[] {
  const d = model.dam;
  if (d?.type !== "gravity") return [];
  const metres = (id: string) => values[id]! / 1000;
  const check = gravityCheck({
    base: metres(d.base), crest: metres(d.crest), height: metres(d.sill), depth: metres(d.depth), width: metres(d.width),
    weight: d.weight ? values[d.weight] : undefined,
  });
  const million = (newtons: number) => `${Math.round(newtons / 1e6).toLocaleString("en-US")} MN`;
  const fails = [check.sliding < 1 ? "slide" : "", check.tipping < 1 ? "tip over" : ""].filter(Boolean);
  return fails.length
    ? [`the dam would ${fails.join(" and ")}: its weight of ${million(check.weight)} cannot resist the water's push of ${million(check.push)} (seepage lifts it by ${million(check.uplift)})`]
    : [];
}

/** Younger rock lies on older, unless folding or faulting with a source turned it over. */
export function terrainErrors(model: Model, values: Record<string, number>): string[] {
  const t = model.terrain;
  if (!t) return [];
  // A level surface over folded beds: the fold must stay inside the top layer.
  const read = (r: string | number | { ref: string; times: number } | undefined) =>
    typeof r === "number" ? r : r === undefined ? 0 : typeof r === "string" ? values[r] ?? 0 : (values[r.ref] ?? 0) * r.times;
  const crossed = model.parts.filter(p => p.kind === "stratum" && p.options?.surface === "flat"
    && Math.abs(read(p.values?.foldHeight)) >= read(p.size.thickness));
  if (crossed.length) return crossed.map(p => `the fold rises through ${p.id}: \`foldHeight\` must be less than its thickness`);
  if (t.overturned) return [];
  const aged = t.layers.flatMap(l => (l.age ? [{ name: l.parts[0]!, age: values[l.age]! }] : []));
  const problem = olderOnTop(aged);
  return problem ? [`${problem}; younger rock lies on older unless \`terrain.overturned\` cites why`] : [];
}

/** Rivers run downhill, and caves form only inside rock that water dissolves. */
export function waterErrors(model: Model, values: Record<string, number>): string[] {
  const part = (id: string) => model.parts.find(p => p.id === id);
  const read = (r: string | number | { ref: string; times: number } | undefined) =>
    typeof r === "number" ? r : r === undefined ? 0 : typeof r === "string" ? values[r] ?? 0 : (values[r.ref] ?? 0) * r.times;
  const out: string[] = [];
  if (model.river) {
    const land = part(model.river.land);
    const at = climbs(Array.from({ length: 6 }, (_, i) => read(land?.values?.[`h${i}`])));
    if (at !== null) out.push(`the river climbs from station h${at - 1} to h${at}; water runs downhill`);
  }
  if (model.karst) {
    const cave = part(model.karst.cave);
    const [y, tall] = [read(cave?.values?.y), read(cave?.size.height)];
    const host = model.karst.layers.map(part).find(p => {
      const bottom = read(p?.values?.bottom);
      return y >= bottom && y < bottom + read(p?.size.thickness);
    });
    const rock = host?.options?.rock as Rock | undefined;
    if (!rock) out.push("the cave is not inside any of the `karst.layers`");
    else if (!DISSOLVES.includes(rock)) out.push(`a cave cannot dissolve out of ${rock}; water dissolves ${DISSOLVES.join(", ")}`);
    else if (y - tall / 2 < read(host!.values?.bottom) || y + tall / 2 > read(host!.values?.bottom) + read(host!.size.thickness)) out.push(`the cave is taller than the ${rock} it is in`);
  }
  return out;
}
