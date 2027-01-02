/** How far shaking ground is off its place on a frame. Smooth from frame to frame, and the same whenever it is drawn. Pure. */
import type { P3, WorldPlan, WorldState } from "./types.ts";

/** -1 to 1; different speeds that never line up, below ten swings a second. */
const swing = (t: number, seed: number) => 0.55 * Math.sin(t * 31 + seed) + 0.3 * Math.sin(t * 47 + seed * 3.1) + 0.15 * Math.sin(t * 19 + seed * 5.7);

export function shaken(plan: Pick<WorldPlan, "fps" | "style">, s: Pick<WorldState, "shake">, frame: number): { ground: P3; /** As shares of the distance to what it looks at. */ camera: [number, number] } {
  const t = frame / plan.fps, { ground_m: g, camera: c } = plan.style.shake;
  return {
    ground: [g * s.shake * swing(t, 1), g * 0.4 * s.shake * swing(t, 2), g * 0.6 * s.shake * swing(t, 3)],
    camera: [c * s.shake * swing(t, 4), c * s.shake * swing(t, 5)],
  };
}
