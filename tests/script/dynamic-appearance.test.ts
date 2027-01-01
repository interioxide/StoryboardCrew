import { ITEMS } from "../../remotion/lib/people/wardrobe/items.js";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CharacterAppearanceSchema,
  FlagSpecSchema,
  EnvPaletteSchema,
  Scene3dSchema } from "../../src/script/scriptJson.js";
import { checkEraAndTime } from "../../src/script/era.js";
import { parseScript } from "../scriptHelpers.js";

function makeBaseScript(era: "renaissance" | "modern" | "futuristic", appearance: unknown) {
  return parseScript({
    version: 1,
    slug: "test-dynamic",
    topic: era === "renaissance" ? "1582 Cagayan Battle" : era === "modern" ? "Modern 2026 Story" : "Future 2150 Mars Base",
    format: "short-9x16",
    presentation: "cinematic",
    voice: "am_fenrir",
    hook: { text: "Test hook.", measuredSeconds: 1.5 },
    narrationSeconds: 20,
    scenes: [
      {
        id: "s1",
        role: "hook",
        narration: "Test line.",
        template: "title-card",
        pose: "idle",
        onScreenText: ["Test"],
        templateProps: { title: "Test", subtitle: "Sub" },
        scene3d: {
          ground: { kind: era === "renaissance" ? "dirt" : "asphalt" },
          lighting: "day",
          camera: "dolly-in",
          era,
          envPalette: {
            skyTop: "#243B4A",
            skyBottom: "#C9B596",
            groundColor: "#5B4432",
            waterColor: "#3A5F5E",
          },
          props: [
            {
              type: "flag",
              flag: "custom",
              flagSpec: {
                layout: "solid",
                colors: ["#F7F4EC", "#C83E2B"],
                emblem: "ragged-saltire",
                emblemColor: "#C83E2B",
              },
              x: -2.4,
              z: -3.2,
              scale: 1,
            },
          ],
          setPieces: [],
        },
        characters: [
          {
            id: "hero",
            role: "soldier",
            expression: "determined",
            action: "pointing",
            prop: "none",
            position: "center",
            appearance,
          },
        ],
      },
    ],
    metadata: {
      title: "Test Title",
      description: "Test description",
      hashtags: ["#shorts"],
      thumbnailText: "TEST",
    },
  });
}

