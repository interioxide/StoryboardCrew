import type { Passage } from "../../remotion/lib/passage.js";
import type { Region as WorldRegion } from "../../remotion/lib/people/wardrobe/items.js";
import type { WorldPlan } from "../../remotion/lib/world/types.js";
import type { LoopCue, SoundFile } from "../../remotion/lib/world/sounds.js";
import type { PlannedCharacter } from "../script/carryOver.js";
import type { StyleBible } from "../config/styleBibleTypes.js";
import type { CharacterSpec, GeoMapSpec, Scene3dSpec, VideoFormat } from "../script/scriptJson.js";
import type { PhotoHeadVariant } from "../script/photoHeadVariants.js";
import type { PlannedGeoMapTiming } from "../../remotion/lib/geoMap.js";
import type { PlannedNumberTickerInput } from "../../remotion/lib/numberTicker.js";
import type { InfographicTiming } from "../../remotion/lib/infographicTimeline.js";

export type PlannedNumberTicker = PlannedNumberTickerInput;

/** Natural size and chin/neck anchor ratio of one staged photo-head PNG. */
export type PhotoHeadPhotoMeta = { width: number; height: number; anchorY: number };
/** The main photo, plus each staged reaction variant. */
export type PhotoHeadMeta = PhotoHeadPhotoMeta & { variants?: Partial<Record<PhotoHeadVariant, PhotoHeadPhotoMeta>> };

export type WordTiming = { text: string; startMs: number; endMs: number };
export type CaptionPage = { startMs: number; endMs: number; words: WordTiming[] };
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
export type EmotionalMouthSet = "talk_neutral" | "talk_happy" | "talk_angry" | "talk_scared";

export type Role = "hook" | "body" | "shoutout" | "outro";
export type SfxName = "pop" | "whoosh" | "blip";
export type StudioSfxName =
  | SfxName
  | "impact"
  | "cartoon"
  | "sting"
  | "riser"
  | "record_scratch"
  | "fact_ding"
  | "opener"
  | "loop_end"
  | "whip_whoosh"
  | "zoom_punch"
  | "zoom_swish"
  | "glide_whoosh"
  | "paper_rustle"
  | "unroll"
  | "stamp_thud"
  | "quill_scratch"
  | "message_ping"
  | "firework_launch"
  | "firework_burst"
  | "toilet_flush"
  | "toilet_gulp"
  | "water_pour"
  | "water_trickle";

export type ScenePlan = {
  id: string;
  role: Role;
  template: string;
  pose: string;
  templateProps: Record<string, unknown>;
  bgColor: string;
  startFrame: number;
  durationFrames: number;
  /** Path inside the render public dir, e.g. "voice/s1.wav". */
  audioSrc: string;
  /** Frames of trimmed voice. */
  audioFrames: number;
  /** Milliseconds relative to the scene start. */
  words: WordTiming[];
  pages: CaptionPage[];
  /** Word indices marked with *emphasis* for keyword highlighting & head accent bob. */
  emphasisWordIndices?: number[];
  /** One-take videos: what each marked word stands for, by word index. When set, only marked words are coloured. */
  wordMeanings?: Record<number, "key" | "danger" | "water">;
  /** Frames relative to the scene start: [main] or one per bullet/event. */
  revealFrames: number[];
  /** Lip sync: mouth openness 0..1 per frame of voice (empty = fall back to word timing). */
  mouth: number[];
  /** Optional Preston Blair A–H+X shapes per frame from Rhubarb / fallback post-processor. */
  mouthShapes?: MouthShape[];
  /** Optional per-frame head-accent bob amplitude (0..1) on emphasized words. */
  headAccentBob?: number[];
  /** True when the scene has a deliberate [freeze] beat (pauses alive layer). */
  frozen?: boolean;
  /** Optional offline real-world geographic map (Natural Earth GeoJSON + d3-geo camera fly-in). */
  geoMap?: GeoMapSpec;
  /** Resolved scene-local start frames for geoMap `atWord` triggers (`null` = default timeline). */
  geoMapTiming?: PlannedGeoMapTiming;
  /** Optional Three.js 3D environment + 2D articulated characters scene. */
  scene3d?: Scene3dSpec;
  /** Parts of the world that the story names, for the clothes of a 3D crowd. */
  places?: WorldRegion[];
  /** Optional 2D human characters cast in this scene (rendered as 2D Three.js rigs inside scene3d or 2D cast). */
  characters: PlannedCharacter[];
  /** Optional 2D camera shot/move spec (rate-limited for shake/whip_pan). */
  camera?: { shot: "ECU" | "CU" | "MS" | "WIDE"; move: "static" | "push_in" | "pull_out" | "zoom_punch" | "whip_pan" | "shake" | "dutch_tilt"; focusX?: number; focusY?: number; tiltDeg?: number };
  /** Optional transition capped at transition_max frames. */
  transition?: "match_cut" | "match_dissolve" | "speed_zoom" | "cut_on_action" | "character_wipe" | "zoom_through" | "micro_dive" | "shape_morph" | "iris" | "dissolve" | "fade" | "smash_cut" | "whip_pan" | "whip_swoop" | "sky_vault" | "object_wipe" | "light_leak" | "luma_fade" | "slide_left" | "slide_right" | "slide_up" | "slide_down" | "quick_dissolve" | "camera_carry" | "memory_fade" | "color_drain" | "eyelid_close" | "shadow_creep" | "dawn_rise" | "heartbeat" | "ink_bleed" | "fracture" | "time_sweep" | "glitch_tear";
  /** Plays on from the scene before as one unbroken camera shot: no cut, transition or whoosh. */
  continuesShot?: boolean;
  /** Comes from the place of the scene before in one camera move, timed in frames. */
  passage?: Passage;
  /** Optional FX overlays triggered on scene reveal. */
  fx?: ("smoke_puff" | "dust_cloud" | "speed_lines" | "impact_stars" | "bonk" | "sparkle" | "sweat" | "heart_pop" | "explosion" | "splash" | "smear_frame" | "impact_flash" | "lightning" | "sparks" | "comic_burst")[];
  /** Optional opt-in retro CRT broadcast overlay for this scene (composited beneath captions). */
  crt?: boolean;
  /** True if this scene is a mid-video re-hook beat. */
  rehook?: boolean;
  /** Scripted on-screen text (script.md `OnScreen:`), each with the scene-local frame it appears on. */
  onScreen?: { kind: "pop" | "label" | "list" | "score"; text: string; frame: number }[];
  /** This scene is a comment call to action: draw the comment card. */
  cta?: "comment";
  /** Long-form chapter this scene opens. */
  chapter?: string;
  /** "Source: Britannica" credit drawn on a data scene (already includes the label word). */
  sourceCredit?: string;
  /** Optional NumberFlow-style rolling-digit numeric tickers resolved to scene-local frames. */
  numberTickers?: PlannedNumberTicker[];
  /** Infographic templates: resolved start frame of each element and the exit (scene-local). */
  infographicTiming?: InfographicTiming;
  /** Resolved natural dimensions and chin/neck anchor ratio for characters with `appearance.photoHead`, keyed by character id. */
  photoHeadMeta?: Record<string, PhotoHeadMeta>;
};

