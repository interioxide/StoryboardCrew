import { describe, expect, it } from "vitest";
import { assemble, movedPoint } from "../../remotion/lib/model/assemble.js";
import { collision } from "../../remotion/lib/model/collide.js";
import { connectionKinds, partKind, partKinds, registerConnection, registerModelRule, runModelRules, type PartContext } from "../../remotion/lib/model/registry.js";
import { curveAt, curveBytes, sampleCurve, slowdown } from "../../remotion/lib/model/time.js";
import { ModelSchema } from "../../src/script/modelFile.js";

const model = (m: unknown) => ModelSchema.parse(m);
const values = { d: 20, len: 100, wall: 2, gap: 60, big: 200, speed: 1200, slideBy: 30 };
const context = (size: Record<string, number>, extra: Partial<PartContext> = {}): PartContext =>
  ({ size, values: {}, options: {}, axis: "x", ...extra });

const train = () => ({
  parts: [
    { id: "base", kind: "plate", size: { width: "big", height: "big", thickness: "wall" }, fixed: true },
    { id: "input", kind: "shaft", size: { diameter: "d", length: "len" } },
    { id: "output", kind: "shaft", size: { diameter: "d", length: "len" } },
  ],
  connect: [
    { kind: "bearing", from: "base.face", to: "input.middle", rise: "gap" },
    { kind: "coupled", from: "input.end", to: "output.start" },
  ],
  drives: [{ id: "motor", part: "input", action: "turn", value: "speed" }],
});

describe("basic parts", () => {
  it("offers the six basic kinds and four connections", () => {
    expect(partKinds()).toEqual(expect.arrayContaining(["shaft", "housing", "plate", "block", "pipe", "bolt"]));
    expect(connectionKinds()).toEqual(expect.arrayContaining(["fixed", "bearing", "slider", "coupled"]));
  });

  it("puts connection points on each part's real faces", () => {
    expect(partKind("shaft")!.points(context({ diameter: 20, length: 100 })).end).toEqual([50, 0, 0]);
    expect(partKind("block")!.points(context({ length: 10, height: 20, width: 30 })).top).toEqual([0, 10, 0]);
    expect(partKind("bolt")!.points(context({ diameter: 8, length: 40 }, { axis: "y" })).tip).toEqual([-0, -20, -0]);
  });

  it("stretches a pipe between its ends", () => {
    const [shape] = partKind("pipe")!.shapes(context({ diameter: 10, wall: 1 }, { ends: [[0, 0, 0], [0, 40, 0]] }));
    expect(shape).toMatchObject({ at: [0, 20, 0], axis: [0, 1, 0], radius: 5, inner: 4, half: 20 });
  });
});

describe("placement", () => {
  const at = (m: unknown, v: Record<string, number>, id: string) => assemble(model(m), v).instances.find(i => i.id === id)!.position;

  it("moves attached parts when a size changes and keeps the joint closed", () => {
    expect(at(train(), values, "output")).toEqual([100, 60, 1]);
    const longer = { ...values, len: 140 };
    expect(at(train(), longer, "output")).toEqual([140, 60, 1]);
    for (const v of [values, longer]) {
      const [a, b] = assemble(model(train()), v).instances.slice(1);
      expect(a!.position[0] + v.len / 2).toBe(b!.position[0] - v.len / 2);
    }
  });

  it("spreads copies evenly and names them by number", () => {
    const m = {
      parts: [
        { id: "deck", kind: "block", size: { length: "big", height: "wall", width: "d" }, fixed: true },
        { id: "post", kind: "block", size: { length: "wall", height: "d", width: "wall" }, repeat: 3 },
      ],
      connect: [{ kind: "fixed", from: "deck.top", to: "post.base", offset: "gap" }],
    };
    const { instances, errors } = assemble(model(m), values);
    expect(errors).toEqual([]);
    expect(instances.slice(1).map(i => [i.id, i.position[0]])).toEqual([["post[0]", -60], ["post[1]", 0], ["post[2]", 60]]);
  });

  it("reports unknown kinds, sizes, points and places that disagree", () => {
    expect(assemble(model({ parts: [{ id: "a", kind: "gizmo", fixed: true }] }), values).errors[0]).toContain('no part kind "gizmo"');
    const sized = model({ parts: [{ id: "a", kind: "shaft", size: { diameter: "d" }, fixed: true }] });
    expect(assemble(sized, values).errors).toContain('part a: a shaft needs the size "length"');
    const pointed = train();
    pointed.connect[1]!.from = "input.tip";
    expect(assemble(model(pointed), values).errors[0]).toContain('input has no point "tip"');
    const twice = train();
    twice.connect.push({ kind: "fixed", from: "base.face", to: "output.middle" });
    expect(assemble(model(twice), values).errors[0]).toContain("two connection paths put output in different places");
  });
});

