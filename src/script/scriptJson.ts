import { z } from "zod";

export const SceneSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["hook", "body", "outro"]),
  narration: z.string().min(1),
  template: z.string().min(1),
  pose: z.string().min(1),
  onScreenText: z.array(z.string()),
  templateProps: z.record(z.string(), z.unknown()),
  sources: z.array(z.string()).optional(),
});

export const ScriptJsonSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  topic: z.string().min(1),
  format: z.literal("short-9x16"),
  voice: z.string().min(1),
  hook: z.object({ text: z.string().min(1), measuredSeconds: z.number() }),
  narrationSeconds: z.number(),
  scenes: z.array(SceneSchema).min(1),
  metadata: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    hashtags: z.array(z.string()),
    thumbnailText: z.string().min(1),
  }),
});

export type Scene = z.infer<typeof SceneSchema>;
export type ScriptJson = z.infer<typeof ScriptJsonSchema>;
