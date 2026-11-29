import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex color like #1D1D1F");

/** Channel id: lowercase kebab-case, equal to its folder under channels/. */
export const CHANNEL_ID_RE = /^[a-z0-9][a-z0-9-]*$/;

export const CharacterSpecSchema = z.object({
  role: z.enum(["founder", "executive", "worker", "scientist", "soldier", "leader", "citizen", "narrator"]),
  label: z.string().max(28).optional(),
  expression: z.enum([
    "neutral", "happy", "surprised", "worried", "determined", "angry",
    "curious", "shocked", "mind_blown", "thinking", "smug", "laughing",
    "disgusted", "scared", "sad", "suspicious", "sleepy", "excited", "deadpan",
  ]).default("neutral"),
  action: z
    .enum([
      "standing", "pointing", "presenting", "celebrating", "thinking", "holding",
      "running", "pulling", "falling", "shocked",
      "present", "point_object", "point_viewer", "point_up", "count_fingers", "shrug",
      "facepalm", "think_chin", "whisper", "gasp", "arms_crossed", "lean",
      "hold_prop", "run_panic", "celebrate", "sneak", "collapse", "peek_from_edge",
    ])
    .default("standing"),
  headAngle: z.enum(["head_front", "head_34L", "head_34R"]).default("head_front").optional(),
  fx: z.enum([
    "tears", "sweat_drop", "anger_vein", "blush", "question_mark",
    "exclamation", "lightbulb", "sparkles", "gloom_lines", "shock_lines",
  ]).optional(),
  flipX: z.boolean().optional(),
  costume: z.enum(["none", "casual", "tunic", "toga", "suit", "labcoat", "armor", "helmet", "crown", "explorer_hat"]).optional(),
  prop: z.enum(["none", "briefcase", "money", "chip", "document", "chart", "megaphone", "magnifying-glass"]).default("none"),
  position: z.enum(["left", "center", "right"]).default("center"),
  /** Marks the channel's host; channels/<id>/host.json fills in its look. */
  host: z.boolean().optional(),
  palette: z.object({
    skin: hexColor.optional(),
    hair: hexColor.optional(),
    outfit: hexColor.optional(),
  }).optional(),
});

export const IllustrationActorActionSchema = z.enum([
  "idle_alive",
  "haul_pull",
  "type_tap",
  "polish_scrub",
  "work_point",
  "cheer_pump",
  "slump_sigh",
  "hype_stride",
  "point_present",
  "shock_recoil",
  "slam_stamp",
  "glance_react",
  "walk_stride",
  "drive_steer",
]);

export const ActorExpressionSchema = z.enum([
  "neutral",
  "happy",
  "smug",
  "surprised",
  "shocked",
  "angry",
  "worried",
  "tired",
  "excited",
  "deadpan",
]);

export const ActorReactionBeatSchema = z.object({
  /** Scene progress fraction (0..1) where the character switches action/expression to match the storyline. */
  atPct: z.number().min(0).max(1),
  action: IllustrationActorActionSchema.optional(),
  expression: ActorExpressionSchema.optional(),
});

export const ActorChoreographyBeatSchema = z.object({
  /** Scene progress fraction (0..1) for this 2D stage blocking waypoint. */
  atPct: z.number().min(0).max(1),
  /** Horizontal offset in SVG viewBox pixels relative to starting position. */
  dx: z.number().min(-600).max(600).default(0),
  /** Vertical offset in SVG viewBox pixels relative to starting position. */
  dy: z.number().min(-400).max(400).default(0),
  /** Perspective depth scale (e.g., 0.72 when retreating into the background). */
  scale: z.number().min(0.4).max(1.6).default(1).optional(),
  /** Mirror horizontally (180° turn to retreat, chase, or switch facing). */
  flipX: z.boolean().optional(),
  /** Travel cadence between the previous waypoint and this waypoint. */
  mode: z.enum(["stand", "walk", "sprint", "retreat", "hop"]).default("walk").optional(),
});

export const IllustrationActorSchema = z.object({
  id: z.enum(["char-1", "char-2", "char-3"]),
  action: IllustrationActorActionSchema.default("idle_alive"),
  expression: ActorExpressionSchema.default("neutral").optional(),
  facing: z.enum(["left", "right", "front"]).default("front").optional(),
  intensity: z.number().min(0.3).max(1.4).default(1).optional(),
  phaseOffset: z.number().min(0).max(1).default(0).optional(),
  /** Optional timed mid-scene reactions synced to storyline twists (e.g. smug -> shocked at 45%). */
  reactions: z.array(ActorReactionBeatSchema).max(4).optional(),
  /** Optional 2D stage blocking waypoints (sprinting, splitting, turning 180°, retreating in depth). */
  choreography: z.array(ActorChoreographyBeatSchema).max(8).optional(),
});

export const IllustrationSpecSchema = z.object({
  file: z.string().min(1),
  alt: z.string().min(1),
  motion: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right", "impact-zoom", "shake-zoom", "none"]).default("zoom-in"),
  actors: z.array(IllustrationActorSchema).max(3).optional(),
});

export const Prop3dSchema = z.object({
  type: z.enum([
    "building", "tower", "server-rack", "microchip", "cash-stack",
    "ship", "island", "trophy", "desk", "tree", "monument", "rocket",
  ]),
  x: z.number().min(-12).max(12),
  z: z.number().min(-12).max(12),
  scale: z.number().min(0.3).max(4).default(1),
  color: hexColor.optional(),
});

