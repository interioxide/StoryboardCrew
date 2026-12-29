/** Where labels, arrows and dimensions attach: pure functions of the sheet and the pose, in engine millimetres. */
import { engineLayout } from "./geometry.ts";
import { enginePose, type EngineDims } from "./kinematics.ts";
import type { EnginePart } from "./parts.ts";

export type Point = [number, number, number];

export const FORCE_PARTS = ["piston", "connecting-rod", "intake-valve", "exhaust-valve"] as const;
export const TORQUE_PARTS = ["crankshaft", "camshaft"] as const;
/** Sheet values that have two points (or an angle) on the machine to measure between. */
export const DIMENSION_VALUES = [
  "bore", "stroke", "rodLength", "intakeValveDiameter", "exhaustValveDiameter", "ivoBtdc", "ivcAbdc", "evoBbdc", "evcAtdc", "sparkBtdc",
] as const;

/** A point on the named part, following it as it moves. */
export function partAnchor(d: EngineDims, deg: number, part: EnginePart): Point {
  const l = engineLayout(d);
  const p = enginePose(d, deg);
  const r = d.stroke / 2;
  const onValve = (side: -1 | 1, up: number, lift: number): Point =>
    [side * (l.seatX + (up - lift) * Math.sin(l.lean)), l.seatY + (up - lift) * Math.cos(l.lean), 4];
  const at: Record<EnginePart, Point> = {
    "cylinder-block": [-48, 96, 0],
    crankcase: [-56, -20, 0],
    "head-cover": [-44, l.headTopY + 30, 0],
    "cylinder-head": [-36, l.deckY + 32, 0],
    "intake-port": [-34, l.deckY + 20, 0],
    "exhaust-port": [34, l.deckY + 20, 0],
    crankshaft: [-Math.sin((p.deg * Math.PI) / 180) * 24, -Math.cos((p.deg * Math.PI) / 180) * 24, 17],
    "connecting-rod": [p.crankPin[0] / 2, (p.crankPin[1] + p.pistonPinY) / 2, 7],
    piston: [-d.bore / 4, p.pistonPinY + 8, d.bore / 2],
    "piston-pin": [0, p.pistonPinY, d.bore / 2 - 3],
    "piston-rings": [-d.bore / 2, p.pistonPinY + 14, 0],
    camshaft: [0, l.camY, 8],
    "intake-rocker": [-l.pivotX, l.rockerY + 3, 8],
    "exhaust-rocker": [l.pivotX, l.rockerY + 3, 8],
    // The chain runs behind the cylinder, so point at where it goes over the camshaft sprocket, which shows between the rockers.
    "timing-drive": [-6, l.camY + l.camSprocketR, l.chainZ],
    "intake-valve": onValve(-1, 18, p.intakeLift),
    "exhaust-valve": onValve(1, 18, p.exhaustLift),
    "valve-springs": onValve(-1, (l.springSeat + l.springTop) / 2, 0),
    "spark-plug": [0, l.deckY + 25, 41],
  };
  return at[part];
}

export type ForceArrow = { from: Point; to: Point };

/**
 * A straight arrow showing which way the force on a part acts at this pose, or null when there is none to show:
 * gas pushes the piston and rod down on the power stroke, and the crank pushes them up while compressing; a rocker pushes only an open valve.
 */
export function forceArrow(d: EngineDims, deg: number, part: (typeof FORCE_PARTS)[number]): ForceArrow | null {
  const p = enginePose(d, deg);
  const l = engineLayout(d);
  const pushed = p.stroke === "power" || p.stroke === "compression";
  if (part === "piston") {
    if (!pushed) return null;
    const y = p.pistonPinY + 18;
    if (p.stroke === "compression") return { from: [0, y - 40, d.bore / 2 + 2], to: [0, y - 6, d.bore / 2 + 2] };
    // Gas pressure pushes the crown toward the crank.
    return { from: [0, y + 34, 16], to: [0, y, 16] };
  }
  if (part === "connecting-rod") {
    if (!pushed) return null;
    const from: Point = [0, p.pistonPinY, 16];
    const to: Point = [p.crankPin[0], p.crankPin[1], 16];
    return p.stroke === "compression" ? { from: to, to: from } : { from, to };
  }
  // The rocker pushes the valve open along its own axis.
  const side = part === "intake-valve" ? -1 : 1;
  const lift = part === "intake-valve" ? p.intakeLift : p.exhaustLift;
  if (lift <= 0) return null;
  const tip = l.stemLength - lift;
  const at = (up: number): Point => [side * (l.seatX + up * Math.sin(l.lean)), l.seatY + up * Math.cos(l.lean), 10];
  return { from: at(tip + 28), to: at(tip) };
}

/** A curved arrow around a shaft, drawn the way it turns (clockwise seen from the front). */
export function torqueArrow(d: EngineDims, part: (typeof TORQUE_PARTS)[number]): Point[] {
  const l = engineLayout(d);
  const [cy, r, z] = part === "crankshaft" ? [0, 44, 18] : [l.camY, 24, 14];
  return Array.from({ length: 25 }, (_, i): Point => {
    const a = (200 - (i / 24) * 260) * (Math.PI / 180);
    return [r * Math.cos(a), cy + r * Math.sin(a), z];
  });
}

export type Dimension = { kind: "linear" | "diameter" | "angle"; points: Point[] };

/** The geometry a sheet value measures. Its length (or swept angle) is the value itself. */
export function dimensionOf(d: EngineDims, id: (typeof DIMENSION_VALUES)[number]): Dimension {
  const l = engineLayout(d);
  const r = d.stroke / 2;
  if (id === "bore") return { kind: "diameter", points: [[-d.bore / 2, 70, 1], [d.bore / 2, 70, 1]] };
  if (id === "stroke") return { kind: "linear", points: [[-64, d.rodLength - r, 0], [-64, d.rodLength + r, 0]] };
  if (id === "rodLength") return { kind: "linear", points: [[-34, r, 18], [-34, r + d.rodLength, 18]] };
  if (id === "intakeValveDiameter" || id === "exhaustValveDiameter") {
    const side = id === "intakeValveDiameter" ? -1 : 1;
    const half = d[id] / 2;
    return { kind: "diameter", points: [[side * l.seatX - half, l.deckY - 8, 4], [side * l.seatX + half, l.deckY - 8, 4]] };
  }
  // Crank angles, measured from top (0°) or bottom (180°) dead centre, swept clockwise.
  const base = id === "ivcAbdc" || id === "evoBbdc" ? 180 : 0;
  const before = id === "ivoBtdc" || id === "evoBbdc" || id === "sparkBtdc";
  const from = before ? base - d[id] : base;
  return {
    kind: "angle",
    points: Array.from({ length: 13 }, (_, i): Point => {
      const a = ((from + (d[id] * i) / 12) * Math.PI) / 180;
      return [42 * Math.sin(a), 42 * Math.cos(a), 19];
    }),
  };
}
