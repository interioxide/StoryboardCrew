import type { ProjectileKind, ProjectileSpec } from "../../src/script/scriptJson.js";

export type ProjectileState = {
  /** Whether the projectile is currently active (in flight or stuck after impact). */
  visible: boolean;
  /** True while airborne (0 <= u < 1). */
  inFlight: boolean;
  /** True once landed (u >= 1). */
  impacted: boolean;
  /** Normalized flight progress u in [0, 1] (clamped). */
  progress: number;
  /** Time elapsed since impact in scene-pct units (for impact burst fade). */
  impactAgePct: number;
  /** Instantaneous world-space position [x, y, z]. */
  pos: [number, number, number];
  /** Instantaneous world-space velocity direction (unit vector). */
  dir: [number, number, number];
  /** Euler [pitch, yaw] aligning a +Z-pointing mesh with `dir`. */
  yaw: number;
  pitch: number;
  /** Trailing positions along the recent flight path for motion ribbons/streaks. */
  trail: Array<[number, number, number]>;
  /** Exact impact world position [x, y, z] (where the tip strikes). */
  impactPos: [number, number, number];
};

/** Default parabolic apex height per projectile kind (world units). */
export function defaultArcHeight(kind: ProjectileKind): number {
  switch (kind) {
    case "arrow": return 2.8;
    case "bolt": return 1.1;
    case "spear": return 2.2;
    case "cannonball": return 1.8;
    case "bullet": return 0.08;
  }
}

/**
 * Distance from a projectile mesh's centre to its tip along the flight direction (matches
 * `ProjectileMesh`: shaft length / 2 + head offset + head length / 2). 0 for round shot.
 */
export function projectileTipOffset(kind: ProjectileKind): number {
  switch (kind) {
    case "arrow": return 0.56;
    case "bolt": return 0.39;
    case "spear": return 0.955;
    default: return 0;
  }
}

/** Ground level that sticking projectiles land on. */
export const PROJECTILE_GROUND_Y = 0;

/** True when this projectile stays in the world after impact (arrows/bolts/spears by default). */
export function projectileSticks(spec: Pick<ProjectileSpec, "kind" | "impactVfx">): boolean {
  return (spec.impactVfx ?? (spec.kind === "arrow" || spec.kind === "bolt" || spec.kind === "spear" ? "stick" : "dust")) === "stick";
}

/** Deterministic pseudo-random in [-1, 1] from seed integers. */
function seededSigned(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Evaluates a single projectile instance `index` (0..count-1) of a `ProjectileSpec`
 * purely from `scenePct` (0..1). Frame-order independent and zero-allocation friendly.
 */
export function evaluateProjectile(
  spec: ProjectileSpec,
  scenePct: number,
  index = 0,
): ProjectileState {
  const count = Math.max(1, spec.count ?? 1);
  const spread = count > 1 ? (spec.spread ?? 1.2) : 0;
  const durationPct = Math.max(0.05, spec.durationPct ?? (spec.kind === "bullet" ? 0.14 : 0.35));
  const baseLaunch = spec.atPct ?? 0.15;
  // Stagger volley launches deterministically over up to 0.18 of the scene
  const stagger = count > 1 ? (index / Math.max(1, count - 1)) * Math.min(0.18, durationPct * 0.6) : 0;
  const launchPct = baseLaunch + stagger;

  // Deterministic lateral/depth spread offsets for volley members (index 0 = exact lead projectile)
  const ox = index === 0 ? 0 : seededSigned(index * 17 + 3) * spread * 0.6;
  const oz = index === 0 ? 0 : seededSigned(index * 29 + 7) * spread * 0.6;
  const tx = index === 0 ? 0 : seededSigned(index * 41 + 11) * spread;
  const tz = index === 0 ? 0 : seededSigned(index * 53 + 19) * spread;

  // Sticking projectiles fly their tip along the arc and, unless told to stop at the aim point,
  // come down on the ground so nothing is left hanging in the air after the target has moved.
  const sticks = projectileSticks(spec);
  const tipOffset = sticks ? projectileTipOffset(spec.kind) : 0;
  const landY = sticks && spec.landOn !== "aim" ? PROJECTILE_GROUND_Y : spec.to[1];
  const from: [number, number, number] = [spec.from[0] + ox, spec.from[1], spec.from[2] + oz];
  const to: [number, number, number] = [spec.to[0] + tx, landY, spec.to[2] + tz];
  const arc = spec.arcHeight ?? defaultArcHeight(spec.kind);

  const rawU = (scenePct - launchPct) / durationPct;
  const pointAt = (u: number): [number, number, number] => {
    const cu = Math.max(0, Math.min(1, u));
    return [
      from[0] + (to[0] - from[0]) * cu,
      from[1] + (to[1] - from[1]) * cu + 4 * arc * cu * (1 - cu),
      from[2] + (to[2] - from[2]) * cu,
    ];
  };

  const tangentAt = (u: number): [number, number, number] => {
    const cu = Math.max(0, Math.min(1, u));
    const vx = to[0] - from[0];
    const vy = (to[1] - from[1]) + 4 * arc * (1 - 2 * cu);
    const vz = to[2] - from[2];
    const len = Math.hypot(vx, vy, vz) || 1;
    return [vx / len, vy / len, vz / len];
  };

  if (rawU < 0) {
    const dir = tangentAt(0);
    return {
      visible: false,
      inFlight: false,
      impacted: false,
      progress: 0,
      impactAgePct: 0,
      pos: from,
      dir,
      yaw: Math.atan2(dir[0], dir[2]),
      pitch: -Math.asin(Math.max(-1, Math.min(1, dir[1]))),
      trail: [],
      impactPos: to,
    };
  }

  const impacted = rawU >= 1;
  const u = Math.min(1, rawU);
  const dir = tangentAt(u);
  // Mesh centre sits behind the tip; once landed the head buries about a third of the way in.
  const bury = impacted ? tipOffset * 0.35 : 0;
  const centreOf = (p: [number, number, number], d: [number, number, number]): [number, number, number] => [
    p[0] - d[0] * (tipOffset - bury),
    p[1] - d[1] * (tipOffset - bury),
    p[2] - d[2] * (tipOffset - bury),
  ];
  const pos = tipOffset > 0 ? centreOf(pointAt(u), dir) : pointAt(u);
  const yaw = Math.atan2(dir[0], dir[2]);
  const pitch = -Math.asin(Math.max(-1, Math.min(1, dir[1])));
  const impactAgePct = impacted ? Math.max(0, scenePct - (launchPct + durationPct)) : 0;

  // Stick arrows/bolts/spears in ground after impact; bullets/cannonballs vanish after impact burst
  const visible = !impacted || sticks || impactAgePct < 0.14;

  const trail: Array<[number, number, number]> = [];
  if (!impacted) {
    const steps = spec.kind === "bullet" ? 4 : 6;
    const span = spec.kind === "bullet" ? 0.22 : 0.14;
    for (let k = 0; k <= steps; k++) {
      const tu = Math.max(0, u - (k / steps) * span);
      trail.push(tipOffset > 0 ? centreOf(pointAt(tu), tangentAt(tu)) : pointAt(tu));
    }
  }

  return {
    visible,
    inFlight: !impacted,
    impacted,
    progress: u,
    impactAgePct,
    pos,
    dir,
    yaw,
    pitch,
    trail,
    impactPos: to,
  };
}
