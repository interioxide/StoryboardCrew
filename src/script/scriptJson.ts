import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "must be a hex color like #1D1D1F");

/** Channel id: lowercase kebab-case, equal to its folder under channels/. */
export const CHANNEL_ID_RE = /^[a-z0-9][a-z0-9-]*$/;

export const ActorExpressionSchema = z.enum([
  "neutral", "happy", "surprised", "worried", "determined", "angry",
  "curious", "shocked", "mind_blown", "thinking", "smug", "laughing",
  "disgusted", "scared", "sad", "suspicious", "sleepy", "excited", "deadpan",
  "eyes_closed", "dead", "shouting",
]);

export const ActorActionSchema = z.enum([
  "standing", "pointing", "presenting", "celebrating", "thinking", "holding",
  "running", "pulling", "falling", "shocked",
  "present", "point_object", "point_viewer", "point_up", "count_fingers", "shrug",
  "facepalm", "think_chin", "whisper", "gasp", "arms_crossed", "lean",
  "hold_prop", "run_panic", "celebrate", "sneak", "collapse", "peek_from_edge",
  "hand_over", "slam_desk", "arrest",
  "sign_law", "oath", "inspect", "bribe_accept", "protest",
  "nod", "head_shake", "write", "read", "salute", "carry", "row", "pray", "sigh",
  "seated_slumped", "carried", "lying",
]);

/** Face/head effects drawn on a character (sweat drop, red face flush, marks above the head). */
export const CharacterFxSchema = z.enum([
  "tears", "sweat_drop", "anger_vein", "blush", "question_mark",
  "exclamation", "lightbulb", "sparkles", "gloom_lines", "shock_lines", "face_flush",
]);

/** Where a character looks: "camera", "speaker" (whoever lip-syncs), or another character's id. */
export const LookAtSchema = z.union([z.literal("camera"), z.literal("speaker"), z.string().min(1).max(32)]);

export const ActorReactionBeatSchema = z.object({
  /** Scene progress fraction (0..1) where the character switches action/expression to match the storyline. */
  atPct: z.number().min(0).max(1).optional(),
  /** Or: 0-based index of the narration word (tags excluded) the reaction lands on; resolved to atPct at plan time. */
  atWord: z.number().int().min(0).optional(),
  action: ActorActionSchema.optional(),
  expression: ActorExpressionSchema.optional(),
  /** Face effect that appears from this beat on. */
  fx: CharacterFxSchema.optional(),
  /** Gaze target from this beat on. */
  lookAt: LookAtSchema.optional(),
}).refine(b => (b.atPct === undefined) !== (b.atWord === undefined), {
  message: "a reaction needs exactly one of atPct or atWord",
});

export const ActorChoreography3dBeatSchema = z.object({
  /** Scene progress fraction (0..1) for this 3D stage waypoint. */
  atPct: z.number().min(0).max(1),
  /** World X coordinate (-12..12). */
  x: z.number().min(-12).max(12),
  /** World Z coordinate (-12..12). */
  z: z.number().min(-12).max(12),
  /** Travel cadence between the previous waypoint and this waypoint. */
  mode: z.enum(["stand", "walk", "sprint", "hop", "swim", "sit", "climb", "fall"]).default("walk").optional(),
  /** Character facing direction in 2D plane. */
  facing: z.enum(["left", "right", "front"]).optional(),
});

