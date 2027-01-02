import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BEARDS, HAIR_KINDS, faceHair, locksOf, mouthOf, skullOf } from "../../remotion/lib/people/hair.js";
import { faceFor, placeOf } from "../../remotion/lib/people/looks.js";
import { shapeBody, type Figure } from "../../remotion/lib/people/figure.js";
import { shapeOf, type Shape } from "../../remotion/lib/people/fit.js";
import { rigOf } from "../../remotion/lib/people/rig.js";
import { FACE_SHAPES, HERITAGES, INK_PLACES, INK_STYLES } from "../../remotion/lib/people/settings.js";
import { EYEWEAR, eyewear } from "../../remotion/lib/people/wardrobe/eyewear.js";
import { camisaChino, mariaClara } from "../../remotion/lib/people/wardrobe/outfits.js";
import { CharacterSpecSchema, CharacterAppearanceSchema, CharacterTattooSchema, type CharacterSpec } from "../../src/script/scriptJson.js";
import { model } from "./shared.js";

const who = (more: object = {}): CharacterSpec => CharacterSpecSchema.parse({ role: "citizen", ...more });
const figure = (more: Partial<Figure> = {}): Figure => ({ gender: "male", age: "young", build: "average", heritage: "southeast-asian", height: 1.7, ...more });
const shape = (more: Partial<Figure> = {}): Shape => { const b = shapeBody(model, figure(more)); return shapeOf(model, b, rigOf(model, b)); };
const optionsOf = (s: { unwrap: () => unknown }) => (s.unwrap() as { options: string[] }).options;
const looks = CharacterAppearanceSchema.shape, face = (looks.facialFeatures.unwrap() as { shape: Record<string, { unwrap: () => unknown }> }).shape;

describe("faces that no script describes", () => {
  it("differ from each other in a scene, whoever is in it", () => {
    for (const place of ["varied", ...HERITAGES] as const) {
      const all = Array.from({ length: 24 }, (_, i) => faceFor(who(), `citizen-center-${i}`, place)), at = all.map(f => shapeBody(model, { ...f.figure, gender: "female", age: "young", build: "average" }));
      expect(new Set(all.map(f => JSON.stringify([f.figure, f.skin]))).size).toBe(24);
      const { from, to } = model.meta.parts.body!;
      for (const [a, b] of [[0, 1], [1, 2], [5, 9], [20, 23]] as const) { let most = 0; for (let i = from * 3; i < to * 3; i++) if (at[a]!.points[i - (i % 3) + 1]! > 1.5) most = Math.max(most, Math.abs(at[a]!.points[i]! - at[b]!.points[i]!)); expect(most, `${place} ${a} and ${b}`).toBeGreaterThan(0.002); }
    }
  }, 30_000);
  it("are the same for the same name every time", () => { for (const id of ["ana", "ben", "x-1"]) expect(faceFor(who({ id }), id, "varied")).toEqual(faceFor(who({ id, position: "left" }), id, "varied")); });
  it("suit the place that the rest of the cast names, else the channel's", () => {
    const from = (heritage: string, id: string) => who({ id, appearance: { facialFeatures: { heritage } } });
    expect(placeOf([who(), from("african", "a"), from("european", "b"), from("african", "c")], "varied")).toBe("african");
    // One person in many scenes counts once.
    expect(placeOf([from("european", "b"), from("european", "b"), from("african", "a"), from("african", "c")], "varied")).toBe("african");
    expect(placeOf([who()], "pacific")).toBe("pacific");
    expect(faceFor(who(), "k", "east-asian").figure.heritage).toBe("east-asian");
  });
  it("never take skin tone from the region when the script gives one", () => { for (const heritage of HERITAGES) expect(faceFor(who({ appearance: { facialFeatures: { heritage, skinTone: "#123456" } } }), "k", "varied").skin).toBe("#123456"); });
  it("keep their bones when someone grows old", () => {
    const [young, old] = (["young", "elder"] as const).map(age => faceFor(who({ id: "ana", age, gender: "female" }), "ana", "varied"));
    expect(old!.figure.face).toBe(young!.figure.face); expect(old!.figure.heritage).toBe(young!.figure.heritage); expect(old!.iris).toBe(young!.iris); expect(old!.grey).toBeGreaterThan(0.5); expect(old!.lines).toBe(1);
    for (const k of ["nose/nose-scale-horiz", "chin/chin-width", "mouth/mouth-scale-horiz"]) expect(old!.figure.features![k]).toBeCloseTo(young!.figure.features![k]!, 5);
  });
});

