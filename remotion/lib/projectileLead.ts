import type { CrowdSpec, ProjectileSpec } from "../../src/script/scriptJson.js";
import { pointToPointEase } from "./actor3d.ts";

/** A mover that a volley can be aimed at: where it starts and how far it has travelled at a scene pct. */
type Mover = { x: number; z: number; radius: number; displacementAt: (pct: number) => [number, number] };

type LeadCharacter = {
  x?: number;
  z?: number;
  position?: "left" | "center" | "right";
  moveTo?: [number, number];
  flowsOut?: boolean;
  choreography?: ReadonlyArray<{ atPct: number; x: number; z: number }>;
};

/** How far from a character's start a volley's `to` may be and still count as aimed at them. */
export const LEAD_CHARACTER_RADIUS = 2.6;

function startX(c: LeadCharacter): number {
  if (c.x !== undefined) return c.x;
  return c.position === "left" ? -2.2 : c.position === "right" ? 2.2 : 0;
}

function choreographyAt(way: ReadonlyArray<{ atPct: number; x: number; z: number }>, pct: number): [number, number] {
  const pts = [...way].sort((a, b) => a.atPct - b.atPct);
  if (pct <= pts[0]!.atPct) return [pts[0]!.x, pts[0]!.z];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    if (pct <= b.atPct) {
      const t = (pct - a.atPct) / Math.max(1e-6, b.atPct - a.atPct);
      return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
    }
  }
  const last = pts[pts.length - 1]!;
  return [last.x, last.z];
}

function moversOf(crowd: readonly CrowdSpec[], characters: readonly LeadCharacter[]): Mover[] {
  const out: Mover[] = [];
  for (const cr of crowd) {
    if (!cr.moveTo) continue;
    const [sx, sz] = cr.pos;
    const [tx, tz] = cr.moveTo;
    if (Math.hypot(tx - sx, tz - sz) < 0.2) continue;
    const spacing = cr.spacing ?? 1;
    const half = (Math.max(cr.rows ?? 1, cr.cols ?? 1) * spacing) / 2;
    out.push({
      x: sx,
      z: sz,
      radius: half + 2,
      // Same easing as evaluateCrowdOrigin
      displacementAt: pct => {
        const u = pointToPointEase(Math.max(0, Math.min(1, pct))).progress;
        return [(tx - sx) * u, (tz - sz) * u];
      },
    });
  }
  for (const c of characters) {
    const sx = startX(c);
    const sz = c.z ?? 0;
    if (c.choreography && c.choreography.length > 1) {
      const way = c.choreography;
      const [x0, z0] = choreographyAt(way, 0);
      out.push({
        x: x0,
        z: z0,
        radius: LEAD_CHARACTER_RADIUS,
        displacementAt: pct => {
          const [x, z] = choreographyAt(way, pct);
          return [x - x0, z - z0];
        },
      });
    } else if (c.moveTo && !c.flowsOut) {
      const [tx, tz] = c.moveTo;
      if (Math.hypot(tx - sx, tz - sz) < 0.2) continue;
      out.push({
        x: sx,
        z: sz,
        radius: LEAD_CHARACTER_RADIUS,
        // Same easing as the actor's point-to-point `moveTo` travel
        displacementAt: pct => {
          const u = pointToPointEase(Math.max(0, Math.min(1, pct)), 0.22, 0.22).progress;
          return [(tx - sx) * u, (tz - sz) * u];
        },
      });
    }
  }
  return out;
}

/** Scene pct at which the middle of a volley lands (matches evaluateProjectile's launch stagger). */
export function volleyImpactPct(spec: ProjectileSpec): number {
  const count = Math.max(1, spec.count ?? 1);
  const durationPct = Math.max(0.05, spec.durationPct ?? (spec.kind === "bullet" ? 0.14 : 0.35));
  const stagger = count > 1 ? Math.min(0.18, durationPct * 0.6) : 0;
  return Math.min(1, (spec.atPct ?? 0.15) + durationPct + stagger * 0.5);
}

/**
 * Makes volleys aimed at a moving target land on it. When a projectile's `to` is on a crowd
 * block or character that travels during the scene (`moveTo` or choreography), its `to` shifts by
 * how far those targets have moved by impact time (averaged over every mover it was aimed at).
 * Projectiles with `leadTarget: false`, or aimed at nobody who moves, are returned unchanged.
 */
export function leadProjectileTargets(
  projectiles: readonly ProjectileSpec[] | undefined,
  crowd: readonly CrowdSpec[] | undefined,
  characters: readonly LeadCharacter[],
): ProjectileSpec[] | undefined {
  if (!projectiles || projectiles.length === 0) return projectiles ? [...projectiles] : undefined;
  const movers = moversOf(crowd ?? [], characters);
  if (movers.length === 0) return [...projectiles];
  return projectiles.map(p => {
    if (p.leadTarget === false) return p;
    const aimed = movers.filter(m => Math.hypot(p.to[0] - m.x, p.to[2] - m.z) <= m.radius);
    if (aimed.length === 0) return p;
    const pct = volleyImpactPct(p);
    let dx = 0;
    let dz = 0;
    for (const m of aimed) {
      const [mx, mz] = m.displacementAt(pct);
      dx += mx;
      dz += mz;
    }
    dx /= aimed.length;
    dz /= aimed.length;
    if (Math.hypot(dx, dz) < 0.05) return p;
    const clamp = (v: number) => Math.max(-60, Math.min(60, v));
    return { ...p, to: [clamp(p.to[0] + dx), p.to[1], clamp(p.to[2] + dz)] as [number, number, number] };
  });
}
