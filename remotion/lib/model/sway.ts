/**
 * How a building sways when the ground shakes: each floor is a mass on the spring and damper of the storey under
 * it, stepped in time. A tuned mass damper is one more mass on top, base isolators one more spring underneath, so
 * with and without either the inputs are otherwise identical. Pure; seconds and metres. It explains, it does not
 * assess a real building.
 */
export type SwayInput = {
  storeys: number;
  /** The building's own slowest rhythm, on a fixed base. */
  period: number;
  /** Share of critical damping. */
  damping: number;
  /** Mass of one floor, kilograms. */
  floorMass: number;
  ground: { period: number; movement: number };
  damperMass?: number | undefined;
  isolatorPeriod?: number | undefined;
};

export type Sway = {
  stepS: number;
  ground: number[];
  /** Movement relative to the ground, from the base (0 unless isolated) up to the roof, for each step. */
  floors: number[][];
  /** The damper's movement relative to the ground, when there is one. */
  damper?: number[];
};

/** Rubber bearings soak up more than a frame does. Illustrative. */
const ISOLATOR_DAMPING = 0.15;
/** Shaking builds up over this many of its own cycles, so nothing jumps. */
const RAMP_CYCLES = 1.5;

export const groundAt = ({ period, movement }: SwayInput["ground"], t: number): number => {
  if (t <= 0) return 0;
  const u = Math.min(1, t / (RAMP_CYCLES * period));
  return movement * u * u * (3 - 2 * u) * Math.sin((2 * Math.PI * t) / period);
};

/** Ground acceleration, from the movement by a fine central difference. */
const accel = (g: SwayInput["ground"], t: number) => {
  const h = g.period / 2000;
  return (groundAt(g, t + h) - 2 * groundAt(g, t) + groundAt(g, t - h)) / (h * h);
};

/** Solves a tridiagonal system. */
function thomas(low: number[], mid: number[], high: number[], rhs: number[]): number[] {
  const n = rhs.length;
  const c = new Array<number>(n).fill(0);
  const d = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const w = mid[i]! - (i ? low[i]! * c[i - 1]! : 0);
    c[i] = i < n - 1 ? high[i]! / w : 0;
    d[i] = (rhs[i]! - (i ? low[i]! * d[i - 1]! : 0)) / w;
  }
  for (let i = n - 2; i >= 0; i--) d[i]! -= c[i]! * d[i + 1]!;
  return d;
}

export function sway(input: SwayInput, seconds: number, stepS = 1 / 60): Sway {
  const n = Math.max(1, Math.floor(input.storeys));
  const omega = (2 * Math.PI) / input.period;
  // A chain of equal floors has its slowest frequency at 2·√(k/m)·sin(π / 2(2n+1)).
  const k = input.floorMass * (omega / (2 * Math.sin(Math.PI / (2 * (2 * n + 1))))) ** 2;
  const mass: number[] = [];
  const spring: number[] = [];
  const drag: number[] = [];
  const link = (m: number, stiffness: number, damping: number) => { mass.push(m); spring.push(stiffness); drag.push(damping); };
  const isolated = input.isolatorPeriod !== undefined;
  if (isolated) {
    const total = input.floorMass * (n + 1);
    const soft = total * ((2 * Math.PI) / input.isolatorPeriod!) ** 2;
    link(input.floorMass, soft, 2 * ISOLATOR_DAMPING * Math.sqrt(soft * total));
  }
  for (let i = 0; i < n; i++) link(input.floorMass, k, (2 * input.damping * k) / omega);
  if (input.damperMass) {
    // Tuned by Den Hartog's rule against the slowest sway, which moves about half the building.
    const ratio = input.damperMass / (0.5 * n * input.floorMass);
    const tune = omega / (1 + ratio);
    const zeta = Math.sqrt((3 * ratio) / (8 * (1 + ratio) ** 3));
    link(input.damperMass, input.damperMass * tune * tune, 2 * zeta * input.damperMass * tune);
  }

  const size = mass.length;
  const apply = (s: number[], x: number[]) => x.map((v, i) =>
    s[i]! * (v - (i ? x[i - 1]! : 0)) - (i < size - 1 ? s[i + 1]! * (x[i + 1]! - v) : 0));
  // Newmark's average acceleration: steady however stiff the storeys are.
  const [beta, gamma] = [0.25, 0.5];
  const mid = mass.map((m, i) => m + gamma * stepS * (drag[i]! + (drag[i + 1] ?? 0)) + beta * stepS * stepS * (spring[i]! + (spring[i + 1] ?? 0)));
  const off = drag.map((c, i) => -(gamma * stepS * c + beta * stepS * stepS * spring[i]!));
  const high = [...off.slice(1), 0];

  let u = new Array<number>(size).fill(0);
  let v = [...u];
  let a = [...u];
  const steps = Math.ceil(seconds / stepS) + 1;
  const out: Sway = { stepS, ground: [], floors: [], ...(input.damperMass ? { damper: [] as number[] } : {}) };
  for (let step = 0; step < steps; step++) {
    const t = step * stepS;
    if (step) {
      const up = u.map((x, i) => x + stepS * v[i]! + stepS * stepS * (0.5 - beta) * a[i]!);
      const vp = v.map((x, i) => x + stepS * (1 - gamma) * a[i]!);
      const ag = accel(input.ground, t);
      const c = apply(drag, vp);
      const s = apply(spring, up);
      a = thomas(off, mid, high, mass.map((m, i) => -m * ag - c[i]! - s[i]!));
      u = up.map((x, i) => x + beta * stepS * stepS * a[i]!);
      v = vp.map((x, i) => x + gamma * stepS * a[i]!);
    }
    out.ground.push(groundAt(input.ground, t));
    const floors = u.slice(0, size - (input.damperMass ? 1 : 0));
    out.floors.push(isolated ? floors : [0, ...floors]);
    out.damper?.push(u[size - 1]!);
  }
  return out;
}
