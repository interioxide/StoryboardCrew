import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { dress, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { shaped } from "./worn.js";

const V3 = THREE.Vector3, BODIES = [["male", "young", "average"], ["male", "young", "stocky"], ["female", "young", "slim"], ["female", "child", "average"]] as const;
const TOPS = ["t-shirt", "shirt", "hoodie", "uniform-jacket"] as const;
const pointsOf = (p: Float32Array) => Array.from({ length: p.length / 3 }, (_, i) => new V3().fromArray(p, i * 3));
/** Middles of the rows of a strap, 14 points each. */
const middles = (p: Float32Array) => { const all = pointsOf(p); return Array.from({ length: all.length / 14 }, (_, r) => all.slice(r * 14, r * 14 + 14).reduce((a, b) => a.add(b), new V3()).divideScalar(14)); };

describe.each(["backpack", "satchel"] as const)("the strap of a %s", bag => {
  it.each(TOPS)("runs unbroken from the bag, over the shoulder and back to the bag, over a %s", style => {
    for (const [gender, age, build] of BODIES) {
      const who = `${gender} ${age} ${build}`, s = shaped(gender, age, build), d = dress(s, { upperClothing: { style, color: "#AAAAAA" }, accessories: [{ style: bag }] } as Wear), skins = (n: string) => d.pieces.flatMap(p => ("skin" in p && p.name === n ? [p.skin] : []));
      const straps = skins(`${bag} strap`), box = new THREE.Box3().setFromPoints([bag, ...(bag === "backpack" ? ["backpack pad"] : [])].flatMap(n => skins(n).flatMap(k => pointsOf(k.points))));
      expect(straps.length, who).toBe(bag === "backpack" ? 2 : 1);
      for (const k of straps) {
        const line = middles(k.points), long = line.slice(1).reduce((a, p, i) => a + p.distanceTo(line[i]!), 0);
        for (const end of [line[0]!, line.at(-1)!]) expect(box.distanceToPoint(end), `${who}: an end is on the bag`).toBeLessThan(0.012);
        expect(Math.max(...line.slice(1).map((p, i) => p.distanceTo(line[i]!))), `${who}: no gap`).toBeLessThan(0.03);
        expect(long, who).toBeGreaterThan(0.6); expect(long, who).toBeLessThan(1.9);
        // No kink: it never turns tighter than round a curve of 3 centimetres.
        for (let i = 4; i < line.length - 4; i++) { const u = line[i]!.clone().sub(line[i - 3]!), v = line[i + 3]!.clone().sub(line[i]!); expect((u.length() + v.length()) / 2 / u.angleTo(v), `${who}: bend at ${i}`).toBeGreaterThan(0.03); }
        // In front of the chest, and behind the back.
        expect(Math.max(...line.map(p => p.x)), who).toBeGreaterThan(0.06); expect(Math.min(...line.map(p => p.x)), who).toBeLessThan(-0.04);
      }
    }
  }, 60_000);
});