export const CharacterSpecSchema = z.object({
  /** Optional identifier referenced by scene3d.followTarget (e.g. "hero", "char-1"). */
  id: z.string().min(1).max(32).optional(),
  role: z.enum(["founder", "executive", "worker", "scientist", "soldier", "leader", "citizen", "narrator"]),
  label: z.string().max(28).optional(),
  expression: ActorExpressionSchema.default("neutral"),
  action: ActorActionSchema.default("standing"),
  headAngle: z.enum(["head_front", "head_34L", "head_34R"]).default("head_front").optional(),
  fx: CharacterFxSchema.optional(),
  /** Body build; unset = average with small per-character jitter so extras are never clones. */
  build: z.enum(["slim", "average", "stocky", "tall", "short"]).optional(),
  /** Gaze target; default: the nearest other character (or the camera when alone or speaking). */
  lookAt: LookAtSchema.optional(),
  flipX: z.boolean().optional(),
  costume: z.enum([
    "none", "casual", "tunic", "toga", "suit", "labcoat", "armor", "uniform",
    "helmet", "crown", "explorer_hat", "pap_white", "colonial_police", "trench", "barong",
    "papal_vestments", "clergy_robe", "royal_robe",
  ]).optional(),
  hair: z.enum(["short", "slick", "spiky", "long", "bob", "bald", "cap", "crown", "helmet", "papal_tiara", "mitre", "tonsure"]).optional(),
  facialHair: z.enum(["none", "mustache", "beard", "goatee"]).optional(),
  /** Visual age cues on the face (subtle creases for middle-aged/elderly figures). */
  age: z.enum(["young", "middle", "elder"]).optional(),
  eyewear: z.enum(["none", "round", "square", "sunglasses"]).optional(),
  prop: z.enum(["none", "briefcase", "money", "chip", "document", "chart", "megaphone", "magnifying-glass", "gavel", "sign", "crozier", "scroll", "scepter", "bandage"]).default("none"),
  position: z.enum(["left", "center", "right"]).default("center"),
  /** Optional explicit 3D starting position (overrides position slot). */
  x: z.number().min(-12).max(12).optional(),
  /** Optional vertical elevation (e.g. sitting on a raised throne dais or lying atop a sarcophagus). */
  y: z.number().min(-2).max(6).optional(),
  z: z.number().min(-12).max(12).optional(),
  /** Optional 3D movement waypoints across the scene. */
  choreography: z.array(ActorChoreography3dBeatSchema).max(8).optional(),
  /** Optional timed mid-scene expression/action switches. */
  reactions: z.array(ActorReactionBeatSchema).max(4).optional(),
  /** Marks the channel's host; channels/<id>/host.json fills in its look. */
  host: z.boolean().optional(),
  /** Explicitly opt in/out of narrator lip-sync. Defaults to true only for host or narrator role. */
  speaking: z.boolean().optional(),
  palette: z.object({
    skin: hexColor.optional(),
    hair: hexColor.optional(),
    outfit: hexColor.optional(),
  }).optional(),
});

export const MODEL_ID_RE = /^[a-z0-9][a-z0-9._-]*$/i;

export const Prop3dSchema = z.object({
  type: z.enum([
    "building", "house", "tower", "server-rack", "microchip", "cash-stack",
    "ship", "fishing-boat", "warship", "island", "trophy", "desk", "tree", "monument", "merlion",
    "rocket", "airplane", "fighter-jet", "helicopter", "satellite",
    "train", "bus", "jeepney", "tank",
    "castle", "bridge", "stone-bridge", "volcano", "pyramid",
    "sarcophagus", "candelabra", "wooden-skiff", "papal-throne",
    "flag", "model",
  ]),
  /** Country, state, or historical empire id when type === "flag" (e.g. "singapore", "philippines", "rome", "uk"). */
  flag: z.string().min(1).max(32).optional(),
  /** Local .glb model id in assets/models/<model>.glb (required when type === "model"). */
  model: z.string().regex(MODEL_ID_RE, "model id must be alphanumeric/dash/dot").optional(),
  x: z.number().min(-16).max(16),
  /** Optional elevation above the floor (e.g. placing a cash-stack or trophy on top of a desk). */
  y: z.number().min(-4).max(12).optional(),
  z: z.number().min(-16).max(16),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.2).max(5).default(1),
  color: hexColor.optional(),
});

export const SetPiecePartSchema = z.object({
  shape: z.enum(["box", "cylinder", "cone", "arch", "sphere", "sign"]),
  /** Width, height, depth in 3D world units. */
  size: z.tuple([
    z.number().positive().max(24),
    z.number().positive().max(24),
    z.number().positive().max(24),
  ]),
  /** Local offset [x, y, z] relative to the parent set piece. */
  pos: z.tuple([z.number().min(-16).max(16), z.number().min(-4).max(16), z.number().min(-16).max(16)]).default([0, 0, 0]),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  color: hexColor,
  emissive: hexColor.optional(),
  inkOutline: z.boolean().default(true).optional(),
  /** Optional short label rendered on "sign" parts. */
  text: z.string().max(40).optional(),
});

