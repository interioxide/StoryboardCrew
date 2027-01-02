import { z } from "zod";
import { loadDotEnv } from "./env.js";
import { readJsonWith } from "./readJson.js";
import { StyleSchema } from "./style.js";
import { EngineeringNotesSchema } from "./engineeringNotes.js";
export { ConfigError } from "./errors.js";

const range = z
  .tuple([z.number().nonnegative(), z.number().nonnegative()])
  .refine(([min, max]) => min <= max, { message: "min must be <= max" });

const text = z.string().trim().min(1);

export const OUTRO_STYLES = ["pill", "logo"] as const;

export const VOICE_ENGINES = ["kokoro", "edge-tts", "elevenlabs"] as const;

export const VoiceSchema = z.object({
  engine: z.enum(VOICE_ENGINES),
  id: text,
  speed: z.number().positive(),
  modelId: text.optional(),
  stability: z.number().min(0).max(1).optional(),
  similarityBoost: z.number().min(0).max(1).optional(),
});

export type Voice = z.infer<typeof VoiceSchema>;

export const ChannelSchema = z.object({
  channel: z.object({
    name: text,
    tagline: text,
    audience: text,
    language: z.enum(["en", "tl"]).default("en"),
    outroLine: text,
    hashtagsAlways: z.array(z.string().regex(/^#\S+$/, "hashtags must start with # and have no spaces")),
  }),
  narrator: z.object({
    personality: text,
    speakingStyle: text,
    catchphrases: z.array(text),
    avoid: z.array(text),
    poses: z.array(text).min(1),
  }),
  /** The channel's default voice. */
  voice: VoiceSchema,
  /** Other voices make-video may offer for one video (the default voice is always offered first). */
  voiceOptions: z.array(VoiceSchema).default([]),
  limits: z.object({
    hookSeconds: range,
    narrationMaxSeconds: z.number().positive(),
    words: range,
  }),
  /**
   * Whose everyday life the stories are told through: the researcher converts foreign amounts into
   * this currency and finds local comparisons; the scriptwriter adds a "what this means for us" beat.
   */
  audienceLens: z
    .object({
      /** The audience's home country or region, e.g. "Philippines". */
      region: text,
      currency: z.object({
        /** ISO 4217 code, e.g. "PHP". */
        code: z.string().regex(/^[A-Z]{3}$/, "currency code must be 3 capital letters (ISO 4217)"),
        /** Symbol written in scripts, e.g. "₱". */
        symbol: text,
      }),
      /** Everyday things to compare big numbers against (the researcher looks up current prices). */
      everydayComparisons: z.array(text).default([]),
    })
    .optional(),
  /** Calls to action the scriptwriter builds into the narration (a `Cta: comment` beat). */
  cta: z
    .object({
      /** Long-form: one beat that asks viewers a question to answer in the comments. */
      commentPrompt: z.boolean().default(true),
      /** Words on the comment card drawn over a comment beat, in the channel's language. */
      commentLabel: text.default("Comment below"),
    })
    .prefault({}),
  /** Small "Source: <publisher>" credit drawn on scenes that show data (charts, number cards, number pops). Hidden by default. */
  sourceCredit: z
    .object({
      enabled: z.boolean().default(false),
      /** The word before the publisher, in the channel's language. */
      label: text.default("Source"),
    })
    .prefault({}),
  /** Engineering values are metric; `imperial: true` adds the converted value after each one. */
  units: z.object({ imperial: z.boolean().default(false) }).prefault({}),
  engineeringNotes: EngineeringNotesSchema.prefault({}),
  style: StyleSchema.prefault({}),
  /** Channel default for script.json `hideWatermark`: true omits the top-right channel watermark on hook/body scenes. */
  hideWatermark: z.boolean().default(false),
  /** Channel default for script.json `hideOutroLogo`: true omits the channel logo and name on the outro card. */
  hideOutroLogo: z.boolean().default(false),
  /** How a 9:16 video ends: "outro" (spoken outro over the follow card) or "payoff" (end on the last payoff shot: no outro, no card). 16:9 always uses "outro". */
  ending: z.enum(["outro", "payoff"]).default("outro"),
  /** The closing scene's look: "pill" (big + Follow pill) or "logo" (logo reveal). */
  outro: z
    .object({
      style: z.enum(OUTRO_STYLES).default("pill"),
      /** Word on the follow button and the looping badge, in the channel's language (e.g. "I-follow"). */
      followLabel: text.default("Follow"),
      /** Show the spoken outro line as on-screen text in the closing scene (the voice still says it). */
      showLine: z.boolean().default(true),
    })
    .prefault({}),
});

export type ChannelConfig = z.infer<typeof ChannelSchema>;

export function loadChannel(path: string): ChannelConfig {
  loadDotEnv();
  return readJsonWith(path, ChannelSchema);
}
