import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assemble } from "../../remotion/lib/model/assemble.js";
import { collision } from "../../remotion/lib/model/collide.js";
import { solveFrame, type Member, type Support } from "../../remotion/lib/model/frame.js";
import { structureAt } from "../../remotion/lib/model/structure.js";
import { horizontalTension } from "../../remotion/lib/model/suspension.js";
import { buildErrors, expandModelFile, modelErrors, modelValues, readModelFile } from "../../src/script/modelChecks.js";
import { MachineSheetSchema, resolveSheet } from "../../src/script/machineSheet.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const member = (id: string, from: [number, number], to: [number, number], pinned = false): Member =>
  ({ id, from, to, pinned, ea: 1e9, ei: 1e7 });
const load = (dir: string) => {
  const sheet = MachineSheetSchema.parse(JSON.parse(readFileSync(`${dir}/machine-sheet.json`, "utf8")));
  const read = readModelFile(dir);
  const script = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  const scenes = script.scenes.map((s: { scene3d: { model: unknown } }) => ({ ...s, scene3d: { model: ModelViewSchema.parse(s.scene3d.model) } }));
  return { sheet, read, scenes, research: readFileSync(`${dir}/research.md`, "utf8") };
};
const built = (dir: string, name: string) => {
  const { sheet, read } = load(dir);
  return assemble(read.file!.models[name]!, modelValues(resolveSheet(sheet)));
};

describe("frames and trusses", () => {
  const ends: Support[] = [{ at: [0, 0], kind: "pin" }, { at: [10, 0], kind: "roller" }];

  it("shares a mid-span load equally between the supports", () => {
    const out = solveFrame([member("beam", [0, 0], [10, 0])], ends, [{ member: "beam", along: 0.5, force: 1000 }]);
    expect(out.reactions[0]![1]).toBeCloseTo(500, 6);
    expect(out.reactions[1]![1]).toBeCloseTo(500, 6);
    // PL³/48EI
    expect(Math.min(...out.shape.beam!.map(p => p.move[1]))).toBeCloseTo(-(1000 * 10 ** 3) / (48 * 1e7), 9);
  });

  it("matches a triangular truss worked by hand", () => {
    const out = solveFrame(
      [member("left", [0, 0], [2, 1.5], true), member("right", [2, 1.5], [4, 0], true), member("tie", [0, 0], [4, 0], true)],
      [{ at: [0, 0], kind: "pin" }, { at: [4, 0], kind: "roller" }],
      [{ member: "left", along: 1, force: 1200 }],
    );
    // Each support carries 600; the rafters push with 600 / 0.6, and the tie is pulled with 1000 × 0.8.
    expect(out.axial.left).toBeCloseTo(-1000, 4);
    expect(out.axial.right).toBeCloseTo(-1000, 4);
    expect(out.axial.tie).toBeCloseTo(800, 4);
  });

  it("calls a frame unstable when it can move", () => {
    const square = [
      member("base", [0, 0], [2, 0], true), member("left", [0, 0], [0, 2], true),
      member("top", [0, 2], [2, 2], true), member("right", [2, 0], [2, 2], true),
    ];
    const supports: Support[] = [{ at: [0, 0], kind: "pin" }, { at: [2, 0], kind: "roller" }];
    expect(solveFrame(square, supports).unstable).toBe(true);
    expect(solveFrame([...square, member("brace", [0, 0], [2, 2], true)], supports).unstable).toBe(false);
  });
});

describe("a moving truck", () => {
  const truss = built("tests/fixtures/civil-truss", "truss");

  it("changes which members are pulled or pushed as it crosses", () => {
    const start = structureAt(truss).force;
    const later = structureAt(truss, i => (i.id === "truck" ? 14000 : 0)).force;
    expect(later.low1).not.toBeCloseTo(start.low1!, 0);
    expect(start.low1).toBeGreaterThan(0);
    expect(start.top1).toBeLessThan(0);
  });

  it("loads the hangers beside it most, with towers pushed and cables pulled", () => {
    const bridge = built("tests/fixtures/civil-bridge", "bridge");
    const { force, strength } = structureAt(bridge);
    const truckX = bridge.instances.find(i => i.id === "truck")!.position[0];
    const hangers = bridge.instances.filter(i => i.part === "hangersNear");
    const nearest = hangers.reduce((a, b) => (Math.abs(a.context.ends![0][0] - truckX) < Math.abs(b.context.ends![0][0] - truckX) ? a : b));
    expect(Math.max(...hangers.map(h => force[h.id]!))).toBe(force[nearest.id]);
    expect(strength[nearest.id]).toBeGreaterThan(strength[hangers[0]!.id]!);
    expect(force.towerWest).toBeLessThan(0);
    expect(force.cableNear).toBeGreaterThan(0);
    expect(force.anchorageWest).toBeGreaterThan(0);
  });
});

