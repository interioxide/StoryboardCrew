import { z } from "zod";
import { BITS, type Bit } from "../../remotion/lib/groundDetail.js";
import { DEFAULT_FINISH_3D, DEFAULT_GRADES, FINISHES, GRADE_MOODS, type Grade, type GradeMood } from "../../remotion/lib/finish.js";
import { CHARACTER_STYLES, DEFAULT_PEOPLE_3D, HERITAGES } from "../../remotion/lib/people/settings.js";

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
  hook_max_seconds: z.number().positive(),
}).partial();

const springPreset = z.object({
  damping: z.number().positive(),
  stiffness: z.number().positive(),
  mass: z.number().positive(),
});

/** Engineering scenes (`enclosure.type: "engineering"`): stage, cut faces, overlay colours and limits. */
const worldView = (azimuth: number, elevation: number, room: number, most_m: number, least_m: number) => z.object({
  azimuth: z.number().default(azimuth), elevation: z.number().min(0).max(80).default(elevation),
  /** Space left around the subject: 1 fills the clear part of the frame. */
  room: z.number().min(1).default(room),
  /** Half the width shown, in metres, at most and at least. */
  most_m: z.number().positive().default(most_m), least_m: z.number().positive().default(least_m),
}).prefault({});
const usual = (s: number) => z.number().positive().default(s);