export const SetPieceSchema = z.object({
  name: z.string().min(1).max(40),
  pos: z.tuple([z.number().min(-20).max(20), z.number().min(-4).max(12), z.number().min(-20).max(20)]),
  rotY: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.2).max(4).default(1).optional(),
  /** Optional scene progress (0..1) when this set piece rises into view (hidden beforehand so landmarks never spoil narration). */
  revealAtPct: z.number().min(0).max(1).optional(),
  /** Optional scene progress (0..1) when this set piece disappears (e.g. an old building replaced by a new one). */
  hideAtPct: z.number().min(0).max(1).optional(),
  parts: z.array(SetPiecePartSchema).min(1).max(12),
});

const worldVec3 = z.tuple([z.number().min(-20).max(20), z.number().min(-4).max(16), z.number().min(-20).max(20)]);

/** A visible light source in the set (lamp glow, flashlight cone, window light, light under a door, screen glow). */
export const PracticalLightSchema = z.object({
  type: z.enum(["lamp", "flashlight", "window", "door-crack", "screen"]),
  pos: worldVec3,
  color: hexColor.optional(),
  /** Where a flashlight points (also aims window light). */
  target: worldVec3.optional(),
  intensity: z.number().min(0).max(3).optional(),
});

/** Reusable ink-outlined set dressing (character scale: 1 m ≈ 1.5 units). */
export const DRESSING_KINDS = [
  "sofa", "armchair", "lamp", "floor-lamp", "plant", "poster", "calendar", "wall-phone", "fridge", "counter",
  "bed", "nightstand", "clock", "rug", "window", "door", "desk", "chair", "bookshelf", "tv",
  "mug", "pumpkin", "sticky-note", "sign", "fence", "bush", "car", "streetlight", "trash-can", "crate",
] as const;

/** One dressing item. `pos` is its base on the floor (wall items: their centre on the wall). */
export const DressingItemSchema = z.object({
  kind: z.enum(DRESSING_KINDS),
  pos: worldVec3,
  rotY: z.number().min(-6.3).max(6.3).optional(),
  scale: z.number().min(0.3).max(3).optional(),
  color: hexColor.optional(),
  /** Text on sticky-note, sign, poster or clock. */
  text: z.string().max(24).optional(),
});

export const Camera3dSchema = z.enum([
  "dolly-in", "dolly-out", "pull-back-reveal",
  "orbit-left", "orbit-right", "fly-over",
  "low-angle-push", "high-angle", "birds-eye",
  "crane-up", "crane-down", "pedestal-up",
  "tilt-up-reveal", "tilt-down-reveal",
  "follow-actor", "chase-actor",
  "over-the-shoulder", "side-track", "dutch-push",
  "pan-left", "pan-right", "close-up-push", "two-shot",
  "pov", "top-down", "foreground-ots", "prop-ecu",
  "orbit-around", "orbit-reveal", "arc-push", "spiral-crane",
  "snap-zoom", "crash-zoom", "zoom-out-shock", "dolly-zoom",
  "whip-pan", "whip-pan-right", "reaction-whip", "impact-shake",
  "static",
]);

/** A cut to a new camera inside a scene; exactly one of atPct / atWord (word index, resolved at plan time). */
export const Shot3dSchema = z.object({
  atPct: z.number().min(0).max(1).optional(),
  atWord: z.number().int().min(0).optional(),
  camera: Camera3dSchema,
  shot: z.enum(["ECU", "CU", "MS", "WIDE"]).optional(),
  followTarget: z.string().min(1).max(32).optional(),
}).refine(b => (b.atPct === undefined) !== (b.atWord === undefined), {
  message: "a shot needs exactly one of atPct or atWord",
});