export type PlanStyle = {
  palette: string[]; textColor: string; textOutline: string; musicVolume: number; sfxVolume: number;
};

export type OutroStyle = "pill" | "logo";

/** What the outro scene needs from the channel. */
export type PlanOutro = { style: OutroStyle; followLabel: string; tagline?: string; showLine?: boolean };

export type Region = { top: number; left: number; width: number; height: number };

/** Where each part of the frame sits for this format; computed in the plan so Remotion reads data. */
export type PlanLayout = {
  orientation: "portrait" | "landscape";
  headline: Region;
  stage: Region;
  content: Region;
  captions: { top: number; left: number; right: number; height: number };
  scrim: boolean;
};

export type RenderPlan = {
  format: VideoFormat;
  layout: PlanLayout;
  width: number;
  height: number;
  fps: number;
  durationFrames: number;
  presentation?: "cinematic" | "infographic";
  /** Loaded style_bible.yaml tokens so Remotion reads data instead of hardcoding. */
  styleBible?: StyleBible;
  /** How 3D places and objects are drawn. Missing = illustrated. */
  look?: "illustrated" | "realistic";
  /** Missing = standard. */
  finish?: "cinematic" | "standard";
  /** How people are drawn. Missing = 2d. */
  characterStyle?: "2d" | "3d";
  /** Per-model sizing metadata from assets/models/catalog.json for GLB props referenced in this video. */
  modelCatalog?: Record<string, { targetHeightM: number; footprint?: [number, number] }>;
  scenes: ScenePlan[];
  /** `seconds` and `volume` are for a living world's sounds; without them a sound is cut at 0.6 s and plays at `sfxVolume`. */
  sfx: { name: StudioSfxName | SoundFile; frame: number; pitchRatio?: number; seconds?: number; volume?: number }[];
  /** Sounds of a living world that go on: its river, rain, engines and wheels. */
  loops?: LoopCue[];
  music: { src: string; volume: number } | null;
  sfxVolume: number;
  style: PlanStyle;
  thumbnailText: string;
  /** Optional logo image path inside public dir (e.g. "thumb-logo.svg") overlaid cleanly on Thumbnail. */
  thumbnailLogo?: string;
  thumbnailLogoPosition?: "center" | "bottom";
  /** Optional channel logo path inside public dir (e.g. "logo.png") for top-right watermark and outro. */
  channelLogo?: string;
  /** Per-video override: omit the top-right channel watermark on hook/body scenes. */
  hideWatermark?: boolean;
  /** Overlays "captions-only": no title card, on-screen items or source line; only captions (and the watermark) over the picture. */
  captionsOnly?: boolean;
  /** Per-video override: when true, infographic templates are suppressed so only the 3D scene and captions render. */
  hideInfographics?: boolean;
  /** Per-video override: omit the channel logo and fallback channel name in the outro scene. */
  hideOutroLogo?: boolean;
  /** Channel display name from the channel's channel.json for outro branding. */
  channelName?: string;
  /** The channel's closing-scene look and follow label (absent = pill style, "Follow"). */
  outro?: PlanOutro;
  /** Words on the mid-video comment card (channel.json cta.commentLabel). */
  commentLabel?: string;
  /** Looping ending (no outro scene): a small follow badge over the last frames. */
  followBadge?: { startFrame: number; text: string };
  heroGeoMap?: GeoMapSpec;
  /** One lasting world drawn behind every scene. */
  world?: WorldPlan;
  /** The scene whose big moment the thumbnail shows. */
  worldHeroScene?: string;
  heroScene3d?: { scene3d: Scene3dSpec; characters: PlannedCharacter[]; bgColor: string; places?: WorldRegion[] };
  tightenedPercent: number;
};

export type SceneAudio = {
  id: string;
  audioSeconds: number;
  words: WordTiming[];
  mouth?: number[];
  mouthShapes?: MouthShape[];
  headAccentBob?: number[];
};