describe("motion", () => {
  // A kit's own rule: the driven side turns backwards at half the speed.
  registerConnection("test-mesh", { summary: "test", places: false, turn: () => -0.5 });

  it("carries a drive through coupled shafts and gives exact ratios", () => {
    const { motion } = assemble(model(train()), values);
    expect(motion.input!.rpm).toBe(1200);
    expect(motion.output!.rpm).toBe(1200);
    expect(motion.base!.rpm).toBe(0);
    const geared = {
      ...train(),
      connect: [
        { kind: "bearing", from: "base.face", to: "input.middle", rise: "gap" },
        { kind: "bearing", from: "base.face", to: "output.middle" },
        { kind: "test-mesh", from: "input.middle", to: "output.middle" },
      ],
    };
    expect(assemble(model(geared), values).motion.output!.rpm).toBe(-600);
  });

  it("gives the same pose whichever order frames are drawn in", () => {
    const { motion } = assemble(model(train()), values);
    const pose = (minutes: number) => movedPoint([0, 70, 1], motion.input!, minutes, 0);
    const forward = [0, 1, 2, 3].map(f => pose(f / 1000));
    const backward = [3, 2, 1, 0].map(f => pose(f / 1000)).reverse();
    expect(backward).toEqual(forward);
  });

  it("slides a part with its guide standing still", () => {
    const m = {
      parts: [
        { id: "rail", kind: "block", size: { length: "big", height: "wall", width: "d" }, fixed: true },
        { id: "car", kind: "block", size: { length: "d", height: "d", width: "d" } },
      ],
      connect: [{ kind: "slider", from: "rail.top", to: "car.base" }],
      drives: [{ id: "push", part: "car", action: "slide", value: "slideBy" }],
    };
    const { motion, errors } = assemble(model(m), values);
    expect(errors).toEqual([]);
    expect(motion.car!.slide).toEqual([30, 0, 0]);
    expect(motion.rail!.slide).toEqual([0, 0, 0]);
  });

  it("names both paths when one shaft is given two speeds", () => {
    const m = { ...train(), drives: [...train().drives, { id: "second", part: "output", action: "turn", value: "gap" }] };
    expect(assemble(model(m), values).errors[0]).toBe("output is given two speeds: 60 rpm by drive second, and 1200 rpm by drive motor → coupled input to output");
  });
});

describe("collisions", () => {
  it("lets a shaft turn inside a housing and finds a post in its way", () => {
    const m = {
      parts: [
        { id: "case", kind: "housing", size: { diameter: "gap", length: "len", wall: "wall" }, fixed: true },
        { id: "rod", kind: "shaft", size: { diameter: "d", length: "big" } },
      ],
      connect: [{ kind: "fixed", from: "case.axis", to: "rod.middle" }],
    };
    expect(collision(assemble(model(m), values))).toBeNull();
    const loose = { ...m, connect: [], parts: [m.parts[0]!, { ...m.parts[1]!, separate: true }] };
    expect(collision(assemble(model(loose), values))).toBeNull();
    const post = { id: "post", kind: "bolt", size: { diameter: "d", length: "big" }, separate: true };
    expect(collision(assemble(model({ ...loose, parts: [...loose.parts, post] }), values))).toMatchObject({ a: "case", b: "post" });
  });
});

describe("time", () => {
  it("slows fast shafts to a readable speed and leaves slow ones alone", () => {
    expect(slowdown([1200, -600])).toBe(60);
    expect(slowdown([5])).toBe(1);
  });

  it("runs whole-model calculations once and refuses oversized results", () => {
    registerModelRule("test-rule", ({ parts, seconds, fps }) => {
      const out: Record<string, ReturnType<typeof sampleCurve>> = {};
      if (parts.length) out.ramp = sampleCurve(t => t, seconds, fps);
      return out;
    });
    const parts = [{ id: "a", kind: "shaft", context: context({}) }];
    expect(curveAt(runModelRules({ parts, seconds: 2, fps: 30 })["test-rule.ramp"]!, 1)).toBeCloseTo(1, 3);
    expect(() => runModelRules({ parts, seconds: 20_000, fps: 30 })).toThrow(/too large/);
  });

  it("stores a time-stepped result once and reads it back at any time", () => {
    const curve = sampleCurve(t => t * t, 2, 30);
    expect(curveAt(curve, 1)).toBeCloseTo(1, 3);
    expect(curveAt(curve, 99)).toBeCloseTo(4, 3);
    expect(curveBytes({ a: curve })).toBeLessThan(2 * 1024 * 1024);
  });
});