export const Scene3dSchema = z.object({
  environment: z.enum(["city", "office", "lab", "diner", "map-ocean", "historic-town", "data-center", "stage"]),
  lighting: z.enum(["day", "golden", "night", "dramatic"]).default("day"),
  camera: z.enum(["dolly-in", "orbit-left", "orbit-right", "fly-over", "low-angle-push", "static"]).default("dolly-in"),
  props: z.array(Prop3dSchema).max(6).default([]),
  accentColor: hexColor.optional(),
});

export const BlenderSpecSchema = z.object({
  file: z.string().min(1),
  engine: z.enum(["eevee", "cycles"]).default("eevee"),
  samples: z.number().int().min(4).max(128).default(24),
  resolution: z.enum(["720p", "1080p"]).default("720p"),
});

export const Camera2dSpecSchema = z.object({
  shot: z.enum(["ECU", "CU", "MS", "WIDE"]).default("WIDE"),
  move: z.enum(["static", "push_in", "pull_out", "zoom_punch", "whip_pan", "shake", "dutch_tilt"]).default("static"),
  focusX: z.number().min(-0.5).max(0.5).optional(),
  focusY: z.number().min(-0.5).max(0.5).optional(),
  tiltDeg: z.number().min(-15).max(15).optional(),
});

export const GeoMapPinSchema = z.object({
  label: z.string().min(1).max(36),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  color: hexColor.optional(),
});

export const GeoMapSpecSchema = z.object({
  from: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    zoom: z.number().min(0.6).max(18).default(1.2),
  }).optional(),
  to: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    zoom: z.number().min(0.6).max(18).default(4.5),
  }),
  highlightCountries: z.array(z.string().min(1)).max(12).optional(),
  pins: z.array(GeoMapPinSchema).max(6).optional(),
  route: z.object({
    fromLat: z.number().min(-90).max(90),
    fromLon: z.number().min(-180).max(180),
    toLat: z.number().min(-90).max(90),
    toLon: z.number().min(-180).max(180),
    label: z.string().max(40).optional(),
  }).optional(),
  theme: z.enum(["editorial-parchment", "vice-twilight", "satellite-dark"]).default("vice-twilight").optional(),
});

export const CutoutSpecSchema = z.object({
  src: z.string().min(1),
  license: z.string().min(1),
  source_url: z.string().url(),
  caption: z.string().optional(),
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
  geoMap: GeoMapSpecSchema.optional(),
  scene3d: Scene3dSchema.optional(),
  blender: BlenderSpecSchema.optional(),
  characters: z.array(CharacterSpecSchema).max(3).optional(),
  camera: Camera2dSpecSchema.optional(),
  transition: z.enum(["match_cut", "character_wipe", "zoom_through", "shape_morph", "iris"]).optional(),
  fx: z.array(z.enum([
    "smoke_puff", "dust_cloud", "speed_lines", "impact_stars", "bonk",
    "sparkle", "sweat", "heart_pop", "explosion", "splash", "smear_frame", "impact_flash",
  ])).optional(),
  cutout: CutoutSpecSchema.optional(),
  rehook: z.boolean().optional(),
});

export type VideoFormat = "short-9x16" | "landscape-16x9";

export const ScriptJsonSchema = z.object({
  version: z.literal(1),
  slug: z.string().min(1),
  /** Channel this video belongs to (channels/<id>/). Omitted = the default channel. */
  channel: z.string().regex(CHANNEL_ID_RE).optional(),
  topic: z.string().min(1),
  format: z.enum(["short-9x16", "landscape-16x9"]).default("short-9x16"),
  /** Optional custom max video duration in seconds (10–3600). Defaults to 60s Short when omitted. */
  targetDurationSeconds: z.number().int().min(10).max(3600).optional(),
  visualMode: z.enum(["2d", "3d", "2.5d"]).default("2d"),
  presentation: z.enum(["cinematic", "infographic"]).default("cinematic"),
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
    thumbnailLogo: z.string().min(1).optional(),
    thumbnailLogoPosition: z.enum(["center", "bottom"]).optional(),
  }),
});

export type CharacterSpec = z.infer<typeof CharacterSpecSchema>;
export type ActorExpression = z.infer<typeof ActorExpressionSchema>;
export type ActorReactionBeat = z.infer<typeof ActorReactionBeatSchema>;
export type ActorChoreographyBeat = z.infer<typeof ActorChoreographyBeatSchema>;
export type IllustrationActorAction = z.infer<typeof IllustrationActorActionSchema>;
export type IllustrationActorSpec = z.infer<typeof IllustrationActorSchema>;
export type IllustrationSpec = z.infer<typeof IllustrationSpecSchema>;
export type GeoMapPinSpec = z.infer<typeof GeoMapPinSchema>;
export type GeoMapSpec = z.infer<typeof GeoMapSpecSchema>;
export type Prop3dSpec = z.infer<typeof Prop3dSchema>;
export type Scene3dSpec = z.infer<typeof Scene3dSchema>;
export type BlenderSpec = z.infer<typeof BlenderSpecSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type ScriptJson = z.infer<typeof ScriptJsonSchema>;
