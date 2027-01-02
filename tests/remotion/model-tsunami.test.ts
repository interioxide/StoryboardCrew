import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { bed, crestAt, shoaled, waveSpeed, type Coast } from "../../remotion/lib/model/tsunami.js";
import { coastOf } from "../../remotion/lib/model/tsunamiParts.js";
import { loadLicenseLedger, checkAssetsLicensed } from "../../src/assets/licenses.js";
import { GRID_PATH } from "../../src/geo/travelTime.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const coast: Coast = { left: -200e6, right: 200e6, deep: 4e6, shelf: 250e3, slopeAt: 40e6, shelfAt: 100e6, shoreAt: 170e6, land: 200e3 };

describe("tsunami", () => {
  it("runs about 710 km/h over 4,000 m, and a quarter of that over 250 m, twice as high", () => {
    expect(waveSpeed(4000) * 3.6).toBeCloseTo(713, 0);
    expect(waveSpeed(250) / waveSpeed(4000)).toBeCloseTo(0.25);
    expect(shoaled(1, 4000, 250)).toBeCloseTo(2);
  });

  it("sends crests both ways, the one in shallow water falling behind", () => {
    const from = -60e6;
    const [out, back] = [crestAt(coast, from, 1, 600), crestAt(coast, from, -1, 600)];
    expect(back).toBeLessThan(from);
    expect(out).toBeGreaterThan(from);
    const late = crestAt(coast, from, 1, 1800) - crestAt(coast, from, 1, 1200);
    expect(late).toBeLessThan(crestAt(coast, from, 1, 600) - from);
  });

  it("ships a ready-made coast that assembles, with the seabed rising to land", () => {
    const sheet = resolveSheet(readReadyMade("coast-tsunami").example);
    const model = expandModelFile({ version: 1, models: { m: { use: "coast-tsunami" } } }).file!.models.m!;
    const assembly = assemble(model, modelValues(sheet));
    expect(assembly.errors).toEqual([]);
    const c = coastOf(assembly.instances[0]!.context.values);
    expect(bed(c, c.left)).toBe(-c.deep);
    expect(bed(c, c.shoreAt)).toBeCloseTo(0);
    expect(bed(c, c.right)).toBe(c.land);
  });

  it("has its seafloor grid logged with a licence", () => {
    expect(checkAssetsLicensed([GRID_PATH], loadLicenseLedger())).toEqual([]);
  });
});
