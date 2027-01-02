import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { planMachine } from "../../src/render/planMachine.js";
import { engineeringErrors, engineeringWarnings, readMachineSheet } from "../../src/script/engineeringChecks.js";
import { Scene3dSchema } from "../../src/script/scriptJson.js";

const DIR = "tests/fixtures/machine-sheet";
const research = readFileSync(`${DIR}/research.md`, "utf8");
const file = () => structuredClone(readMachineSheet(DIR));
const machine = (extra: object = {}) => Scene3dSchema.parse({ machine: { type: "four-stroke-engine", ...extra } }).machine!;
const check = (extra: object = {}, edit: (s: any) => void = () => {}) => {
  const f = file();
  edit(f.sheet);
  return engineeringErrors([{ id: "s2", scene3d: { machine: machine(extra) } }], f, research, 30).join("\n");
};

describe("engineering checks", () => {
  it("passes the sample engine and ignores videos without a machine", () => {
    expect(check({ labels: [{ part: "piston", value: "bore" }, { part: "camshaft", text: "Camshaft" }] })).toBe("");
    expect(engineeringErrors([{ id: "s1", scene3d: {} }], {}, "", 30)).toEqual([]);
  });

  it("names the missing sheet, and reports an unreadable one", () => {
    const scenes = [{ id: "s2", scene3d: { machine: machine() } }];
    expect(engineeringErrors(scenes, {}, "", 30)[0]).toContain("machine-sheet.json");
    expect(engineeringErrors(scenes, { error: "bad JSON" }, "", 30)[0]).toContain("bad JSON");
  });

  it("reports sheet errors", () => {
    expect(check({}, s => delete s.values.stroke)).toContain('missing value "stroke"');
  });

  it.each(["Bore 70 mm", "1,400 rpm", "25° before top", "9:1 squeeze", "109cc"])("rejects the typed measurement %s", text => {
    expect(check({ labels: [{ part: "piston", text }] })).toContain("types a measurement");
  });

  it.each(["Four-stroke", "Stroke 1 of 4", "2 valves"])("allows %s", text => {
    expect(check({ labels: [{ part: "piston", text }] })).toBe("");
  });

  it("rejects a rod that is too short, with both lengths", () => {
    expect(check({}, s => (s.values.rodLength.value = 20))).toMatch(/20 mm.*27\.8 mm/);
  });

  it("names the valve and angle when a valve hits the piston", () => {
    const out = check({}, s => {
      s.values.valveLift.value = 24;
      s.values.ivoBtdc.value = 60;
      s.values.evcAtdc.value = 60;
    });
    expect(out).toMatch(/(intake|exhaust) valve hits the piston at \d+°/);
  });

  it("suggests real part names", () => {
    expect(check({ labels: [{ part: "valve", text: "Valve" }] })).toContain("intake-valve");
    expect(check({ cut: { parts: ["block"] } })).toContain("cylinder-block");
  });

  it("refuses to show unknown, typical and illustrative values", () => {
    const label = (value: string) => check({ labels: [{ part: "piston", value }] });
    expect(label("weight")).toContain('does not have');
    expect(label("rodLength")).toContain("typical");
    expect(label("valveLift")).toContain("illustrative");
  });

  it("gives the highest usable speed", () => {
    expect(check({ motion: { shownRpm: 90 } })).toContain("highest usable speed at 30 fps is 42");
  });
});

describe("section cuts", () => {
  it("fails a plane that misses every named part, with the usable range", () => {
    expect(check({ cut: { parts: ["cylinder-block"], at: 200 } })).toMatch(/misses every part.*use -55 to 55 mm/);
    expect(check({ cut: { parts: ["cylinder-block", "cylinder-head"], at: 0 } })).toBe("");
    expect(check({ cut: { parts: ["piston"], axis: "y", at: 83 } })).toBe("");
  });

  it("warns when a part that stays whole is cut, unless the exception is named", () => {
    const warn = (cut: object) => engineeringWarnings([{ id: "s2", scene3d: { machine: machine({ cut }) } }], { wordsPerSecond: 2.75, readWps: 3.5 }).join();
    expect(warn({ parts: ["crankshaft", "cylinder-block"] })).toContain("leave the crankshaft whole");
    expect(warn({ parts: ["crankshaft"], allowWhole: ["crankshaft"] })).toBe("");
  });
});

