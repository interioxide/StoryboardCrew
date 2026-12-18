import { describe, expect, it } from "vitest";
import { CharacterAppearanceSchema, CharacterTattooSchema } from "../../src/script/scriptJson.js";
import { armTattooCoverage, tattoosForPlacement } from "../../remotion/lib/tattoos.js";

describe("2D character tattoos schema and sleeve-aware placement", () => {
  it("validates tattoo schema defaults and placements", () => {
    const parsed = CharacterTattooSchema.parse({ placement: "neck" });
    expect(parsed.style).toBe("blackwork");
    expect(parsed.color).toBe("#1C2228");
    expect(parsed.opacity).toBe(0.84);

    const app = CharacterAppearanceSchema.parse({
      tattoos: [
        { placement: "neck", style: "blackwork" },
        { placement: "both-arms", style: "sleeve" },
      ],
    });
    expect(app.tattoos).toHaveLength(2);
  });

  it("computes arm tattoo coverage from upperClothing.sleeves", () => {
    expect(armTattooCoverage("sleeveless")).toBe("full");
    expect(armTattooCoverage("short")).toBe("forearm");
    expect(armTattooCoverage("rolled")).toBe("forearm");
    expect(armTattooCoverage("full")).toBe("none");
    expect(armTattooCoverage("wide")).toBe("none");
    expect(armTattooCoverage(undefined)).toBe("none");
  });

  it("expands both-arms tattoos to left-arm and right-arm", () => {
    const list = [
      { placement: "neck" as const, style: "blackwork" as const, color: "#1C2228", opacity: 0.84 },
      { placement: "both-arms" as const, style: "sleeve" as const, color: "#1C2228", opacity: 0.84 },
    ];
    expect(tattoosForPlacement(list, "neck")).toHaveLength(1);
    expect(tattoosForPlacement(list, "left-arm")).toHaveLength(1);
    expect(tattoosForPlacement(list, "right-arm")).toHaveLength(1);
    expect(tattoosForPlacement(list, "chest")).toHaveLength(0);
  });
});
