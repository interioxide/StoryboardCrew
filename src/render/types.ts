import type { CharacterSpec, IllustrationSpec, Scene3dSpec } from "../script/scriptJson.js";

export type WordTiming = { text: string; startMs: number; endMs: number };
export type CaptionPage = { startMs: number; endMs: number; words: WordTiming[] };
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
export type EmotionalMouthSet = "talk_neutral" | "talk_happy" | "talk_angry" | "talk_scared";

export type Role = "hook" | "body" | "outro";
export type SfxName = "pop" | "whoosh" | "blip";
export type SceneIllustrationPlan = { svg: string; motion: IllustrationSpec["motion"] };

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
  /** Frames relative to the scene start: [main] or one per bullet/event. */
  revealFrames: number[];
  /** Lip sync: mouth openness 0..1 per frame of voice (empty = fall back to word timing). */
  mouth: number[];
  /** Optional layered 2D SVG illustration (IDs already scoped to this scene). */
  illustration?: SceneIllustrationPlan;
  /** Optional 3D diorama scene specification (used in 3d visualMode). */
  scene3d?: Scene3dSpec;
  /** Optional pre-rendered headless Blender MP4 path inside public dir, e.g. "blender/s1.mp4". */
  blenderClip?: string;
  /** Optional 2D human characters cast in this scene. */
  characters: CharacterSpec[];
};

export type PlanStyle = {
  palette: string[]; mascotColor: string; textColor: string; textOutline: string; musicVolume: number; sfxVolume: number;
};

export type RenderPlan = {
  width: number;
  height: number;
  fps: number;
  durationFrames: number;
  visualMode: "2d" | "3d";
  presentation?: "cinematic" | "infographic";
  scenes: ScenePlan[];
  sfx: { name: SfxName; frame: number }[];
  music: { src: string; volume: number } | null;
  sfxVolume: number;
  style: PlanStyle;
  thumbnailText: string;
  /** Looping ending (no outro scene): a small follow badge over the last frames. */
  followBadge?: { startFrame: number; text: string };
  heroIllustration?: { svg: string; bgColor: string };
  heroScene3d?: { scene3d: Scene3dSpec; characters: CharacterSpec[]; bgColor: string };
  /** Optional pre-rendered headless Blender still PNG inside public dir, e.g. "blender/s3.png". */
  heroBlenderStill?: string;
  tightenedPercent: number;
};

export type SceneAudio = { id: string; audioSeconds: number; words: WordTiming[]; mouth?: number[] };
