import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BONES } from "../../remotion/lib/people/bones.js";
import { FACE_SHAPES, featureShapes, GENDERS, HERITAGES, shapeBody, STATURE, usualHeight, type Figure } from "../../remotion/lib/people/figure.js";
import { readPeopleModel } from "../../remotion/lib/people/model.js";
import { rigOf } from "../../remotion/lib/people/rig.js";
import { DEFAULT_PEOPLE_3D } from "../../remotion/lib/people/settings.js";
import { checkSource, sourceFiles, type SourceList } from "../../src/people/buildModel.js";
import { PEOPLE_MODEL, peopleModelError, stagePeopleModel } from "../../src/people/model.js";
import { model } from "./shared.js";

const list = JSON.parse(readFileSync("config/people-model.json", "utf8")) as SourceList;
const person = (more: Partial<Figure> = {}): Figure => ({ gender: "female", age: "young", build: "average", heritage: "southeast-asian", height: 1.6, ...more });

describe("build-people's source check", () => {
  // Stand-in files, so that the test needs no download.
  const text = (p: string) => Buffer.from(`# This file is released as CC0\n# ${p}\n`);
  const sums = (read: (p: string) => Buffer): SourceList => ({ ...list, files: Object.fromEntries(sourceFiles().map(f => [f, createHash("sha256").update(read(f)).digest("hex")])) });
  const one = sourceFiles()[5]!;
  it("accepts files that match the list", () => expect(checkSource(sums(text), text).size).toBe(sourceFiles().length));
  it("lists every file it reads, at one fixed commit", () => { expect(Object.keys(list.files).sort()).toEqual(sourceFiles().sort()); expect(list.commit).toMatch(/^[0-9a-f]{40}$/); });
  it("refuses a file that has changed", () => expect(() => checkSource(sums(text), p => (p === one ? Buffer.from("# CC0 other") : text(p)))).toThrow(new RegExp(`${one}.*changed`)));
  it("refuses a missing file", () => expect(() => checkSource(sums(text), p => { if (p === one) throw new Error("ENOENT"); return text(p); })).toThrow(new RegExp(`${one} is missing`)));
  it("refuses a file that is not listed", () => { const l = sums(text); delete l.files[one]; expect(() => checkSource(l, text)).toThrow(new RegExp(`${one}.*allowed files`)); });
  it("refuses a CC-BY file even when it is listed", () => {
    const by = (p: string) => (p === one ? Buffer.from("# License: CC-BY 4.0, not CC0\n") : text(p));
    expect(() => checkSource(sums(by), by)).toThrow(new RegExp(`${one}.*not marked CC0`));
  });
});

describe("the prepared human model", () => {
  const { meta } = model, count = meta.parts.lashes!.to;
  it("holds the body, teeth, tongue and lashes, and nothing else", () => {
    expect(Object.fromEntries(Object.entries(meta.parts).map(([k, p]) => [k, p.to - p.from]))).toEqual({ body: 13380, teeth: 136, tongue: 226, lashes: 250 });
    expect(meta.points).toBe(count + meta.bones.length * 2 + 4);
  });
  it("has the upper teeth first, then as many lower ones", () => {
    const { from, to } = meta.parts.teeth!, half = (from + to) / 2, mean = (a: number, b: number) => { let y = 0; for (let i = a; i < b; i++) y += model.rest[i * 3 + 1]!; return y / (b - a); };
    expect(mean(from, half)).toBeGreaterThan(mean(half, to));
  });
  it("ties every point to bones whose weights add up to one", () => {
    let worst = 0;
    for (let i = 0; i < count; i++) worst = Math.max(worst, Math.abs(1 - [0, 1, 2, 3].reduce((s, k) => s + model.boneWeight[i * 4 + k]!, 0)));
    expect(worst).toBeLessThan(1e-5);
    expect(Math.max(...model.boneIndex)).toBeLessThan(BONES.length);
    expect(Math.max(...model.tris)).toBeLessThan(count);
  });
  it("stays under the size limit and is in the license ledger", () => {
    expect(statSync(PEOPLE_MODEL).size).toBeLessThan(DEFAULT_PEOPLE_3D.max_model_mb * 1e6);
    expect(readFileSync("assets/LICENSES.csv", "utf8")).toMatch(/^assets\/models\/people\/people\.bin,https:\/\/github\.com\/makehumancommunity\/makehuman.*,CC0-1\.0,/m);
  });
  it("is checked before a render", () => {
    expect(peopleModelError()).toBeNull();
    expect(peopleModelError("nowhere/people.bin")).toMatch(/missing.*npm run build-people/);
    const dir = mkdtempSync(join(tmpdir(), "people-")), cut = join(dir, "people.bin");
    writeFileSync(cut, readFileSync(PEOPLE_MODEL).subarray(0, 100_000));
    expect(peopleModelError(cut)).toMatch(/damaged \(cut short\).*npm run build-people/);
    expect(() => stagePeopleModel({ characterStyle: "3d" }, dir, cut)).toThrow(/damaged/);
    expect(() => stagePeopleModel({ characterStyle: "3d" }, dir, "nowhere")).toThrow(/missing/);
    expect(() => stagePeopleModel({}, dir, "nowhere")).not.toThrow();
    expect(() => readPeopleModel(new ArrayBuffer(4))).toThrow(/not a people model/);
  });
});

