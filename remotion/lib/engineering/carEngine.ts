/**
 * A multi-cylinder engine: where each cylinder sits, where its crank pin points and when it fires. Every cylinder runs
 * the single cylinder's cycle, offset by the firing order. Pure.
 * Engine frame: y up, x across, z along the crankshaft with cylinder 1 at the +z end.
 */
import { chamberGas } from "./flow.ts";
import { enginePose, type EngineDims } from "./kinematics.ts";

export type CarEngine = {
  layout: "inline" | "v";
  cylinders: number;
  /** Angle between the two banks of a V, degrees. */
  bankAngle?: number | undefined;
  firingOrder: number[];
  valves: 2 | 4;
  fuel: "petrol" | "diesel";
};

export type Cylinder = {
  n: number;
  /** Lean from upright, degrees, positive toward +x. */
  bank: number;
  /** Where its crank pin points on the shaft, degrees. */
  pin: number;
  /** Which crank throw along the shaft, 0 at the front. */
  row: number;
  /** Crank degrees after the engine's zero at which its power stroke starts. */
  offset: number;
};

/** Crank pin angles along the shaft that real engines use. */
const INLINE_PINS: Record<number, number[]> = {
  2: [0, 0], 3: [0, 240, 120], 4: [0, 180, 180, 0], 5: [0, 216, 144, 72, 288], 6: [0, 240, 120, 120, 240, 0],
};
/** A V8's cross-plane throws, one shared by each pair. */
const V8_THROWS = [0, 90, 270, 180];
/** Where each cylinder of a V6 comes to the top: its split pins let a pair fire 120° apart at any bank angle. */
const V6_TOPS = [0, 120, 240, 0, 120, 240];
const V_CYLINDERS = [6, 8];

export const LAYOUTS = "inline with 2 to 6 cylinders, or a V with 6 or 8";

const wrap = (deg: number, period: number) => ((deg % period) + period) % period;

export function layoutError(e: CarEngine): string | null {
  const known = e.layout === "inline" ? Boolean(INLINE_PINS[e.cylinders]) : V_CYLINDERS.includes(e.cylinders);
  if (!known) return `${e.layout} engines with ${e.cylinders} cylinders are not supported; use ${LAYOUTS}`;
  if (e.layout === "v" && !e.bankAngle) return "a V engine needs its bank angle";
  return null;
}

/** Bank and pin of every cylinder; odd numbers are the left bank of a V. */
function placing(e: CarEngine): { bank: number; pin: number; row: number }[] {
  return Array.from({ length: e.cylinders }, (_, i) => {
    if (e.layout === "inline") return { bank: 0, pin: INLINE_PINS[e.cylinders]![i]!, row: i };
    const row = Math.floor(i / 2);
    const side = i % 2 ? 1 : -1;
    const half = (e.bankAngle ?? 90) / 2;
    const bank = e.cylinders === 8 ? -side * half : side * half;
    // A V8's two rods share a pin, so one bank's angle turns the other's timing.
    const pin = e.cylinders === 8 ? wrap(V8_THROWS[row]! + 90 - (e.bankAngle ?? 90), 360) : wrap(bank - V6_TOPS[i]!, 360);
    return { bank, pin, row };
  });
}

/** Why the firing order cannot happen on this crank, naming the first cylinder that conflicts; null when it can. */
export function firingError(e: CarEngine): string | null {
  const layout = layoutError(e);
  if (layout) return layout;
  const want = Array.from({ length: e.cylinders }, (_, i) => i + 1);
  if ([...e.firingOrder].sort((a, b) => a - b).join() !== want.join()) return `the firing order must name each of the ${e.cylinders} cylinders once`;
  const place = placing(e);
  // A cylinder is at top dead centre when its pin lines up with its bore.
  const top = (n: number) => wrap(place[n - 1]!.bank - place[n - 1]!.pin, 360);
  const first = top(e.firingOrder[0]!);
  const step = 720 / e.cylinders;
  const bad = e.firingOrder.find((n, k) => Math.abs(wrap(top(n) - first - k * step + 180, 360) - 180) > 0.01);
  return bad === undefined ? null : `cylinder ${bad} cannot fire there: its piston is not at the top on that crank`;
}

export function cylinders(e: CarEngine): Cylinder[] {
  const step = 720 / e.cylinders;
  return placing(e).map((p, i) => ({ n: i + 1, ...p, offset: e.firingOrder.indexOf(i + 1) * step }));
}

/** A cylinder's own crank angle, in the single cylinder's terms: 0 is the start of its power stroke. */
export const cylinderAngle = (c: Cylinder, deg: number) => wrap(deg - c.offset, 720);

/** Crank degrees diesel fuel sprays for. */
export const INJECTION_DEG = 30;

/**
 * What happens above a piston at its own crank angle. A petrol engine sparks a fuel mixture; a diesel takes in and
 * squeezes air alone, then sprays fuel into it from `sparkBtdc` (its injection angle) before the top.
 */
export function combustion(d: EngineDims, e: CarEngine, a: number) {
  const { kind } = chamberGas(d, a);
  const diesel = e.fuel === "diesel";
  return {
    gas: diesel && kind === "fresh" ? ("air" as const) : kind,
    sparking: !diesel && enginePose(d, a).sparking,
    spraying: diesel && wrap(a - (720 - d.sparkBtdc), 720) < INJECTION_DEG,
  };
}

export function engineSize(d: EngineDims, e: CarEngine) {
  const rows = e.layout === "inline" ? e.cylinders : e.cylinders / 2;
  const pitch = Math.max(d.bore * 1.3, 90);
  const length = rows * pitch;
  return { rows, pitch, length, half: d.bore / 2 + 18, rowZ: (row: number) => ((rows - 1) / 2 - row) * pitch };
}
