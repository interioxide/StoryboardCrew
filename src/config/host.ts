import { existsSync } from "node:fs";
import { z } from "zod";
import { CharacterSpecSchema, type CharacterSpec } from "../script/scriptJson.js";
import { readJsonWith } from "./readJson.js";

/** A channel's host look (channels/<id>/host.json): the shared puppet, recoloured and costumed. */
export const HostLookSchema = z
  .object({
    label: CharacterSpecSchema.shape.label,
    costume: CharacterSpecSchema.shape.costume,
    palette: CharacterSpecSchema.shape.palette,
  })
  .strict();

export type HostLook = z.infer<typeof HostLookSchema>;

/** Missing host.json means "no look overrides". */
export function loadHostLook(path: string): HostLook {
  return existsSync(path) ? readJsonWith(path, HostLookSchema) : {};
}

/** Applies the host look to characters flagged `host: true`; values set on the scene win. */
export function applyHostLook(chars: CharacterSpec[], host: HostLook): CharacterSpec[] {
  return chars.map(c => {
    if (c.host !== true) return c;
    const palette = host.palette || c.palette ? { ...host.palette, ...c.palette } : undefined;
    return { ...host, ...c, ...(palette ? { palette } : {}) };
  });
}
