import { readdirSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MATERIAL_PRESETS, type SurfaceMaterialKind } from "../../remotion/lib/materials.js";
import { patternFor } from "../../remotion/lib/realisticSurface.js";
import { repeats } from "../../remotion/lib/dressing.js";
import { buildFurniture } from "../../remotion/lib/realisticFurniture.js";
import { made } from "../../remotion/three/realistic/made.js";
import { dressMaterial } from "../../remotion/three/realistic/dress.js";
import { realisticSurface } from "../../remotion/three/realistic/surface.js";
import { canCopy } from "../../remotion/lib/realisticHouse.js";
import type { DressingItemSpec } from "../../src/script/scriptJson.js";

const kinds = Object.keys(MATERIAL_PRESETS) as SurfaceMaterialKind[];
const drawn = (kind: SurfaceMaterialKind, rich: boolean, laid = false) => {
  const s = realisticSurface(kind, laid, 0.5, 0.3, rich ? { soak: { value: 0.5 } } : undefined);
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  s.onBeforeCompile.call(undefined as never, shader as never, undefined as never);
  return { ...shader, key: s.customProgramCacheKey.call(undefined as never) };
};

describe("surfaces of the cinematic finish", () => {
  it.each(kinds)("%s: colour, bumps, shine, metal and hollows come from the same values", kind => {
    for (const laid of [false, true]) {
      const { fragmentShader: f, uniforms, key } = drawn(kind, true, laid);
      expect(f).toMatch(/metalnessFactor \*= 1\.0 - sRust/);
      expect(f).toMatch(/indirectDiffuse \*= 1\.0 - 0\.6 \* sCave/);
      expect(f).toMatch(/cave = /);
      expect(uniforms.uSoak!.value).toBe(0.5);
      expect(key).toMatch(/-rich$/);
    }
  });
  it("leaves the standard finish as it was", () => {
    for (const kind of kinds) { const { fragmentShader: f, key, uniforms } = drawn(kind, false); expect(f).not.toMatch(/sCave|sRust|uSoak/); expect(key).not.toMatch(/rich/); expect(uniforms.uSoak).toBeUndefined(); }
  });
  it("only bare metal rusts", () => {
    for (const kind of kinds) expect(/ rust = uWear/.test(drawn(kind, true).fragmentShader), kind).toBe(patternFor(kind) === "metal");
  });
  it("believes the name on a hand-made material, not its shine", () => {
    const shiny = () => new THREE.MeshStandardMaterial({ metalness: 0.8, ...made("fabric") });
    const [named, guessed] = [shiny(), shiny()];
    dressMaterial(named, false, true);
    dressMaterial(guessed, false, false);
    expect([named.customProgramCacheKey(), guessed.customProgramCacheKey()]).toEqual(["realistic-weave-rich", "realistic-metal"]);
  });
});

describe("one-take videos", () => {
  /** Raw materials that draw themselves: glass, water, lamps, plants, far hills and the ground's own shaders. */
  const OWN: Record<string, RegExp> = {
    "River.tsx": /water_deep/, "Vehicles.tsx": /#1B2A31|#F4F1E4/, "Around.tsx": /finish\.glass|finish\.leaf|vertexColors: true, roughness: 1/, "Plants.tsx": /map: spray\(\)|finish\.grass/,
    "Terrain.tsx": /roughness: 1, side/, "Land.tsx": /roughness: 1, side/, "Homes.tsx": /finish\.(glass|lamp)/, "Solid.tsx": /#1E140C/,
  };
  it("take every place and thing through the shared surfaces, so all get the matched channels", () => {
    const loose: string[] = [];
    for (const file of readdirSync("remotion/three/world/real").filter(f => f.endsWith(".tsx"))) readFileSync(`remotion/three/world/real/${file}`, "utf8").split("\n").forEach((line, i) => {
      for (const part of line.split(/(?=<meshStandardMaterial|new THREE\.MeshStandardMaterial)/).slice(1)) if (!OWN[file]?.test(part)) loose.push(`${file}:${i + 1} ${part.slice(0, 90)}`);
    });
    expect(loose).toEqual([]);
  });
});

describe("repeated furniture", () => {
  const chair = (x: number, more: Partial<DressingItemSpec> = {}): DressingItemSpec => ({ kind: "chair", pos: [x, 0, 0], ...more }) as DressingItemSpec;
  it("is grouped by thing, colour and shape; signs, screens and hidden pieces are not", () => {
    const items = [chair(0), chair(1), chair(2, { color: "#AA3322" }), chair(3), chair(4, { color: "#AA3322" }), chair(5), chair(6, { text: "A" })];
    expect(repeats(items, new Set([5]), () => "0")).toEqual([[0, 1, 3], [2, 4]]);
    expect(repeats(items, undefined, i => String(i % 2))).toEqual([[1, 3, 5], [2, 4]]);
    expect(repeats([chair(0)], undefined, () => "0")).toEqual([]);
  });
  it("sixteen chairs need a quarter of the draws", () => {
    const items = Array.from({ length: 16 }, (_, i) => chair(i)), parts = buildFurniture("chair", undefined, 0).parts.length;
    expect(canCopy(buildFurniture("chair", undefined, 0))).toBe(true);
    const groups = repeats(items, undefined, i => String(i % 4));
    expect(groups.flat().sort((a, b) => a - b)).toEqual(items.map((_, i) => i));
    expect(groups.length * parts).toBe((items.length * parts) / 4);
  });
});
