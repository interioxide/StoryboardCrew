/**
 * Where the feet of someone who moves come down. Steps are laid out on the ground first and the body walks over them, so a
 * planted foot never slides, and people start and stop with both feet down. Pure: made from the whole way at once.
 */
export type Way = { x: Float32Array; z: Float32Array; /** Which way the body faces, unwrapped. */ yaw: Float32Array };
/** One stretch of movement, in frames and in units of the scene. */
export type Walk = {
  from: number; to: number;
  /** Distance covered by each frame since `from`, turns included. */
  gone: Float32Array; far: number;
  /** Distance between footfalls of one foot and the other, and how many there are. */
  half: number; count: number;
  /** Already moving at the first frame, or still moving at the last. */
  openFrom: boolean; openTo: boolean;
  /** Most units in one frame. */
  fastest: number;
};
export type Foot = {
  /** Ankle in the body's own frame and in metres: forward, above the ground, outwards. */
  at: readonly [number, number, number];
  pitch: number;
  /** Turned outwards. */
  yaw: number;
  planted: boolean;
};
const { max, min, sin, cos, PI, abs, hypot } = Math;
const ease = (t: number) => { const c = max(0, min(1, t)); return c * c * (3 - 2 * c); };
const at = (a: ArrayLike<number>, f: number) => { const c = max(0, min(a.length - 1, f)), i = Math.floor(c), k = c - i; return k ? a[i]! + (a[Math.min(a.length - 1, i + 1)]! - a[i]!) * k : a[i]!; };
export const wayAt = (w: Way, f: number) => ({ x: at(w.x, f), z: at(w.z, f), yaw: at(w.yaw, f) });

/** `long`: metres of a whole stride (left and right step) for someone who goes this fast, in metres a second, in the middle of the stretch. */
export function walksOf(w: Way, fps: number, size: number, long: (speed: number, frame: number) => number): Walk[] {
  const n = w.x.length, move = new Float32Array(n), out: Walk[] = [];
  // Turning takes steps as well: it counts as the way that a foot goes round.
  for (let f = 1; f < n; f++) move[f] = hypot(w.x[f]! - w.x[f - 1]!, w.z[f]! - w.z[f - 1]!) + abs(w.yaw[f]! - w.yaw[f - 1]!) * TURN * size;
  for (let f = 1; f < n; f++) {
    if (move[f]! < 1e-4) continue;
    let to = f; for (let g = f; g < n && g <= to + 6; g++) if (move[g]! >= 1e-4) to = g;
    const from = f - 1, gone = new Float32Array(to - from + 1); let fastest = 0;
    for (let g = from + 1; g <= to; g++) { gone[g - from] = gone[g - from - 1]! + move[g]!; fastest = max(fastest, move[g]!); }
    f = to; const far = gone[gone.length - 1]!;
    // A nudge of a few centimetres needs no step.
    if (far < 0.05 * size) continue;
    const speed = (fastest * fps) / size, quick = 0.35 * size / fps, openFrom = from === 0 && move[1]! > quick, openTo = to === n - 1 && move[n - 1]! > quick;
    const half0 = (long(speed, (from + to) >> 1) * size) / 2, count = max(1, Math.round(far / half0));
    out.push({ from, to, gone, far, half: far / count, count, openFrom, openTo, fastest });
  }
  return out;
}

/** The point `d` along a stretch, and beyond its ends. */
function along(w: Way, k: Walk, d: number): { x: number; z: number; yaw: number } {
  const last = k.gone.length - 1, beyond = d < 0 ? d : d > k.far ? d - k.far : 0;
  let i = 0; { let lo = 0, hi = last; while (lo < hi) { const m = (lo + hi) >> 1; if (k.gone[m]! < d) lo = m + 1; else hi = m; } i = max(1, lo); }
  const a = k.gone[i - 1]!, b = k.gone[i]!, t = b > a ? max(0, min(1, (d - a) / (b - a))) : 1, p = wayAt(w, k.from + i - 1 + t);
  if (beyond) { const e = d < 0 ? 0 : last, [f0, f1] = d < 0 ? [k.from, k.from + min(3, last)] : [k.from + max(0, last - 3), k.from + e], [q, r] = [wayAt(w, f0), wayAt(w, f1)], l = hypot(r.x - q.x, r.z - q.z) || 1; p.x += ((r.x - q.x) / l) * beyond; p.z += ((r.z - q.z) / l) * beyond; }
  return p;
}
/** The two feet of someone who only stands, as `idle` has them. */
const TURN = 0.22;
const REST = [[0.05, 0.105], [-0.045, 0.115]] as const;
export type Steps = { phase: number; feet: (o?: { stay?: number; lift?: number; apart?: number }) => readonly [Foot, Foot] };

