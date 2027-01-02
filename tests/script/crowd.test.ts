import { describe, expect, test } from "vitest";
import { checkEraAndTime } from "../../src/script/era.js";
import { CROWD_BEHAVIORS, CROWD_PROPS, CrowdSchema, type SceneEra, type ScriptJson } from "../../src/script/scriptJson.js";

function scriptWithCrowd(era: SceneEra, crowd: NonNullable<NonNullable<ScriptJson["scenes"][number]["scene3d"]>["crowd"]>): ScriptJson {
  return {
    version: 1,
    slug: "test-crowd",
    topic: era === "modern" || era === "futuristic" ? "A city concert in 2025" : "A crowd gathers in town",
    format: "short-9x16",
    presentation: "cinematic",
    voice: "am_fenrir",
    hook: { text: "A crowd gathers in the square.", measuredSeconds: 2.0 },
    narrationSeconds: 8,
    scenes: [
      {
        id: "s1",
        role: "hook",
        narration: "A crowd gathers in the square.",
        template: "title-card",
        pose: "neutral",
        onScreenText: ["THE SQUARE"],
        templateProps: { title: "THE SQUARE" },
        scene3d: {
          ground: { kind: "cobble", color: "#B8A88E" },
          lighting: "day",
          era,
          camera: "dolly-in",
          props: [],
          setPieces: [],
          crowd,
        },
        characters: [],
      },
    ],
    metadata: {
      title: "A crowd gathers",
      description: "Story\nSources:\n- https://example.com",
      hashtags: ["#history", "#facts", "#shorts"],
      thumbnailText: "CROWD",
    },
  };
}

describe("CrowdSchema", () => {
  test("remains 100% backwards-compatible with legacy crowd specs", () => {
    const legacy = {
      pos: [0, -4] as [number, number],
      rotY: 0.2,
      rows: 3,
      cols: 6,
      spacing: 0.85,
      colors: ["#9A4A3C", "#3F6E8C"],
      behavior: "cheer" as const,
      cheerAtWord: 4,
    };
    const parsed = CrowdSchema.parse(legacy);
    expect(parsed.behavior).toBe("cheer");
    expect(parsed.props).toBeUndefined();
    expect(parsed.lookAt).toBeUndefined();
  });

  test("parses all extended behaviors, handheld props, and focal lookAt", () => {
    for (const behavior of CROWD_BEHAVIORS) {
      for (const props of CROWD_PROPS) {
        const parsed = CrowdSchema.parse({
          pos: [1.5, -5],
          rows: 2,
          cols: 5,
          behavior,
          props,
          lookAt: [0, 1.5],
        });
        expect(parsed.behavior).toBe(behavior);
        expect(parsed.props).toBe(props);
        expect(parsed.lookAt).toEqual([0, 1.5]);
      }
    }
  });

  test("rejects out-of-range lookAt coordinates and unknown props", () => {
    expect(() => CrowdSchema.parse({ pos: [0, -3], lookAt: [80, 0] })).toThrow();
    expect(() => CrowdSchema.parse({ pos: [0, -3], props: "lasers" })).toThrow();
  });
});

describe("crowd era anachronism checks", () => {
  test("blocks props: 'phones' in pre-modern eras", () => {
    for (const era of ["ancient", "medieval", "renaissance", "early-modern", "vintage"] as const) {
      const errs = checkEraAndTime(scriptWithCrowd(era, [{ pos: [0, -4], behavior: "watch", props: "phones" }]));
      expect(errs.some(e => e.includes('crowd props "phones"') && e.includes(era))).toBe(true);
    }
  });

  test("allows props: 'phones' in modern and futuristic eras", () => {
    for (const era of ["modern", "futuristic"] as const) {
      const errs = checkEraAndTime(scriptWithCrowd(era, [{ pos: [0, -4], behavior: "cheer", props: "phones" }]));
      expect(errs.some(e => e.includes('crowd props "phones"'))).toBe(false);
    }
  });

  test("allows historical-safe props (torches, flags, signs) in medieval era", () => {
    for (const props of ["none", "auto", "signs", "flags", "torches"] as const) {
      const errs = checkEraAndTime(scriptWithCrowd("medieval", [{ pos: [0, -4], behavior: "protest", props }]));
      expect(errs.some(e => e.includes("crowd props"))).toBe(false);
    }
  });
});
