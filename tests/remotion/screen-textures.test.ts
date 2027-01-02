import { describe, expect, test } from "vitest";
import { DEFAULT_SCREEN_HEADERS, resolveScreenContent, type ScreenMotif } from "../../remotion/three/screenTextures.js";

const JARGON_RE = /^(?:system\s*alert|system\s*terminal|terminal|system|analytics|console|cmd|shell|stdout|debug(?:\s*log)?)$/i;

describe("screen texture headers", () => {
  test("default headers for every ScreenMotif avoid technical jargon", () => {
    const entries = Object.entries(DEFAULT_SCREEN_HEADERS) as [ScreenMotif, string][];
    expect(entries.length).toBeGreaterThanOrEqual(12);
    for (const [motif, header] of entries) {
      expect(header.trim().length, `motif ${motif}`).toBeGreaterThan(0);
      expect(JARGON_RE.test(header.trim()), `motif ${motif} header "${header}"`).toBe(false);
    }
  });

  test("preserves explicit title and keeps all lines in bodyLines", () => {
    const res = resolveScreenContent("generic", "WEALTH TAX RULE", ["NO WEALTH TAX", "UNTOUCHED SAVINGS"]);
    expect(res).toEqual({
      header: "WEALTH TAX RULE",
      bodyLines: ["NO WEALTH TAX", "UNTOUCHED SAVINGS"],
    });
  });

  test("promotes first line to header when title is omitted with >= 2 lines on header-bar motifs", () => {
    for (const motif of ["terminal", "alert", "chart", "generic", "code"] as ScreenMotif[]) {
      const res = resolveScreenContent(motif, "  ", ["NO WEALTH TAX", "UNTOUCHED SAVINGS"]);
      expect(res, `motif ${motif}`).toEqual({
        header: "NO WEALTH TAX",
        bodyLines: ["UNTOUCHED SAVINGS"],
      });
    }
  });

  test("falls back to non-jargon default header when title is omitted with 0-1 lines", () => {
    for (const motif of ["terminal", "alert", "chart", "generic", "code"] as ScreenMotif[]) {
      expect(resolveScreenContent(motif, "", [])).toEqual({
        header: DEFAULT_SCREEN_HEADERS[motif],
        bodyLines: [],
      });
      expect(resolveScreenContent(motif, "", ["ONLY ONE LINE"])).toEqual({
        header: DEFAULT_SCREEN_HEADERS[motif],
        bodyLines: ["ONLY ONE LINE"],
      });
    }
  });
});
