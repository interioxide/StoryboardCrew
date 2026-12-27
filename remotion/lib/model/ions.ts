/**
 * Where a cell's lithium ions are. Their number never changes: the charge level says how many rest in the anode, and
 * while current flows a few are on their way across the separator. Drawn places only, as shares of width and height. Pure.
 */
import { LAYERS } from "./batteryParts.ts";

export const IONS = 30;
const MOVING = 6;

export type Ion = { x: number; y: number; where: "anode" | "cathode" | "moving" };

/** A place in an electrode: three columns, filled from the bottom. */
function seat(side: "anode" | "cathode", n: number): Ion {
  const [at, thick] = LAYERS[side];
  return { x: at + ((n % 3) - 1) * thick * 0.3, y: 0.1 + Math.floor(n / 3) * 0.085, where: side };
}

export function ions(level: number, flowing: boolean, charging: boolean, tSec: number): Ion[] {
  const moving = flowing ? MOVING : 0;
  const anode = Math.round((IONS - moving) * Math.min(1, Math.max(0, level)));
  const rest = [
    ...Array.from({ length: anode }, (_, n) => seat("anode", n)),
    ...Array.from({ length: IONS - moving - anode }, (_, n) => seat("cathode", n)),
  ];
  return [...rest, ...Array.from({ length: moving }, (_, n): Ion => {
    const u = (((tSec * 0.45 + n / moving) % 1) + 1) % 1;
    // Out of the anode on discharge, back into it on charge.
    const along = charging ? 1 - u : u;
    return { x: LAYERS.anode[0] + (LAYERS.cathode[0] - LAYERS.anode[0]) * along, y: 0.14 + n * 0.13, where: "moving" };
  })];
}