describe("suspension cable", () => {
  it("doubles the sideways pull when the sag is halved", () => {
    expect(horizontalTension(100, 1000, 50)).toBeCloseTo(2 * horizontalTension(100, 1000, 100), 6);
  });

  it("gives the sheet its cable pull from the weight, span and sag", () => {
    const { sheet } = load("tests/fixtures/civil-bridge");
    const full = resolveSheet(sheet).cableTension!.value;
    expect(full).toBeCloseTo((31700 * 9.81 * 1280 ** 2) / (8 * 143.3) / 1e6, 3);
    sheet.values.sag!.value = 143.3 / 2;
    expect(resolveSheet(sheet).cableTension!.value).toBeCloseTo(2 * full, 3);
  });

  it("changes cables, hangers and deck with the main span", () => {
    const { sheet, read } = load("tests/fixtures/civil-bridge");
    sheet.values.mainSpan!.value = 1000;
    const shorter = assemble(read.file!.models.bridge!, modelValues(resolveSheet(sheet)));
    const long = built("tests/fixtures/civil-bridge", "bridge");
    const reach = (a: typeof long, id: string) => a.instances.find(i => i.id === id)!.context.ends![0][0];
    for (const id of ["cableNear", "hangersNear[0]"]) expect(Math.abs(reach(shorter, id))).toBeLessThan(Math.abs(reach(long, id)));
  });
});

describe("construction order", () => {
  const model = { parts: [{ id: "walls" }, { id: "roof", restsOn: ["walls"] }, { id: "prop", temporary: true }] } as never;
  const step = (parts: string[]) => ({ parts, atPct: 0 });

  it("names a roof put up before its walls", () => {
    expect(buildErrors(model, [step(["roof"]), step(["walls"])])).toEqual(["the build puts roof up before walls, which holds it"]);
    expect(buildErrors(model, [step(["walls"]), step(["roof"])])).toEqual([]);
  });

  it("allows a declared temporary support", () => {
    const propped = { parts: [{ id: "walls" }, { id: "roof", restsOn: ["walls", "prop"] }, { id: "prop", temporary: true }] } as never;
    expect(buildErrors(propped, [step(["prop"]), step(["roof"]), step(["walls"])])).toEqual([]);
  });
});

describe("the civil fixtures", () => {
  it.each(["civil-bridge", "civil-truss"])("%s validates", name => {
    const { sheet, read, scenes, research } = load(`tests/fixtures/${name}`);
    expect(modelErrors(scenes, read, { sheet }, research)).toEqual([]);
  });
});

describe("foundations, columns and slabs", () => {
  it("stack on one another at their own sizes without passing through", () => {
    const sheet = MachineSheetSchema.parse({
      version: 1, name: "Stack",
      values: Object.fromEntries(Object.entries({ base: 2, thick: 0.5, post: 0.4, tall: 3, span: 6 })
        .map(([id, value]) => [id, { value, unit: "m", basis: "illustrative", label: id }])),
    });
    const read = expandModelFile({ version: 1, models: { m: {
      parts: [
        { id: "footing", kind: "foundation", size: { length: "base", height: "thick", width: "base" }, fixed: true },
        { id: "post", kind: "column", size: { width: "post", height: "tall", depth: "post" } },
        { id: "floor", kind: "slab", size: { length: "span", thickness: "thick", width: "base" } },
      ],
      connect: [{ kind: "fixed", from: "footing.top", to: "post.base" }, { kind: "fixed", from: "post.top", to: "floor.base" }],
    } } });
    const values = modelValues(resolveSheet(sheet));
    const assembly = assemble(read.file!.models.m!, values);
    expect(assembly.errors).toEqual([]);
    expect(collision(assembly)).toBeNull();
    expect(assembly.instances.find(i => i.id === "floor")!.position[1]).toBe(250 + 3000 + 250);
  });
});
