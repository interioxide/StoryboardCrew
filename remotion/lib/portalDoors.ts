import { ease } from "./motionClip.ts";

export type PortalDoorTiming = {
  openAtPct?: number;
  openDurationPct?: number;
  openAngleDeg?: number;
};

/**
 * Deterministic hinge angle (in radians, >= 0) for animated double portal doors at normalized scene progress `pct` (0..1).
 * Left leaf rotates by `-angle` around its outer-left hinge; right leaf rotates by `+angle` around its outer-right hinge
 * so both leaves swing smoothly outward (or inward) without intersecting.
 */
export function portalDoorAngleRad(pct: number, timing: PortalDoorTiming = {}): number {
  const start = Math.max(0, Math.min(1, timing.openAtPct ?? 0.15));
  const dur = Math.max(0.02, Math.min(1, timing.openDurationPct ?? 0.45));
  const maxRad = ((timing.openAngleDeg ?? 95) * Math.PI) / 180;
  if (pct <= start) return 0;
  const u = Math.min(1, (pct - start) / dur);
  return maxRad * ease("inOutCubic", u);
}
