import type { SetPiecePartSpec } from "../../src/script/scriptJson.js";

function parseHexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHexColor(fromHex: string, toHex: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHexRgb(fromHex);
  const [r2, g2, b2] = parseHexRgb(toHex);
  const r = Math.round(r1 + (r2 - r1) * u);
  const g = Math.round(g1 + (g2 - g1) * u);
  const b = Math.round(b1 + (b2 - b1) * u);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const smoothstep01 = (v: number) => {
  const x = Math.max(0, Math.min(1, v));
  return x * x * (3 - 2 * x);
};

/** How far a flipping part has turned, in radians, `raw` (0..1) of the way through: a fast launch and a gentle landing. */
export const flipAngle = (raw: number, turns: number): number => (1 - Math.pow(1 - raw, 2)) * turns * Math.PI * 2;

/** Evaluates story-timed part animation (color/emissive heat shift, sliding delta, tremor vibration). */
export function evaluateSetPiecePartAnimate(
  part: Pick<SetPiecePartSpec, "color" | "emissive" | "animate">,
  pct: number,
  tSec: number,
): {
  color: string;
  colorShifted: boolean;
  emissive?: string;
  emissiveIntensity: number;
  offset: [number, number, number];
  rotation: [number, number, number];
} {
  const an = part.animate;
  let color = part.color;
  let colorShifted = false;
  let emissive = part.emissive;
  let emissiveIntensity = part.emissive ? 0.75 : 0;
  let dx = 0;
  let dy = 0;
  let dz = 0;

  if (an?.colorShift) {
    const start = an.colorShift.atPct ?? 0;
    const dur = an.colorShift.durationPct ?? 0.35;
    const u = smoothstep01((pct - start) / Math.max(0.001, dur));
    if (u > 0) {
      color = lerpHexColor(part.color, an.colorShift.to, u);
      colorShifted = true;
    }
  }
  if (an?.emissiveShift) {
    const start = an.emissiveShift.atPct ?? 0;
    const dur = an.emissiveShift.durationPct ?? 0.35;
    const u = smoothstep01((pct - start) / Math.max(0.001, dur));
    if (u > 0) {
      const baseEm = part.emissive ?? "#000000";
      emissive = lerpHexColor(baseEm, an.emissiveShift.to, u);
      const targetInt = an.emissiveShift.intensity ?? 0.95;
      const baseInt = part.emissive ? 0.75 : 0;
      emissiveIntensity = baseInt + (targetInt - baseInt) * u;
    }
  }
  if (an?.move) {
    const start = an.move.atPct ?? 0;
    const dur = an.move.durationPct ?? 0.3;
    const u = smoothstep01((pct - start) / Math.max(0.001, dur));
    dx += an.move.delta[0] * u;
    dy += an.move.delta[1] * u;
    dz += an.move.delta[2] * u;
  }
  if (an?.vibrate && pct >= (an.vibrate.atPct ?? 0)) {
    const freq = an.vibrate.freq ?? 28;
    const amp = an.vibrate.amp;
    dx += Math.sin(tSec * freq) * amp;
    dy += Math.cos(tSec * freq * 1.31) * amp * 0.5;
    dz += Math.sin(tSec * freq * 0.87 + 1.1) * amp * 0.4;
  }

  const rot: [number, number, number] = [0, 0, 0];
  if (an?.flip) {
    const start = an.flip.atPct ?? 0;
    const dur = an.flip.durationPct ?? 0.18;
    const raw = Math.max(0, Math.min(1, (pct - start) / Math.max(0.001, dur)));
    if (raw > 0) {
      // The hop is a parabola so it lands back where it started.
      const angle = flipAngle(raw, an.flip.turns ?? 1);
      rot[an.flip.axis === "y" ? 1 : an.flip.axis === "z" ? 2 : 0] = angle;
      dy += 4 * (an.flip.hop ?? 0.6) * raw * (1 - raw);
    }
  }

  return { color, colorShifted, emissive, emissiveIntensity, offset: [dx, dy, dz], rotation: rot };
}
