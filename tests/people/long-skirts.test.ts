/** Skirts and dresses reached the ankle until the 1910s, and hold together at that length. */
import { describe, expect, it } from "vitest";
import { dress, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { BODIES, FOLDED, UPRIGHT, wearing, worst } from "./pokes.js";

const long = (w: Wear) => Math.max(...dress(BODIES[1][1], w).pieces.flatMap(p => (p.form === "hanging" ? [p.drape.long] : [])));
describe.each([["a dress", wearing("upperClothing", "dress")], ["a skirt", wearing("lowerClothing", "skirt")]] as const)("%s", (_, w) => {
  it("is long in old times and shorter today", () => { expect(long({ ...w, age: "early-modern" })).toBeGreaterThan(long({ ...w, age: "modern" }) + 0.15); expect(long({ ...w, age: "vintage" })).toBe(long({ ...w, age: "modern" })); });
  it.each([[BODIES[1][0], BODIES[1][1]], [BODIES[2][0], BODIES[2][1]]])("lets nothing through on %s", (_who, s) => {
    expect(worst(s, dress(s, { ...w, age: "early-modern" }), { ...UPRIGHT, ...FOLDED }).map(p => `${p.what} through ${p.cloth}, ${p.pose}: ${p.area.toFixed(0)} cm²`)).toEqual([]);
  }, 30_000);
});
