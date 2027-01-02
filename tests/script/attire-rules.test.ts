import { describe, expect, it } from "vitest";
import { checkHistoricalAttire } from "../../src/script/attireRules.js";

describe("research-backed global historical attire validation", () => {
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

  it("enforces universal era chronology locks for ancient and medieval scenes worldwide", () => {
    const ancientErrs = checkHistoricalAttire("s2", "ancient", "Ancient Rome Julius Caesar", [
      {
        id: "senator",
        role: "leader",
        appearance: {
          headwear: { style: "top-hat" },
          upperClothing: { style: "doublet", color: "#8E2F25" },
          accessories: [{ style: "epaulettes" }],
        },
      } as any,
    ]);
    expect(ancientErrs.some(e => e.includes('post-ancient headwear "top-hat"'))).toBe(true);
    expect(ancientErrs.some(e => e.includes('post-ancient upper garment "doublet"'))).toBe(true);
    expect(ancientErrs.some(e => e.includes('18th/19th-c. "epaulettes"'))).toBe(true);

    const medievalErrs = checkHistoricalAttire("s3", "medieval", "Viking raid in England", [
      {
        id: "raider",
        role: "soldier",
        appearance: {
          headwear: { style: "tricorne" },
          footwear: { style: "waraji", color: "#8A7A5E" },
        },
      } as any,
    ]);
    expect(medievalErrs.some(e => e.includes('post-medieval headwear "tricorne"'))).toBe(true);
    expect(medievalErrs.some(e => e.includes('Japanese "waraji" in a European'))).toBe(true);
  });

  it("validates East Asian regions (Joseon Korea, Imperial China, Mongol Empire)", () => {
    const badKorea = checkHistoricalAttire("s8", "early-modern", "Yi Sun-sin Joseon Korea", [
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
    expect(badKorea.some(e => e.includes('Western headwear "wide-brim"'))).toBe(true);
    expect(badKorea.some(e => e.includes('non-Korean upper garment "doublet"'))).toBe(true);
    expect(badKorea.some(e => e.includes('European "cape"'))).toBe(true);
    expect(badKorea.some(e => e.includes('Western "epaulettes"'))).toBe(true);

    const goodKorea = checkHistoricalAttire("s8", "early-modern", "Yi Sun-sin Joseon Korea", [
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
    expect(goodKorea).toEqual([]);

    const badMongol = checkHistoricalAttire("s4", "medieval", "Genghis Khan Mongol Empire", [
      {
        id: "rider",
        role: "soldier",
        appearance: { upperClothing: { style: "samurai-do", color: "#442222" } },
      } as any,
    ]);
    expect(badMongol.some(e => e.includes('Mongol Empire setting'))).toBe(true);
  });

  it("validates Middle East (Ottoman), South Asia (Mughal), Southeast Asia (Majapahit/Khmer), Africa (Mali/Zulu), Americas (Aztec/Inca), and Oceania (Polynesia)", () => {
    const badOttoman = checkHistoricalAttire("s5", "renaissance", "Ottoman Empire Sultan Constantinople", [
      {
        id: "vizier",
        role: "leader",
        appearance: { headwear: { style: "morion" }, upperClothing: { style: "kimono", color: "#8E2F25" } },
      } as any,
    ]);
    expect(badOttoman.some(e => e.includes('Islamic/Ottoman/Persian'))).toBe(true);

    const goodOttoman = checkHistoricalAttire("s5", "renaissance", "Ottoman Empire Sultan Constantinople", [
      {
        id: "vizier",
        role: "leader",
        appearance: {
          headwear: { style: "turban", color: "#F7F4EC" },
          upperClothing: { style: "robe", color: "#8E2F25" },
          lowerClothing: { style: "trousers", color: "#2A211B" },
          footwear: { style: "boots", color: "#3B2416" },
        },
      } as any,
    ]);
    expect(goodOttoman).toEqual([]);

    const badMughal = checkHistoricalAttire("s6", "early-modern", "Akbar Mughal Empire India", [
      {
        id: "courtier",
        role: "leader",
        appearance: { headwear: { style: "gat" }, lowerClothing: { style: "hakama", color: "#333333" } },
      } as any,
    ]);
    expect(badMughal.some(e => e.includes('South Asian setting'))).toBe(true);

    const badAfrica = checkHistoricalAttire("s7", "medieval", "Mansa Musa Mali Empire Timbuktu", [
      {
        id: "noble",
        role: "leader",
        appearance: { headwear: { style: "kabuto" } },
      } as any,
    ]);
    expect(badAfrica.some(e => e.includes('African setting'))).toBe(true);

    const badOceania = checkHistoricalAttire("s9", "early-modern", "Polynesian Hawaii chief", [
      {
        id: "chief",
        role: "leader",
        appearance: { upperClothing: { style: "doublet", color: "#442222" } },
      } as any,
    ]);
    expect(badOceania.some(e => e.includes('Polynesian/Oceanic setting'))).toBe(true);
  });

  it("supports multi-culture contact scenes (e.g. Spanish + Aztec) without false positives while still rejecting anachronisms", () => {
    const okContact = checkHistoricalAttire("s10", "renaissance", "1521 Spanish conquistadors and Aztec Tenochtitlan", [
      {
        id: "conquistador",
        role: "soldier",
        appearance: {
          headwear: { style: "morion" },
          upperClothing: { style: "doublet", color: "#333333" },
        },
      } as any,
    ]);
    expect(okContact).toEqual([]);

    const badContact = checkHistoricalAttire("s10", "renaissance", "1521 Spanish conquistadors and Aztec Tenochtitlan", [
      {
        id: "oops",
        role: "soldier",
        appearance: { headwear: { style: "top-hat" } },
      } as any,
    ]);
    expect(badContact.some(e => e.includes('"top-hat"'))).toBe(true);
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
