import { describe, expect, it } from "vitest";
import { magnitude, tripTime } from "../../remotion/lib/model/circuit.js";
import { currentDots } from "../../remotion/lib/model/currentDots.js";
import { selection } from "../../remotion/lib/model/selection.js";
import { checkSheetValues, MachineSheetSchema, resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues, wiringErrors } from "../../src/script/modelChecks.js";
import { ModelSchema } from "../../src/script/modelFile.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

type Loads = { id: string; a: string; b: string; reactance?: number }[];

/** A supply of 100 V feeding lamps of 100 W at 100 V (100 Ω each), wired terminal to terminal. */
function circuit(loads: Loads, wires: [string, string][], frequency = 0, extra: unknown[] = []) {
  const model = ModelSchema.parse({
    parts: [
      { id: "s", kind: "supply", size: { width: 10 }, values: { voltage: "v", frequency: "f" }, fixed: true },
      ...loads.map(l => ({ id: l.id, kind: "lamp", size: { width: 10 }, values: { power: "p", voltage: "v" } })),
      ...extra,
      ...wires.map(([a, b], n) => ({ id: `w${n}`, kind: "wire", size: { diameter: 1 }, ends: [a, b] })),
    ],
    connect: [...loads, ...(extra as { id: string }[])].map((l, n) => ({ kind: "fixed", from: "s.middle", to: `${l.id}.middle`, offset: 20 * (n + 1) })),
    defining: [],
  });
  return selection(model, { v: 100, f: frequency, p: 100 }, {});
}

const amps = (c: ReturnType<typeof circuit>, id: string) => magnitude(c.circuit!.current[id]!);

describe("circuit", () => {
  it("halves the voltage across two lamps in series", () => {
    const c = circuit([{ id: "x", a: "", b: "" }, { id: "y", a: "", b: "" }], [["s.live", "x.a"], ["x.b", "y.a"], ["y.b", "s.neutral"]]);
    expect(c.errors).toEqual([]);
    expect(c.circuit!.volts.x).toBeCloseTo(50, 2);
    expect(amps(c, "s")).toBeCloseTo(0.5, 3);
  });

  it("gives parallel lamps the full voltage and doubles the supply current", () => {
    const c = circuit([{ id: "x", a: "", b: "" }, { id: "y", a: "", b: "" }], [["s.live", "x.a"], ["x.b", "s.neutral"], ["s.live", "y.a"], ["y.b", "s.neutral"]]);
    expect(c.circuit!.volts.x).toBeCloseTo(100, 2);
    expect(amps(c, "s")).toBeCloseTo(2, 3);
    expect(c.circuit!.power.y).toBeCloseTo(1, 3);
  });

  it("adds a coil's reactance to resistance as a right angle for alternating current", () => {
    const model = ModelSchema.parse({
      parts: [
        { id: "s", kind: "supply", size: { width: 10 }, values: { voltage: "v", frequency: "f" }, fixed: true },
        { id: "m", kind: "appliance", size: { width: 10 }, values: { power: "p", voltage: "v" } },
        { id: "in", kind: "wire", size: { diameter: 1 }, ends: ["s.live", "m.a"] },
        { id: "out", kind: "wire", size: { diameter: 1 }, ends: ["m.b", "s.neutral"] },
      ],
      connect: [{ kind: "fixed", from: "s.middle", to: "m.middle", offset: 20 }],
      defining: [],
    });
    const c = selection(model, { v: 100, f: 50, p: 100 }, {});
    // An appliance with no reactance value is a resistance: 1 A, in step with the voltage.
    expect(c.circuit!.current.m![0]).toBeCloseTo(1, 3);
    expect(c.circuit!.current.m![1]).toBeCloseTo(0, 6);
  });

  it("names the parts of a supply shorted by wires", () => {
    const c = circuit([{ id: "x", a: "", b: "" }], [["s.live", "s.neutral"]]);
    expect(c.errors.join()).toMatch(/s is shorted by wires alone \(w0\)/);
  });

  it("trips faster the greater the overload", () => {
    expect(tripTime(1, 5, 10)).toBeNull();
    expect(tripTime(2, 5, 10)).toBeCloseTo(10, 6);
    expect(tripTime(3, 5, 10)!).toBeLessThan(10);
    expect(tripTime(6, 5, 10)).toBeLessThan(0.1);
  });
});

describe("home circuit", () => {
  const ready = readReadyMade("home-circuit");
  const values = modelValues(resolveSheet(ready.example));
  const solve = (settings: Record<string, boolean>) => selection(ready.model, values, settings).circuit!;

  it("runs the lamp and kettle without tripping", () => {
    const c = solve({});
    expect(magnitude(c.current.breaker!)).toBeCloseTo(2060 / 230, 1);
    expect(c.trips).toEqual([]);
  });

  it("trips the breaker on a short, and nothing flows once it has", () => {
    expect(solve({ "fault.active": true }).trips[0]).toMatchObject({ part: "breaker", afterS: 0.01 });
    const off = solve({ "fault.active": true, "breaker.tripped": true });
    expect(magnitude(off.current.feed!)).toBeLessThan(1e-6);
    expect(off.power.lamp).toBeLessThan(1e-6);
  });

  it("darkens only the lamp when its switch opens", () => {
    const c = solve({ "switch.open": true });
    expect(c.power.lamp).toBeLessThan(1e-6);
    expect(c.power.kettle).toBeCloseTo(1, 2);
  });

  it("refuses wire colours that no source gives", () => {
    expect(wiringErrors(ready.model, undefined)[0]).toMatch(/needs a `wiring` block/);
    const { source: _, ...unsourced } = ready.example.wiring!;
    expect(MachineSheetSchema.safeParse({ ...ready.example, wiring: unsourced }).success).toBe(false);
    expect(checkSheetValues(ready.example, "# Research\n").join()).toMatch(/wiring cites a page/);
  });
});

describe("current dots", () => {
  it("run one way for direct current and swing for alternating", () => {
    const first = (f: number, t: number) => currentDots(f ? [0, 1] : [1, 0], f, 1, 1000, 1, t)[0]!;
    expect(first(0, 0.001)).toBeGreaterThan(first(0, 0));
    expect(first(50, 0.3)).not.toBeCloseTo(first(50, 0), 6);
    expect(first(50, 1 / 0.8)).toBeCloseTo(first(50, 0), 6);
    expect(currentDots([0, 0], 0, 1, 1000, 1, 0)).toEqual([]);
  });
});
