import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { DEFAULT_FINISH_3D, DEFAULT_GRADES, glowFlashes, gradeNumbers, gradePixel, GRADE_MOODS, luma, sceneGrade, skyGrade, type Rgb } from "../../remotion/lib/finish.js";
import { maxFlashesInAnySecond } from "../../remotion/lib/camera.js";
import { asLights, findLights, GLOWS, LIGHT_LAYER, SCREEN, SHINES } from "../../remotion/three/finish/lights.js";

const hue = (c: Rgb) => { const o = { h: 0, s: 0, l: 0 }; new THREE.Color(...c).getHSL(o); return o; };
const turn = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, 1 - d) * 360; };

describe("the grade", () => {
  it.each(GRADE_MOODS)("%s keeps black, white and the order of greys, and nearly neutral ends", mood => {
    const g = gradeNumbers(DEFAULT_GRADES[mood]);
    expect(Math.max(...gradePixel([0, 0, 0], g))).toBeLessThan(0.01);
    expect(Math.min(...gradePixel([1, 1, 1], g))).toBeGreaterThan(0.99);
    let last = -1;
    for (let v = 0; v <= 1.0001; v += 0.05) {
      const out = gradePixel([v, v, v], g), l = luma(out);
      expect(l).toBeGreaterThan(last);
      last = l;
      if (v < 0.04 || v > 0.96) expect(Math.max(...out) - Math.min(...out)).toBeLessThan(0.02);
    }
  });
  it.each(GRADE_MOODS.filter(m => m !== "noir"))("%s keeps flags and skin recognisable", mood => {
    const g = gradeNumbers(DEFAULT_GRADES[mood]);
    const patches: Rgb[] = [[0.81, 0.07, 0.15], [0, 0.22, 0.66], [0.99, 0.82, 0.09], [0, 0.48, 0.24], [0.94, 0.76, 0.63], [0.55, 0.36, 0.26], [0.3, 0.19, 0.14]];
    for (const c of patches) {
      const [a, b] = [hue(c), hue(gradePixel(c, g))];
      expect(turn(a.h, b.h)).toBeLessThan(14);
      expect(Math.abs(luma(gradePixel(c, g)) - luma(c))).toBeLessThan(0.13);
    }
  });
  it("warms the bright areas of golden light and keeps its shade cooler", () => {
    const g = gradeNumbers(DEFAULT_GRADES.golden);
    const [hi, lo] = [gradePixel([0.75, 0.75, 0.75], g), gradePixel([0.22, 0.22, 0.22], g)];
    expect(hi[0]).toBeGreaterThan(hi[2]);
    expect(lo[2]).toBeGreaterThan(lo[0]);
  });
  it("moves with the light, without a jump", () => {
    const steps = (at: (t: number) => Rgb) => { let most = 0; for (let i = 1; i <= 100; i++) { const [a, b] = [at((i - 1) / 100), at(i / 100)]; most = Math.max(most, ...a.map((v, k) => Math.abs(v - b[k]!))); } return most; };
    const grey: Rgb = [0.6, 0.6, 0.6], grades = DEFAULT_FINISH_3D.grades;
    expect(steps(t => gradePixel(grey, sceneGrade(grades, "day", "night", t)))).toBeLessThan(0.01);
    expect(steps(t => gradePixel(grey, skyGrade(grades, t, 0)))).toBeLessThan(0.01);
    expect(steps(t => gradePixel(grey, skyGrade(grades, 0.5, t)))).toBeLessThan(0.01);
    expect(sceneGrade(grades, "day", "night", 1)).toEqual(gradeNumbers(grades.night));
    expect(skyGrade(grades, 0, 0)).toEqual(sceneGrade(grades, "day"));
  });
});

