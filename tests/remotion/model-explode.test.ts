import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { explodeOffsetOf, explodeSteps } from "../../remotion/lib/model/explode.js";
import { instanceBounds, type Bounds } from "../../remotion/lib/model/view.js";
import { ModelSchema } from "../../src/script/modelFile.js";

const values = { side: 40, wide: 120, thin: 10, rod: 12, long: 100, step: 40 };
const model = ModelSchema.parse({
  parts: [
    { id: "base", kind: "block", size: { length: "wide", height: "thin", width: "wide" }, fixed: true },
    { id: "lower", kind: "block", size: { length: "side", height: "side", width: "side" } },
    { id: "upper", kind: "block", size: { length: "side", height: "thin", width: "side" } },
    { id: "pin", kind: "shaft", size: { diameter: "rod", length: "long" } },
  ],
  connect: [
    { kind: "fixed", from: "base.top", to: "lower.base" },
    { kind: "fixed", from: "lower.top", to: "upper.base" },
    { kind: "fixed", from: "upper.right", to: "pin.start" },
  ],
});

const assembly = assemble(model, values);
const steps = explodeSteps(assembly);
const at = (amount: number, only?: string[]) => assembly.instances.map(i => {
  const b = instanceBounds(i);
  const o = explodeOffsetOf(steps, i.id, amount, only);
  return { id: i.id, min: b.min.map((v, k) => v + o[k]!), max: b.max.map((v, k) => v + o[k]!) };
});
const overlaps = (a: { min: number[]; max: number[] }, b: { min: number[]; max: number[] }) =>
  [0, 1, 2].every(k => a.min[k]! < b.max[k]! - 0.01 && b.min[k]! < a.max[k]! - 0.01);
const pairs = <T>(list: T[]) => list.flatMap((a, i) => list.slice(i + 1).map(b => [a, b] as const));

describe("exploded view of any model", () => {
  it("never makes parts cross on the way out", () => {
    expect(assembly.errors).toEqual([]);
    for (let n = 0; n <= 40; n++) {
      const crossing = pairs(at(n / 40)).filter(([a, b]) => overlaps(a, b)).map(([a, b]) => `${a.id}/${b.id}`);
      expect(crossing, `at ${n / 40}`).toEqual([]);
    }
  });

  it("separates every part and returns each exactly", () => {
    for (const [a, b] of pairs(at(1))) expect(overlaps(a, b)).toBe(false);
    expect(at(0)).toEqual(assembly.instances.map(i => ({ id: i.id, ...(instanceBounds(i) as Bounds) })));
    expect(at(1).find(p => p.id === "base")!.min).toEqual(at(0)[0]!.min);
  });

  it("takes the outer part off first", () => {
    const early = at(0.3);
    const rest = at(0);
    expect(early[3]!.min).not.toEqual(rest[3]!.min);
    expect(early[1]!.min).toEqual(rest[1]!.min);
  });

  it("brings along whatever a named part holds", () => {
    const moved = at(1, ["upper"]);
    const rest = at(0);
    expect(moved.filter((p, k) => p.min.join() !== rest[k]!.min.join()).map(p => p.id)).toEqual(["upper", "pin"]);
  });
});
