/**
 * What the engineering stage needs from the thing it shows. The engine is one subject; a model assembled from parts
 * is another. Everything else (stage, camera, cuts, exploded view, spotlight, overlay) is shared.
 */
import type { Flight } from "../../lib/model/cutawayCamera";
import type { Rock } from "../../lib/model/terrain";
import type React from "react";
import type * as THREE from "three";
import type { MachineData, MachineSpec } from "../../../src/script/scriptJson";
import type { Exaggeration } from "../../lib/engineering/notes";
import type { StyleBible } from "../../../src/config/styleBibleTypes";
import type { Dimension, Point } from "../../lib/engineering/annotations";
import type { Cut, Finish } from "./Solid";

export type Look = StyleBible["engineering"];

/** The picture's shape, and the part of it free of captions and buttons, as shares from the top left. */
export type PictureFrame = { aspect: number; clear: { left: number; right: number; top: number; bottom: number } };

/** The scene settings the shared stage and overlay read; the engine and models both provide them. */
export type SubjectSpec = Pick<MachineSpec, "cut" | "seeThrough" | "explode" | "heat" | "labels" | "arrows" | "dimensions"> & {
  displayScale: number;
  exaggerate?: Exaggeration | undefined;
  /** Camera angle, when the script sets one. */
  azimuth?: number | undefined;
  /** The camera closes in on a part, or opens out from one. */
  zoom?: MachineSpec["zoom"];
  data: Pick<MachineData, "numbers" | "texts" | "notes">;
};

/** How a subject's own axes lie on the stage (x right, y up, z toward the camera). */
export const STAGE_FRAMES = {
  upright: { turnZ: 0, x: { to: 0, sign: 1 }, y: { to: 1, sign: 1 }, z: { to: 2, sign: 1 } },
  /** Turned a quarter clockwise, so the subject's own up points right. */
  lying: { turnZ: -Math.PI / 2, x: { to: 1, sign: -1 }, y: { to: 0, sign: 1 }, z: { to: 2, sign: 1 } },
} as const;

export type StageFrame = keyof typeof STAGE_FRAMES;

export function toStage(frame: StageFrame, [x, y, z]: Point): Point {
  return frame === "upright" ? [x, y, z] : [y, -x, z];
}

/** How the stage wants each part to look right now. */
export type PartLooks = {
  finishOf: (part: string) => Finish;
  /** The cut on one solid, by the key the subject lists in `cuttable`. */
  cutOf: (key: string) => Cut | undefined;
  opacityOf: (part: string) => number;
  /** The part's heat colour while heat is shown. */
  heatOf: (part: string) => string | undefined;
  /** 0 at normal strength; more dims the part while another is spotlit. */
  dimOf: (part: string) => number;
  spot: string | undefined;
  backdrop: string;
  /** How far the exploded view has moved a part, in the subject's millimetres. */
  shiftOf: (part: string) => Point;
};

/** Where text, arrows and dimensions attach at one moment, in the subject's millimetres. */
export type Annotations = {
  anchor: (part: string, spot?: string) => Point;
  /** The anchor at the pose label boxes are placed from, so they hold still while the subject moves. */
  restAnchor: (part: string, spot?: string) => Point;
  /** Corners of what labels should stand clear of, when that is not the parts as built. */
  keep?: (part: string, spot?: string) => Point[];
  /** Null when the subject has nothing to measure for that value. */
  dimension: (value: string) => Dimension | null;
  /** The drawn line of a force or torque arrow, tail first; null when there is none to show. */
  arrow: (kind: "force" | "torque", part: string) => Point[] | null;
  /** The subject's own notes, after the scale and grid notes. */
  notes: string[];
  /** The rocks shown, named beside their colour and pattern. */
  rocks?: { rock: Rock; name: string }[];
};

export type Subject<Pose> = {
  /** Backdrop style: `"studio"` (default clean grid), `"valley"` (outdoor sky + mountains), `"section"` (cutaway earth), or `"workshop"` (motorcycle repair shop). */
  stageStyle?: "studio" | "valley" | "section" | "workshop" | undefined;
  /** What the camera frames, in stage millimetres, when the subject brings its own world and close-ups. */
  shot?: ((part?: string) => { min: Point; max: Point }) | undefined;
  /** A camera flight through scene share `t`, with a wider lens, in place of the stage's own slow swing. */
  flight?: { lensDeg: number; at: (t: number) => Flight; shake: (tSec: number, durationSec: number) => [number, number] } | undefined;
  /** A camera of the subject's own, in its millimetres, in place of the stage's framing. `clear` is the free part of the picture. */
  camera?: ((tSec: number, durationSec: number, frame: PictureFrame) =>
    { pos: Point; lookAt: Point; roll: number; fovDeg: number; near: number; far: number }) | undefined;
  /** How far a storm has darkened the light now, 0 to 1. */
  gloom?: ((pose: Pose) => number) | undefined;
  /** Framing in a tall picture, for a subject the usual one leaves small. */
  portraitView?: { fill: number; elevation: number; centreY: number } | undefined;
  stageFrame: StageFrame;
  /** How far a part has travelled from where it was placed, so a close-up can follow it. */
  movedBy?: (part: string, pose: Pose) => Point;
  /** The room the assembled subject takes, in stage millimetres; it is stood and framed by this. */
  extents: { min: Point; max: Point };
  gridMm: number;
  /** How one grid square is written, e.g. "50 mm". */
  gridLabel: string;
  /** The names exploded-view guide lines are drawn for; every bounded part when left out. */
  guideParts?: string[];
  /** How far each named part reaches, in its own millimetres. */
  bounds: Record<string, THREE.Box3>;
  /** Every solid a section cut can slice, in drawing order. */
  cuttable: { key: string; part: string }[];
  /** A part that keeps its own colour where it is cut, such as coolant, instead of the hatched face. */
  cutColor?: (part: string) => string | undefined;
  /** Touching parts hatch in different directions. */
  hatchAngle: (part: string) => number;
  poseAt: (tSec: number, durationSec: number) => Pose;
  /** When the subject has come to rest, so an exploded view can open. */
  settledAtS: (durationSec: number) => number;
  explodeOffset: (part: string, amount: number, only?: readonly string[]) => Point;
  heatLevel: (part: string) => number;
  finishOf: (part: string) => Finish;
  annotations: (pose: Pose) => Annotations;
  render: (looks: PartLooks, pose: Pose, view: { heated: boolean; exploded: number; scenePct?: number; cutPlane: (part: string) => THREE.Plane | undefined; frame: PictureFrame }) => React.ReactNode;
};
