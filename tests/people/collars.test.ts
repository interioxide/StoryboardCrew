/** Collars, lapels and hoods start on the cloth they belong to and have whole, even edges. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { dress, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { BODIES } from "./pokes.js";

const C = { color: "#AAAAAA" }, V3 = THREE.Vector3;
const WEAR: [string, string, Wear["upperClothing"]][] = [["a high collar", "collar", { style: "dress", collar: "high", sleeves: "full", ...C }], ["a shirt collar", "collar fall", { style: "shirt", ...C }], ["a closed jacket", "collar", { style: "uniform-jacket", collar: "high", ...C }], ["lapels", "lapels", { style: "lab-coat", collar: "lapel", ...C }], ["a hood", "hood", { style: "hoodie", ...C }]];
describe.each(WEAR)("%s", (_, piece, upperClothing) => {
  it.each(BODIES)("sits on the clothes of %s without holes", (_who, s) => {
    const d = dress(s, { upperClothing, lowerClothing: { style: "trousers", ...C }, footwear: { style: "shoes", ...C }, age: "modern" } as Wear), mine = d.pieces.flatMap(p => (p.name === piece && "skin" in p ? [p.skin] : [])); expect(mine.length).toBeGreaterThan(0);
    const cloth = d.covers.flatMap(c => Array.from({ length: c.points.length / 3 }, (_, i) => new V3().fromArray(c.points, i * 3)));
    const sides = new Set<string>();
    for (const k of mine) {
      for (const v of k.points) expect(Number.isFinite(v)).toBe(true);
      // It lies on the cloth, and no triangle is stretched.
      const points = Array.from({ length: k.points.length / 3 }, (_, i) => new V3().fromArray(k.points, i * 3)), near = points.filter(p => cloth.some(c => c.distanceToSquared(p) < 0.018 ** 2)); expect(near.length).toBeGreaterThan(0);
      for (const p of near) sides.add(p.z > 0 ? "right" : "left");
      for (let t = 0; t < k.tris.length; t += 3) { const [a, b, c] = [0, 1, 2].map(n => points[k.tris[t + n]!]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]; expect(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))).toBeLessThan(0.08); }
    }
    // Left and right lapels are two pieces; together they cover both sides.
    expect(sides.size).toBe(2);
  }, 30_000);
});
