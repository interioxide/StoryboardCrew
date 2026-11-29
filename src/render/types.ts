import type { StyleBible } from "../config/styleBibleTypes.js";
import type { CharacterSpec, GeoMapSpec, IllustrationActorSpec, IllustrationSpec, Scene3dSpec, VideoFormat } from "../script/scriptJson.js";

export type WordTiming = { text: string; startMs: number; endMs: number };
export type CaptionPage = { startMs: number; endMs: number; words: WordTiming[] };
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
export type EmotionalMouthSet = "talk_neutral" | "talk_happy" | "talk_angry" | "talk_scared";

export type Role = "hook" | "body" | "outro";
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
  | "loop_end";
export type SceneIllustrationPlan = {
  svg: string;
  motion: IllustrationSpec["motion"];
  actors?: IllustrationActorSpec[];
};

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
  /** Optional layered 2D SVG illustration (IDs already scoped to this scene). */
  illustration?: SceneIllustrationPlan;
  /** Optional offline real-world geographic map (Natural Earth GeoJSON + d3-geo camera fly-in). */
  geoMap?: GeoMapSpec;
  /** Optional 3D diorama scene specification (used in 3d visualMode). */
  scene3d?: Scene3dSpec;
  /** Optional pre-rendered headless Blender MP4 path inside public dir, e.g. "blender/s1.mp4". */
  blenderClip?: string;
  /** Optional 2D human characters cast in this scene (optional host or supporting cast). */
  characters: CharacterSpec[];
  /** Optional 2D camera shot/move spec (rate-limited for shake/whip_pan). */
  camera?: { shot: "ECU" | "CU" | "MS" | "WIDE"; move: "static" | "push_in" | "pull_out" | "zoom_punch" | "whip_pan" | "shake" | "dutch_tilt"; focusX?: number; focusY?: number; tiltDeg?: number };
  /** Optional transition capped at transition_max frames. */
  transition?: "match_cut" | "character_wipe" | "zoom_through" | "shape_morph" | "iris";
  /** Optional FX overlays triggered on scene reveal. */
  fx?: ("smoke_puff" | "dust_cloud" | "speed_lines" | "impact_stars" | "bonk" | "sparkle" | "sweat" | "heart_pop" | "explosion" | "splash" | "smear_frame" | "impact_flash")[];
  /** True if this scene is a mid-video re-hook beat. */
  rehook?: boolean;
};

export type PlanStyle = {
  palette: string[]; mascotColor: string; textColor: string; textOutline: string; musicVolume: number; sfxVolume: number;
};

export type OutroStyle = "pill" | "logo" | "host";

/** What the outro scene needs from the channel. `host` is the channel's host puppet with its host.json look applied. */
export type PlanOutro = { style: OutroStyle; followLabel: string; tagline?: string; host?: CharacterSpec };

export type Region = { top: number; left: number; width: number; height: number };

/** Where each part of the frame sits for this format; computed in the plan so Remotion reads data. */
export type PlanLayout = {
  orientation: "portrait" | "landscape";
  headline: Region;
  stage: Region;
  content: Region;
  mascot: { left: number; top: number; size: number };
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
  visualMode: "2d" | "3d" | "2.5d";
  presentation?: "cinematic" | "infographic";
  /** Loaded style_bible.yaml tokens so Remotion reads data instead of hardcoding. */
  styleBible?: StyleBible;
  scenes: ScenePlan[];
  sfx: { name: StudioSfxName; frame: number; pitchRatio?: number }[];
  music: { src: string; volume: number } | null;
  sfxVolume: number;
  style: PlanStyle;
  thumbnailText: string;
  /** Optional logo image path inside public dir (e.g. "thumb-logo.svg") overlaid cleanly on Thumbnail. */
  thumbnailLogo?: string;
  thumbnailLogoPosition?: "center" | "bottom";
  /** Optional channel logo path inside public dir (e.g. "logo.png") for top-right watermark. */
  channelLogo?: string;
  /** Channel display name from the channel's channel.json for outro branding. */
  channelName?: string;
  /** The channel's closing-scene look and follow label (absent = pill style, "Follow"). */
  outro?: PlanOutro;
  /** Looping ending (no outro scene): a small follow badge over the last frames. */
  followBadge?: { startFrame: number; text: string };
  heroIllustration?: { svg: string; bgColor: string };
  heroGeoMap?: GeoMapSpec;
  heroScene3d?: { scene3d: Scene3dSpec; characters: CharacterSpec[]; bgColor: string };
  /** Optional pre-rendered headless Blender still PNG inside public dir, e.g. "blender/s3.png". */
  heroBlenderStill?: string;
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
