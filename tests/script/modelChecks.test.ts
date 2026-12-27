import { describe, expect, it } from "vitest";
import type { SheetFile } from "../../src/script/engineeringChecks.js";
import { modelErrors, type ModelFileRead } from "../../src/script/modelChecks.js";
import { MachineSheetSchema } from "../../src/script/machineSheet.js";
import { ModelFileSchema } from "../../src/script/modelFile.js";
import { ModelViewSchema } from "../../src/script/scriptJson.js";

const pump = () => ({
  parts: [
    { id: "body", kind: "housing", size: { diameter: "bodyDiameter", length: "bodyLength", wall: "wall" }, fixed: true },
    { id: "shaft", kind: "shaft", size: { diameter: "shaftDiameter", length: { ref: "bodyLength", times: 1.5 } } },
    { id: "pipe", kind: "pipe", ends: ["body.outlet", "shaft.end"], size: { diameter: "pipeDiameter", wall: "pipeWall" } },
  ],
  connect: [{ kind: "bearing", from: "body.axis", to: "shaft.middle" }],
  drives: [{ id: "input", part: "shaft", action: "turn", value: "speed" }],
  states: [{ id: "on", set: { "shaft.running": true } }],
});

const file = (model: unknown = pump()) => ({ file: ModelFileSchema.parse({ version: 1, models: { pump: model } }) });
const scene = (model: Record<string, unknown> = { name: "pump" }) => [{ id: "s1", scene3d: { model: ModelViewSchema.parse(model) } }];

const URL = "https://example.com/pump/spec";
const value = (v: number, unit: string, extra: object = {}) => ({ value: v, unit, basis: "sourced", source: URL, label: "Value", ...extra });
const sheetValues = () => ({
  bodyDiameter: value(120, "mm"), bodyLength: value(0.2, "m"), shaftDiameter: value(20, "mm"),
  pipeDiameter: value(10, "mm"), wall: value(6, "mm"), pipeWall: value(1, "mm"), speed: value(1450, "rpm"),
});
const sheet = (values: Record<string, unknown> = sheetValues()): SheetFile =>
  ({ sheet: MachineSheetSchema.parse({ version: 1, name: "Pump", values }) });
const check = (scenes: Parameters<typeof modelErrors>[0], read: ModelFileRead, facts: SheetFile = sheet()) =>
  modelErrors(scenes, read, facts, `Read at ${URL}`);

