import { z } from "zod";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a 6-digit hex color like #1D1D1F");
const nonPureHex = hex.refine(
  v => v.toLowerCase() !== "#000000" && v.toLowerCase() !== "#ffffff",
  "pure #000000 and #FFFFFF are banned by the style bible; use rich off-black or warm off-white",
);
const range2 = z.tuple([z.number(), z.number()]).refine(([a, b]) => a <= b, "range min must be <= max");

const region = z.object({ top: z.number(), left: z.number(), width: z.number(), height: z.number() });

/** Optional per-format overrides, deep-merged over the built-in defaults (see formatStyle). */
const landscapeOverride = z.object({
  canvas: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).partial(),
  safe_zones: z.object({
    top: z.number().min(0).max(0.5),
    bottom: z.number().min(0).max(0.5),
    left: z.number().min(0).max(0.5),
    right: z.number().min(0).max(0.5),
  }).partial(),
  captions: z.object({ position_y_pct: z.number().min(0.1).max(0.95), band_height_px: z.number().int().positive() }).partial(),
  headline_band: z.object({ y: range2 }).partial(),
  stage: region.partial(),
  content: region.partial(),
  mascot: z.object({ left: z.number(), top: z.number(), size: z.number().positive() }).partial(),
  hook_max_seconds: z.number().positive(),
}).partial();

export const StyleBibleSchema = z.object({
  canvas: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().positive(),
    short_fps_export: z.number().int().positive(),
  }),
  safe_zones: z.object({
    bottom: z.number().min(0).max(0.5),
    right: z.number().min(0).max(0.5),
    top: z.number().min(0).max(0.5),
    left: z.number().min(0).max(0.5).optional(),
  }),
  character: z.object({
    host_enabled_by_default: z.boolean().default(false),
    palette: z.object({
      main: nonPureHex,
      secondary: nonPureHex,
      accent: nonPureHex,
      line: nonPureHex,
      off_white: nonPureHex.default("#F7F4EC"),
    }),
    line_weight_px: z.object({ outer: z.number().positive(), inner: z.number().positive() }),
    shadow: z.object({ blend: z.enum(["multiply", "normal"]), opacity: z.number().min(0).max(1) }),
    light_direction: z.enum(["top_left", "top_right", "top"]),
    signature_element: z.string().min(1),
  }),
  timing_frames_at_24fps: z.object({
    anticipation: range2,
    action: range2,
    overshoot_settle: range2,
    min_readable_hold: z.number().int().positive(),
    text_pop: z.number().int().positive(),
    mouth_min_hold: z.number().int().positive(),
    lipsync_lead: z.number().int().min(0).max(4),
    transition_max: z.number().int().positive(),
  }),
  alive_layer: z.object({
    blink_interval_s: range2,
    blink_frames: z.number().int().positive(),
    double_blink_chance: z.number().min(0).max(1),
    breathing: z.object({ scale_pct: z.number().min(0).max(10), cycle_s: z.number().positive() }),
    eye_dart_interval_s: range2,
    max_static_s: z.number().positive(),
    secondary_lag_frames: z.number().int().min(1).max(6).default(3),
  }),
  camera: z.object({
    max_shakes_or_whips_per_10s: z.number().int().positive().default(2),
    zoom_punch_scale: range2.default([1.05, 1.1]),
    dutch_tilt_deg: range2.default([5, 15]),
    shake_frames: range2.default([3, 6]),
    parallax_layers: z.array(z.number().positive()).min(3).max(5).default([0.2, 0.5, 0.8, 1.0, 1.25]),
  }),
  pacing: z.object({
    visual_change_every_s: range2,
    hook_s: z.number().positive(),
    rehook_at_pct: range2,
    short_target_s: range2,
    words_per_second: range2,
    /** Videos at least this long (Duration: in brief.md) are long-form: chapters and periodic re-hooks. */
    long_form_from_s: z.number().positive().default(120),
    /** Long-form: a new chapter (re-hook) should start within this many seconds of the last one. */
    rehook_every_s: range2.default([45, 60]),
  }),
  captions: z.object({
    font: z.string().min(1),
    max_words_on_screen: z.number().int().min(1).max(8),
    position_y_pct: z.number().min(0.1).max(0.9),
    stroke_px: z.number().min(0).max(24),
    text_color: hex.default("#F7F4EC"),
    stroke_color: hex.default("#121318"),
    highlight_color: hex,
  }),
  audio: z.object({
    sample_rate: z.number().int().positive(),
    integrated_lufs: z.number().min(-30).max(-6),
    true_peak_dbtp: z.number().min(-6).max(0),
    voice_highpass_hz: z.number().positive(),
    voice_mud_cut_hz: z.number().positive().default(250),
    voice_mud_cut_db: z.number().max(0).default(-2.5),
    voice_presence_hz: z.number().positive().default(4000),
    voice_presence_db: z.number().min(0).default(2.5),
    voice_comp_ratio: z.number().min(1).max(10).default(3.5),
    music_under_voice_db: range2,
    sfx_lowcut_hz: z.number().positive(),
    max_silence_gap_s: z.number().positive(),
    sfx_sync_lead_frames: z.number().int().min(0).max(4),
    sfx_variants_per_category: z.number().int().min(1).max(8).default(4),
    voice_profile_note: z.string().optional(),
  }),
  render_flags: z.object({
    film_grain_overlay: z.boolean().default(true),
    grain_opacity: z.number().min(0).max(0.15).default(0.035),
    motion_blur_whip: z.boolean().default(true),
    rhubarb_lipsync: z.boolean().default(true),
    voice_chain_enabled: z.boolean().default(true),
    two_pass_loudnorm: z.boolean().default(true),
  }).default({
    film_grain_overlay: true,
    grain_opacity: 0.035,
    motion_blur_whip: true,
    rhubarb_lipsync: true,
    voice_chain_enabled: true,
    two_pass_loudnorm: true,
  }),
  export: z.object({
    video_codec: z.literal("h264").default("h264"),
    video_profile: z.enum(["high", "main"]).default("high"),
    video_bitrate_mbps: range2.default([15, 25]),
    audio_codec: z.literal("aac").default("aac"),
    audio_bitrate_kbps: z.number().int().positive().default(192),
    platforms: z.record(z.string(), z.object({ max_seconds: z.number().positive(), aspect: z.string() })).default({}),
  }).default({
    video_codec: "h264",
    video_profile: "high",
    video_bitrate_mbps: [15, 25],
    audio_codec: "aac",
    audio_bitrate_kbps: 192,
    platforms: {},
  }),
  formats: z.object({ "landscape-16x9": landscapeOverride.optional() }).optional(),
  accessibility: z.object({
    max_flashes_per_second: z.number().positive(),
    min_caption_contrast_ratio: z.number().positive().default(4.5),
  }),
});

export type StyleBible = z.infer<typeof StyleBibleSchema>;
