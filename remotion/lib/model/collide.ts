/** Do solid parts pass through each other anywhere in the motion shown? Uses each part's simple shapes. */
import { movedPoint, type Assembly, type Instance, type Motion } from "./assemble.ts";
import { add, length, scale, sub, type Shape, type Vec } from "./registry.ts";

/** Faces that only touch are not a collision (millimetres). */
const TOL = 0.01;
const SAMPLES = 36;

type Solid = { shape: Shape; at: Vec; axes: Vec[] };

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function placed(i: Instance, m: Motion, minutes: number, travel: number): Solid[] {
  return i.kind.shapes(i.context).map(shape => {
    const local = add(i.position, shape.at);
    const at = movedPoint(local, m, minutes, travel);
    const turned = (axis: Vec): Vec => sub(movedPoint(add(local, axis), m, minutes, travel), at);
    const axes = shape.type !== "box" ? [turned(shape.axis)] : [turned([1, 0, 0]), turned([0, 1, 0]), turned([0, 0, 1])];
    return { shape, at, axes };
  });
}

/** Half sizes of the upright box around a solid. */
function extent({ shape, axes }: Solid): Vec {
  return [0, 1, 2].map(k => shape.type === "box"
    ? shape.half.reduce((sum, h, a) => sum + Math.abs(axes[a]![k]!) * h, 0)
    : shape.half * Math.abs(axes[0]![k]!) + shape.radius * Math.sqrt(Math.max(0, 1 - axes[0]![k]! ** 2))) as Vec;
}

/** True when `b` sits wholly in the hollow of tube `a`. */
function inside(a: Solid, b: Solid): boolean {
  if (a.shape.type === "box" || a.shape.inner === undefined) return false;
  const axis = a.axes[0]!;
  const radial = (p: Vec) => {
    const d = sub(p, a.at);
    return length(sub(d, scale(axis, dot(d, axis))));
  };
  if (b.shape.type !== "box" && Math.abs(dot(axis, b.axes[0]!)) > 0.999) return radial(b.at) + b.shape.radius <= a.shape.inner + TOL;
  const e = extent(b);
  const corners = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => add(b.at, [x * e[0], y * e[1], z * e[2]]))));
  const { inner } = a.shape;
  return corners.every(c => radial(c) <= inner + TOL);
}

const disc = ({ shape }: Solid) => shape.type !== "box" && shape.half < shape.radius;

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Whether any point of a grid through `a` lies inside `b`. */
function reaches(a: Solid, b: Solid): boolean {
  if (a.shape.type === "box") return false;
  const { half, radius } = a.shape;
  const axis = a.axes[0]!;
  const seed = cross(axis, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const u = scale(seed, 1 / length(seed));
  const v = cross(axis, u);
  return [-1, -0.5, 0, 0.5, 1].some(h => [0, 0.5, 1].some(r => Array.from({ length: 24 }, (_, n) => {
    const angle = (n / 24) * 2 * Math.PI;
    // Pulled in by the tolerance, so faces that only touch do not count.
    const p = add(add(a.at, scale(axis, h * (half - TOL))), add(scale(u, Math.cos(angle) * r * (radius - TOL)), scale(v, Math.sin(angle) * r * (radius - TOL))));
    return distanceTo(b, p) === 0;
  }).some(Boolean)));
}

/** Points along a rod's centre line. */
const STATIONS = 64;

/** Whether a rod comes within its radius of another solid, measured from its centre line. */
function rodHits(rod: Solid, other: Solid): boolean {
  if (rod.shape.type === "box") return false;
  const { half, radius } = rod.shape;
  return Array.from({ length: STATIONS + 1 }, (_, n) => add(rod.at, scale(rod.axes[0]!, half * ((2 * n) / STATIONS - 1))))
    .some(p => distanceTo(other, p) < radius - TOL);
}

/** How far a point is from a solid; 0 inside it. */
function distanceTo({ shape, at, axes }: Solid, p: Vec): number {
  const d = sub(p, at);
  if (shape.type === "box") return Math.hypot(...axes.map((axis, k) => Math.max(0, Math.abs(dot(d, axis)) - shape.half[k]!)));
  const along = dot(d, axes[0]!);
  const radial = length(sub(d, scale(axes[0]!, along)));
  return Math.hypot(Math.max(0, Math.abs(along) - shape.half), Math.max(0, radial - shape.radius));
}

function overlap(a: Solid, b: Solid): boolean {
  if (inside(a, b) || inside(b, a)) return false;
  const d = sub(b.at, a.at);
  if (a.shape.type !== "box" && b.shape.type !== "box" && Math.abs(dot(a.axes[0]!, b.axes[0]!)) > 0.999) {
    const along = dot(d, a.axes[0]!);
    if (Math.abs(along) >= a.shape.half + b.shape.half - TOL) return false;
    return length(sub(d, scale(a.axes[0]!, along))) < a.shape.radius + b.shape.radius - TOL;
  }
  // A disc is not a rod: rounding its flat ends would reach far past its faces, so its own points are tried.
  if (disc(a) || disc(b)) return reaches(a, b) || reaches(b, a);
  // A slanted rod's upright box is mostly empty space, so rods are measured from their centre lines.
  if (a.shape.type !== "box") return rodHits(a, b);
  if (b.shape.type !== "box") return rodHits(b, a);
  const [x, y] = [extent(a), extent(b)];
  return [0, 1, 2].every(k => Math.abs(d[k]!) < x[k]! + y[k]! - TOL);
}

export type Collision = { a: string; b: string; /** 0 = the start of the motion, 1 = after the slowest part's full turn. */ at: number };

export function collision(assembly: Assembly): Collision | null {
  const { motion, touching } = assembly;
  const instances = assembly.instances.filter(i => !i.kind.ghost && !i.kind.air);
  const nests = new Set(instances.filter(i => i.kind.nests).map(i => i.id));
  const joined = new Set(touching.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
  const speeds = Object.values(motion).flatMap(m => [Math.abs(m.rpm), Math.abs(m.orbit?.rpm ?? 0)]).filter(Boolean);
  const slides = Object.values(motion).some(m => length(m.slide));
  const period = speeds.length ? 1 / Math.min(...speeds) : 0;
  const steps = speeds.length || slides ? SAMPLES : 0;
  for (let k = 0; k <= steps; k++) {
    const u = steps ? k / steps : 0;
    const solids = instances.map(i => ({ id: i.id, list: placed(i, motion[i.id]!, u * period, u) }));
    for (let a = 0; a < solids.length; a++) {
      for (let b = a + 1; b < solids.length; b++) {
        if (nests.has(solids[a]!.id) && nests.has(solids[b]!.id)) continue;
        if (joined.has(`${solids[a]!.id}|${solids[b]!.id}`)) continue;
        if (solids[a]!.list.some(x => solids[b]!.list.some(y => overlap(x, y)))) return { a: solids[a]!.id, b: solids[b]!.id, at: u };
      }
    }
  }
  return null;
}