describe("model checks", () => {
  it("accepts a connected model that three scenes name", () => {
    const scenes = ["s1", "s2", "s3"].map(id => ({ ...scene()[0]!, id }));
    expect(check(scenes, file())).toEqual([]);
  });

  it("ignores videos without a model", () => {
    expect(check([{ id: "s1" }], {})).toEqual([]);
  });

  it("needs the model file", () => {
    expect(check(scene(), {})[0]).toContain("needs model.json");
  });

  it("lists the defined names for an unknown model", () => {
    expect(check(scene({ name: "fan" }), file())).toEqual(['scene s1: there is no model "fan"; model.json defines pump']);
  });

  it("names a state the model does not have", () => {
    expect(check(scene({ name: "pump", states: [{ state: "off" }] }), file())[0]).toContain('no state "off" (states: on)');
  });

  it("names the part and size for a typed measurement", () => {
    for (const typed of [120, "120 mm"]) {
      const model = pump();
      model.parts[0]!.size = { diameter: typed as never, length: "bodyLength", wall: "wall" };
      expect(check(scene(), file(model))[0]).toContain('part body size "diameter" is typed');
    }
  });

  it("names a part that is not connected, unless it is separate", () => {
    const model = pump();
    model.connect = [];
    expect(check(scene(), file(model))).toEqual([
      'model "pump": part "shaft" is not connected to the rest; connect it or mark it `separate`',
      'model "pump": part "pipe" is not connected to the rest; connect it or mark it `separate`',
    ]);
    Object.assign(model.parts[1]!, { separate: true });
    expect(check(scene(), file(model))).toEqual([]);
  });

  it("names a connection to a part that does not exist", () => {
    const model = pump();
    model.connect.push({ kind: "bearing", from: "body.axis", to: "rotor.middle" });
    expect(check(scene(), file(model))[0]).toContain('names "rotor", which is not a part');
  });

  it("names a missing value and the part that needs it", () => {
    const { pipeDiameter: _, ...values } = sheetValues();
    expect(check(scene(), file(), sheet(values))).toEqual([
      'model "pump": part pipe size diameter needs "pipeDiameter", which the machine sheet does not have',
    ]);
  });

  it("needs a length for a size", () => {
    const values = { ...sheetValues(), shaftDiameter: value(12, "V") };
    expect(check(scene(), file(), sheet(values))[0]).toContain('needs a length, but "shaftDiameter" is in V (voltage)');
  });

  it("allows a typical size with a note, but not as a number on screen or as a defining value", () => {
    const values = { ...sheetValues(), pipeDiameter: value(10, "mm", { basis: "typical", note: "Common pipe size" }) };
    expect(check(scene(), file(), sheet(values))).toEqual([]);
    const labelled = scene({ name: "pump", labels: [{ part: "pipe", value: "pipeDiameter" }] });
    expect(check(labelled, file(), sheet(values))[0]).toContain('may not show "pipeDiameter": it is typical');
    const defining = { ...pump(), defining: ["pipeDiameter"] };
    expect(check(scene(), file(defining), sheet(values))[0]).toContain("needs a published source");
  });

  it("holds model values to the same source rules as the engine", () => {
    const values = { ...sheetValues(), speed: value(1450, "rpm", { source: "https://example.com/other" }) };
    expect(check(scene(), file(), sheet(values))[0]).toContain("research.md does not list");
  });

  it("checks labels, typed measurements and crowding", () => {
    const view = scene({ name: "pump", labels: [{ part: "rotor", text: "Rotor" }, { part: "body", text: "Body 120 mm" }] });
    expect(check(view, file()).join("\n")).toMatch(/has no part "rotor"[\s\S]*types a measurement/);
    const busy = scene({ name: "pump", labels: ["body", "shaft", "pipe", "body", "shaft"].map(part => ({ part, text: part })) });
    expect(check(busy, file())[0]).toContain("5 labels and dimensions show at once");
  });

  it("rejects a part driven two ways", () => {
    const model = pump();
    model.connect.push({ kind: "fixed", from: "body.axis", to: "shaft.middle" });
    expect(check(scene(), file(model))[0]).toContain("shaft is given two speeds: 1450 rpm by drive input, and 0 rpm by fixed body → fixed body to shaft");
  });

  it("names both parts in a collision", () => {
    const model = pump() as { parts: unknown[] };
    model.parts.push({ id: "lump", kind: "block", size: { length: "shaftDiameter", height: "shaftDiameter", width: "shaftDiameter" }, separate: true });
    expect(check(scene(), file(model))[0]).toContain("and lump pass through each other");
  });

  it("wants a drive before motion settings", () => {
    const model = { ...pump(), drives: [] };
    expect(check(scene({ name: "pump", motion: { atPct: 0.2 } }), file(model))[0]).toContain("nothing moves it");
  });

  describe("authored motion", () => {
    const motion = { id: "m1", part: "body", action: "move", basis: "illustrative", source: URL, value: "bodyLength", keys: [{ at: 0, amount: 0 }, { at: 1, amount: 1 }] };
    const still = (m: object) => ({ ...pump(), drives: [], motions: [m] });

    it("is accepted when declared illustrative with a researched source", () => {
      expect(check(scene(), file(still(motion)))).toEqual([]);
    });

    it("needs the declaration and the source", () => {
      const { basis: _, source: __, ...bare } = motion;
      const errors = check(scene(), file(still(bare))).join("\n");
      expect(errors).toContain('motion m1 of body is authored by hand, so it needs "basis": "illustrative"');
      expect(errors).toContain("needs a source URL");
    });

    it("may not replace what can be computed", () => {
      const model = { ...pump(), motions: [{ ...motion, part: "shaft", action: "turn", value: "speed" }] };
      expect(check(scene(), file(model))[0]).toContain("replaces what can be computed (drive input)");
    });
  });

  it("takes a process length only from a published time", () => {
    const view = scene({ name: "pump", motion: { processTime: "fillTime" } });
    const values = { ...sheetValues(), fillTime: value(1, "h") };
    expect(check(view, file(), sheet(values))).toEqual([]);
    expect(check(view, file(), sheet({ ...values, fillTime: value(1, "m") }))[0]).toContain('needs a time, but "fillTime" is in m');
  });

  it("needs a fixed part", () => {
    const model = pump();
    delete (model.parts[0] as { fixed?: boolean }).fixed;
    expect(check(scene(), file(model))[0]).toContain("no part is `fixed`");
  });
});

describe("scene3d.model", () => {
  it("shares the engine's view settings and allows nanometres to kilometres", () => {
    const view = ModelViewSchema.parse({
      name: "bridge", displayScale: 0.002, cut: { parts: ["tower[0]"], at: 900_000 },
      labels: [{ part: "strata.limestone", text: "Limestone" }],
    });
    expect(view.cut?.at).toBe(900_000);
    expect(view.labels).toHaveLength(1);
  });

  it("rejects fields it does not know", () => {
    expect(ModelViewSchema.safeParse({ name: "pump", strokeName: true }).success).toBe(false);
  });
});
