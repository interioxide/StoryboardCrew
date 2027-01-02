import { describe, expect, test } from "vitest";
import {
  BADGE_MOTIFS,
  BADGE_SHAPES,
  badgePlaneSize,
  fitCurvedLegendMetrics,
  SEAL_MOTIFS,
} from "../../remotion/lib/badgesSeals.js";
import {
  BADGE_MOTIFS as SCHEMA_BADGE_MOTIFS,
  BADGE_SHAPES as SCHEMA_BADGE_SHAPES,
  CharacterAccessorySchema,
  SEAL_MOTIFS as SCHEMA_SEAL_MOTIFS,
} from "../../src/script/scriptJson.js";

describe("badges and seals metadata & typography", () => {
  test("schema motif and badge registries stay in lockstep with remotion/lib/badgesSeals", () => {
    expect([...SCHEMA_SEAL_MOTIFS]).toEqual([...SEAL_MOTIFS]);
    expect([...SCHEMA_BADGE_SHAPES]).toEqual([...BADGE_SHAPES]);
    expect([...SCHEMA_BADGE_MOTIFS]).toEqual([...BADGE_MOTIFS]);
    expect(SEAL_MOTIFS).toContain("wax");
    expect(SEAL_MOTIFS).toContain("crown");
    expect(SEAL_MOTIFS).toContain("cross-keys");
    expect(SEAL_MOTIFS).toContain("shield");
    expect(SEAL_MOTIFS).toContain("sun-rays");
    expect(SEAL_MOTIFS).toContain("torch");
    expect(SEAL_MOTIFS).toContain("anchor");
  });

  test("CharacterAccessorySchema accepts optional badgeShape and badgeMotif while staying backward-compatible", () => {
    expect(CharacterAccessorySchema.parse({ style: "badge", color: "#E9C46A" })).toEqual({
      style: "badge",
      color: "#E9C46A",
    });
    expect(
      CharacterAccessorySchema.parse({
        style: "badge",
        color: "#E9C46A",
        accentColor: "#1B365D",
        badgeShape: "shield",
        badgeMotif: "scales",
      }),
    ).toMatchObject({ badgeShape: "shield", badgeMotif: "scales" });
  });

  test("fitCurvedLegendMetrics shrinks long institution titles to stay clear of flanking stars", () => {
    const shortTitle = fitCurvedLegendMetrics("OFFICIAL SEAL", 282, true, 36);
    const longTitle = fitCurvedLegendMetrics("REPUBLIC OF THE PHILIPPINES SUPREME COURT", 282, true, 36);
    expect(longTitle.fontPx).toBeLessThan(shortTitle.fontPx);
    expect(longTitle.fontPx).toBeGreaterThanOrEqual(13);
    expect(longTitle.maxArc).toBeLessThan(Math.PI * 0.9);
  });

  test("badgePlaneSize returns distinct aspect ratios for tall badges and compact lapel pins", () => {
    const [rw, rh] = badgePlaneSize("ribbon-medal");
    const [iw, ih] = badgePlaneSize("id-card");
    const [pw, ph] = badgePlaneSize("lapel-pin");
    expect(rh).toBeGreaterThan(rw);
    expect(ih).toBeGreaterThan(iw);
    expect(pw).toBeLessThan(badgePlaneSize("round")[0]);
    expect(pw).toBe(ph);
  });
});