describe("a body mixed from the model", () => {
  const share = (f: Figure) => { const r = rigOf(model, shapeBody(model, f)); return { head: (STATURE - r.eyes[0]!.middle.y) / STATURE }; };
  it("is the same on every run, and stands on the ground at one height", () => {
    const a = shapeBody(model, person()), b = shapeBody(model, person());
    expect(Buffer.from(a.points.buffer).equals(Buffer.from(b.points.buffer))).toBe(true);
    let [low, high] = [9, -9];
    for (let i = 0; i < model.meta.parts.body!.to; i++) { low = Math.min(low, a.points[i * 3 + 1]!); high = Math.max(high, a.points[i * 3 + 1]!); }
    expect(low).toBeCloseTo(0, 5); expect(high).toBeCloseTo(STATURE, 5);
  });
  it("gives a child a child's proportions, not a small adult's", () => {
    for (const gender of GENDERS) {
      const child = share(person({ gender, age: "child" })), adult = share(person({ gender }));
      expect(child.head).toBeGreaterThan(adult.head * 1.07);
    }
    expect(usualHeight("female", "child", "average")).toBeLessThan(1.3);
  });
  it("differs between women and men, ages, builds and face shapes", () => {
    const base = shapeBody(model, person()).points, far = (f: Figure) => { const p = shapeBody(model, f).points; let most = 0; for (let i = 0; i < p.length; i++) most = Math.max(most, Math.abs(p[i]! - base[i]!)); return most; };
    expect(far(person({ gender: "male" }))).toBeGreaterThan(0.02);
    for (const age of ["middle", "elder"] as const) expect(far(person({ age })), age).toBeGreaterThan(0.004);
    for (const build of ["slim", "stocky"] as const) expect(far(person({ build })), build).toBeGreaterThan(0.01);
    for (const face of FACE_SHAPES) expect(far(person({ face })), face).toBeGreaterThan(0.002);
    for (const heritage of HERITAGES.filter(h => h !== "southeast-asian")) expect(far(person({ heritage })), heritage).toBeGreaterThan(0.002);
  });
  it("moves both sides for a feature that has two, and names an unknown one", () => {
    expect(featureShapes(model, "eyes/eye-scale", -0.5)).toEqual([["eyes/l-eye-scale-decr", 0.5], ["eyes/r-eye-scale-decr", 0.5]]);
    expect(featureShapes(model, "nose/nose-point", 1)).toEqual([["nose/nose-point-up", 1]]);
    expect(() => shapeBody(model, person({ features: { "nose/nose-length-of-a-lie": 1 } }))).toThrow(/no feature "nose\/nose-length/);
  });
});
