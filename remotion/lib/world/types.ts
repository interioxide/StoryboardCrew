import type { StyleBible } from "../../../src/config/styleBibleTypes.js";
import type { P3 } from "../model/damSection.ts";
import type { Feet } from "./gait.ts";
import type { Posed } from "./people.ts";
import type { LandPlace } from "./land.ts";
import type { CharacterSpec, SceneEra } from "../../../src/script/scriptJson.js";
import type { Feeling, Job, ThingKind, WorldAction, WorldView } from "./actions.ts";

export type { P3 };
export type WorldStyle = StyleBible["world"];

/** A river crossed along x. Metres; y is up from the bank, z toward the viewer and downstream, and the slice is at z = 0. */
export type RiverPlace = { kind: "river"; width: number; depth: number; soil: number };
export type Place = RiverPlace | LandPlace;

/** `size` is length along x, height and width; `at` is the middle of its underside once in place. */
export type ThingPlan = { id: string; kind: ThingKind; size: P3; at: P3; standing?: boolean; /** Where it lies before someone carries it to `at`. */ from?: P3; /** What a person has on, where it differs from the style bible. */ wear?: Partial<WorldStyle["worker"]["colours"]>;
  /** Who a person is and what they wear, in a video with 3D characters. */ person?: CharacterSpec };

/** Frames are counted from the start of the video. */
export type PlannedEvent = {
  do: WorldAction; scene: string; from: number; to: number;
  thing?: string; over?: string[]; at?: P3; end?: P3;
  radius?: number; depth?: number; level?: number; speed?: number; amount?: number; hour?: number; text?: string;
  job?: Job; carry?: string;
  /** What a `react` is about, and how the person takes it. */
  toward?: string; expression?: Feeling;
  /** Which body of water, in a described place. */
  water?: string;
  /** How far a `lift` raises the ground, or how high a `wave` stands at the shore. */
  height?: number;
  /** A `lift` that breaks the ground: the way its broken line runs, in degrees from z. Only one side of it moves. */
  broken?: number;
  /** A `wave` whose dip comes first, so the sea draws back. */
  lead?: "crest" | "trough";
  /** The frame on which a `wave` reaches the shore. */
  ashore?: number;
  /** The frame on which a wave gets to shallow water. */
  shallows?: number;
};

export type PlannedStop = {
  scene: string; frame: number; look: string; view: WorldView;
  /** A spot to look at instead of the thing or place named by `look`. */
  at?: P3;
  /** Metres to show from side to side. */
  across?: number;
  cut?: boolean;
  /** Which side of the bridge line the camera leans to. */
  side: 1 | -1;
  /** Why the planner chose it; absent when the script did. */
  reason?: string;
};

export type WorldPlan = {
  place: Place; things: ThingPlan[]; events: PlannedEvent[]; stops: PlannedStop[];
  fps: number; durationFrames: number; style: WorldStyle; /** The time 3D people dress for. */ era?: SceneEra; /** Drawn in plain shapes, to check story and camera. */ draft: boolean;
};

export type Pit = { x: number; z: number; radius: number; depth: number; amount: number; /** Middle of the soil thrown out by whoever dug it. */ pile?: { x: number; z: number }; /** Ground raised instead of dug, with the broken line's direction in degrees. */ rise?: { height: number; broken?: number } };

/** `from` and `way` are x and z; `crest` is how far it has come and `deepest` the deepest water on its way. */
export type WaveNow = { water: string; from: readonly [number, number]; way: readonly [number, number]; crest: number; deepest: number; height: number; trough: boolean; show: number };

export type Piece = { at: P3; size: P3; /** Turns about x, y and z, in radians. */ turn: P3 };

export type ThingState = {
  id: string; kind: ThingKind; size: P3;
  /** Middle of the underside. */
  at: P3;
  /** How much of it has been built, 0 to 1, from the ground up. */
  built: number;
  /** 1 whole, 0 taken away. */
  scale: number;
  /** Sag at mid length, in metres. */
  bend: number;
  crack: number;
  /** Set once it has come apart. */
  pieces?: Piece[];
  /** What it stands on while crossing. */
  rides?: string[];
  /** Metres walked or rolled so far, for legs and wheels, and the way it faces: a turn about y, in radians. */
  travelled: number;
  facing: number;
  /** Floating: how it leans along its length and across, in radians. */
  tilt?: readonly [number, number];
  /** Hanging from a crane's cable. */
  hanging: boolean;
  wear?: ThingPlan["wear"];
  /** People only: where their feet are, the jobs begun so far, and what they have in their hands. */
  feet?: Feet;
  person?: CharacterSpec;
  /** `run` and `whole` are the seconds of the job itself, which stands still during a reaction. */
  jobs?: { job: Job; t: number; seconds: number; run: number; whole: number; at?: P3 }[];
  reacts?: { expression: Feeling; t: number; seconds: number; at: P3 }[];
  holds?: { grips: readonly [P3, P3]; k: number; /** The thing itself: its middle, and its half sizes ahead, up and across the way they walk. */ load: { at: P3; half: P3 } };
  posed?: Posed;
};

export type Mark = { do: "arrow" | "gauge"; at: P3; end?: P3; text?: string; show: number };
export type Puff = { /** `chips`: splinters off breaking wood. */ kind: "dust" | "splash" | "chips"; at: P3; size: number; p: number };

export type WorldState = {
  things: ThingState[]; pits: Pit[];
  water: { y: number; speed: number };
  /** Every body of a described place; empty at a river, which has `water`. */
  waters: { id: string; y: number; speed: number }[];
  waves: WaveNow[];
  /** How far each wave has run so far; the ground there stays wet after it has drained. */
  soaked: { from: readonly [number, number]; way: readonly [number, number]; to: number; high: number }[];
  /** How hard the ground shakes, 0 to 1. */
  shake: number;
  /** How far each wall-box has been emptied, by id. */
  pumped: Record<string, number>;
  /** Where things were when they were taken away or washed off, so a camera watching one stays put. */
  left: Record<string, P3>;
  slice: number; hour: number; rain: number; marks: Mark[]; puffs: Puff[];
};
