import { describe, expect, it } from "vitest";
import {
  ActorChoreography3dBeatSchema,
  ActorReactionBeatSchema,
  CharacterFacingModeSchema,
  CharacterFacingSchema,
  CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { carryOverCharacters, withCarriedState } from "../../src/script/carryOver.js";
import { parseScene3d } from "../scriptHelpers.js";

const ALL_EIGHT = [
  "front",
  "front-left",
  "left",
  "back-left",
  "back",
  "back-right",
  "right",
  "front-right",
] as const;

describe("8-way character facing schema & carry-over", () => {
  it("accepts all 8 canonical facing values on character, choreography, and reaction schemas", () => {
    for (const dir of ALL_EIGHT) {
      expect(CharacterFacingSchema.parse(dir)).toBe(dir);
      const ch = CharacterSpecSchema.parse({ role: "soldier", facing: dir });
      expect(ch.facing).toBe(dir);
      const wp = ActorChoreography3dBeatSchema.parse({ atPct: 0.5, x: 1, z: -1, facing: dir });
      expect(wp.facing).toBe(dir);
      const rx = ActorReactionBeatSchema.parse({ atPct: 0.5, facing: dir });
      expect(rx.facing).toBe(dir);
    }
  });

  it("accepts facingMode world and screen and rejects invalid facing values", () => {
    expect(CharacterFacingModeSchema.parse("world")).toBe("world");
    expect(CharacterFacingModeSchema.parse("screen")).toBe("screen");
    expect(CharacterSpecSchema.parse({ role: "soldier", facingMode: "screen" }).facingMode).toBe("screen");
    expect(() => CharacterFacingSchema.parse("north")).toThrow();
    expect(() => CharacterFacingSchema.parse("diagonal")).toThrow();
    expect(() => CharacterFacingModeSchema.parse("billboard")).toThrow();
  });

  it("carries 8-way facing and facingMode across continuing scenes in the same place", () => {
    const scene3d = parseScene3d({
      enclosure: { type: "open" },
      ground: { kind: "dirt" },
      camera: "static",
      lighting: "day",
    });
    const char1 = CharacterSpecSchema.parse({
      id: "hero",
      role: "soldier",
      facing: "back-right",
      facingMode: "screen",
      x: 1,
      z: 1,
    });
    const char2 = CharacterSpecSchema.parse({
      id: "hero",
      role: "soldier",
      continues: true,
    });
    const planned = carryOverCharacters([
      { characters: [char1], durationSec: 3, scene3d },
      { characters: [char2], durationSec: 3, scene3d },
    ]);
    expect(planned[1]![0]!.facing).toBe("back-right");
    expect(planned[1]![0]!.facingMode).toBe("screen");

    const script = withCarriedState({
      scenes: [
        { narration: "Scene one text here.", characters: [char1], scene3d },
        { narration: "Scene two text here.", characters: [char2], scene3d },
      ] as any,
    });
    expect(script.scenes[1]!.characters![0]!.facing).toBe("back-right");
    expect(script.scenes[1]!.characters![0]!.facingMode).toBe("screen");
  });
});
