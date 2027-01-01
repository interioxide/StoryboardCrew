/** Dresses four bodies, between them every gender, age and build, in every item of some slots. */
import { describe, expect, it } from "vitest";
import { dress, type Wear } from "../../remotion/lib/people/wardrobe/dress.js";
import { ITEMS, type Slot } from "../../remotion/lib/people/wardrobe/items.js";
import { shaped } from "./worn.js";

const COLOUR = { color: "#336699" };
/** Trousers only where the item meets them, to save time. */
export const checkFit = (slots: readonly Slot[]) => describe(`fits every gender, age and build: ${slots.join(", ")}`, () => {
  const bodies = { "a girl": shaped("female", "child", "slim"), "a stocky woman": shaped("female", "middle", "stocky"), "an old man": shaped("male", "elder", "slim"), "a young man": shaped("male", "young", "average") };
  for (const i of ITEMS) if (slots.includes(i.slot) && i.name !== "none") it(i.name, () => {
    for (const [who, s] of Object.entries(bodies)) {
      const w = { upperClothing: { style: "shirt", ...COLOUR }, ...(i.slot === "headwear" || i.slot === "accessories" ? {} : { lowerClothing: { style: "trousers", ...COLOUR } }), age: "modern", ...(i.slot === "accessories" ? { accessories: [{ style: i.name }] } : { [i.slot]: { style: i.name, ...COLOUR } }) } as Wear;
      const skins = dress(s, w).pieces.flatMap(p => ("skin" in p ? [p.skin] : [])); expect(skins.length, who).toBeGreaterThan(1);
      let bad = 0; for (const k of skins) for (const v of k.points) if (!Number.isFinite(v)) bad++; expect(bad, who).toBe(0);
    }
  }, 30_000);
});
