import { describe, expect, it } from "vitest";
import { checkHistoricalAttire } from "../../src/script/attireRules.js";

describe("research-backed historical attire validation", () => {
  it("rejects modern headwear, upper/lower garments, footwear, eyewear, and props in pre-1900 eras", () => {
    const errs = checkHistoricalAttire("s1", "early-modern", "1592 Joseon Korea", [
      {
        id: "modern_oops",
        role: "soldier",
        appearance: {
          headwear: { style: "cap" },
          upperClothing: { style: "hoodie", color: "#222222" },
          lowerClothing: { style: "shorts", color: "#222222" },
          footwear: { style: "sneakers", color: "#FFFFFF" },
          facialFeatures: { eyewear: "sunglasses" },
          weaponOrProp: { style: "smartphone" },
        },
      } as any,
    ]);
    expect(errs.some(e => e.includes('modern headwear "cap"'))).toBe(true);
    expect(errs.some(e => e.includes('modern upper garment "hoodie"'))).toBe(true);
    expect(errs.some(e => e.includes('modern lower garment "shorts"'))).toBe(true);
    expect(errs.some(e => e.includes('modern footwear "sneakers"'))).toBe(true);
    expect(errs.some(e => e.includes('modern eyewear "sunglasses"'))).toBe(true);
    expect(errs.some(e => e.includes('modern prop "smartphone"'))).toBe(true);
  });

  it("rejects Western hats, European capes, doublets, and epaulettes in Joseon Korea while accepting gat + hanbok", () => {
    const bad = checkHistoricalAttire("s8", "early-modern", "Yi Sun-sin Joseon Korea", [
      {
        id: "kim",
        role: "leader",
        appearance: {
          headwear: { style: "wide-brim" },
          upperClothing: { style: "doublet", color: "#552222" },
          outerwear: { style: "cape", color: "#552222" },
          accessories: [{ style: "epaulettes" }],
        },
      } as any,
    ]);
    expect(bad.some(e => e.includes('Western headwear "wide-brim"'))).toBe(true);
    expect(bad.some(e => e.includes('non-Korean upper garment "doublet"'))).toBe(true);
    expect(bad.some(e => e.includes('European "cape"'))).toBe(true);
    expect(bad.some(e => e.includes('Western "epaulettes"'))).toBe(true);

    const good = checkHistoricalAttire("s8", "early-modern", "Yi Sun-sin Joseon Korea", [
      {
        id: "kim",
        role: "leader",
        appearance: {
          headwear: { style: "gat", color: "#1F1D1B", trimColor: "#D9A93C" },
          upperClothing: { style: "robe", color: "#8E2F25" },
          lowerClothing: { style: "robe-skirt", color: "#3F3228" },
          outerwear: { style: "sash", color: "#D9A93C" },
          footwear: { style: "shoes", color: "#2A211B" },
        },
      } as any,
    ]);
    expect(good).toEqual([]);
  });

  it("allows modern garments when scene era is modern", () => {
    const ok = checkHistoricalAttire("s18", "modern", "Yi Sun-sin Mobile Legends gamer", [
      {
        id: "gamer",
        role: "citizen",
        appearance: {
          upperClothing: { style: "hoodie", color: "#2563EB" },
          footwear: { style: "sneakers", color: "#F8FAFC" },
        },
      } as any,
    ]);
    expect(ok).toEqual([]);
  });
});
