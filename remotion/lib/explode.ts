import type { SetPiecePartSpec } from "../../src/script/scriptJson.js";

/** 0..1..0 envelope of an exploded view: 0.5 s apart (ease-out), hold `holdS`, 0.5 s back together (ease-in-out). */
export function explodeAmount(tSec: number, startS: number, holdS: number): number {
  const t = tSec - startS;
  const fly = 0.5;
  if (t <= 0) return 0;
  if (t < fly) return 1 - Math.pow(1 - t / fly, 3);
  if (t < fly + holdS) return 1;
  const back = (t - fly - holdS) / fly;
  if (back >= 1) return 0;
  return 1 - (back < 0.5 ? 4 * back ** 3 : 1 - Math.pow(-2 * back + 2, 3) / 2);
}

/**
 * Per-part offsets of an exploded view. Nothing sinks into the ground: the lowest part stays put and each
 * part rises by its height above it (the top part by 1.5 × spread); parts also spread sideways from the
 * centre. Parts stacked on one spot fan out in alternating directions so none stays hidden.
 */
export function explodeOffsets(parts: SetPiecePartSpec[], amount: number, spread: number): [number, number, number][] {
  if (amount <= 0 || parts.length === 0) return parts.map(() => [0, 0, 0]);
  const pos = parts.map(pt => pt.pos ?? [0, 0, 0]);
  const ys = pos.map(p => p[1]);
  const minY = Math.min(...ys);
  const rangeY = Math.max(...ys) - minY;
  const cx = pos.reduce((a, p) => a + p[0], 0) / pos.length;
  const cz = pos.reduce((a, p) => a + p[2], 0) / pos.length;
  return pos.map((p, i) => {
    const up = rangeY > 1e-3 ? ((p[1] - minY) / rangeY) * 1.5 * spread : 0;
    let dx = p[0] - cx;
    let dz = p[2] - cz;
    const h = Math.hypot(dx, dz);
    if (h > 1e-3) {
      dx = (dx / h) * spread * 0.6;
      dz = (dz / h) * spread * 0.6;
    } else if (rangeY <= 1e-3) {
      dx = Math.cos(i * 2.4) * spread;
      dz = Math.sin(i * 2.4) * spread;
    } else {
      dx = 0;
      dz = 0;
    }
    return [dx * amount, up * amount, dz * amount];
  });
}
