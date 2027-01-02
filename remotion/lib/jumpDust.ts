import type { CharacterSpec, Vfx3dSpec } from "../../src/script/scriptJson.js";

/**
 * Automatically generates deterministic leftover `dust-cloud` VFX puffs at every character's
 * jump takeoff and landing footprints (when transitioning from/to ground on a `hop`/`fall` leg).
 * Browser-safe and Node-safe (no React/Three imports).
 */
export function collectJumpDustVfx(
  characters: readonly Pick<CharacterSpec, "x" | "z" | "choreography">[],
  groundColor?: string,
): Vfx3dSpec[] {
  const out: Vfx3dSpec[] = [];
  const dustColor = groundColor && /^#[0-9a-f]{6}$/i.test(groundColor) ? "#C9B896" : "#C4AE84";
  const dustShadow = "#8E7A58";

  for (const ch of characters) {
    const waypoints = ch.choreography;
    if (!waypoints || waypoints.length < 2) continue;
    const sorted = [...waypoints].sort((a, b) => a.atPct - b.atPct);
    const startX = ch.x ?? sorted[0]!.x;
    const startZ = ch.z ?? sorted[0]!.z;
    const chain = sorted[0]!.atPct > 0
      ? [{ atPct: 0, x: startX, y: 0, z: startZ, mode: "stand" as const }, ...sorted]
      : sorted;

    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i]!;
      const b = chain[i + 1]!;
      const mode = b.mode ?? "walk";
      const ay = a.y ?? 0;
      const by = b.y ?? 0;
      const distXZ = Math.hypot(b.x - a.x, b.z - a.z);

      // Takeoff dust: launching from ground (ay <= 0.12) into a jump (by > 0.25 or wide hop).
      if (mode === "hop" && ay <= 0.12 && (by > 0.25 || distXZ > 1.0)) {
        const span = Math.max(0.01, b.atPct - a.atPct);
        // Trigger right as the character springs off after the 18% takeoff anticipation crouch.
        const takeoffPct = Math.min(0.98, a.atPct + (by > 0.35 ? span * 0.16 : 0));
        out.push({
          kind: "dust-cloud",
          pos: [a.x, 0.08, a.z],
          atPct: Number(takeoffPct.toFixed(4)),
          durationPct: 0.22,
          scale: by > 1.5 ? 1.15 : 0.85,
          spread: by > 1.5 ? 1.9 : 1.35,
          color: dustColor,
          secondaryColor: dustShadow,
        });
      }

      // Landing dust: returning to ground (by <= 0.12) from an airborne leg (ay > 0.35).
      if ((mode === "hop" || mode === "fall") && ay > 0.35 && by <= 0.12) {
        out.push({
          kind: "dust-cloud",
          pos: [b.x, 0.08, b.z],
          atPct: Math.min(0.98, Number(b.atPct.toFixed(4))),
          durationPct: 0.2,
          scale: ay > 1.5 ? 1.1 : 0.85,
          spread: ay > 1.5 ? 1.8 : 1.3,
          color: dustColor,
          secondaryColor: dustShadow,
        });
      }
    }
  }
  return out;
}