/** Living worlds: one 3D place that lasts the whole video. */
export const WorldStyleSchema = z.object({
  lens_fov_deg: z.number().min(15).max(70).default(50),
  drift_deg_per_s: z.number().min(0).max(10).default(4),
  push_pct_per_s: z.number().min(0).max(10).default(2.5),
  /** Shortest and longest move between two camera stops. */
  travel_s: range2.default([0.8, 2.2]),
  /** Longest move when the next stop is more than 40 m away. */
  travel_far_s: z.number().positive().default(3.2),
  min_stop_gap_s: z.number().positive().default(1.2),
  clearance_m: z.number().positive().default(1.2),
  /** Longest stretch in which nothing in the world changes. */
  max_still_s: z.number().positive().default(3),
  max_cuts: z.number().int().min(0).default(5),
  /** How long each action takes when the script does not say. */
  seconds: z.object({
    drop: usual(0.9),
    "crane-in": usual(1.8),
    stack: usual(1.6),
    pour: usual(1.8),
    dig: usual(1.4),
    scour: usual(2.2),
    fill: usual(1.4),
    water: usual(2),
    "pump-out": usual(2),
    bend: usual(1.4),
    crack: usual(0.8),
    collapse: usual(1.4),
    "wash-away": usual(2.4),
    slice: usual(1.4),
    "close-slice": usual(1.4),
    arrow: usual(1.6),
    gauge: usual(2),
    daylight: usual(2.5),
    rain: usual(1.5),
    lift: usual(1.6),
    wave: usual(6),
    shake: usual(2.5),
    cross: usual(3),
    work: usual(3),
    react: usual(2.4),
    remove: usual(0.8),
  }).prefault({}),
  views: z.object({
    act: worldView(20, 12, 1.25, 5, 2.4),
    result: worldView(56, 22, 1.2, 8, 5),
    slice: worldView(14, 7, 1.05, 14, 5),
    reveal: worldView(50, 32, 1.1, 16, 10),
    detail: worldView(22, 8, 1.3, 2.4, 1.4),
  }).prefault({}),
  /** The most that a `shake` moves the ground, in metres, and the camera, as a share of its distance. */
  shake: z.object({ ground_m: z.number().min(0).max(0.5).default(0.12), camera: z.number().min(0).max(0.02).default(0.006) }).prefault({}),
  /** What covers a described place and what lies under it. */
  ground: z.object({
    grass: hex.default("#6C8C3C"), "dry-grass": hex.default("#A09A55"), sand: hex.default("#D8C08C"), snow: hex.default("#EEF3F7"), mud: hex.default("#6B5138"),
    asphalt: hex.default("#4A4C50"), concrete: hex.default("#BDB8AC"), topsoil: hex.default("#5F4632"), clay: hex.default("#A5714A"), gravel: hex.default("#9A9284"),
    rock: hex.default("#8A8780"), basalt: hex.default("#4C4D54"),
  }).prefault({}),
  colours: z.object({
    sky: hex.default("#A9D4EE"),
    sunset: hex.default("#F6B26B"),
    storm: hex.default("#6F7E8C"),
    grass: hex.default("#86B36B"),
    hill: hex.default("#9DB8A0"),
    bed: hex.default("#B79B74"),
    soil: hex.default("#8C6A48"),
    rock: hex.default("#7C7F86"),
    water: hex.default("#4C9CC4"),
    foam: hex.default("#EAF6FA"),
    tree: hex.default("#5C8F58"),
    wood: hex.default("#A9713F"),
    steel: hex.default("#5E7285"),
    thing: hex.default("#C4C2BA"),
    dark: hex.default("#2C3138"),
    vehicle: hex.default("#D9822B"),
    load: hex.default("#D8D2C4"),
    mark: hex.default("#FFD91A"),
    danger: hex.default("#C8281E"),
    dust: hex.default("#C9B797"),
  }).prefault({}),
  /** The finished look; `colours` is for drafts, marks and tools. */
  finish: z.object({
    grass: hex.default("#6C8C3C"),
    dry_grass: hex.default("#A09A55"),
    soil: hex.default("#6F5540"),
    clay: hex.default("#9C7A58"),
    bed: hex.default("#A08C66"),
    rock: hex.default("#8A8780"),
    leaf: hex.default("#7DA045"),
    bark: hex.default("#6B5540"),
    cut_wood: hex.default("#D9B47C"),
    timber: hex.default("#A97B4C"),
    concrete: hex.default("#BDB8AC"),
    steel: hex.default("#7C5A48"),
    paint: hex.default("#5A7078"),
    water_clear: hex.default("#5FB3A8"),
    water_deep: hex.default("#1F6A78"),
    water_flood: hex.default("#6E4F30"),
    sand: hex.default("#D9C296"),
    snow: hex.default("#E6EDF4"),
    mud: hex.default("#5E4936"),
    asphalt: hex.default("#4B4C4F"),
    gravel: hex.default("#938B7D"),
    basalt: hex.default("#4A4A50"),
    needles: hex.default("#4F7046"),
    sea_clear: hex.default("#4FB8B4"),
    sea_deep: hex.default("#0F4C6B"),
    foam: hex.default("#EEF3F2"),
    plaster: hex.default("#D9CDB4"),
    roof: hex.default("#A4553F"),
    hull: hex.default("#2F6F86"),
    glass: hex.default("#33444C"),
  }).prefault({}),
  /** How loud the world is, 0 to 1, on top of the channel's sfxVolume. */
  sound: z.object({
    near_m: z.number().positive().default(16),
    far_least: z.number().min(0).max(1).default(0.55),
    under_voice: z.number().min(0).max(1).default(0.6),
    levels: z.object({
      steps: z.number().min(0).max(1).default(0.6),
      work: z.number().min(0).max(1).default(0.85),
      landings: z.number().min(0).max(1).default(1),
      breaking: z.number().min(0).max(1).default(0.9),
      water: z.number().min(0).max(1).default(0.85),
      ground: z.number().min(0).max(1).default(0.8),
      machines: z.number().min(0).max(1).default(0.7),
      river: z.number().min(0).max(1).default(0.45),
      flood: z.number().min(0).max(1).default(0.6),
      rain: z.number().min(0).max(1).default(0.45),
      engine: z.number().min(0).max(1).default(0.55),
      wheels: z.number().min(0).max(1).default(0.55),
      sea: z.number().min(0).max(1).default(0.35),
      surge: z.number().min(0).max(1).default(0.8),
    }).prefault({}),
  }).prefault({}),
  /** People in the world. */
  worker: z.object({
    walk_m_per_s_max: z.number().positive().default(2.2),
    colours: z.object({
      clothes: hex.default("#D9A02B"),
      band: hex.default("#EDEAD8"),
      trousers: hex.default("#2F4A52"),
      skin: hex.default("#B97F56"),
      hair: hex.default("#2B1D16"),
      hat: hex.default("#F2F1EC"),
      boots: hex.default("#6B4A32"),
    }).prefault({}),
  }).prefault({}),
});

