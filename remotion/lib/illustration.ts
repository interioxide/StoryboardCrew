import { spring } from "remotion";

/** Entrance spring progress (0..1) for 2D cast characters. */
export function characterEntrance(frame: number, enterAt: number, fps: number): number {
  if (frame < enterAt) return 0;
  return spring({ frame: frame - enterAt, fps, config: { damping: 12, stiffness: 150 } });
}
