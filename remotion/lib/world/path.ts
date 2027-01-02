/**
 * The camera of a living world: one curve through every stop. Each stop gives it a place to be on its word, and more
 * while it stays, so it follows what moves and never quite rests. The curve's speed has no jumps and it does not
 * overshoot. Pure.
 */
import { eyeOf, type Lens, type Pose, type Seen } from "../model/aim.ts";
import { worldAt } from "./state.ts";
import { frontOf, groundAt, sliceAt, smooth } from "./terrain.ts";
import { surfaceAt } from "./waves.ts";
import type { P3, PlannedStop, WorldPlan } from "./types.ts";
import { stopPose, subject } from "./views.ts";

type Knot = { frame: number; v: number[] };
const toKnot = (frame: number, p: Pose): Knot => ({ frame, v: [...p.target, p.azimuth, p.elevation, Math.log(p.distance)] });
const AZIMUTH = 3;

/** Slopes that keep a curve between its points (Fritsch and Carlson). */
function slopes(k: Knot[], c: number): number[] {
  const n = k.length;
  if (n < 2) return k.map(() => 0);
  const d = Array.from({ length: n - 1 }, (_, i) => (k[i + 1]!.v[c]! - k[i]!.v[c]!) / (k[i + 1]!.frame - k[i]!.frame));
  const h = Array.from({ length: n - 1 }, (_, i) => k[i + 1]!.frame - k[i]!.frame);
  return k.map((_, i) => {
    if (i === 0) return d[0]!;
    if (i === n - 1) return d[n - 2]!;
    const [a, b] = [d[i - 1]!, d[i]!];
    if (a * b <= 0) return 0;
    const [w1, w2] = [2 * h[i]! + h[i - 1]!, h[i]! + 2 * h[i - 1]!];
    return (w1 + w2) / (w1 / a + w2 / b);
  });
}

type Curve = { from: number; knots: Knot[]; m: number[][] };

function read({ knots, m }: Curve, frame: number): number[] {
  const f = Math.min(knots.at(-1)!.frame, Math.max(knots[0]!.frame, frame));
  let i = 0;
  while (i < knots.length - 2 && f >= knots[i + 1]!.frame) i++;
  const a = knots[i]!, b = knots[i + 1];
  if (!b) return a.v;
  const h = b.frame - a.frame, t = (f - a.frame) / h;
  const [t2, t3] = [t * t, t * t * t];
  return a.v.map((av, c) =>
    (2 * t3 - 3 * t2 + 1) * av + (t3 - 2 * t2 + t) * h * m[c]![i]! + (3 * t2 - 2 * t3) * b.v[c]! + (t3 - t2) * h * m[c]![i + 1]!);
}

/** The larger of two numbers, rounded where they meet. */
const softMax = (a: number, b: number, k = 0.8) => { const d = Math.abs(a - b); return Math.max(a, b) + (d < k ? ((k - d) ** 2) / (4 * k) : 0); };

/** Stops in order. Real speech can bring two together; the later one wins, or the camera would have to be in two places. */
function spaced(plan: WorldPlan): PlannedStop[] {
  const out: PlannedStop[] = [];
  for (const stop of [...plan.stops].sort((a, b) => a.frame - b.frame)) {
    const last = out.at(-1);
    if (last && stop.frame - last.frame < Math.max(1, plan.fps * 0.3)) {
      // A cut keeps its own frame, and a cut that is overtaken stays a cut.
      out[out.length - 1] = stop.cut || !last.cut ? stop : { ...stop, frame: last.frame, cut: true };
    } else out.push(stop);
  }
  return out;
}

/** Grows at `rate` a second at first, then ever slower towards `most`, so a long hold never swings right round. */
const settle = (rate: number, held: number, most: number): number => most * (1 - Math.exp((-rate * held) / most));

