/** Beams of light in the air, for the cinematic finish. Pure, so tests can read it. */
export type V3 = readonly [number, number, number];
/**
 * A window's beam is its opening pushed along the light: a corner, two sides and the way it runs. A lamp's is a cone in a
 * box of the same kind, `round`, whose two sides are its width at the far end.
 */
export type Beam = { corner: V3; across: V3; up: V3; along: V3; round?: boolean; color: string; strength: number };

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** From an opening in a wall that faces z, along `way`, until its top edge has reached the floor. */
export function windowBeam(hole: { x: number; y: number; w: number; h: number }, way: V3, color: string, strength: number): Beam {
  const d = unit(way), long = Math.min(14, (hole.y + hole.h) / Math.max(0.05, -d[1]));
  return { corner: [hole.x, hole.y, 0.12], across: [hole.w, 0, 0], up: [0, hole.h, 0], along: [d[0] * long, d[1] * long, d[2] * long], color, strength };
}

/** From a lamp towards a place, `spread` its half angle in radians. */
export function lampBeam(from: V3, to: V3, spread: number, color: string, strength: number): Beam {
  const way = add(to, from, -1), long = Math.hypot(...way), d = unit(way), r = Math.tan(spread) * long;
  const side = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), top = cross(side, d);
  return { corner: add(add(from, side, -r), top, -r), across: [side[0] * 2 * r, side[1] * 2 * r, side[2] * 2 * r], up: [top[0] * 2 * r, top[1] * 2 * r, top[2] * 2 * r], along: way, round: true, color, strength };
}

/** The numbers that place a beam's box, column by column: a point 0 to 1 along each side becomes a point in the room. */
export const beamMatrix = (b: Beam): number[] => [...b.across, 0, ...b.up, 0, ...b.along, 0, ...b.corner, 1];

const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** How bright the air is at a point of the box, exactly as `BEAM_GLSL` has it. */
export function beamAt([u, v, w]: V3, round: boolean): number {
  if (Math.min(u, v, w) < 0 || Math.max(u, v, w) > 1) return 0;
  const ends = 1 - smooth(0.55, 1, w);
  if (round) {
    const r = Math.hypot(u * 2 - 1, v * 2 - 1) / Math.max(w, 0.02);
    return (1 - smooth(0.35, 1, r)) * ends * (1 - 0.7 * w);
  }
  return smooth(0, 0.12, u) * smooth(1, 0.88, u) * smooth(0, 0.12, v) * smooth(1, 0.88, v) * ends * smooth(0, 0.04, w);
}
export const BEAM_GLSL = /* glsl */ `
  float beamAt(vec3 p, bool cone){
    if (min(p.x, min(p.y, p.z)) < 0.0 || max(p.x, max(p.y, p.z)) > 1.0) return 0.0;
    float ends = 1.0 - smoothstep(0.55, 1.0, p.z);
    if (cone) { float r = length(p.xy * 2.0 - 1.0) / max(p.z, 0.02); return (1.0 - smoothstep(0.35, 1.0, r)) * ends * (1.0 - 0.7 * p.z); }
    vec2 e = smoothstep(vec2(0.0), vec2(0.12), p.xy) * (1.0 - smoothstep(vec2(0.88), vec2(1.0), p.xy)); return e.x * e.y * ends * smoothstep(0.0, 0.04, p.z);
  }`;
/** Steps along one look through a beam. */
export const BEAM_STEPS = 20;

/** How much lit air is looked through from `eye` along `way`, in metres, stopping at `far`. */
export function beamThickness(b: Beam, eye: V3, way: V3, far = Infinity): number {
  const n = cross(b.across, b.up), det = n[0] * b.along[0] + n[1] * b.along[1] + n[2] * b.along[2];
  const rows = [cross(b.up, b.along), cross(b.along, b.across), n].map(r => [r[0] / det, r[1] / det, r[2] / det] as V3);
  const into = (p: V3) => rows.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]) as unknown as V3;
  const d = unit(way), o = into(add(eye, b.corner, -1)), s = into(d);
  let [near, end] = [0, far];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(s[k]!) < 1e-9) { if (o[k]! < 0 || o[k]! > 1) return 0; continue; }
    const [a, c] = [-o[k]! / s[k]!, (1 - o[k]!) / s[k]!];
    near = Math.max(near, Math.min(a, c)); end = Math.min(end, Math.max(a, c));
  }
  if (!(end > near)) return 0;
  let sum = 0;
  for (let i = 0; i < BEAM_STEPS; i++) { const t = near + ((i + 0.5) / BEAM_STEPS) * (end - near); sum += beamAt(add(o, s, t), b.round === true); }
  return (sum / BEAM_STEPS) * (end - near);
}

/** How strongly sunbeams show indoors under each light: none when the sky is grey or the light is flat. */
export const SUNBEAM: Record<string, number> = { day: 0.2, golden: 0.36, sunset: 0.36, night: 0.14, noir: 0.3, dramatic: 0.2, candlelit: 0.1, overcast: 0, storm: 0, clinical: 0 };

/** How strong the rays of a sun are: full when it is low, or when mist catches a higher one. */
export const lowSun = (towards: V3, mist = false): number => { const up = towards[1] / (Math.hypot(...towards) || 1); return Math.max(1 - smooth(0.28, 0.6, up), mist ? 0.7 : 0); };
/** What is left of the rays with the sun at this place in the picture (0 to 1 each way inside it), `ahead` false behind the eye. */
export const sunInView = (x: number, y: number, ahead: boolean): number => (ahead ? 1 - smooth(0, 0.3, Math.max(0, -x, x - 1, -y, y - 1)) : 0);
