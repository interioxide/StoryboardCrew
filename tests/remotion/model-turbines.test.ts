import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { bladeSense, streamMarkers } from "../../remotion/lib/model/turbines.js";
import { checkSheetValues, resolveSheet } from "../../src/script/machineSheet.js";
import { modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

describe("turbines", () => {
  const jet = readReadyMade("jet-turbofan");
  const assembly = assemble(jet.model, modelValues(resolveSheet(jet.example)));
  const count = (part: string) => assembly.instances.filter(i => i.part === part).length;

  it("draws as many stages as the sheet says", () => {
    expect(assembly.errors).toEqual([]);
    expect([count("booster"), count("hpc"), count("hpt"), count("lpt")]).toEqual([3, 9, 1, 4]);
  });

  it("curves turbines against compressors and fixed rows against turning ones", () => {
    expect(bladeSense({ job: "compressor", row: "rotor" })).toBe(1);
    expect(bladeSense({ job: "compressor", row: "stator" })).toBe(-1);
    expect(bladeSense({ job: "turbine", row: "rotor" })).toBe(-1);
    expect(bladeSense({ job: "turbine", row: "stator" })).toBe(1);
  });

  it("turns the two shafts at their own speeds, each with its own stages", () => {
    const rpm = (id: string) => assembly.motion[id]!.rpm;
    expect([rpm("fan"), rpm("booster[0]"), rpm("lpt[0]")]).toEqual([5175, 5175, 5175]);
    expect([rpm("hpc[0]"), rpm("hpt[0]")]).toEqual([14460, 14460]);
    expect(rpm("hpcStator[0]")).toBe(0);
  });

  it("splits the flow markers by the bypass ratio", () => {
    expect(streamMarkers(10) / streamMarkers(1)).toBe(10);
  });

  it("rejects more power than the wind can give", () => {
    const { example } = readReadyMade("wind-turbine");
    const research = Object.values(example.values).map(v => v.source ?? "").join("\n");
    expect(checkSheetValues(example, research)).toEqual([]);
    const greedy = { ...example, values: { ...example.values, ratedPower: { ...example.values.ratedPower!, value: 4 } } };
    expect(checkSheetValues(greedy, research).join()).toMatch(/4000 kW is more than 59\.3% of the 4929 kW/);
  });
});