describe("dynamic character appearance, flagSpec, and envPalette", () => {
  it("accepts female character appearance slots (bun, pigtails, headscarf/hijab, eyelashes, lipColor, blouse, dress, filipiniana, skirt)", () => {
    const filipiniana = CharacterAppearanceSchema.parse({
      hairStyle: { style: "bun", color: "#1E1B18" },
      facialFeatures: { eyeShape: "almond", eyelashes: true, lipColor: "#B94A5A", brows: "arched", facialHair: "none" },
      upperClothing: { style: "filipiniana", color: "#F5EFE0", secondaryColor: "#EFE6D0", trimColor: "#D4A438" },
      lowerClothing: { style: "robe-skirt", color: "#8C2D2D", trimColor: "#D4A438" },
      footwear: { style: "shoes", color: "#3B2820" },
    });
    expect(filipiniana.hairStyle?.style).toBe("bun");
    expect(filipiniana.facialFeatures?.eyelashes).toBe(true);
    expect(filipiniana.upperClothing?.style).toBe("filipiniana");

    const modern = CharacterAppearanceSchema.parse({
      hairStyle: { style: "pigtails", color: "#2B2118" },
      headwear: { style: "hijab", color: "#1E3A5F", trimColor: "#E2E8F0" },
      facialFeatures: { eyelashes: true, brows: "arched" },
      upperClothing: { style: "blouse", color: "#F8FAFC", secondaryColor: "#E2E8F0" },
      lowerClothing: { style: "skirt", color: "#334155", trimColor: "#94A3B8" },
    });
    expect(modern.headwear?.style).toBe("hijab");
    expect(modern.lowerClothing?.style).toBe("skirt");

    const dress = CharacterAppearanceSchema.parse({
      headwear: { style: "headscarf", color: "#9A3412" },
      upperClothing: { style: "dress", color: "#2563EB", trimColor: "#FACC15" },
    });
    expect(dress.upperClothing?.style).toBe("dress");

    for (const style of ["long-layered", "half-up", "pixie", "side-braid", "pompadour", "side-part", "buzz", "afro", "side-swept", "curtains"] as const) {
      const h = CharacterAppearanceSchema.parse({ hairStyle: { style, color: "#1F1B18" } });
      expect(h.hairStyle?.style).toBe(style);
    }
  });

  it("accepts historical 1582 modular appearance including accessories and customAccents", () => {
    const parsed = CharacterAppearanceSchema.parse({
      hairStyle: { style: "topknot", color: "#1F1D1B", length: 1.0 },
      headwear: { style: "jingasa", color: "#2D2A26", trimColor: "#E6A835" },
      facialFeatures: { facialHair: "drooping-mustache", eyeShape: "almond", brows: "stern", ageLines: "light", eyewear: "none" },
      upperClothing: { style: "samurai-do", color: "#26313E", secondaryColor: "#4A3A2C", trimColor: "#E6A835", beltColor: "#5B4432" },
      lowerClothing: { style: "hakama", color: "#222A35", trimColor: "#C9B596" },
      footwear: { style: "waraji", color: "#9C7A54" },
      outerwear: { style: "sash", color: "#C83E2B" },
      accessories: [
        { style: "medallion", color: "#E6A835", accentColor: "#C83E2B" },
        { style: "belt-pouch", color: "#5B4432" },
      ],
      weaponOrProp: { style: "katana", color: "#CBD5E1", accentColor: "#5B4432" },
      offhand: { style: "scabbard", color: "#2D2A26" },
      customAccents: [
        { anchor: "torso", shape: "circle", size: [0.14, 0.14], offset: [0, 0.12], color: "#E6A835" },
      ],
    });
    expect(parsed.accessories).toHaveLength(2);
    expect(parsed.headwear?.style).toBe("jingasa");
  });

  it("validates custom FlagSpec and EnvPalette schemas", () => {
    const nobori = FlagSpecSchema.parse({
      layout: "nobori-vertical",
      colors: ["#26313E", "#E6A835"],
      emblem: "circle",
      emblemColor: "#F7F4EC",
    });
    expect(nobori.layout).toBe("nobori-vertical");

    const env = EnvPaletteSchema.parse({
      skyTop: "#1E293B",
      skyBottom: "#94A3B8",
      groundColor: "#4A6B73",
    });
    expect(env.groundColor).toBe("#4A6B73");
  });

  it("passes era checks for period-accurate 1582 appearance and catches modern/futuristic anachronisms", () => {
    const ok1582 = makeBaseScript("renaissance", {
      headwear: { style: "morion", color: "#64748B", trimColor: "#E6A835" },
      upperClothing: { style: "cuirass", color: "#788594", secondaryColor: "#8B6C4E", collar: "ruff" },
      lowerClothing: { style: "breeches", color: "#5B4432" },
      footwear: { style: "boots", color: "#3A2B20" },
      outerwear: { style: "sash", color: "#C83E2B" },
      accessories: [{ style: "rosary", color: "#5B4432", accentColor: "#E6A835" }],
      weaponOrProp: { style: "baton", accentColor: "#5B4432" },
    });
    expect(checkEraAndTime(ok1582)).toEqual([]);

    const bad1582 = makeBaseScript("renaissance", {
      headwear: { style: "cyber-visor", trimColor: "#38BDF8" },
      upperClothing: { style: "hoodie", color: "#334155" },
      footwear: { style: "sneakers", color: "#F7F4EC" },
      weaponOrProp: { style: "smartphone" },
    });
    const errs = checkEraAndTime(bad1582);
    expect(errs.some(e => e.includes("cyber-visor"))).toBe(true);
    expect(errs.some(e => e.includes("hoodie"))).toBe(true);
    expect(errs.some(e => e.includes("sneakers"))).toBe(true);
    expect(errs.some(e => e.includes("smartphone"))).toBe(true);
  });

  it("allows modern and futuristic appearance gear in modern and futuristic eras", () => {
    const modernOk = makeBaseScript("modern", {
      headwear: { style: "cap", color: "#1E293B" },
      upperClothing: { style: "hoodie", color: "#334155" },
      footwear: { style: "sneakers", color: "#F7F4EC" },
      weaponOrProp: { style: "smartphone" },
    });
    expect(checkEraAndTime(modernOk)).toEqual([]);

    const futureOk = makeBaseScript("futuristic", {
      headwear: { style: "cyber-visor", trimColor: "#38BDF8" },
      upperClothing: { style: "exo-suit", color: "#334155", trimColor: "#38BDF8" },
      footwear: { style: "combat-boots", color: "#1E293B" },
      weaponOrProp: { style: "hologram-pad" },
      offhand: { style: "holo-shield" },
    });
    expect(checkEraAndTime(futureOk)).toEqual([]);
  });

  it("handles every CharacterAppearanceSchema style enum value in the 2D character renderers", () => {
    const layersSrc = fs.readFileSync(path.resolve("remotion/three/CharacterAppearanceLayers.tsx"), "utf8");
    const charSrc = fs.readFileSync(path.resolve("remotion/three/Character2D3D.tsx"), "utf8");
    const hairSrc = fs.readFileSync(path.resolve("remotion/lib/hairShapes.ts"), "utf8");
    const combined = `${layersSrc}\n${charSrc}\n${hairSrc}`;

    const groups: Array<[string, readonly string[]]> = [
      ["hairStyle", CharacterAppearanceSchema.shape.hairStyle.unwrap().shape.style.options],
      ["headwear", CharacterAppearanceSchema.shape.headwear.unwrap().shape.style.options],
      ["upperClothing", CharacterAppearanceSchema.shape.upperClothing.unwrap().shape.style.options],
      ["lowerClothing", CharacterAppearanceSchema.shape.lowerClothing.unwrap().shape.style.options],
      ["footwear", CharacterAppearanceSchema.shape.footwear.unwrap().shape.style.options],
      ["outerwear", CharacterAppearanceSchema.shape.outerwear.unwrap().shape.style.options],
      ["weaponOrProp", CharacterAppearanceSchema.shape.weaponOrProp.unwrap().shape.style.options],
      ["offhand", CharacterAppearanceSchema.shape.offhand.unwrap().shape.style.options],
    ];

    const missing: string[] = [];
    for (const [group, options] of groups) {
      for (const opt of options) {
        if (opt === "none") continue;
        if (!combined.includes(`"${opt}"`)) {
          missing.push(`${group}.${opt}`);
        }
      }
    }
    // Only the items that validation keeps out of 2D videos may be missing, and each names a 2D stand-in that is drawn.
    const extra = ITEMS.filter((i) => i.only3d && groups.some(([group]) => group === i.slot));
    expect(missing.sort()).toEqual(extra.map((i) => `${i.slot}.${i.name}`).sort());
    for (const i of extra) expect(combined, `${i.name} stands in as ${i.only3d}`).toContain(`"${i.only3d}"`);
  });

  it("handles every modular ground kind and flora type in Environments.tsx and textures.ts", () => {
    const envSrc = fs.readFileSync(path.resolve("remotion/three/Environments.tsx"), "utf8");
    const texSrc = fs.readFileSync(path.resolve("remotion/three/textures.ts"), "utf8");

    const groundKinds = Scene3dSchema.shape.ground.unwrap().shape.kind.unwrap().options;
    for (const kind of groundKinds) {
      if (kind === "none") continue;
      expect(envSrc).toContain(`${kind}: "${kind}"`);
      expect(texSrc).toContain(`${kind}:`);
    }

    const floraKinds = EnvPaletteSchema.shape.flora.unwrap().options;
    for (const flora of floraKinds) {
      if (flora === "none") continue;
      expect(envSrc).toContain(`"${flora}"`);
    }
  });
});