/** The feet at a frame of a stretch. `phase` is the turn of the walk: 0 as the right foot comes down. */
export function stepsAt(w: Way, k: Walk, frame: number, size: number): Steps {
  const f = max(k.from, min(k.to, frame)), d = at(k.gone, f - k.from), h = k.half, body = wayAt(w, frame);
  const phase = (stay: number) => (d - h) / (2 * h) + stay / 2;
  return {
    phase: phase(0.6),
    feet: ({ stay = 0.6, lift = 0.075, apart = 0.075 } = {}) => ([0, 1] as const).map((side): Foot => {
      const out = side ? -1 : 1, first = side ? 2 : 1;
      // Where a foot stands, as [along, lands at, leaves at]; the first and the last stand are where the body rests.
      const start = [0, -Infinity, k.openFrom ? NaN : max(0, (first - 2 + stay) * h)] as const, lastOwn = k.count - ((k.count - first) % 2 === 0 ? 0 : 1);
      type Fall = { d: number; land: number; leave: number; rest: boolean };
      const falls: Fall[] = k.openFrom ? [] : [{ d: 0, land: -Infinity, leave: start[2], rest: true }];
      for (let i = k.openFrom ? first - 4 : first; i <= lastOwn + (k.openTo ? 4 : 0); i += 2) if (k.openTo || i < k.count) falls.push({ d: i * h, land: (i - stay) * h, leave: (i + stay) * h, rest: false });
      if (!k.openTo) falls.push({ d: k.far, land: min(k.far * 0.985, (lastOwn === k.count ? k.count - stay : k.count + 1 - stay) * h), leave: Infinity, rest: true });
      const spot = (q: Fall) => {
        const p = along(w, k, q.d), [x, z] = q.rest ? REST[side] : [0, apart], c = cos(p.yaw), s = sin(p.yaw);
        // Forward is (sin, cos) and to the right (-cos, sin) on the ground.
        return { x: p.x + size * (x * s - z * out * c), z: p.z + size * (x * c + z * out * s), yaw: p.yaw, turn: q.rest ? (side ? 0.24 : 0.14) : 0.1 };
      };
      let i = 0; while (i + 1 < falls.length && d >= falls[i + 1]!.land) i++;
      const q = falls[i]!, next = falls[i + 1], a = spot(q); let [x, z, yaw, turn, y, pitch, planted] = [a.x, a.z, a.yaw, a.turn, 0, 0, true];
      const span = 2 * stay * h, push = q.leave > 0 || !q.rest ? 1 : 0;
      if (next && d > q.leave) {
        const b = spot(next), t = (d - q.leave) / max(1e-6, next.land - q.leave), s = ease(t);
        x += (b.x - x) * s; z += (b.z - z) * s; yaw += (b.yaw - yaw) * s; turn += (b.turn - turn) * s; planted = false;
        y = 0.045 * push * (1 - s) + lift * sin(PI * min(1, t)) ** 1.2; pitch = -0.62 * push * (1 - ease(t * 1.6)) + (next.rest ? 0 : 0.32 * ease((t - 0.45) / 0.55));
      } else {
        const since = q.rest ? 1 : (d - q.land) / span, left = Number.isFinite(q.leave) ? (q.leave - d) / span : 1;
        y = 0.045 * push * ease((0.28 - left) / 0.28); pitch = since < 0.12 ? 0.32 * (1 - since / 0.12) : -0.62 * push * ease((0.32 - left) / 0.32); planted = y < 1e-4;
      }
      const dx = (x - body.x) / size, dz = (z - body.z) / size, c = cos(body.yaw), s = sin(body.yaw);
      return { at: [dx * s + dz * c, y, (dz * s - dx * c) * out], pitch, yaw: turn - (yaw - body.yaw) * out, planted };
    }) as unknown as readonly [Foot, Foot],
  };
}