/** Metres between two stops from which a move may take longer, so that the land does not rush by. */
const FAR = 40;
function apart(plan: WorldPlan, a: PlannedStop, b: PlannedStop): number {
  const [p, q] = [a, b].map(s => subject(plan, s, worldAt(plan, s.frame)).at) as [P3, P3];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Degrees a move may turn the view before it takes longer, so that it swings round instead of whipping. */
const ROUND = 80;
function turned(plan: WorldPlan, lens: Lens, a: PlannedStop, b: PlannedStop): number {
  const [p, q] = [a, b].map(s => stopPose(plan, s, lens, worldAt(plan, b.frame)).azimuth) as [number, number];
  return Math.abs(q - p - 360 * Math.round((q - p) / 360));
}

function curves(plan: WorldPlan, lens: Lens): Curve[] {
  const { fps, style } = plan;
  const stops = spaced(plan);
  if (!stops.length) stops.push({ scene: "", frame: 0, look: "site", view: "reveal", side: 1 });
  const [quick, slow] = style.travel_s;
  const out: Curve[] = [];
  let knots: Knot[] = [];
  const close = (from: number) => {
    if (knots.length) out.push({ from, knots, m: knots[0]!.v.map((_, c) => slopes(knots, c)) });
    knots = [];
  };
  let from = 0;
  stops.forEach((stop, i) => {
    const first = i === 0;
    const arrive = first ? 0 : stop.frame;
    if (!first && stop.cut) { close(from); from = arrive; }
    const next: PlannedStop | undefined = stops[i + 1];
    const gap = (next?.frame ?? plan.durationFrames) - arrive;
    const round = next && !next.cut && plan.place.kind === "land" && turned(plan, lens, stop, next) > ROUND;
    const longest = next && plan.place.kind === "land" && (round || apart(plan, stop, next) > FAR) ? style.travel_far_s : slow;
    const travel = next && !next.cut ? Math.min(gap, Math.min(longest, Math.max(quick, (gap / fps) * (round ? 0.85 : 0.6))) * fps) : 0;
    const leave = arrive + Math.max(0, gap - travel);
    const step = fps / 2;
    const count = Math.max(1, Math.round((leave - arrive) / step));
    for (let n = 0; n <= count; n++) {
      const frame = arrive + ((leave - arrive) * n) / count;
      if (n > 0 && frame - arrive < 1) break;
      const pose = stopPose(plan, stop, lens, worldAt(plan, frame));
      const held = (frame - arrive) / fps;
      pose.azimuth += stop.side * settle(style.drift_deg_per_s, held, 40);
      pose.distance *= Math.exp(-settle(style.push_pct_per_s / 100, held, 0.4));
      const knot = toKnot(frame, pose);
      const last = knots.at(-1);
      // The short way round.
      if (last) knot.v[AZIMUTH]! += 360 * Math.round((last.v[AZIMUTH]! - knot.v[AZIMUTH]!) / 360);
      knots.push(knot);
    }
  });
  close(from);
  return out;
}

/**
 * Degrees round from straight on at which a wide frame would show past the end of a cut, where nothing is drawn; a
 * vertical one is too narrow to. The lower corners see round it first, the more so the further the camera looks down.
 */
function cutLimit(lens: Lens, elevation: number): number {
  if (lens.aspect <= 1) return Infinity;
  const tall = Math.tan((lens.fovDeg * Math.PI) / 360), down = (elevation * Math.PI) / 180;
  return (Math.atan(Math.max(0.2, (Math.cos(down) - tall * Math.sin(down)) / (tall * lens.aspect))) * 180) / Math.PI - 4;
}

/** The way round while the ground is cut open by `slice`, held inside `limit`. */
function facingCut(azimuth: number, slice: number, limit: number): number {
  if (slice <= 0 || limit === Infinity) return azimuth;
  const near = azimuth - 360 * Math.round(azimuth / 360);
  const held = -softMax(-Math.abs(near), -limit, 8) * Math.sign(near);
  return azimuth + (held - near) * smooth(0, 1, slice);
}

/** The camera for any frame. Working out the curve is the slow part, so keep what this returns. */
export function cameraPath(plan: WorldPlan, lens: Lens): (frame: number) => Seen {
  const all = curves(plan, lens);
  return frame => {
    const curve = all.findLast(c => frame >= c.from) ?? all[0]!;
    const v = read(curve, frame);
    const now = worldAt(plan, frame);
    const pose: Pose = { target: [v[0]!, v[1]!, v[2]!], azimuth: facingCut(v[3]!, now.slice, cutLimit(lens, v[4]!)), elevation: v[4]!, distance: Math.exp(v[5]!), roll: 0 };
    const eye = eyeOf(pose);
    // Once the slice's edge has passed the camera there is no ground to stand clear of; let it down gently.
    const gone = 14 * smooth(Math.min(0.95, sliceAt(eye[2], frontOf(plan.place))), 1, now.slice) * smooth(0, 3, eye[2]);
    const floor = softMax(groundAt(plan.place, now.pits, eye[0], eye[2]), surfaceAt(plan, now, eye[0], eye[2])) + plan.style.clearance_m - gone;
    return { pos: [eye[0], softMax(eye[1], floor), eye[2]], lookAt: pose.target as P3, roll: 0 };
  };
}

export const cameraAt = (plan: WorldPlan, frame: number, lens: Lens): Seen => cameraPath(plan, lens)(frame);

/** Things the camera would pass through, with the stop it was at or heading from. */
export function pathHits(plan: WorldPlan, lens: Lens): { stop: PlannedStop; thing: string }[] {
  const seen = cameraPath(plan, lens);
  const hits = new Map<string, { stop: PlannedStop; thing: string }>();
  const stops = [...plan.stops].sort((a, b) => a.frame - b.frame);
  if (!stops.length) return [];
  for (let f = 0; f < plan.durationFrames; f += 4) {
    const { pos } = seen(f);
    for (const t of worldAt(plan, f).things) {
      if (t.pieces || t.built === 0) continue;
      const near = 0.3;
      const inside = Math.abs(pos[0] - t.at[0]) < t.size[0] / 2 + near && Math.abs(pos[2] - t.at[2]) < t.size[2] / 2 + near
        && pos[1] > t.at[1] - near && pos[1] < t.at[1] + t.size[1] * t.built + near;
      if (!inside) continue;
      const stop = stops.findLast(x => x.frame <= f) ?? stops[0]!;
      hits.set(`${stop.frame} ${t.id}`, { stop, thing: t.id });
    }
  }
  return [...hits.values()];
}
