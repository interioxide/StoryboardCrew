import type { StyleBible } from "../../src/config/styleBibleTypes.js";

/** Browser/Remotion-safe fallback matching the channel's style_bible.yaml (channels/<id>/) (used if a legacy RenderPlan omits styleBible). */
export const DEFAULT_STYLE_BIBLE: StyleBible = {
  canvas: { width: 1080, height: 1920, fps: 24, short_fps_export: 30 },
  safe_zones: { bottom: 0.2, right: 0.12, top: 0.08 },
  character: {
    host_enabled_by_default: false,
    palette: {
      main: "#2A9D8F",
      secondary: "#E9C46A",
      accent: "#FF6B4A",
      line: "#1D1D1F",
      off_white: "#F7F4EC",
    },
    line_weight_px: { outer: 7, inner: 3.5 },
    shadow: { blend: "multiply", opacity: 0.2 },
    light_direction: "top_left",
    signature_element: "TODO(Mac)",
  },
  timing_frames_at_24fps: {
    anticipation: [3, 6],
    action: [2, 6],
    overshoot_settle: [4, 8],
    min_readable_hold: 8,
    text_pop: 7,
    mouth_min_hold: 2,
    lipsync_lead: 1,
    transition_max: 10,
  },
  alive_layer: {
    blink_interval_s: [2, 5],
    blink_frames: 5,
    double_blink_chance: 0.15,
    breathing: { scale_pct: 1.5, cycle_s: 3.5 },
    eye_dart_interval_s: [1.5, 4],
    max_static_s: 1.0,
    secondary_lag_frames: 3,
  },
  camera: {
    max_shakes_or_whips_per_10s: 2,
    zoom_punch_scale: [1.05, 1.1],
    dutch_tilt_deg: [5, 15],
    shake_frames: [3, 6],
    parallax_layers: [0.2, 0.5, 0.8, 1.0, 1.25],
  },
  pacing: {
    visual_change_every_s: [1.5, 3],
    hook_s: 2,
    rehook_at_pct: [40, 55],
    short_target_s: [20, 45],
    words_per_second: [2.5, 3.0],
  },
  captions: {
    font: "Montserrat Black",
    max_words_on_screen: 5,
    position_y_pct: 0.62,
    stroke_px: 8,
    text_color: "#F7F4EC",
    stroke_color: "#121318",
    highlight_color: "#FFE14D",
  },
  audio: {
    sample_rate: 48000,
    integrated_lufs: -14,
    true_peak_dbtp: -1,
    voice_highpass_hz: 80,
    voice_mud_cut_hz: 250,
    voice_mud_cut_db: -2.5,
    voice_presence_hz: 4000,
    voice_presence_db: 2.5,
    voice_comp_ratio: 3.5,
    music_under_voice_db: [-25, -18],
    sfx_lowcut_hz: 90,
    max_silence_gap_s: 0.3,
    sfx_sync_lead_frames: 1,
    sfx_variants_per_category: 4,
  },
  render_flags: {
    film_grain_overlay: true,
    grain_opacity: 0.035,
    motion_blur_whip: true,
    rhubarb_lipsync: true,
    voice_chain_enabled: true,
    two_pass_loudnorm: true,
  },
  export: {
    video_codec: "h264",
    video_profile: "high",
    video_bitrate_mbps: [15, 25],
    audio_codec: "aac",
    audio_bitrate_kbps: 192,
    platforms: {
      youtube_shorts: { max_seconds: 59, aspect: "9:16" },
      instagram_reels: { max_seconds: 90, aspect: "9:16" },
      tiktok: { max_seconds: 60, aspect: "9:16" },
      youtube_long: { max_seconds: 3600, aspect: "16:9" },
    },
  },
  accessibility: {
    max_flashes_per_second: 3,
    min_caption_contrast_ratio: 4.5,
  },
};

export function scaleFrames24(framesAt24: number, fps: number): number {
  return Math.max(1, Math.round((framesAt24 * fps) / 24));
}
