import { z } from "zod";
import { readJsonWith } from "./readJson.js";
import { StyleSchema } from "./style.js";
export { ConfigError } from "./errors.js";

const range = z
  .tuple([z.number().nonnegative(), z.number().nonnegative()])
  .refine(([min, max]) => min <= max, { message: "min must be <= max" });

const text = z.string().trim().min(1);

export const ChannelSchema = z.object({
  channel: z.object({
    name: text,
    tagline: text,
    audience: text,
    language: z.enum(["en", "tl"]).default("en"),
    outroLine: text,
    hashtagsAlways: z.array(z.string().regex(/^#\S+$/, "hashtags must start with # and have no spaces")),
  }),
  mascot: z.object({
    name: text,
    personality: text,
    speakingStyle: text,
    narration: z.enum(["in-character", "narrator"]),
    catchphrases: z.array(text),
    avoid: z.array(text),
    poses: z.array(text).min(1),
  }),
  voice: z.object({
    engine: z.enum(["kokoro", "edge-tts"]),
    id: text,
    speed: z.number().positive(),
  }),
  limits: z.object({
    hookSeconds: range,
    narrationMaxSeconds: z.number().positive(),
    words: range,
  }),
  style: StyleSchema.prefault({}),
});

export type ChannelConfig = z.infer<typeof ChannelSchema>;

export function loadChannel(path = process.env.CHANNEL_CONFIG || "config/channel.json"): ChannelConfig {
  return readJsonWith(path, ChannelSchema);
}
