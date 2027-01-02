import { describe, expect, it } from "vitest";
import { assemble, movedPoint } from "../../remotion/lib/model/assemble.js";
import { idealTorque } from "../../remotion/lib/model/gears.js";
import { ModelSchema } from "../../src/script/modelFile.js";

const values: Record<string, number> = {
  m: 3, big: 5, w: 20, pa: 20, l: 60, d: 12, n10: 10, n16: 16, n18: 18, n20: 20, n24: 24, n40: 40, n60: 60,
  speed: 100, slow: 80, fast: 120,
};
const gear = (id: string, teeth: string, extra: object = {}, kind = "gear", module = "m") =>
  ({ id, kind, size: { module, width: "w" }, values: { teeth, pressureAngle: "pa" }, ...extra });
const shaft = (id: string, extra: object = {}) => ({ id, kind: "shaft", size: { diameter: "d", length: "l" }, ...extra });
const build = (parts: object[], connect: object[], drives: [string, string][]) => assemble(
  ModelSchema.parse({ parts, connect, drives: drives.map(([part, value], i) => ({ id: `d${i}`, part, action: "turn", value })) }), values,
);

/** Sun 24, three planets of 18 and a ring of 60. */
const planetary = (held: "ring" | "carrier" | "none", drives: [string, string][] = [["sun", "speed"]]) => build(
  [
    gear("sun", "n24", { separate: true }),
    gear("planet", "n18", { repeat: 3 }),
    gear("ring", "n60", held === "ring" ? { fixed: true } : { separate: true }, "ring-gear"),
    shaft("carrier", held === "carrier" ? { fixed: true } : { separate: true }),
  ],
  [
    { kind: "mesh", from: "sun.middle", to: "planet.middle" },
    { kind: "internal-mesh", from: "ring.middle", to: "planet.middle" },
    { kind: "carried", from: "carrier.middle", to: "planet.middle" },
  ],
  drives,
);

/** An open differential: the carrier turns two small gears that mesh with both side gears. */
const differential = (drives: [string, string][]) => build(
  [
    shaft("carrier", { separate: true }),
    gear("left", "n16", { separate: true }, "bevel-gear", "big"),
    gear("right", "n16", {}, "bevel-gear", "big"),
    gear("spider", "n10", { options: { axis: "y" } }, "bevel-gear", "big"),
    gear("spider2", "n10", { options: { axis: "y" } }, "bevel-gear", "big"),
  ],
  [
    { kind: "bevel-mesh", from: "left.middle", to: "spider.middle", options: { apex: "+", side: "+" } },
    { kind: "bevel-mesh", from: "right.middle", to: "spider.middle", options: { apex: "-", side: "+" } },
    { kind: "bevel-mesh", from: "left.middle", to: "spider2.middle", options: { apex: "+", side: "-" } },
    { kind: "bevel-mesh", from: "right.middle", to: "spider2.middle", options: { apex: "-", side: "-" } },
    { kind: "carried", from: "carrier.middle", to: "spider.middle" },
    { kind: "carried", from: "carrier.middle", to: "spider2.middle" },
  ],
  drives,
);

describe("speeds and turning force follow tooth counts", () => {
  it("halves the speed, reverses it and doubles the torque through 20 to 40 teeth", () => {
    const a = build([gear("a", "n20", { separate: true }), gear("b", "n40")], [{ kind: "mesh", from: "a.middle", to: "b.middle" }], [["a", "speed"]]);
    expect(a.motion.b!.rpm).toBeCloseTo(-50);
    expect(idealTorque(a, "a", "b")).toBeCloseTo(2);
  });

  it("turns a planetary carrier by the planetary formula when the ring is held", () => {
    const a = planetary("ring");
    expect(a.errors).toEqual([]);
    expect(a.motion.carrier!.rpm).toBeCloseTo(100 * 24 / (24 + 60));
    expect(a.motion["planet[0]"]!.orbit!.rpm).toBeCloseTo(a.motion.carrier!.rpm);
  });

  it("turns the ring backwards when the carrier is held", () => {
    expect(planetary("carrier").motion.ring!.rpm).toBeCloseTo(-100 * 24 / 60);
  });

  it("keeps a planet touching the sun as it goes round", () => {
    const a = planetary("ring");
    const m = a.motion["planet[1]"]!;
    const centre = a.instances.find(i => i.id === "planet[1]")!.position;
    const moved = movedPoint(centre, m, 0.01, 0);
    expect(Math.hypot(moved[1], moved[2])).toBeCloseTo(3 * (24 + 18) / 2);
    expect(moved).not.toEqual(centre);
  });

  it("says so when nothing decides a planetary's speeds", () => {
    expect(planetary("none").errors[0]).toMatch(/nothing decides how fast .* hold it/);
  });
});

describe("open differential", () => {
  it("leaves the small gears still when both wheels turn equally", () => {
    const a = differential([["carrier", "speed"], ["left", "speed"]]);
    expect(a.errors).toEqual([]);
    expect(a.motion.right!.rpm).toBeCloseTo(100);
    expect(a.motion.spider!.rpm).toBeCloseTo(0);
    expect(a.motion.spider!.orbit!.rpm).toBeCloseTo(100);
  });

  it("gives the outer wheel what the inner one loses on a corner", () => {
    const a = differential([["carrier", "speed"], ["left", "slow"]]);
    expect(a.errors).toEqual([]);
    expect(a.motion.right!.rpm).toBeCloseTo(120);
    expect(Math.abs(a.motion.spider!.rpm)).toBeCloseTo(20 * 16 / 10);
    expect(a.motion.spider2!.rpm).toBeCloseTo(-a.motion.spider!.rpm);
  });

  it("rejects wheel speeds that do not average to the carrier's", () => {
    const a = differential([["carrier", "speed"], ["left", "slow"], ["right", "slow"]]);
    expect(a.errors[0]).toMatch(/two speeds/);
  });
});

describe("clutches and collars", () => {
  const box = (first: boolean, second: boolean) => build(
    [shaft("input", { separate: true }), shaft("main", { separate: true }), gear("a", "n20", { separate: true }), gear("b", "n40", { separate: true })],
    [
      { kind: "clutch", from: "input.end", to: "main.start", options: { engaged: String(first) } },
      { kind: "collar", from: "a.middle", to: "main.middle", options: { engaged: String(second) } },
    ],
    [["input", "speed"], ["a", "slow"]],
  );

  it("carry a speed only while engaged", () => {
    expect(box(false, false).motion.main!.rpm).toBe(0);
    expect(box(true, false).motion.main!.rpm).toBe(100);
    expect(box(false, true).motion.main!.rpm).toBe(80);
  });

  it("name both paths when two engaged ones disagree", () => {
    expect(box(true, true).errors[0]).toMatch(/main is given two speeds: .*clutch.*collar|main is given two speeds: .*collar.*clutch/);
  });
});
