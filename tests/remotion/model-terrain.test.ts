import { describe, expect, it } from "vitest";
import { handOff } from "../../remotion/lib/model/handOff.js";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { arrival, drifted, energyRatio, faultX, olderOnTop, slipDirection, slipped } from "../../remotion/lib/model/terrain.js";
import { stratumOutline } from "../../remotion/lib/model/terrainParts.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues, terrainErrors } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const built = (name: string) => {
  const sheet = resolveSheet(readReadyMade(name).example);
  const model = expandModelFile({ version: 1, models: { m: { use: name } } }).file!.models.m!;
  const assembly = assemble(model, modelValues(sheet));
  expect(assembly.errors).toEqual([]);
  return { model, sheet, values: modelValues(sheet), assembly };
};
const outline = (b: ReturnType<typeof built>, part: string) => stratumOutline(b.assembly.instances.find(i => i.part === part)!.context);

describe("layered blocks", () => {
  it("stacks folded layers with no gaps or crossings, keeping the surface level", () => {
    const block = built("rock-layers");
    const layers = block.model.terrain!.layers.map(l => outline(block, l.parts[0]!));
    for (let i = 1; i < layers.length; i++) {
      const n = layers[i]!.length / 2;
      // A layer's underside is the top of the one below, point for point.
      const under = layers[i]!.slice(0, n);
      const top = layers[i - 1]!.slice(n).reverse();
      under.forEach((p, k) => expect(p[1]).toBeCloseTo(top[k]![1], 6));
    }
    const surface = layers.at(-1)!.slice(layers.at(-1)!.length / 2).map(p => p[1]);
    expect(Math.max(...surface) - Math.min(...surface)).toBeCloseTo(0, 6);
    // The top layer's own underside never breaks its surface.
    const top = layers.at(-1)!;
    expect(Math.max(...top.slice(0, top.length / 2).map(p => p[1]))).toBeLessThan(surface[0]!);
    expect(terrainErrors(block.model, { ...block.values, foldHeight: block.values.t4! })[0]).toMatch(/fold rises through soil4/);
  });

  it("refuses older rock on younger, and names both", () => {
    const block = built("rock-layers");
    expect(terrainErrors(block.model, block.values)).toEqual([]);
    const [error] = terrainErrors(block.model, { ...block.values, age4: block.values.age0! * 2 });
    expect(error).toMatch(/soil4 is older than sandstone3 below it/);
    expect(olderOnTop([{ name: "a", age: 2 }, { name: "b", age: 1 }])).toBeNull();
  });
});

describe("faults", () => {
  it.each(["fault-normal", "fault-reverse", "fault-strike-slip"])("%s splits every layer on one plane and moves them all by one slip", name => {
    const block = built(name);
    const fault = block.model.terrain!.fault!;
    expect(fault.moving).toHaveLength(block.model.terrain!.layers.length);
    const dip = block.values[fault.dip]!;
    for (const layer of block.model.terrain!.layers) {
      const [left, right] = layer.parts.map(p => outline(block, p));
      const n = left!.length / 2;
      expect(left![n - 1]![0]).toBeCloseTo(right![0]![0], 6);
      expect(left![n - 1]![0]).toBeCloseTo(faultX(block.values[`b${block.model.terrain!.layers.indexOf(layer)}`]!, 0, dip), 3);
    }
    expect(Math.hypot(...slipDirection(fault.kind, dip))).toBeCloseTo(1, 9);
  });

  it("moves the side over the fault down when pulled, up when squeezed, sideways when sliding", () => {
    expect(slipDirection("normal", 60)[1]).toBeLessThan(0);
    expect(slipDirection("reverse", 35)[1]).toBeGreaterThan(0);
    expect(slipDirection("strike-slip", 90)).toEqual([0, 0, 1]);
  });

  it("bends the ground while locked and straightens it by the whole slip at the break", () => {
    expect(slipped(0, 6, 1, 0, 100)).toBe(0);
    expect(slipped(10_000, 6, 1, 0, 100)).toBeCloseTo(6, 6);
    for (const distance of [0, 50, 500]) expect(slipped(distance, 6, 1, 1, 100)).toBeCloseTo(6, 9);
  });
});

describe("plates", () => {
  const at = (kind: "apart" | "collide" | "sink", side: "left" | "right", x: number) => drifted(kind, side, [x, 0, 0], 20, 100, -50);

  it("parts them, closes and thickens them, or leaves the sinking plate's shape", () => {
    expect(at("apart", "left", -30)[0]).toBe(-40);
    expect(at("apart", "right", 30)[0]).toBe(40);
    expect(at("collide", "left", -200)[0]).toBe(-190);
    expect(at("collide", "right", 200)[0]).toBe(190);
    expect(at("collide", "left", -5)[1]).toBeGreaterThan(0);
    // The underside stays put.
    expect(at("collide", "left", -5)[1] - 0).toBeGreaterThan(drifted("collide", "left", [-5, -50, 0], 20, 100, -50)[1] + 50);
    expect(drifted("collide", "left", [-5, -50, 0], 20, 100, -50)[1]).toBe(-50);
    expect(at("sink", "left", -30)).toEqual([-30, 0, 0]);
  });

  it("leaves a trench where the ocean plate goes under", () => {
    const zone = built("subduction-zone");
    const ocean = outline(zone, "oceanPlate");
    const land = outline(zone, "continent");
    const landStart = Math.min(...land.map(p => p[0]));
    const oceanTop = Math.max(...ocean.map(p => p[1]));
    const atLand = Math.max(...ocean.filter(p => Math.abs(p[0] - landStart) < 6_000_000).map(p => p[1]));
    expect(atLand).toBeLessThan(oceanTop - 5_000_000);
  });
});

describe("map to block", () => {
  it("opens from above with north up, as the map was, then settles on its own view", () => {
    expect(handOff(0, 34, 9)).toEqual({ azimuth: 0, elevation: 80 });
    expect(handOff(0.3, 34, 9)).toEqual({ azimuth: 34, elevation: 9 });
    expect(handOff(1, 34, 9)).toEqual({ azimuth: 34, elevation: 9 });
  });
});

describe("earthquake figures", () => {
  it("computes the gap between the two waves at 100 km", () => {
    const quake = built("quake-region");
    expect(quake.sheet.gap!.value).toBeCloseTo(arrival(100_000, 3460) - arrival(100_000, 6000), 1);
    expect(quake.sheet.gap!.value).toBeCloseTo(12.2, 1);
  });

  it("gives about 32 times the energy for one step of magnitude", () => {
    expect(energyRatio(7, 6)).toBeCloseTo(31.6, 1);
  });
});
