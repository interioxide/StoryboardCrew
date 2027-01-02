import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { ballRadius, coneHeight, styleFor, styleMismatch } from "../../remotion/lib/model/volcano.js";
import { layerProfile } from "../../remotion/lib/model/volcanoParts.js";
import { resolveSheet } from "../../src/script/machineSheet.js";
import { expandModelFile, modelValues, modelWarnings } from "../../src/script/modelChecks.js";
import { readReadyMade } from "../../src/script/modelLibrary.js";

const built = (name: string) => {
  const sheet = resolveSheet(readReadyMade(name).example);
  const model = expandModelFile({ version: 1, models: { m: { use: name } } }).file!.models.m!;
  const assembly = assemble(model, modelValues(sheet));
  expect(assembly.errors).toEqual([]);
  const part = (id: string) => assembly.instances.find(i => i.part === id)!;
  return { model, sheet, values: modelValues(sheet), assembly, part };
};

describe("volcanoes", () => {
  it("draws a shield far wider and flatter than a stratovolcano", () => {
    const [shield, strato] = ["shield-volcano", "stratovolcano"].map(n => built(n).values);
    expect(shield!.radius! / shield!.height!).toBeGreaterThan(3 * (strato!.radius! / strato!.height!));
  });

  it("meets the plain at its radius and dips in the crater", () => {
    for (const form of ["shield", "strato", "cinder", "caldera"] as const) {
      expect(coneHeight(form, 100, 100, 10, 30)).toBe(0);
      expect(coneHeight(form, 10, 100, 10, 30)).toBeCloseTo(30);
      expect(coneHeight(form, 0, 100, 10, 30)).toBeLessThan(30);
    }
  });

  it("alternates ash and lava, each layer resting on the one before", () => {
    const strato = built("stratovolcano");
    const layers = strato.assembly.instances.filter(i => i.part.startsWith("layer"));
    layers.forEach((l, i) => expect(l.context.options.rock).toBe(i % 2 ? "basalt" : "ash"));
    for (let i = 1; i < layers.length; i++) expect(layers[i]!.context.values.under).toBe(layers[i - 1]!.context.values.top);
    const profile = layerProfile(layers[1]!.context);
    expect(Math.min(...profile.map(p => p[0]))).toBeCloseTo(strato.values.conduit!);
  });

  it("keeps the chamber underground, the pipe reaching from it to the crater", () => {
    const strato = built("stratovolcano");
    expect(strato.part("chamber").position).toEqual(strato.part("ground").position);
    expect(strato.part("conduit").context.values.from).toBe(-strato.values.depth!);
  });

  it("lets the magma choose the eruption, and names a mismatch", () => {
    expect(styleFor(0.49, 0.005)).toBe("flow");
    expect(styleFor(0.61, 0.04)).toBe("explode");
    expect(styleMismatch("explode", 0.49, 0.005)).toMatch(/explosive eruption for runny or gas-poor magma with 49% silica/);
    expect(styleMismatch("explode", 0.49, 0.005, "https://example.org/water")).toBeNull();
    expect(styleMismatch("flow", 0.49, 0.005)).toBeNull();
  });

  it("warns when a script's eruption does not follow from the magma", () => {
    const shield = built("shield-volcano");
    const scene = (erupt: object) => [{ id: "s1", narration: "It erupts.", scene3d: { model: { name: "m", states: [], motion: {}, erupt } } }] as never;
    const read = { file: { version: 1, models: { m: shield.model } } } as never;
    expect(modelWarnings(scene({ style: "explode", hazards: [] }), read, 2.5, shield.values).join()).toMatch(/explosive eruption for runny/);
    expect(modelWarnings(scene({ hazards: [] }), read, 2.5, shield.values)).toEqual([]);
  });

  it("compares eruptions by volume", () => {
    expect((ballRadius(10) / ballRadius(1)) ** 3).toBeCloseTo(10);
    const two = built("eruption-compare");
    const gap = two.values.rightX! - two.values.leftX!;
    expect(gap).toBeGreaterThan((ballRadius(two.values.small!) + ballRadius(two.values.big!)) * 1000);
  });
});
