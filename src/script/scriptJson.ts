import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex color like #1D1D1F");

export const CharacterSpecSchema = z.object({
  role: z.enum(["founder", "executive", "worker", "scientist", "soldier", "leader", "citizen", "narrator"]),
  label: z.string().max(28).optional(),
  expression: z.enum(["neutral", "happy", "surprised", "worried", "determined", "angry"]).default("neutral"),
  action: z.enum(["standing", "pointing", "presenting", "celebrating", "thinking", "holding"]).default("standing"),
  prop: z.enum(["none", "briefcase", "money", "chip", "document", "chart", "megaphone", "magnifying-glass"]).default("none"),
  position: z.enum(["left", "center", "right"]).default("center"),
  palette: z.object({
    skin: hexColor.optional(),
    hair: hexColor.optional(),
    outfit: hexColor.optional(),
  }).optional(),
});

export const IllustrationSpecSchema = z.object({
  file: z.string().min(1),
  alt: z.string().min(1),
  motion: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right", "none"]).default("zoom-in"),
});

export const SceneSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["hook", "body", "outro"]),
  narration: z.string().min(1),
  template: z.string().min(1),
  pose: z.string().min(1),
  onScreenText: z.array(z.string()),
  templateProps: z.record(z.string(), z.unknown()),
  sources: z.array(z.string()).optional(),
  illustration: IllustrationSpecSchema.optional(),
  characters: z.array(CharacterSpecSchema).max(3).optional(),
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
    heroSceneId: z.string().min(1).optional(),
  }),
});

export type CharacterSpec = z.infer<typeof CharacterSpecSchema>;
export type IllustrationSpec = z.infer<typeof IllustrationSpecSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type ScriptJson = z.infer<typeof ScriptJsonSchema>;