describe("what glows", () => {
  const box = new THREE.BoxGeometry();
  const found = (m: THREE.Material, userData = {}) => { const s = new THREE.Scene(), o = new THREE.Mesh(box, m); o.userData = userData; s.add(o); return { s, o, ...findLights(s, new WeakMap()) }; };
  it("is never chosen by brightness", () => {
    expect(found(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })).lit).toEqual([]);
    expect(found(new THREE.MeshStandardMaterial({ color: 0xffffff })).lit).toEqual([]);
    // People carry a little emissive so that their faces read; they are not lamps.
    expect(found(new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.4 })).lit).toEqual([]);
  });
  it("is what is marked, or a surface given light of its own that is switched on", () => {
    expect(found(new THREE.MeshBasicMaterial(), GLOWS).lit).toHaveLength(1);
    expect(found(new THREE.MeshBasicMaterial(), SCREEN).lit[0]!.screen).toBe(true);
    const lamp = (v: number) => { const m = new THREE.MeshStandardMaterial(); m.userData = { glowing: true, uLit: { value: v } }; return found(m).lit.length; };
    expect([lamp(0), lamp(0.22), lamp(1)]).toEqual([0, 0, 1]);
    const shines = new THREE.MeshStandardMaterial({ emissive: 0xffaa00, emissiveIntensity: 0.8 });
    shines.userData = SHINES;
    expect(found(shines).lit).toHaveLength(1);
    shines.emissiveIntensity = 0;
    expect(found(shines).lit).toEqual([]);
  });
  it("puts every material and layer back, even when drawing fails", () => {
    const m = new THREE.MeshStandardMaterial({ emissive: 0xffaa00 });
    m.userData = SHINES;
    const { o, ...f } = found(m);
    expect(() => asLights(f, () => { expect(o.material).not.toBe(m); expect(o.layers.isEnabled(LIGHT_LAYER)).toBe(true); throw new Error("x"); })).toThrow("x");
    expect(o.material).toBe(m);
    expect(o.layers.isEnabled(LIGHT_LAYER)).toBe(false);
  });
  it("covers every kind of light the drawings have", () => {
    const marked: Record<string, RegExp> = {
      "realistic/Effects.tsx": /userData=\{GLOWS\}/, "realistic/particles.tsx": /glow \? GLOWS[\s\S]*|lightOnly/, "realistic/Fixtures.tsx": /\.\.\.GLOWS[\s\S]*|\.\.\.SCREEN/, "realistic/House.tsx": /glowing:/,
      "realistic/Cabins.tsx": /SCREEN/, "dressing/furniture.tsx": /userData=\{SCREEN\}/, "Desk3D.tsx": /userData=\{SCREEN\}/, "SetPieces.tsx": /screenTex \? SCREEN/, "Practicals.tsx": /GLOWS/, "materials.tsx": /SHINES/,
      "engineering/WorkshopStage.tsx": /userData=\{GLOWS\}/, "engineering/engineSubject.tsx": /userData=\{GLOWS\}/, "engineering/carEngineSubject.tsx": /userData=\{GLOWS\}/, "engineering/FireworksView.tsx": /userData=\{GLOWS\}/,
      "engineering/VolcanoView.tsx": /GLOWS/, "engineering/volcanoMaterials.ts": /lightOnly/, "finish/FinishFx.tsx": /userData=\{\{ \.\.\.GLOWS, rays/,
    };
    for (const [file, mark] of Object.entries(marked)) expect(readFileSync(`remotion/three/${file}`, "utf8"), file).toMatch(mark);
  });
});

describe("glowing explosions count as flashes", () => {
  it("adds one for each sudden effect, at its own time", () => {
    const at = glowFlashes({ startFrame: 100, durationFrames: 60, vfx: [{ kind: "explosion", atPct: 0.5 }, { kind: "fire" }, { kind: "lightning" }] });
    expect(at).toEqual([100, 130]);
    expect(maxFlashesInAnySecond(at, 30)).toBe(1);
  });
  it("passes on the effects fixture", () => {
    const raw = JSON.parse(readFileSync("tests/fixtures/realistic-effects/script.json", "utf8"));
    const frames = raw.scenes.flatMap((s: { scene3d: { vfx: { kind: string; atPct: number }[] } }, i: number) => glowFlashes({ startFrame: i * 33, durationFrames: 33, vfx: s.scene3d.vfx }));
    expect(frames.length).toBeGreaterThanOrEqual(5);
    expect(maxFlashesInAnySecond(frames, 30)).toBeLessThanOrEqual(3);
  });
});
