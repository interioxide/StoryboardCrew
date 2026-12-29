/** Relative heat of each part, the legend's colours, and the colour difference used to check them. Illustrative: no temperatures. */
import { strokeName } from "./kinematics.ts";
import type { EnginePart } from "./parts.ts";

/** 0 = coolest, 1 = hottest. */
export const PART_HEAT: Record<EnginePart, number> = {
  "exhaust-valve": 0.85, "spark-plug": 0.75, "exhaust-port": 0.75, "cylinder-head": 0.65, piston: 0.65,
  "piston-rings": 0.55, "cylinder-block": 0.45, "piston-pin": 0.4, "intake-valve": 0.35, "connecting-rod": 0.3,
  crankcase: 0.25, "head-cover": 0.35, camshaft: 0.25, "exhaust-rocker": 0.3, "intake-rocker": 0.25, "valve-springs": 0.3, crankshaft: 0.2,
  "timing-drive": 0.2, "intake-port": 0.1,
};

/** Heat of the gas in the cylinder through the cycle. */
export function gasHeat(deg: number): number {
  const into = (((deg % 180) + 180) % 180) / 180;
  return { power: 1 - 0.35 * into, exhaust: 0.65 - 0.1 * into, intake: 0.05, compression: 0.1 + 0.4 * into }[strokeName(deg)];
}

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** The colour at `level` on the legend's ramp; the legend draws the same straight blends between stops. */
export function heatColor(stops: readonly string[], level: number): string {
  const u = Math.min(1, Math.max(0, level)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(u));
  const [a, b] = [channels(stops[i]!), channels(stops[i + 1]!)];
  return `#${a.map((v, k) => Math.round(v + (b[k]! - v) * (u - i)).toString(16).padStart(2, "0")).join("")}`;
}

export function toLab(hex: string): [number, number, number] {
  const [r, g, b] = channels(hex).map(v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** CIEDE2000 colour difference between two Lab colours. */
export function deltaE2000([l1, a1, b1]: [number, number, number], [l2, a2, b2]: [number, number, number]): number {
  const rad = Math.PI / 180;
  const cBar = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));
  const [p1, p2] = [a1 * (1 + g), a2 * (1 + g)];
  const [c1, c2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)];
  const hue = (b: number, a: number) => (a === 0 && b === 0 ? 0 : ((Math.atan2(b, a) / rad) + 360) % 360);
  const [h1, h2] = [hue(b1, p1), hue(b2, p2)];
  let dh = c1 * c2 === 0 ? 0 : h2 - h1;
  if (dh > 180) dh -= 360;
  else if (dh < -180) dh += 360;
  const dL = l2 - l1;
  const dC = c2 - c1;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((dh / 2) * rad);
  const lm = (l1 + l2) / 2;
  const cm = (c1 + c2) / 2;
  let hm = h1 + h2;
  if (c1 * c2 !== 0) hm = Math.abs(h1 - h2) <= 180 ? hm / 2 : hm < 360 ? (hm + 360) / 2 : (hm - 360) / 2;
  const t = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad)
    + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const sl = 1 + (0.015 * (lm - 50) ** 2) / Math.sqrt(20 + (lm - 50) ** 2);
  const sc = 1 + 0.045 * cm;
  const sh = 1 + 0.015 * cm * t;
  const rt = -2 * Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7)) * Math.sin(60 * rad * Math.exp(-(((hm - 275) / 25) ** 2)));
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh));
}