export const SCENE_ENVIRONMENTS = [
  "city", "road", "courtroom", "office", "lab", "harbor",
  "historic-town", "data-center", "diner", "map-ocean", "stage",
  "beach", "palace", "flooded-street", "mountain", "fantasy",
  "basilica", "dungeon", "riverbank", "castle-hall", "cemetery",
] as const;

export const SCENE_ERAS = [
  "ancient", "medieval", "renaissance", "early-modern", "vintage", "modern", "futuristic",
] as const;

export type SceneEra = (typeof SCENE_ERAS)[number];
export type SceneEnvironment = (typeof SCENE_ENVIRONMENTS)[number];

export const Scene3dSchema = z.object({
  environment: z.enum(SCENE_ENVIRONMENTS),
  lighting: z.enum(["day", "golden", "night", "dramatic", "noir"]).default("day"),
  camera: Camera3dSchema.default("dolly-in"),
  /** For camera "prop-ecu": index into `dressing` of the item to frame. */
  focusDressing: z.number().int().min(0).max(15).optional(),
  /** Optional cinematic framing scale (tightens/widens lens FOV & distance). */
  shot: z.enum(["ECU", "CU", "MS", "WIDE"]).optional(),
  /** Up to 4 cuts after the opening shot (`camera`/`shot`/`followTarget`); a new shot every 2–3 s. */
  shots: z.array(Shot3dSchema).max(4).optional(),
  /** Character id or role to track or frame (used by follow-actor, chase-actor, over-the-shoulder, close-up-push, side-track, etc.). */
  followTarget: z.string().min(1).max(32).optional(),
  /** Organic handheld breathing/drift intensity (0 = locked tripod, 0.35 = default subtle cinema drift, 1 = noticeable handheld). */
  handheld: z.number().min(0).max(1).optional(),
  /** Optional subtle 2.39:1 cinematic letterbox bars. */
  letterbox: z.boolean().optional(),
  /** Historical era visual treatment & anachronism-check target (ancient/medieval/renaissance/early-modern/vintage/modern/futuristic). */
  era: z.enum(SCENE_ERAS).optional(),
  props: z.array(Prop3dSchema).max(12).default([]),
  setPieces: z.array(SetPieceSchema).max(8).default([]),
  /** Up to 4 practical lights (lamp, flashlight, window, door-crack, screen). */
  practicals: z.array(PracticalLightSchema).max(4).optional(),
  /** Up to 16 set-dressing items that tell the story (sticky notes, signs, sofa, lamp...). */
  dressing: z.array(DressingItemSchema).max(16).optional(),
  accentColor: hexColor.optional(),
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
  geoMap: GeoMapSpecSchema.optional(),
  scene3d: Scene3dSchema.optional(),
  characters: z.array(CharacterSpecSchema).max(6).optional(),
  camera: Camera2dSpecSchema.optional(),
  transition: z.enum([
    "match_cut", "character_wipe", "zoom_through", "shape_morph", "iris",
    "dissolve", "fade", "smash_cut", "whip_pan", "object_wipe", "light_leak", "luma_fade", "cut_on_action",
  ]).optional(),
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
export type ActorAction = z.infer<typeof ActorActionSchema>;
export type ActorReactionBeat = z.infer<typeof ActorReactionBeatSchema>;
export type ActorChoreography3dBeat = z.infer<typeof ActorChoreography3dBeatSchema>;
export type GeoMapPinSpec = z.infer<typeof GeoMapPinSchema>;
export type GeoMapSpec = z.infer<typeof GeoMapSpecSchema>;
export type Prop3dSpec = z.infer<typeof Prop3dSchema>;
export type SetPiecePartSpec = z.infer<typeof SetPiecePartSchema>;
export type SetPieceSpec = z.infer<typeof SetPieceSchema>;
export type PracticalLightSpec = z.infer<typeof PracticalLightSchema>;
export type Shot3dSpec = z.infer<typeof Shot3dSchema>;
export type DressingItemSpec = z.infer<typeof DressingItemSchema>;
export type DressingKind = (typeof DRESSING_KINDS)[number];
export type Scene3dSpec = z.infer<typeof Scene3dSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type ScriptJson = z.infer<typeof ScriptJsonSchema>;