const gradeOf = (d: Grade) => z.object({
  /** 0 = none, 1 = a full film curve. */
  contrast: z.number().min(0).max(1).default(d.contrast),
  /** 0 = black and white, 1 = as drawn. */
  saturation: z.number().min(0).max(1.6).default(d.saturation),
  /** Raises (or lowers) the middle greys; black and white stay. */
  lift: z.number().min(-0.1).max(0.1).default(d.lift),
  /** How far the tints below go. */
  strength: z.number().min(0).max(1).default(d.strength),
  shadows: hex.default(d.shadows),
  mids: hex.default(d.mids),
  highlights: hex.default(d.highlights),
}).strict().prefault({});

/** The cinematic finish. Only videos that record `finish: cinematic` read it. */
export const Finish3dSchema = z.object({
  glow_strength: z.number().min(0).max(1.5).default(DEFAULT_FINISH_3D.glow_strength),
  /** How far a glow spreads, 0 tight to 1 wide. */
  glow_reach: z.number().min(0).max(1).default(DEFAULT_FINISH_3D.glow_reach),
  /** Size of the mirror picture against the frame. */
  reflection_scale: z.number().min(0.2).max(1).default(DEFAULT_FINISH_3D.reflection_scale),
  reflection_strength: z.number().min(0).max(1).default(DEFAULT_FINISH_3D.reflection_strength),
  beam_strength: z.number().min(0).max(1).default(DEFAULT_FINISH_3D.beam_strength),
  /** How much small detail lies on natural ground, 0 none to 1 thick. */
  ground_detail: z.number().min(0).max(1).default(DEFAULT_FINISH_3D.ground_detail),
  /** What lies on natural ground, by kind. */
  ground_colours: z.object(Object.fromEntries(BITS.map(b => [b, hex.default(DEFAULT_FINISH_3D.ground_colours[b])])) as Record<Bit, ReturnType<typeof hex.default>>).strict().prefault({}),
  /** One film grade for each lighting mood. */
  grades: z.object(Object.fromEntries(GRADE_MOODS.map(m => [m, gradeOf(DEFAULT_GRADES[m])])) as Record<GradeMood, ReturnType<typeof gradeOf>>).strict().prefault({}),
});

/** 3D people. Only videos that record `characterStyle: 3d` read it. */
export const People3dSchema = z.object({
  /** The region that faces start from when neither the person nor the rest of the cast names one. */
  heritage: z.enum([...HERITAGES, "varied"]).default(DEFAULT_PEOPLE_3D.heritage),
  expression_strength: z.number().min(0.3).max(1.5).default(DEFAULT_PEOPLE_3D.expression_strength),
  max_model_mb: z.number().min(1).max(50).default(DEFAULT_PEOPLE_3D.max_model_mb),
  /** Most time per frame against the same scene with 2D people. */
  max_render_ratio: z.number().min(1).max(4).default(DEFAULT_PEOPLE_3D.max_render_ratio),
}).strict();

