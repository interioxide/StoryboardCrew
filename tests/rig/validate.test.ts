import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
import { validatePresets, validateRigSpec, type RigSpec } from "../../src/rig/validate.js";

test("config/rig.json, config/expressions.yaml, and config/poses.yaml pass rig validation", () => {
  expect(validatePresets("config/expressions.yaml", "config/poses.yaml", "config/rig.json")).toEqual([]);
});

test("validateRigSpec catches missing layers, bad hand naming, and missing flip swaps", () => {
  const rig = JSON.parse(readFileSync("config/rig.json", "utf8")) as RigSpec;
  delete rig.hierarchy.secondary_chain;
  rig.swaps.hands_R = rig.swaps.hands_R.filter(h => h !== "hand_R_point");
  rig.swaps.hands_R.push("badHandName");
  const errs = validateRigSpec(rig);
  expect(errs.some(e => e.includes("secondary_chain"))).toBe(true);
  expect(errs.some(e => e.includes("hand_R_point"))).toBe(true);
  expect(errs.some(e => e.includes("badHandName"))).toBe(true);
});
