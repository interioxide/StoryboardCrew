/**
 * The camera for the volcano view. Where a shot ends is solved first, so that the place it names fills the part of the
 * frame that is clear of captions and buttons; the move only decides how the camera gets there. Metres. Pure.
 */
import type { P3 } from "./damSection.ts";
import { landAt, placeAt, type VolcanoPlace, type VolcanoPlan } from "./volcanoSection.ts";

export const VOLCANO_MOVES = ["drift", "skim", "dive", "descend", "rise", "orbit", "push", "pull-back", "hero"] as const;
export type VolcanoMove = (typeof VOLCANO_MOVES)[number];

/** The part of the picture that is free, as shares of its width and height from the top left. */
export type Clear = { left: number; right: number; top: number; bottom: number };
export type Lens = { fovDeg: number; aspect: number; clear: Clear };
export type VolcanoShot = { look: VolcanoPlace; move: VolcanoMove; atPct: number; join: boolean };
/** Where the camera is: the point looked at, the way round and above it in degrees, how far off, and its lean. */
export type Pose = { target: P3; azimuth: number; elevation: number; distance: number; roll: number };
export type Seen = { pos: P3; lookAt: P3; roll: number };

const rad = Math.PI / 180;
/** How near the ground the camera may come. */
export const CLEARANCE = 55;

/** Where each place is best seen from. `low` stands the camera this far off the ground instead. */
const VIEW: Record<VolcanoPlace, { azimuth: number; elevation: number; low?: number }> = {
  whole: { azimuth: 9, elevation: 4 }, mountain: { azimuth: 10, elevation: 2, low: 85 }, summit: { azimuth: 14, elevation: 13 },
  crater: { azimuth: 16, elevation: 40 }, vent: { azimuth: 12, elevation: 50 }, flank: { azimuth: -6, elevation: 24 }, lava: { azimuth: 2, elevation: 30 },
  cut: { azimuth: 8, elevation: 5 }, pipe: { azimuth: 5, elevation: 2 }, gas: { azimuth: 4, elevation: 1 }, zone: { azimuth: -6, elevation: 3 },
  pocket: { azimuth: 6, elevation: 2 }, layers: { azimuth: 12, elevation: 5 }, column: { azimuth: 10, elevation: 2, low: 85 },
};

export function eyeOf(p: Pose): P3 {
  const [a, e] = [p.azimuth * rad, p.elevation * rad];
  return [
    p.target[0] + p.distance * Math.cos(e) * Math.sin(a),
    p.target[1] + p.distance * Math.sin(e),
    p.target[2] + p.distance * Math.cos(e) * Math.cos(a),
  ];
}

/** The pose from which a place fills the clear part of the frame. */
export function solve(plan: VolcanoPlan, look: VolcanoPlace, lens: Lens): Pose {
  const { at, half } = placeAt(plan, look);
  const { azimuth, elevation, low } = VIEW[look];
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
    if (y > landAt(plan, x, z) + low) high = e;
    else down = e;
  }
  return pose(high);
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (a: Pose, b: Pose, k: number): Pose => ({
  target: a.target.map((v, n) => mix(v, b.target[n]!, k)) as unknown as P3,
  azimuth: mix(a.azimuth, b.azimuth, k), elevation: mix(a.elevation, b.elevation, k),
  // Closing in looks even when the distance shrinks by equal shares.
  distance: Math.exp(mix(Math.log(a.distance), Math.log(b.distance), k)), roll: mix(a.roll, b.roll, k),
});

const from = (end: Pose, by: Partial<{ azimuth: number; elevation: number; times: number; roll: number; lift: number }>): Pose => ({
  target: [end.target[0], end.target[1] + (by.lift ?? 0) * end.distance, end.target[2]],
  azimuth: end.azimuth + (by.azimuth ?? 0), elevation: end.elevation + (by.elevation ?? 0), distance: end.distance * (by.times ?? 1), roll: by.roll ?? 0,
});

/** Where a move sets off from, to finish at `end`. */
function startOf(plan: VolcanoPlan, move: VolcanoMove, end: Pose, lens: Lens): Pose {
  switch (move) {
    case "drift": return from(end, { azimuth: -7, times: 1.08 });
    case "skim": return from(end, { azimuth: -13, times: 1.28, roll: -1.5 });
    case "dive": return from(end, { azimuth: 16, elevation: 20, times: 1.75, roll: 3, lift: 0.04 });
    /** Down the cut from the summit. */
    case "descend": return { ...solve(plan, "summit", lens), elevation: 6, azimuth: 14, roll: 1.5 };
    /** Up the pipe from the magma. */
    case "rise": return { ...solve(plan, "zone", lens), roll: -1.5 };
    case "orbit": return from(end, { azimuth: -46, elevation: 3, times: 1.06, roll: -1.2 });
    case "push": return from(end, { azimuth: -8, elevation: 2, times: 1.55 });
    case "pull-back": return from(end, { azimuth: 9, elevation: -1, times: 0.36 });
    case "hero": return from(end, { azimuth: 13, elevation: 0, times: 0.8, roll: 2 });
  }
}

/** Gathers way gently, never quite stops, and lands exactly. */
const ease = (n: number) => { const x = Math.min(1, Math.max(0, n)); return 0.8 * x * x * x * (x * (6 * x - 15) + 10) + 0.2 * x; };

/** Lifts a pose out of the ground, still looking at the same point. */
function clearOf(plan: VolcanoPlan, pose: Pose, open: number, grown: number): Seen {
  const [x, y, z] = eyeOf(pose);
  const lift = Math.max(0, landAt(plan, x, z, grown) + CLEARANCE - y);
  // In front of the cut there is no ground, so the camera settles as the front half goes.
  return { pos: [x, y + lift * (z > 0 ? 1 - open : 1), z], lookAt: pose.target, roll: pose.roll };
}

/** Where the camera is, `t` of the way through the scene, with the front half gone by `open`, 0 to 1. */
export function volcanoCamera(plan: VolcanoPlan, shots: readonly VolcanoShot[], lens: Lens, t: number, { open = 0, grown = 1 } = {}): Seen {
  let n = 0;
  while (n + 1 < shots.length && t >= shots[n + 1]!.atPct) n++;
  const shot = shots[n]!;
  const begin = n ? shot.atPct : 0;
  const u = ease((t - begin) / Math.max(1e-6, (shots[n + 1]?.atPct ?? 1) - begin));
  const end = solve(plan, shot.look, lens);
  const start = shot.join && n ? solve(plan, shots[n - 1]!.look, lens) : startOf(plan, shot.move, end, lens);
  return clearOf(plan, between(start, end, u), open, grown);
}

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
