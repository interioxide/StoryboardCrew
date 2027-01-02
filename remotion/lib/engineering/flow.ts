/** Gas moving through the ports and trapped in the cylinder, from the crank angle alone (engine millimetres). */
import { engineLayout } from "./geometry.ts";
import { enginePose, valveLift, type EngineDims, type Valve } from "./kinematics.ts";

export type FlowMarker = { pos: [number, number, number]; dir: [number, number]; size: number };

/** Markers at full lift. */
const MARKERS = 6;
/** Crank degrees for a marker to travel the whole path. */
const PATH_DEG = 120;

/** The centre line of a port, listed in the direction the gas goes. */
export function flowPath(d: EngineDims, valve: Valve): [number, number][] {
  const { deckY } = engineLayout(d);
  const side = valve === "intake" ? -1 : 1;
  const x = d.bore / 4;
  const path: [number, number][] = ([[47, 20], [30, 18], [18, 11], [x + 6, 3], [x + 2, -5]] as [number, number][])
    .map(([px, py]) => [side * px, deckY + py]);
  return valve === "intake" ? path : path.reverse();
}

function along(path: [number, number][], u: number): { at: [number, number]; dir: [number, number] } {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]));
  let left = u * lengths.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!;
  const [a, b] = [path[i]!, path[i + 1]!];
  const k = left / lengths[i]!;
  return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], dir: [(b[0] - a[0]) / lengths[i]!, (b[1] - a[1]) / lengths[i]!] };
}

/** Gas moves only while its valve is open, and more of it the further the valve lifts. */
export function flowMarkers(d: EngineDims, valve: Valve, deg: number): FlowMarker[] {
  const open = valveLift(d, valve, deg) / d.valveLift;
  if (open <= 0.02) return [];
  const path = flowPath(d, valve);
  const phase = (((deg / PATH_DEG) % 1) + 1) % 1;
  return Array.from({ length: Math.max(1, Math.round(open * MARKERS)) }, (_, i) => {
    const { at, dir } = along(path, (phase + i / MARKERS) % 1);
    return { pos: [at[0], at[1], 6], dir, size: 0.6 + 0.4 * open };
  });
}

/** What fills the cylinder above the piston, and how densely (0..1). */
export function chamberGas(d: EngineDims, deg: number): { from: number; to: number; kind: "fresh" | "burning" | "burnt"; density: number } {
  const pose = enginePose(d, deg);
  const { deckY } = engineLayout(d);
  const top = d.rodLength + d.stroke / 2;
  const travel = (top - pose.pistonPinY) / d.stroke;
  const squeeze = 1 - travel;
  const kind = pose.stroke === "power" ? "burning" : pose.stroke === "exhaust" ? "burnt" : "fresh";
  const density = pose.stroke === "compression" || pose.stroke === "power" ? 0.25 + 0.55 * squeeze : 0.25;
  return { from: deckY - (d.stroke / (d.compressionRatio - 1) + top - pose.pistonPinY), to: deckY, kind, density };
}
