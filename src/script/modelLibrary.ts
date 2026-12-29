/**
 * Ready-made models (config/model-library/<name>.json). A video's model.json names one with `use`, then changes
 * options, adds parts or removes optional ones; what comes out is an ordinary model.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { MachineSheetSchema } from "./machineSheet.js";
import { ModelSchema, type Model } from "./modelFile.js";

export const LIBRARY_DIR = fileURLToPath(new URL("../../config/model-library/", import.meta.url));

/** `scene3d.model` blocks that fill the frame with a realistic place of their own. */
export const REALISTIC_VIEWS = ["section", "works", "volcano", "fireworks"] as const;
export type RealisticView = (typeof REALISTIC_VIEWS)[number];

export const ReadyMadeSchema = z.strictObject({
  summary: z.string().min(1).max(200),
  /** The `scene3d.model` block that shows it in a full realistic view, when there is one. */
  realisticView: z.enum(REALISTIC_VIEWS).optional(),
  /** Parts a video may leave out. */
  optional: z.array(z.string()).default([]),
  model: ModelSchema,
  /** A fact sheet that makes the model valid, for the catalogue and tests; its numbers are not facts. */
  example: MachineSheetSchema,
});

export const UseSchema = z.strictObject({
  use: z.string().max(40),
  remove: z.array(z.string().max(32)).max(40).default([]),
  /** Named choices to change, by part id. */
  options: z.record(z.string(), z.record(z.string(), z.string().max(32))).default({}),
  add: ModelSchema.partial().default({}),
});

export type ReadyMade = z.infer<typeof ReadyMadeSchema>;

export const readyMadeNames = () =>
  existsSync(LIBRARY_DIR) ? readdirSync(LIBRARY_DIR).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5)).sort() : [];

export function readReadyMade(name: string): ReadyMade {
  return ReadyMadeSchema.parse(JSON.parse(readFileSync(join(LIBRARY_DIR, `${name}.json`), "utf8")));
}

const partOf = (point: string) => point.split(/[.[]/)[0]!;

/** Parts that hang, directly or through others, on the fixed parts. */
function held(model: Pick<Model, "parts" | "connect">): Set<string> {
  const reached = new Set(model.parts.filter(p => p.fixed || p.separate).map(p => p.id));
  for (let before = -1; before !== reached.size;) {
    before = reached.size;
    for (const c of model.connect) {
      const [a, b] = [partOf(c.from), partOf(c.to)];
      if (reached.has(a)) reached.add(b);
      if (reached.has(b)) reached.add(a);
    }
    for (const p of model.parts) if (p.ends?.every(end => reached.has(partOf(end)))) reached.add(p.id);
  }
  return reached;
}

/** The model a `use` entry describes, or what is wrong with it. */
export function expandReadyMade(entry: z.infer<typeof UseSchema>): { model?: Model; errors: string[] } {
  if (!readyMadeNames().includes(entry.use)) {
    return { errors: [`there is no ready-made model "${entry.use}" (there are: ${readyMadeNames().join(", ")})`] };
  }
  const { model, optional } = readReadyMade(entry.use);
  const errors: string[] = [];
  const gone = new Set(entry.remove);
  for (const id of gone) if (!model.parts.some(p => p.id === id)) errors.push(`${entry.use} has no part "${id}" to remove`);
  const kept = {
    parts: model.parts.filter(p => !gone.has(p.id)),
    connect: model.connect.filter(c => !gone.has(partOf(c.from)) && !gone.has(partOf(c.to))),
  };
  const before = held(model);
  const after = held(kept);
  const stranded = kept.parts.filter(p => before.has(p.id) && (!after.has(p.id) || p.ends?.some(e => gone.has(partOf(e))))).map(p => p.id);
  if (stranded.length) errors.push(`removing ${entry.remove.join(", ")} from ${entry.use} breaks it: ${stranded.join(", ")} depend on what was removed`);
  else for (const id of gone) if (!optional.includes(id)) errors.push(`${entry.use}: "${id}" is not an optional part (optional: ${optional.join(", ") || "none"})`);
  for (const id of Object.keys(entry.options)) if (!kept.parts.some(p => p.id === id)) errors.push(`${entry.use} has no part "${id}" to set options on`);
  if (errors.length) return { errors };
  const parts = kept.parts.map(p => (entry.options[p.id] ? { ...p, options: { ...p.options, ...entry.options[p.id] } } : p));
  return {
    errors,
    model: {
      parts: [...parts, ...(entry.add.parts ?? [])],
      connect: [...kept.connect, ...(entry.add.connect ?? [])],
      drives: [...model.drives.filter(d => !gone.has(d.part)), ...(entry.add.drives ?? [])],
      motions: [...model.motions.filter(m => !gone.has(m.part)), ...(entry.add.motions ?? [])],
      states: [...model.states, ...(entry.add.states ?? [])],
      ...(model.sway ? { sway: model.sway } : {}),
      ...(model.dam ? { dam: model.dam } : {}),
      ...(model.pier ? { pier: model.pier } : {}),
      ...(model.tbm ? { tbm: model.tbm } : {}),
      ...(model.terrain ? { terrain: model.terrain } : {}),
      ...(model.volcano ? { volcano: model.volcano } : {}),
      ...(model.fireworks ? { fireworks: model.fireworks } : {}),
      ...(model.tsunami ? { tsunami: model.tsunami } : {}),
      ...(model.river ? { river: model.river } : {}),
      ...(model.waterfall ? { waterfall: model.waterfall } : {}),
      ...(model.karst ? { karst: model.karst } : {}),
      defining: [...model.defining, ...(entry.add.defining ?? [])],
    },
  };
}
