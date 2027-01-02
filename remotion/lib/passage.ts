/**
 * How a one-take gets from one place into another: what the camera does on both sides, and what of the next place shows.
 * Frames are counted from the change, the first frame of the next scene: below 0 only the old place is drawn, then both
 * for `over` frames, then only the new one. Pure.
 */
import type { Camera3dPose } from "./camera3d.ts";

export const PASSAGE_KINDS = ["doorway", "past", "dark", "cloud"] as const;
export type PassageKind = (typeof PASSAGE_KINDS)[number];
type V3 = [number, number, number];
/** A passage with its times in frames: gathering speed before the change, both places drawn, and braking after that. */
export type Passage = {
  through: PassageKind;
  /** The middle of a doorway, in the place before. */
  at?: V3 | undefined;
  /** Its width and height. */
  size?: [number, number] | undefined;
  /** Degrees round that it faces; 0 faces the viewer. */
  turn?: number | undefined;
  /** The way the camera goes past something. */
  side?: "left" | "right" | undefined;
  lead: number; over: number; settle: number;
};

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => add(a, b, -1);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const moved = (p: Camera3dPose, by: V3): Camera3dPose => ({ ...p, pos: add(p.pos, by), lookAt: add(p.lookAt, by) });

/** Metres the camera covers in a passage that is not through a doorway: across, ahead, or up into cloud. */
const REACH: Record<Exclude<PassageKind, "doorway">, number> = { past: 6.5, dark: 6, cloud: 5 };

/** How far the camera has come since it began to gather speed, and how far it still is from its own place in the new scene. */
export function travel(p: Passage, t: number, far: number): { gone: number; left: number } {
  const reach = p.lead + p.over;
  const k = Math.max(0, Math.min(1, (t + p.lead) / reach));
  // Ever faster up to the end of `over`, then braking from just that speed.
  const gone = far * k * k, brake = ((2 * far) / reach) * (p.settle / 3);
  return { gone, left: t <= p.over ? brake + far - gone : brake * (1 - clamp((t - p.over) / p.settle)) ** 3 };
}

/** The way the camera goes, seen from itself. In cloud it climbs out of one place and comes down into the next. */
function way(p: Passage, pose: Camera3dPose, side: "out" | "in"): V3 {
  const ahead = unit(sub(pose.lookAt, pose.pos));
  if (p.through === "past") return [...unit(cross(ahead, [0, 1, 0]))].map(v => v * (p.side === "left" ? -1 : 1)) as V3;
  if (p.through === "cloud") return unit(add(ahead, [0, side === "out" ? 1.3 : -0.9, 0]));
  return ahead;
}

const facing = (turn = 0): V3 => [Math.sin((turn * Math.PI) / 180), 0, Math.cos((turn * Math.PI) / 180)];
const farOf = (p: Passage, pose: Camera3dPose): number => p.through === "doorway" ? Math.hypot(...sub(p.at ?? pose.lookAt, pose.pos)) : REACH[p.through];

/** The old place's camera at frame `t`, from where it would have been. */
export function leaving(p: Passage, own: Camera3dPose, t: number): Camera3dPose {
  if (t <= -p.lead) return own;
  const far = farOf(p, own), { gone } = travel(p, t, far);
  if (p.through !== "doorway") return moved(own, way(p, own, "out").map(v => v * gone) as V3);
  const k = gone / (far || 1), pos = mix3(own.pos, p.at ?? own.lookAt, k);
  const look = unit(mix3(unit(sub(own.lookAt, own.pos)), facing(p.turn).map(v => -v) as V3, smooth((t + p.lead) / (p.lead + p.over * 0.6))));
  return { ...own, pos, lookAt: add(pos, look, 4), roll: own.roll * (1 - k) };
}

/** The new place's camera at frame `t`: it comes in at the old one's speed, `last` being where that one was heading from. */
export function arriving(p: Passage, own: Camera3dPose, last: Camera3dPose, t: number): Camera3dPose {
  if (t >= p.over + p.settle) return own;
  const { left } = travel(p, t, farOf(p, last));
  const pose = moved(own, way(p, own, "in").map(v => -v * left) as V3);
  return { ...pose, fov: mix(last.fov, own.fov, smooth((t - p.over) / p.settle)) };
}

/** The corners of a doorway in the picture, in px, seen from `pose`. */
export function doorwayShape(p: Passage, pose: Camera3dPose, width: number, height: number): [number, number][] {
  const [w, h] = p.size ?? [1.7, 3.4], n = facing(p.turn), along: V3 = [n[2], 0, -n[0]], mid = p.at ?? pose.lookAt;
  const ahead = unit(sub(pose.lookAt, pose.pos)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead);
  const tan = Math.tan((pose.fov * Math.PI) / 360);
  return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([a, b]) => {
    const d = sub(add(add(mid, along, (a * w) / 2), [0, (b * h) / 2, 0]), pose.pos);
    // A corner beside or behind the lens is far outside the picture.
    const deep = Math.max(0.02, dot(d, ahead)) * tan;
    return [width / 2 + (dot(d, right) / deep) * (height / 2), height / 2 - (dot(d, up) / deep) * (height / 2)];
  });
}

/** True when the shape covers the whole picture. */
export function covers(shape: readonly (readonly [number, number])[], width: number, height: number): boolean {
  return ([[0, 0], [width, 0], [width, height], [0, height]] as const).every(([x, y]) => {
    let sign = 0;
    return shape.every(([ax, ay], i) => {
      const [bx, by] = shape[(i + 1) % shape.length]!, s = Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
      if (s !== 0 && sign !== 0 && s !== sign) return false;
      sign ||= s;
      return true;
    });
  });
}

/** Something close to the lens crossing the picture at share `k` of it: its left and right edge, as shares of the width. */
export function crossing(p: Passage, k: number): { left: number; right: number } {
  const wide = 1.25, lead = mix(1.08, -wide - 0.08, smooth(k) * 0.35 + clamp(k) * 0.65);
  return p.side === "left" ? { left: 1 - lead - wide, right: 1 - lead } : { left: lead, right: lead + wide };
}

/** How much of the picture darkness or cloud takes at share `k`: 0 none, 1 all. All of it while the place changes. */
export const cover = (k: number): number => smooth(k < 0.5 ? k / 0.42 : (1 - k) / 0.42);

/** A passage at frame `t` of the new scene, for drawing. Nothing is left to draw once it is over. */
export type Veil =
  | { kind: "doorway"; shape: [number, number][]; lit: number }
  | { kind: "past"; left: number; right: number; side: "left" | "right" }
  | { kind: "dark" | "cloud"; amount: number; shown: boolean; k: number };
export function veil(p: Passage, last: Camera3dPose, t: number, width: number, height: number): Veil | undefined {
  if (t < 0 || t >= p.over) return undefined;
  const k = t / p.over;
  if (p.through === "past") return { kind: "past", ...crossing(p, k), side: p.side ?? "right" };
  if (p.through !== "doorway") return { kind: p.through, amount: cover(k), shown: k >= 0.5, k };
  const shape = doorwayShape(p, leaving(p, last, t), width, height);
  return covers(shape, width, height) ? undefined : { kind: "doorway", shape, lit: smooth(t / Math.max(1, p.over * 0.45)) };
}
