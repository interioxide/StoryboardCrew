/** Which level surface a frame mirrors, for the cinematic finish. Pure, so tests can read it. */
export type Vec3 = readonly [number, number, number];
/** A level surface in world metres. `strength` 0 mirrors nothing but still hides what lies under it, as dry ground does. */
export type MirrorPlane = {
  y: number;
  /** Least x, greatest x, least z, greatest z. */
  box: readonly [number, number, number, number];
  strength: number;
  /** Where the surface really is, when it does not fill its box. */
  open?: (x: number, z: number) => boolean;
};
/** The eye and its directions; `tan` is half the picture's width and height one metre ahead. */
export type MirrorEye = { pos: Vec3; right: Vec3; up: Vec3; ahead: Vec3; tan: readonly [number, number] };

const [ACROSS, DOWN] = [18, 32];
/** A surface smaller than this share of the picture is not worth a mirror. */
export const LEAST_SHARE = 0.006;
/** Surfaces this close in height share one mirror. */
export const SAME_LEVEL = 0.03;

/** The level that fills most of the picture, or null when no mirroring surface is in view or the eye is under it. */
export function mirrorFor(planes: readonly MirrorPlane[], eye: MirrorEye): { y: number; share: number } | null {
  const below = planes.filter(p => p.y < eye.pos[1] - 1e-3).sort((a, b) => b.y - a.y);
  if (!below.some(p => p.strength > 0)) return null;
  const seen: { y: number; n: number }[] = [];
  for (let i = 0; i < ACROSS; i++) for (let j = 0; j < DOWN; j++) {
    const u = (((i + 0.5) / ACROSS) * 2 - 1) * eye.tan[0], v = (((j + 0.5) / DOWN) * 2 - 1) * eye.tan[1];
    const d = [0, 1, 2].map(k => eye.ahead[k]! + eye.right[k]! * u + eye.up[k]! * v) as [number, number, number];
    if (d[1] >= -1e-6) continue;
    // Highest first is nearest first, for a look that goes down.
    const hit = below.find(p => {
      const t = (p.y - eye.pos[1]) / d[1], x = eye.pos[0] + d[0] * t, z = eye.pos[2] + d[2] * t;
      return x >= p.box[0] && x <= p.box[1] && z >= p.box[2] && z <= p.box[3] && (!p.open || p.open(x, z));
    });
    if (!hit || hit.strength <= 0) continue;
    const level = seen.find(s => Math.abs(s.y - hit.y) < SAME_LEVEL);
    if (level) level.n++; else seen.push({ y: hit.y, n: 1 });
  }
  const most = seen.reduce<{ y: number; n: number } | null>((a, b) => (!a || b.n > a.n ? b : a), null);
  const share = most ? most.n / (ACROSS * DOWN) : 0;
  return most && share >= LEAST_SHARE ? { y: most.y, share } : null;
}

/** How much of a calm mirror is left on water with waves this high, 0.25 being a scene's roughest. */
export const calm = (amp: number): number => { const k = Math.max(0, Math.min(1, (amp - 0.08) / 0.17)); return 1 - 0.8 * k * k * (3 - 2 * k); };
