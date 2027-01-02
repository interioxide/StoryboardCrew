import { describe, expect, it } from "vitest";
import { assemble, type Instance } from "../../remotion/lib/model/assemble.js";
import { ModelSchema } from "../../src/script/modelFile.js";
import type { Shape } from "../../remotion/lib/model/registry.js";

type P = [number, number];
const values = { m: 3, w: 20, pa: 20, ha: 25, n11: 11, n16: 16, n20: 20, n21: 21, n23: 23, n34: 34, n36: 36, n40: 40, n72: 72, m4: 4, speed: 100 };
const part = (id: string, kind: string, teeth: string, extra: object = {}) =>
  ({ id, kind, size: { module: "m", width: "w" }, values: { teeth, pressureAngle: "pa", ...(kind === "helical-gear" ? { helixAngle: "ha" } : {}) }, ...extra });

function pair(kind: string, from: object, to: object, options: Record<string, string> = {}, drive = "a") {
  return assemble(ModelSchema.parse({
    parts: [{ ...from, separate: true }, to],
    connect: [{ kind, from: "a.middle", to: "b.middle", options }],
    drives: [{ id: "d", part: drive, action: "turn", value: "speed" }],
  }), values);
}

type Extrude = Extract<Shape, { type: "extrude" }>;
/** An instance's outline (or ring hole) in the plane across its x axis, at slice `z`, after `turned` radians. */
function outline(i: Instance, z: number, turned: number): P[] {
  const s = i.kind.shapes(i.context)[0] as Extrude;
  const angle = s.turn + s.twist * z + turned;
  return (s.hole ?? s.outline).map(([x, y]) => [
    x * Math.cos(angle) - y * Math.sin(angle) + i.position[1],
    x * Math.sin(angle) + y * Math.cos(angle) + i.position[2],
  ]);
}

const toSegment = (p: P, a: P, b: P) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const inside = (p: P, poly: P[]) => poly.reduce((odd, a, k) => {
  const b = poly[(k + 1) % poly.length]!;
  return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + ((p[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd;
}, false);
const gap = (p: P, poly: P[]) => Math.min(...poly.map((a, k) => toSegment(p, a, poly[(k + 1) % poly.length]!)));

/** Worst overlap depth and loosest contact over one full turn of the slower gear. */
function sweep(a: ReturnType<typeof assemble>, z: number) {
  expect(a.errors).toEqual([]);
  const [p, q] = a.instances as [Instance, Instance];
  const [rp, rq] = [a.motion[p.id]!.rpm, a.motion[q.id]!.rpm];
  const ring = [p, q].map(i => i.part === i.id && Boolean((i.kind.shapes(i.context)[0] as Extrude).hole));
  const minutes = 1 / Math.min(Math.abs(rp), Math.abs(rq));
  let deepest = 0;
  let loosest = 0;
  for (let k = 0; k < 240; k++) {
    const t = (k / 240) * minutes;
    const A = outline(p, z, rp * t * 2 * Math.PI);
    const B = outline(q, z, rq * t * 2 * Math.PI);
    let near = Infinity;
    const test = (points: P[], other: P[], otherIsHole: boolean) => {
      for (const v of points) {
        // Only the part of a gear near the other can touch it.
        const d = gap(v, other);
        near = Math.min(near, d);
        // Metal is inside a gear's outline and outside a ring's hole.
        if (inside(v, other) !== otherIsHole) deepest = Math.max(deepest, d);
      }
    };
    if (ring[0]) { test(B, A, true); } else if (ring[1]) { test(A, B, true); } else { test(A, B, false); test(B, A, false); }
    loosest = Math.max(loosest, near);
  }
  return { deepest, loosest };
}

const TOLERANCE = 0.02 * 3;

describe("meshing teeth", () => {
  it.each([
    ["20 and 40", "n20", "n40", {}],
    ["21 and 36, set below", "n21", "n36", { angle: "180" }],
    ["34 and 23, set at a slant", "n34", "n23", { angle: "37" }],
  ])("spur %s never overlap and stay in contact", (_, za, zb, options) => {
    const { deepest, loosest } = sweep(pair("mesh", part("a", "gear", za), part("b", "gear", zb), options), 0);
    expect(deepest).toBeLessThan(TOLERANCE);
    expect(loosest).toBeLessThan(0.15 * 3);
  }, 30_000);

  it("helical teeth mesh on every slice and twist opposite ways", () => {
    const a = pair("mesh", part("a", "helical-gear", "n21"), part("b", "helical-gear", "n36"));
    for (const z of [-10, 0, 10]) expect(sweep(a, z).deepest).toBeLessThan(TOLERANCE);
    const [p, q] = a.instances;
    expect(Math.sign(p!.context.twist!)).toBe(-Math.sign(q!.context.twist!));
  }, 30_000);

  it("a gear runs inside a ring gear without overlapping", () => {
    const a = pair("internal-mesh", part("a", "ring-gear", "n72"), part("b", "gear", "n20"), { angle: "25" });
    const { deepest, loosest } = sweep(a, 0);
    expect(deepest).toBeLessThan(TOLERANCE);
    expect(loosest).toBeLessThan(0.15 * 3);
    expect(a.motion.b!.rpm).toBeCloseTo(100 * 72 / 20);
  }, 30_000);

  it("turns a 40-tooth gear the other way at half the speed", () => {
    const a = pair("mesh", part("a", "gear", "n20"), part("b", "gear", "n40"));
    expect(a.motion.b!.rpm).toBeCloseTo(-50);
    expect(a.instances[1]!.position).toEqual([0, 90, 0]);
  });

  it("places bevel gears so both pitch cones meet, turning at the tooth ratio", () => {
    const a = pair("bevel-mesh", part("a", "bevel-gear", "n11"), part("b", "bevel-gear", "n40", { options: { axis: "y" } }));
    expect(a.errors).toEqual([]);
    const [p, q] = a.instances;
    expect(q!.position).toEqual([60, -16.5, 0]);
    expect(p!.context.apex).toBe(60);
    expect(q!.context.apex).toBe(16.5);
    // Where the cones touch, both rims move the same way at the same speed.
    const contact = [60 - 60, -16.5, 0];
    const velocity = (axis: number[], rpm: number, centre: number[]) => {
      const r = contact.map((v, k) => v - centre[k]!);
      return [axis[1]! * r[2]! - axis[2]! * r[1]!, axis[2]! * r[0]! - axis[0]! * r[2]!, axis[0]! * r[1]! - axis[1]! * r[0]!].map(v => v * rpm);
    };
    const va = velocity([1, 0, 0], a.motion.a!.rpm, p!.position);
    velocity([0, 1, 0], a.motion.b!.rpm, q!.position).forEach((v, k) => expect(v).toBeCloseTo(va[k]!));
    expect(Math.abs(a.motion.b!.rpm)).toBeCloseTo(100 * 11 / 40);
  });

  it("names both gears when their teeth differ in size", () => {
    const big = { ...part("b", "gear", "n40"), size: { module: "m4", width: "w" } };
    expect(pair("mesh", part("a", "gear", "n20"), big).errors[0]).toBe("mesh connection a to b: the two have different tooth sizes");
  });
});
