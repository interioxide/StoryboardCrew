/**
 * Pure footwear alignment, pivot, and ankle-angle math shared across all character profiles.
 * Browser-safe and Node-safe (no React/Three imports).
 */

/**
 * Every non-back footwear silhouette in `makeFootwearShape` has its ankle center at local `x = -0.042`.
 * Shifting the mesh by `+FOOTWEAR_ANKLE_OFFSET_X` inside `Footwear2D` puts the ankle joint at local `(0, 0)`,
 * so the shoe pivots cleanly around the exact ankle joint in every view (front, 3/4, side) and leg angle.
 */
export const FOOTWEAR_ANKLE_OFFSET_X = 0.042;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Horizontal facing flip for a foot:
 * - Side / 3/4 views (`footDir === -1 | 1`): both feet point in `footDir`.
 * - Front view (`footDir === 0`): symmetric natural stance — left foot points left (`-1`), right foot points right (`+1`).
 */
export function resolveFootwearFlipX(footDir: -1 | 0 | 1, legSide: "L" | "R"): -1 | 1 {
  if (footDir === -1) return -1;
  if (footDir === 1) return 1;
  return legSide === "L" ? -1 : 1;
}

/**
 * Ankle rotation (radians around Z) so footwear stays aligned with the shin:
 * - Airborne (`jumpPhase > 0`): smoothly aligns with the diagonal shin angle so boots/shoes never stick out stiffly.
 * - Grounded (`jumpPhase === 0`): keeps `baseRotZ` (flat sole or stride heel-toe pitch), adding only a subtle
 *   clamped relief when the shin angles steeply past `0.42 rad` so tall boot shafts don't kink off the leg.
 */
/** Footwear styles drawn with a tall shaft that must articulate with the shin at the ankle. */
const SHAFT_STYLES = new Set(["boots", "combat-boots", "greaves"]);

export function hasBootShaft(style: string | undefined): boolean {
  return style !== undefined && SHAFT_STYLES.has(style);
}

/** Max bend (radians) between the planted foot and the shin-aligned boot shaft. */
export const MAX_ANKLE_BEND = 0.95;

/**
 * Articulated ankle joint: rotation of a boot shaft, in the footwear group's local frame (after the group's own
 * `rotation.z = shoeRotZ` and `scale.x = flipX`), so the shaft runs along the shin while the foot stays planted.
 * The shaft shape is built pointing up (+Y) from the ankle at (0, 0); the shin's ankle→knee direction is
 * `(0, 1)` rotated by `shinAngle` (rig convention: CCW positive), so locally it is `flipX × (shinAngle − shoeRotZ)`.
 * Clamped to `±MAX_ANKLE_BEND` so extreme poses never fold the boot in half.
 */
export function footwearShaftRotZ(shinAngle: number, shoeRotZ = 0, flipX: -1 | 1 = 1): number {
  return clamp(flipX * (shinAngle - shoeRotZ), -MAX_ANKLE_BEND, MAX_ANKLE_BEND);
}

export function resolveFootwearRotZ(shinAngle: number, baseRotZ: number, jumpPhase = 0): number {
  const air = clamp(jumpPhase, 0, 1);
  let grounded = baseRotZ;
  const steepExcess = Math.abs(shinAngle) - 0.42;
  if (steepExcess > 0 && Math.abs(baseRotZ) < 0.01) {
    grounded = clamp(Math.sign(shinAngle) * steepExcess * 0.28, -0.22, 0.22);
  }
  if (air <= 0) return grounded;
  const airborneTarget = clamp(shinAngle * 0.52, -0.55, 0.55);
  return grounded + (airborneTarget - grounded) * air;
}
