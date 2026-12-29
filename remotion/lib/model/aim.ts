/**
 * Aiming a camera at a named place, shared by the views that bring their own camera. Where a shot ends is solved first, so
 * that the place fills the part of the frame clear of captions and buttons; a move only decides how the camera gets there.
 * Metres. Pure.
 */
import type { P3 } from "./damSection.ts";

/** The part of the picture that is free, as shares of its width and height from the top left. */
export type Clear = { left: number; right: number; top: number; bottom: number };
export type Lens = { fovDeg: number; aspect: number; clear: Clear };
/** Where the camera is: the point looked at, the way round and above it in degrees, how far off, and its lean. */
export type Pose = { target: P3; azimuth: number; elevation: number; distance: number; roll: number };
export type Seen = { pos: P3; lookAt: P3; roll: number };
/** Room a place takes: its middle, half its width and half its height, facing the viewer. */
export type Framed = { at: P3; half: [number, number] };
/** Where a place is best seen from. `low` stands the camera this far off the ground instead. */
export type Angle = { azimuth: number; elevation: number; low?: number };

const rad = Math.PI / 180;

export function eyeOf(p: Pose): P3 {
  const [a, e] = [p.azimuth * rad, p.elevation * rad];
  return [
    p.target[0] + p.distance * Math.cos(e) * Math.sin(a),
    p.target[1] + p.distance * Math.sin(e),
    p.target[2] + p.distance * Math.cos(e) * Math.cos(a),
  ];
}

/** The pose from which a place fills the clear part of the frame. */
export function aimAt({ at, half }: Framed, { azimuth, elevation, low }: Angle, lens: Lens, groundAt: (x: number, z: number) => number): Pose {
  const tan = Math.tan((lens.fovDeg * rad) / 2);
  const c = lens.clear;
  // From the frame's middle, in half frames.
  const [midX, midY] = [c.left + c.right - 1, 1 - c.top - c.bottom];
  const distance = Math.max(half[0] / (tan * lens.aspect * (c.right - c.left) * 0.96), half[1] / (tan * (c.bottom - c.top) * 0.96));
  const pose = (e: number): Pose => {
    const [a, k] = [azimuth * rad, e * rad];
    const right: P3 = [Math.cos(a), 0, -Math.sin(a)];
    const up: P3 = [-Math.sin(k) * Math.sin(a), Math.cos(k), -Math.sin(k) * Math.cos(a)];
    const [x, y] = [midX * tan * lens.aspect * distance, midY * tan * distance];
    return { target: at.map((v, n) => v - right[n]! * x - up[n]! * y) as unknown as P3, azimuth, elevation: e, distance, roll: 0 };
  };
  if (low === undefined) return pose(elevation);
  // Lower or raise the camera until it stands `low` metres off the ground.
  let [down, high] = [-30, 30];
  for (let i = 0; i < 40; i++) {
    const e = (down + high) / 2;
    const [x, y, z] = eyeOf(pose(e));
    if (y > groundAt(x, z) + low) high = e;
    else down = e;
  }
  return pose(high);
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const between = (a: Pose, b: Pose, k: number): Pose => ({
  target: a.target.map((v, n) => mix(v, b.target[n]!, k)) as unknown as P3,
  azimuth: mix(a.azimuth, b.azimuth, k), elevation: mix(a.elevation, b.elevation, k),
  // Closing in looks even when the distance shrinks by equal shares.
  distance: Math.exp(mix(Math.log(a.distance), Math.log(b.distance), k)), roll: mix(a.roll, b.roll, k),
});

/** A pose set off from another. */
export const from = (end: Pose, by: Partial<{ azimuth: number; elevation: number; times: number; roll: number; lift: number }>): Pose => ({
  target: [end.target[0], end.target[1] + (by.lift ?? 0) * end.distance, end.target[2]],
  azimuth: end.azimuth + (by.azimuth ?? 0), elevation: end.elevation + (by.elevation ?? 0), distance: end.distance * (by.times ?? 1), roll: by.roll ?? 0,
});

/** Gathers way gently, never quite stops, and lands exactly. */
export const ease = (n: number) => { const x = Math.min(1, Math.max(0, n)); return 0.8 * x * x * x * (x * (6 * x - 15) + 10) + 0.2 * x; };

/** Where a point falls in the picture, as shares from the top left. */
export function project(seen: Seen, lens: Lens, [x, y, z]: P3): [number, number] {
  const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a: P3): P3 => { const l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ahead = unit(sub(seen.lookAt, seen.pos));
  const right = unit(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const d = sub([x, y, z], seen.pos);
  const tan = Math.tan((lens.fovDeg * rad) / 2) * dot(d, ahead);
  return [0.5 + dot(d, right) / (2 * tan * lens.aspect), 0.5 - dot(d, up) / (2 * tan)];
}
