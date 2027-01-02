/**
 * Where the dots of a wire's current stand, as shares of its length. Their speed follows the current's size; alternating
 * current swings them both ways, slowed to a beat the eye can follow. They are not electrons. Pure.
 */
export const SHOWN_HZ = 0.8;
/** Dot radii between dots. */
const APART = 6;

export function currentDots(current: [number, number] | undefined, frequency: number, usual: number, long: number, size: number, tSec: number): number[] {
  const amps = current ? Math.hypot(...current) : 0;
  if (!(amps > Math.max(usual * 1e-6, 0.002)) || !(long > 0)) return [];
  // A surge moves faster, but not so fast that the dots seem to stand still.
  // A line at high voltage carries little, and must still be seen to carry it.
  const share = Math.min(2.5, Math.max(0.35, Math.sqrt(amps / usual)));
  const step = Math.min(1, (size * APART) / long);
  const moved = frequency
    ? share * step * 0.45 * Math.sin(2 * Math.PI * SHOWN_HZ * tSec + Math.atan2(current![1], current![0]))
    : (tSec * share * 2.5 * size * APART * Math.sign(current![0] || 1)) / long;
  const first = ((moved % step) + step) % step;
  return Array.from({ length: Math.ceil((1 - first) / step) }, (_, n) => first + n * step).filter(u => u >= 0 && u <= 1);
}