export const EngineeringSchema = z.object({
  backdrop: hex.default("#E7EAEF"),
  floor: hex.default("#D8DCE2"),
  grid_major: hex.default("#7A8594"),
  grid_minor: hex.default("#A7B0BC"),
  /** Field of view of the low-distortion lens, in degrees. */
  lens_fov_deg: z.number().min(8).max(35).default(15),
  camera_drift_deg: z.number().min(0).max(30).default(18),
  camera_push_pct: z.number().min(0).max(30).default(12),
  cut_face: hex.default("#C9CFD8"),
  cut_hatch: hex.default("#1D1D1F"),
  /** Crevice shading strength (0 = off). */
  ao_intensity: z.number().min(0).max(1.5).default(0.9),
  edge_samples: z.number().int().min(0).max(4).default(4),
  /** Cool-to-hot ramp with steadily rising lightness, so it reads with common colour-vision deficiencies. */
  heat_stops: z.array(hex).min(3).default(["#20114B", "#5B1A6E", "#A52C60", "#E45A31", "#F9A31B", "#F7E85C"]),
  intake_flow: hex.default("#2F80ED"),
  exhaust_flow: hex.default("#C0561B"),
  force_arrow: hex.default("#E63946"),
  torque_arrow: hex.default("#2A9D8F"),
  /** Electrical colours. Shape and movement repeat what each one means, so colour is never the only sign. */
  /** A part being pulled, and one being pushed; arrows point apart and together, so colour is not the only sign. */
  /** Rock and ground, told apart by pattern as well as colour. */
  rock_soil: hex.default("#6B4F35"),
  rock_sandstone: hex.default("#D9A25B"),
  rock_limestone: hex.default("#D8D4C0"),
  rock_shale: hex.default("#6E6A78"),
  rock_basalt: hex.default("#3B3B40"),
  rock_granite: hex.default("#C98F8F"),
  rock_mantle: hex.default("#7A3B2E"),
  rock_sediment: hex.default("#B9A27C"),
  rock_ash: hex.default("#9A9590"),
  rock_magma: hex.default("#E8541E"),
  sea: hex.default("#2E86C1"),
  rock_pattern: hex.default("#1F1B16"),
  wave_p: hex.default("#7B2FBE"),
  wave_s: hex.default("#D7263D"),
  force_pull: hex.default("#1565D8"),
  force_push: hex.default("#F07C00"),
  /** A dam cut open: the water's push, and seepage lifting the dam from below. */
  water_push: hex.default("#FFD91A"),
  uplift: hex.default("#E5262B"),
  insulation_brown: hex.default("#7A4A2B"),
  insulation_blue: hex.default("#2A6FDB"),
  insulation_black: hex.default("#24272C"),
  insulation_white: hex.default("#F2F0EA"),
  insulation_red: hex.default("#C0282D"),
  insulation_green: hex.default("#1F8A4C"),
  insulation_green_yellow: hex.default("#8DB600"),
  wire_live: hex.default("#B23A0E"),
  wire_neutral: hex.default("#2A6FDB"),
  wire_earth: hex.default("#E5C100"),
  current_marker: hex.default("#00707A"),
  pole_north: hex.default("#D62839"),
  pole_south: hex.default("#1D4E9E"),
  charge_positive: hex.default("#E8590C"),
  charge_negative: hex.default("#1C6DD0"),
  label_fill: hex.default("#F7F4EC"),
  label_ink: hex.default("#1D1D1F"),
  dimension_line: hex.default("#1D1D1F"),
  /** Words per second a label stays readable at. */
  read_wps: z.number().positive().default(3.5),
  /** Most labels and dimensions visible at once. */
  max_labels: z.object({
    portrait: z.number().int().min(1).default(4),
    landscape: z.number().int().min(1).default(8),
  }).prefault({}),
});

/** Infographic templates: colors, depth stage and motion timing (frames at canvas.fps). */
export const InfographicsSchema = z.object({
  /** Series / category colors, in order (3–6). */
  series_palette: z.array(nonPureHex).min(3).max(6),
  /** Good / growth color (gauges, highlights, filled pictograms). */
  positive: nonPureHex,
  /** Bad / decline color (myths, negative bands). */
  negative: nonPureHex,
  card: z.object({
    fill: nonPureHex,
    ink: nonPureHex,
    /** Muted text, gridlines and empty pictogram cells. */
    muted: nonPureHex,
    radius: z.number().min(0).max(80),
  }),
  /** Stage background gradient, top to bottom. */
  backdrop: z.tuple([nonPureHex, nonPureHex]),
  /** Parallax / depth strength (0 = flat, 1 = full). */
  depth: z.number().min(0).max(1),
  /** Slow stage camera drift, % of frame size per second (never-still frame). */
  drift_pct_per_s: z.number().min(0).max(10),
  /** Frames between staggered element entrances. */
  stagger_frames: z.number().int().min(1).max(30),
  /** Frames an element entrance takes. */
  enter_frames: z.number().int().min(4).max(45),
  /** Frames a number counts up over. */
  count_up_frames: z.number().int().min(6).max(90),
  /** Frames of the exit before the scene's last frame (0 = no exit). */
  exit_frames: z.number().int().min(0).max(30),
  spring: z.object({ enter: springPreset, pop: springPreset }),
  /** Diagonal light sweep across a card on its reveal. */
  sweep: z.boolean(),
  /** Soft noise mid layer on the stage. */
  mid_layer: z.boolean(),
  /** Smallest pictogram icon size in px (9:16) before validation warns. */
  min_icon_px: z.number().int().min(8).max(80),
});
export type InfographicsStyle = z.infer<typeof InfographicsSchema>;

