/**
 * Every pose of a single-cylinder four-stroke engine as a pure function of crank angle. Nothing accumulates between
 * frames, so any frame can render alone. 0° is top dead centre at the start of the power stroke:
 * power 0–180, exhaust 180–360, intake 360–540, compression 540–720. Lengths are real millimetres.
 */
export interface EngineDims {
  bore: number;
  stroke: number;
  rodLength: number;
  compressionRatio: number;
  ivoBtdc: number;
  ivcAbdc: number;
  evoBbdc: number;
  evcAtdc: number;
  sparkBtdc: number;
  valveLift: number;
  intakeValveDiameter: number;
  exhaustValveDiameter: number;
}

export type Valve = "intake" | "exhaust";
export type StrokeName = "power" | "exhaust" | "intake" | "compression";

/** Degrees of crank rotation the spark stays visible. */
const SPARK_DEG = 15;

const wrap = (deg: number, period = 720) => ((deg % period) + period) % period;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Opening angle and duration of a valve, in crank degrees of the 720° cycle. */
export function valveWindow(d: EngineDims, valve: Valve): { open: number; duration: number } {
  return valve === "intake"
    ? { open: 360 - d.ivoBtdc, duration: d.ivoBtdc + 180 + d.ivcAbdc }
    : { open: 180 - d.evoBbdc, duration: d.evoBbdc + 180 + d.evcAtdc };
}

/** Valve lift in mm: eases from the seat to full lift and back, with no step at either end. */
export function valveLift(d: EngineDims, valve: Valve, deg: number): number {
  const { open, duration } = valveWindow(d, valve);
  const since = wrap(deg - open);
  return since >= duration ? 0 : d.valveLift * Math.sin((Math.PI * since) / duration) ** 2;
}

/**
 * Radius of a cam lobe at `phiDeg` in the cam's own frame, for a rocker pad at `followerDeg`. The camshaft turns at
 * half crank speed, so this is the lift curve wrapped round a base circle; `armRatio` (cam arm / valve arm) is how
 * far the pad moves for each millimetre of valve lift, so cam, rocker and valve always touch.
 */
export function camLobeRadius(d: EngineDims, valve: Valve, phiDeg: number, baseRadius: number, followerDeg: number, armRatio: number): number {
  return baseRadius + valveLift(d, valve, 2 * (followerDeg - phiDeg)) * armRatio;
}

/** How far a rocker arm has tipped about its fixed shaft to push its valve open by the current lift. */
export function rockerAngleRad(d: EngineDims, valve: Valve, deg: number, valveArm: number): number {
  return Math.asin(valveLift(d, valve, deg) / valveArm);
}

/** A valve spring sits between a fixed seat and the retainer on the stem, so it shortens by exactly the lift. */
export function springLength(d: EngineDims, valve: Valve, deg: number, installedLength: number): number {
  return installedLength - valveLift(d, valve, deg);
}

export function strokeName(deg: number): StrokeName {
  return (["power", "exhaust", "intake", "compression"] as const)[Math.floor(wrap(deg) / 180)]!;
}

export interface EnginePose {
  /** Crank angle in 0..720. */
  deg: number;
  stroke: StrokeName;
  /** Crank pin position (x across the cylinder, y up the bore) from the crank centre. */
  crankPin: [number, number];
  pistonPinY: number;
  /** Lean of the connecting rod from the bore axis. */
  rodAngleRad: number;
  camDeg: number;
  intakeLift: number;
  exhaustLift: number;
  sparking: boolean;
}

export function enginePose(d: EngineDims, angleDeg: number): EnginePose {
  const deg = wrap(angleDeg);
  const r = d.stroke / 2;
  const sin = Math.sin(rad(deg));
  const cos = Math.cos(rad(deg));
  return {
    deg,
    stroke: strokeName(deg),
    crankPin: [r * sin, r * cos],
    pistonPinY: r * cos + Math.sqrt(d.rodLength ** 2 - (r * sin) ** 2),
    rodAngleRad: Math.asin((r / d.rodLength) * sin),
    camDeg: deg / 2,
    intakeLift: valveLift(d, "intake", deg),
    exhaustLift: valveLift(d, "exhaust", deg),
    sparking: wrap(deg - (720 - d.sparkBtdc)) < SPARK_DEG,
  };
}

/**
 * The first angle where an open valve would meet the piston, or null. The chamber is taken as flat with the
 * height the compression ratio needs, and closed valves flush with its roof.
 */
export function valvePistonContact(d: EngineDims): { valve: Valve; deg: number } | null {
  const chamber = d.stroke / (d.compressionRatio - 1);
  const top = d.rodLength + d.stroke / 2;
  for (let deg = 0; deg < 720; deg++) {
    const gap = chamber + (top - enginePose(d, deg).pistonPinY);
    for (const valve of ["intake", "exhaust"] as const) {
      if (valveLift(d, valve, deg) >= gap) return { valve, deg };
    }
  }
  return null;
}