describe("machine in the render plan", () => {
  const words = [{ startMs: 0 }, { startMs: 1000 }, { startMs: 2000 }, { startMs: 3000 }];

  it("gives exact scene fractions and the sheet's values", () => {
    const spec = machine({
      motion: { holdAtDeg: 450, holdAtWord: 2 },
      labels: [{ part: "piston", value: "bore", untilWord: 3 }],
    });
    const out = planMachine(spec, file().sheet!, words, 121, 30, false);
    expect(out.motion.holdAtPct).toBe(0.5);
    expect(out.labels[0]!.untilPct).toBe(0.75);
    expect("holdAtWord" in out.motion || "untilWord" in out.labels[0]!).toBe(false);
    expect(out.data!.texts.bore).toBe("Bore: 50 mm");
    expect(out.data!.texts.rodLength).toBeUndefined();
    expect(out.data).toMatchObject({ slowed: 70, typicalTiming: true, dims: { stroke: 55.6, rodLength: 83.4 } });
  });
});

describe("exploded view", () => {
  const explode = { parts: ["piston"], atWord: 4 };

  it("asks for the engine to hold first", () => {
    expect(check({ explode })).toContain("hold first");
    expect(check({ explode, motion: { holdAtWord: 2 } })).toBe("");
    expect(check({ explode, motion: { shownRpm: 0 } })).toBe("");
  });
});

describe("labels, dimensions and arrows", () => {
  const label = (n: number) => ({ part: "piston", text: `Part ${n}` });

  it("limits how many show at once", () => {
    expect(check({ labels: [1, 2, 3, 4, 5].map(label) })).toMatch(/s2: 5 labels.*at most 4.*Part 5/);
    expect(check({ labels: [1, 2, 3, 4].map(label) })).toBe("");
    expect(check({ labels: [1, 2, 3].map(label), dimensions: [{ value: "bore" }, { value: "stroke" }] })).toContain("at once");
  });

  it("warns about a label too brief to read", () => {
    const m = machine({ labels: [{ part: "piston", text: "Connecting rod and pin", atPct: 0, untilPct: 0.05 }] });
    const out = engineeringWarnings([{ id: "s2", narration: "one two three four", scene3d: { machine: m } }], { wordsPerSecond: 2.75, readWps: 3.5 });
    expect(out.join()).toMatch(/needs 1\.1 s to read/);
  });

  it("refuses hidden values and parts an arrow cannot go on", () => {
    expect(check({ dimensions: [{ value: "rodLength" }] })).toContain("typical");
    expect(check({ dimensions: [{ value: "speed" }] })).toContain("nothing to measure");
    expect(check({ arrows: [{ kind: "torque", part: "piston" }] })).toContain("crankshaft, camshaft");
    expect(check({ arrows: [{ kind: "force", part: "piston" }, { kind: "torque", part: "crankshaft" }] })).toBe("");
  });
});

describe("the motorcycle round the engine", () => {
  it("shows only when the script asks for it, never from a scene's id", () => {
    expect(machine().motorcycle).toBeUndefined();
    expect(machine().exhaust).toBe(false);
    expect(check({ motorcycle: "whole", exhaust: true })).toBe("");
    expect(Scene3dSchema.safeParse({ machine: { type: "four-stroke-engine", motorcycle: "boat" } }).success).toBe(false);
    expect(readFileSync("remotion/three/engineering/engineSubject.tsx", "utf8")).not.toContain("sceneId");
  });
  it("is refused round a car engine", () => {
    expect(check({ type: "car-engine", motorcycle: "whole" })).toContain("only goes with a four-stroke-engine");
    expect(check({ type: "car-engine", exhaust: true })).toContain("exhaust only goes with");
  });
});