/** Older style bibles wrote animation timing at 24 fps under `timing_frames_at_24fps`; read them as `timing_frames` (canvas.fps 24). */
function legacyTiming(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const r = raw as Record<string, unknown>;
  if (r.timing_frames !== undefined || r.timing_frames_at_24fps === undefined) return raw;
  const { timing_frames_at_24fps, ...rest } = r;
  const canvas = (rest.canvas && typeof rest.canvas === "object" ? rest.canvas : {}) as Record<string, unknown>;
  return { ...rest, canvas: { ...canvas, fps: 24 }, timing_frames: timing_frames_at_24fps };
}

export const StyleBibleSchema = z.preprocess(legacyTiming, z.object({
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
  }),
  /** Animation timing in frames at `canvas.fps` (scaled to the render fps by framesAtFps). */
  timing_frames: z.object({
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
    max_shakes_or_whips_per_10s: z.number().int().min(0).default(1),
    /** Narrow the 3D lens on emphasised words (a small punch-in). Off: the camera keeps its steady move. */
    emphasis_punch: z.boolean().default(true),
    /** Push-in speed as subject growth per second: [steady, payoff]. */
    push_speed_pct_per_s: range2.default([8, 20]),
    /** Camera height (world units) for eye-level moves; a standing character's chest is about 1.7. */
    eye_level_height: z.number().min(0.9).max(3.5).default(1.7),
    /** Degrees added to the lens field of view of character shots (a wider lens). */
    fov_widen_deg: z.number().min(0).max(20).default(8),
    /** Most distinct camera moves one video should use. */
    max_move_kinds_per_video: z.number().int().positive().default(6),
    /** Moves kept for real impacts only (warned when used). */
    impact_moves: z.array(z.string()).default([
      "crash-zoom", "snap-zoom", "zoom-out-shock", "dolly-zoom", "impact-shake",
      "whip-pan", "whip-pan-right", "reaction-whip", "dutch-push",
    ]),
    zoom_punch_scale: range2.default([1.05, 1.1]),
    dutch_tilt_deg: range2.default([5, 15]),
    shake_frames: range2.default([3, 6]),
    parallax_layers: z.array(z.number().positive()).min(3).max(5).default([0.2, 0.5, 0.8, 1.0, 1.25]),
    /** Never-still frame: every 3D shot creeps toward its subject by at least this % of the distance per second. 0 = off. */
    min_drift_pct_per_s: z.number().min(0).max(10).default(2.5),
  }),
  acting: z.object({
    /** How strongly loose clothes and long hair sway. 1 = normal, 0 = off. */
    cloth_sway: z.number().min(0).max(2).default(1),
  }).prefault({}),
  /** Zoom-to-read document beat (scene3d.docReveal): size, placement and timing of the read pose. */
  document_reveal: z.object({
    /** Fraction of the frame width the document fills at the read pose. */
    fill_width: z.number().min(0.4).max(0.95).default(0.82),
    /** Document centre as a fraction of frame height from the top (kept above the caption band). */
    center_y: z.number().min(0.2).max(0.6).default(0.4),
    /** Seconds the camera pushes toward the holder before the paper lifts (push-read). */
    push_s: z.number().min(0.2).max(3).default(1.0),
    /** Seconds the document travels from the hand to the read pose. */
    lift_s: z.number().min(0.15).max(1.5).default(0.45),
    /** Seconds a scroll takes to unroll (raise-unroll). */
    unroll_s: z.number().min(0.15).max(1.5).default(0.5),
    min_hold_s: z.number().min(0.5).max(4).default(1.2),
    /** Reading speed used to size the hold (words per second). */
    read_wps: z.number().min(1).max(6).default(3.5),
    max_lines: z.number().int().min(1).max(4).default(4),
    max_line_chars: z.number().int().min(8).max(28).default(22),
    /** Smallest key-line text height on screen, % of frame height. */
    min_text_height_pct: z.number().min(1).max(8).default(3.2),
    paper: hex.default("#EFE1C4"),
    /** Paper of modern/vintage/futuristic documents. */
    paper_modern: hex.default("#F4F1E8"),
    ink: hex.default("#2B1D12"),
    stamp: hex.default("#B91C1C"),
    max_per_video: z.number().int().min(0).max(6).default(2),
  }).default({
    fill_width: 0.82,
    center_y: 0.4,
    push_s: 1.0,
    lift_s: 0.45,
    unroll_s: 0.5,
    min_hold_s: 1.2,
    read_wps: 3.5,
    max_lines: 4,
    max_line_chars: 22,
    min_text_height_pct: 3.2,
    paper: "#EFE1C4",
    paper_modern: "#F4F1E8",
    ink: "#2B1D12",
    stamp: "#B91C1C",
    max_per_video: 2,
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
    /** Average shot length across the video (3D shots: scene starts plus in-scene cuts). */
    shot_avg_s: range2.default([2.5, 3.5]),
    /** Longest one shot may run; shots over 3 s must keep the camera moving. */
    shot_max_s: z.number().positive().default(13),
    /** Scene transitions other than a hard cut (dissolve counts) allowed in one video. */
    max_soft_transitions: z.number().int().min(0).default(2),
    /** QA fails when more than this % of frames are static (no visible change between frames). */
    max_static_frame_pct: z.number().min(0).max(100).default(5),
  }),
  /** Scene-to-scene transitions. */
  transitions: z.object({
    /** Used for every scene (after the first) that sets no `transition`. */
    default: z.string().min(1).default("quick_dissolve"),
    /** Showy transitions (whips, sky vault, slides, wipes, iris, speed zoom) allowed in one video. */
    max_showy: z.number().int().min(0).default(2),
    /** Emotional transitions (memory fade, color drain, heartbeat…) allowed in one video. */
    max_emotional: z.number().int().min(0).default(3),
  }).default({ default: "quick_dissolve", max_showy: 2, max_emotional: 3 }),
  /** How a one-take gets from one place into another: seconds before, during and after the change, and the colours drawn. */
  passages: z.object({
    lead_s: z.number().positive().max(3).default(0.9),
    over_s: z.number().positive().max(2).default(0.7),
    settle_s: z.number().positive().max(3).default(0.9),
    dark_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#07080B"),
    cloud_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#DDE3EA"),
    near_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#15130F"),
    frame_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#4A3526"),
  }).default({ lead_s: 0.9, over_s: 0.7, settle_s: 0.9, dark_color: "#07080B", cloud_color: "#DDE3EA", near_color: "#15130F", frame_color: "#4A3526" }),
  /** Set density and staging. */
  staging: z.object({
    /** A non-close-up 3D scene should hold at least this many set pieces, dressing, props, practicals, animals and crowds. */
    min_set_items: z.number().int().min(0).default(8),
  }).default({ min_set_items: 8 }),
  captions: z.object({
    font: z.string().min(1),
    max_words_on_screen: z.number().int().min(1).max(8),
    position_y_pct: z.number().min(0.1).max(0.9),
    stroke_px: z.number().min(0).max(24),
    text_color: hex.default("#F7F4EC"),
    stroke_color: hex.default("#121318"),
    highlight_color: hex,
    /** Words marked [danger] and [water] in a one-take video; key words use highlight_color. */
    danger_color: hex.default("#FF5A4A"),
    water_color: hex.default("#5CC8FF"),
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
    /** Look given to new videos: "realistic" or "illustrated". Each video keeps the one it was made with. */
    look: z.enum(["illustrated", "realistic"]).default("realistic"),
    /** Finish given to new realistic videos: "cinematic" or "standard". Each video keeps the one it was made with. */
    finish: z.enum(FINISHES).default("cinematic"),
    /** People in new realistic videos: "2d" or "3d". Each video keeps the one it was made with. */
    characters: z.enum(CHARACTER_STYLES).default("3d"),
    film_grain_overlay: z.boolean().default(true),
    grain_opacity: z.number().min(0).max(0.15).default(0.035),
    motion_blur_whip: z.boolean().default(true),
    rhubarb_lipsync: z.boolean().default(true),
    voice_chain_enabled: z.boolean().default(true),
    two_pass_loudnorm: z.boolean().default(true),
    /** Depth-of-field blur behind the framed subject (strong on close-ups, off on wides). */
    depth_of_field: z.boolean().default(true),
    /** Background blur strength (1 = reference look). */
    dof_strength: z.number().min(0).max(3).default(0.35),
    /** Glow around bright practicals (lamps, neon, fire, screens). */
    bloom: z.boolean().default(true),
    bloom_strength: z.number().min(0).max(3).default(0.02),
    /** Brightness (0..2) a pixel must pass to bloom; >1 keeps white cloth, walls, flags and paper from glowing. */
    bloom_threshold: z.number().min(0).max(2).default(1.25),
    /** Multiplier on practical-light halos, beams and light pools (1 = original look). */
    practical_glow: z.number().min(0).max(2).default(0.3),
    /** 3D surface shading model: "pbr" (stylized PBR diorama) or "toon" (legacy 3-band cel shading). */
    shading_mode: z.enum(["pbr", "toon"]).default("pbr"),
    /** 3D world ink outlines: "off", "subtle" (light creases, no heavy hulls), or "toon" (full silhouettes). */
    ink_outlines: z.enum(["off", "subtle", "toon"]).default("subtle"),
    /** Lightweight radial contact shadows under grounded furniture, props, set pieces and characters. */
    contact_shadows: z.boolean().default(true),
    /** Opt-in screen-space crevice ambient occlusion (half-res GTAO; off by default for CPU render speed). */
    ambient_occlusion: z.boolean().default(false),
    /** Crevice occlusion strength when ambient_occlusion is enabled (0..1.5). */
    ao_intensity: z.number().min(0).max(1.5).default(0.45),
    /** Scale procedural UVs by physical world dimensions in meters so textures never stretch. */
    world_uv_scale: z.boolean().default(true),
    /** Orient 3D rim light opposite the active camera view direction for consistent edge separation. */
    camera_relative_rim: z.boolean().default(true),
    /** Harmonize imported CC0 .glb roughness/metalness into the stylized-PBR range. */
    glb_harmonize: z.boolean().default(true),
    /** Automatically add proportional baseboards, crown molding, and casing to procedural rooms. */
    architectural_trim: z.boolean().default(true),
    /** Strength of era-driven surface wear/patina on procedural materials (0 = clean, 1 = standard). */
    surface_wear: z.number().min(0).max(1).default(0.65),
    /** Opt-in retro CRT broadcast overlay (scanlines, chromatic edge tint, curved bezel, cut sync twitch). */
    crt_finish: z.boolean().default(false),
  }).default({
    look: "realistic",
    finish: "cinematic",
    characters: "3d",
    film_grain_overlay: true,
    grain_opacity: 0.035,
    motion_blur_whip: true,
    rhubarb_lipsync: true,
    voice_chain_enabled: true,
    two_pass_loudnorm: true,
    depth_of_field: true,
    dof_strength: 0.35,
    bloom: true,
    bloom_strength: 0.02,
    bloom_threshold: 1.25,
    practical_glow: 0.3,
    shading_mode: "pbr",
    ink_outlines: "subtle",
    contact_shadows: true,
    ambient_occlusion: false,
    ao_intensity: 0.45,
    world_uv_scale: true,
    camera_relative_rim: true,
    glb_harmonize: true,
    architectural_trim: true,
    surface_wear: 0.65,
    crt_finish: false,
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
  /** Infographic scene templates (charts, stats, pictograms, flows): palette, depth stage and motion timing. */
  infographics: InfographicsSchema,
  engineering: EngineeringSchema.prefault({}),
  world: WorldStyleSchema.prefault({}),
  finish_3d: Finish3dSchema.prefault({}),
  people_3d: People3dSchema.prefault({}),
  formats: z.object({ "landscape-16x9": landscapeOverride.optional() }).optional(),
  accessibility: z.object({
    max_flashes_per_second: z.number().positive(),
    min_caption_contrast_ratio: z.number().positive().default(4.5),
  }),
}));

export type StyleBible = z.infer<typeof StyleBibleSchema>;