describe("face words", () => {
  const base = shapeBody(model, faceFor(who({ id: "k", gender: "male" }), "k", "european").figure);
  for (const name of ["faceShape", "jaw", "lips", "cheeks", "noseShape", "eyeShape"]) for (const value of optionsOf(face[name]!)) if (value !== "medium" && value !== "straight")
    it(`${name} ${value} changes the face`, () => {
      const own = faceFor(who({ id: "k", gender: "male", appearance: { facialFeatures: { [name]: value } } }), "k", "european").figure, made = shapeBody(model, name === "faceShape" && own.face === faceFor(who({ id: "k", gender: "male" }), "k", "european").figure.face ? { ...own, face: undefined } : own);
      let most = 0; for (let i = 0; i < base.points.length; i++) most = Math.max(most, Math.abs(base.points[i]! - made.points[i]!)); expect(most).toBeGreaterThan(0.001);
    });
  it("face shapes differ in outline from the front and from the side", () => {
    const width = FACE_SHAPES.map(f => { const s = shape({ face: f }), k = skullOf(s), row = (up: number, front: boolean) => { let m = 0; for (let i = 0; i < s.count; i++) { const [x, y, z] = [0, 1, 2].map(c => s.body.points[i * 3 + c]!) as [number, number, number]; if (!s.ear[i] && Math.abs(y - k.eye.y - up) < 0.008) m = Math.max(m, front ? Math.abs(z) : x - k.middle.x); } return m; }; return [row(0.07, true), row(0, true), row(-0.075, true), row(-0.1, true), row(0.07, false), row(-0.1, false)]; });
    for (let a = 0; a < 6; a++) for (let b = 0; b < a; b++) expect(Math.max(...width[a]!.map((w, i) => Math.abs(w - width[b]![i]!))), `${FACE_SHAPES[a]} and ${FACE_SHAPES[b]}`).toBeGreaterThan(0.002);
  });
  it("a child has a larger head for the body than an adult", () => {
    const head = (age: "child" | "young") => { const s = shape({ age }), m = mouthOf(s), k = skullOf(s); return k.eye.y - m.y; };
    expect(head("child")).toBeGreaterThan(head("young") * 1.08);
  });
});

describe("hair", () => {
  it("has a form for every name a script accepts", () => {
    const styles = (looks.hairStyle.unwrap() as { shape: { style: { options: string[] } } }).shape.style.options;
    expect([...HAIR_KINDS].sort()).toEqual([...styles].sort());
    expect([...BEARDS].sort()).toEqual([...optionsOf(face.facialHair!)].sort());
    expect([...EYEWEAR].sort()).toEqual([...optionsOf(face.eyewear!)].sort());
  });
  const people = [shape({ face: "round" }), shape({ gender: "female", face: "long", heritage: "african" }), shape({ age: "child", face: "square" })], skulls = people.map(skullOf);
  for (const kind of HAIR_KINDS) it(`${kind} is whole, clear of the eyes, and flat under a hat`, () => {
    people.forEach((s, n) => {
      const k = skulls[n]!, d = new THREE.Vector3();
      const open = locksOf({ kind }, k, s), under = locksOf({ kind, covered: true }, k, s);
      expect(open.points.every(Number.isFinite) && open.normals.every(Number.isFinite)).toBe(true);
      if (kind === "bald") { expect(open.points.length).toBe(0); return; }
      expect(open.points.length).toBeGreaterThan(3000);
      expect(locksOf({ kind }, k, s).points).toEqual(open.points);
      let across = 0, out = 0;
      for (let i = 0; i < open.points.length; i += 3) { d.fromArray(open.points, i); if (Math.abs(d.z) < 0.045 && d.x > k.middle.x + 0.05 && d.y < k.eye.y + 0.008 && d.y > k.eye.y - 0.1) across++; }
      expect(across, "in front of the face").toBeLessThan(open.points.length / 3 * 0.002);
      for (let i = 0; i < under.points.length; i += 3) { d.fromArray(under.points, i); if (d.y < k.eye.y + 0.075) continue; d.sub(k.middle); const r = d.length(); if (r > k.radius(d.divideScalar(r)) + 0.011) out++; }
      expect(out, "through a hat").toBe(0);
    });
  }, 30_000);
  it("shows long hair below a hat", () => { const s = people[0]!, k = skulls[0]!, long = locksOf({ kind: "long", covered: true }, k, s); let low = 9; for (let i = 1; i < long.points.length; i += 3) low = Math.min(low, long.points[i]!); expect(low).toBeLessThan(k.eye.y - 0.25); });
  it("grows with its length", () => { const s = people[0]!, k = skulls[0]!, low = (length: number) => { const l = locksOf({ kind: "long", length }, k, s); let m = 9; for (let i = 1; i < l.points.length; i += 3) m = Math.min(m, l.points[i]!); return m; }; expect(low(0.6)).toBeGreaterThan(low(1.4) + 0.1); });
  for (const beard of BEARDS) it(`beard ${beard} stays on the jaw and off the lips`, () => {
    const s = people[0]!, k = skulls[0]!, m = mouthOf(s), h = faceHair(s, k, { thick: 1 }, beard), none = faceHair(s, k, { thick: 1 }, "none");
    expect(h.points.every(Number.isFinite)).toBe(true);
    if (beard === "none" || beard === "stubble") expect(h.points.length).toBe(none.points.length); else expect(h.points.length).toBeGreaterThan(none.points.length);
    for (let i = 0; i < h.points.length; i += 3) { const y = h.points[i + 1]!; expect(y).toBeGreaterThan(m.y - (beard === "long-beard" ? 0.3 : 0.13)); expect(y).toBeLessThan(k.eye.y + 0.06); }
  });
});

