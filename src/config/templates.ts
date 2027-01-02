import { z } from "zod";
import { readJsonWith } from "./readJson.js";

export const TemplatesSchema = z.object({
  templates: z
    .array(
      z.object({
        name: z.string().regex(/^[a-z0-9_-]+$/),
        description: z.string().min(1),
        propsHint: z.record(z.string(), z.string()),
        /** "infographic": an animated card that always draws over the picture, in every overlay mode. */
        category: z.enum(["infographic"]).optional(),
      }),
    )
    .min(1),
});

export type TemplatesConfig = z.infer<typeof TemplatesSchema>;

export function loadTemplates(path = "config/templates.json"): TemplatesConfig {
  return readJsonWith(path, TemplatesSchema);
}