describe("worn on every body", () => {
  const dress = { top: "#ffffff", bottom: "#333333", accent: "#aa8800", shoes: "#442211", shawl: "#eeeeee", hat: true };
  it("clothes and glasses fit every gender, age, build and region", () => {
    for (const gender of ["female", "male"] as const) for (const [age, build] of [["child", "average"], ["young", "slim"], ["young", "stocky"], ["middle", "average"], ["elder", "slim"], ["elder", "stocky"]] as const) for (const heritage of ["southeast-asian", "european", "african"] as const) {
      const s = shape({ gender, age, build, heritage }), k = skullOf(s), name = `${gender} ${age} ${build} ${heritage}`;
      for (const make of [mariaClara, camisaChino]) expect(make(s, dress).pieces.length, name).toBeGreaterThan(4);
      const front = s.rig.eyes[0]!;
      for (const kind of EYEWEAR) if (kind !== "none") { const g = eyewear(s, k, kind); expect(g.frame.points.every(Number.isFinite), `${name} ${kind}`).toBe(true); let x = -9; for (let i = 0; i < g.lens.points.length; i += 3) x = Math.max(x, g.lens.points[i]!); expect(x, `${name} ${kind}`).toBeGreaterThan(front.middle.x + front.radius); }
    }
  }, 60_000);
  it("sleeves end where the script says", () => { const s = shape(), low = (sleeves: "full" | "rolled" | "short" | "sleeveless") => { const c = camisaChino(s, { ...dress, sleeves }).pieces[0]!; if (c.form === "hanging" || c.form === "sleeve") throw new Error(); let far = 0; for (let i = 0; i < c.skin.points.length; i += 3) far = Math.max(far, Math.abs(c.skin.points[i + 2]!)); return far; }; expect(low("full")).toBeGreaterThan(low("rolled")); expect(low("rolled")).toBeGreaterThan(low("short")); expect(low("short")).toBeGreaterThan(low("sleeveless")); });
  it("has a tattoo pattern and place for every name", () => {
    expect([...INK_STYLES].sort()).toEqual([...(CharacterTattooSchema.shape.style.unwrap() as { options: string[] }).options].sort());
    expect([...INK_PLACES, "both-arms"].sort()).toEqual([...CharacterTattooSchema.shape.placement.options].sort());
  });
});

it("the likeness people are valid and use only words a script has", () => {
  const all = JSON.parse(readFileSync("tests/fixtures/likeness/people.json", "utf8")) as { features: string[]; character: unknown }[];
  expect(all).toHaveLength(3);
  for (const p of all) { expect(CharacterSpecSchema.safeParse(p.character).success).toBe(true); expect(p.features.length).toBeGreaterThan(4); }
});
