import { describe, expect, test } from "vitest";
import { checkEraAndTime, extractYears, inferEraFromText, yearToEra } from "../../src/script/era.js";
import type { ScriptJson } from "../../src/script/scriptJson.js";

function baseScript(overrides: Partial<ScriptJson> = {}): ScriptJson {
  return {
    version: 1,
    slug: "test-era",
    topic: "The Pope Who Put a Dead Pope on Trial",
    format: "short-9x16",
    presentation: "cinematic",
    voice: "am_fenrir",
    hook: { text: "In January 897, Rome put a dead pope on trial.", measuredSeconds: 2.4 },
    narrationSeconds: 10,
    scenes: [
      {
        id: "s1",
        role: "hook",
        narration: "In January 897, Rome put a dead pope on trial.",
        template: "title-card",
        pose: "surprised",
        onScreenText: ["ROME, 897"],
        templateProps: { title: "ROME, 897" },
        scene3d: {
          environment: "basilica",
          lighting: "dramatic",
          era: "medieval",
          camera: "dolly-in",
          props: [],
          setPieces: [],
        },
        characters: [],
      },
    ],
    metadata: {
      title: "The Pope Who Put a Dead Pope on Trial",
      description: "Story\nSources:\n- https://example.com",
      hashtags: ["#history", "#rome", "#shorts"],
      thumbnailText: "DUG UP",
    },
    ...overrides,
  };
}

describe("era inference", () => {
  test("extractYears handles BCE, AD/CE, contextual 3-digit years, and 4-digit years", () => {
    expect(extractYears("Julius Caesar died in 44 BC.")).toContain(-44);
    expect(extractYears("In January 897, Pope Stephen VI held court.")).toContain(897);
    expect(extractYears("The Great Fire of London in 1666.")).toContain(1666);
    expect(extractYears("In 1951 on Punggol Beach.")).toContain(1951);
  });

  test("yearToEra maps years to historical eras", () => {
    expect(yearToEra(-44)).toBe("ancient");
    expect(yearToEra(897)).toBe("medieval");
    expect(yearToEra(1666)).toBe("renaissance");
    expect(yearToEra(1840)).toBe("early-modern");
    expect(yearToEra(1951)).toBe("vintage");
    expect(yearToEra(2025)).toBe("modern");
  });

  test("inferEraFromText falls back to period keywords when no year is present", () => {
    expect(inferEraFromText("A medieval monk in a stone abbey")).toBe("medieval");
    expect(inferEraFromText("Ancient Rome built aqueducts")).toBe("ancient");
  });
});

describe("checkEraAndTime", () => {
  test("passes a period-accurate medieval scene", () => {
    expect(checkEraAndTime(baseScript())).toEqual([]);
  });

  test("rejects vintage/modern era tag and modern courtroom/dressing/practicals in a medieval scene", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d = {
      environment: "courtroom",
      lighting: "dramatic",
      era: "vintage",
      camera: "dolly-in",
      props: [{ type: "trophy", x: 0, z: -2, scale: 1 }],
      setPieces: [],
      dressing: [{ kind: "floor-lamp", pos: [2, 0, -2] }],
      practicals: [{ type: "flashlight", pos: [0, 2, 1] }],
    };
    s.scenes[0]!.characters = [
      {
        id: "stephen",
        role: "leader",
        expression: "angry",
        action: "pointing",
        costume: "suit",
        hair: "cap",
        eyewear: "sunglasses",
        prop: "briefcase",
        position: "left",
      },
    ];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes('scene3d.era is "vintage"'))).toBe(true);
    expect(errs.some(e => e.includes('scene3d.environment "courtroom" does not match "medieval"'))).toBe(true);
    expect(errs.some(e => e.includes('prop "trophy" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('dressing "floor-lamp" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('practical "flashlight" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('costume "suit" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('hair "cap" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('eyewear "sunglasses" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('prop "briefcase" is anachronistic'))).toBe(true);
  });

  test("allows present-day shift scenes inside a historical video", () => {
    const s = baseScript();
    s.scenes.push({
      id: "s2",
      role: "body",
      narration: "Today, visitors in modern Rome walk past the same river.",
      template: "did-you-know",
      pose: "talking",
      onScreenText: ["ROME TODAY"],
      templateProps: { label: "TODAY", fact: "Modern Rome" },
      scene3d: {
        environment: "city",
        lighting: "day",
        era: "modern",
        camera: "dolly-in",
        props: [],
        setPieces: [],
      },
      characters: [],
    });
    expect(checkEraAndTime(s)).toEqual([]);
  });

  test("rejects modern nation-state flags in pre-modern eras and allows historical banners", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d!.props = [{ type: "flag", flag: "germany", x: 2, z: -2, scale: 1 }];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes('modern flag "germany" did not exist in the "medieval" era'))).toBe(true);

    s.scenes[0]!.scene3d!.props = [
      { type: "flag", flag: "east-francia", x: 2, z: -2, scale: 1 },
      { type: "flag", flag: "papal-states", x: -2, z: -2, scale: 1 },
    ];
    expect(checkEraAndTime(s)).toEqual([]);
  });

  test("enforces physical logic for dead, carried, and seated characters", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d!.props = [{ type: "papal-throne", x: 1.4, z: -0.4, scale: 1 }];
    s.scenes[0]!.characters = [
      { id: "corpse", role: "leader", expression: "dead", action: "standing", prop: "none", position: "right", x: 1.4, z: 1.8 },
    ];
    expect(checkEraAndTime(s).some(e => e.includes('cannot use upright action "standing"'))).toBe(true);

    s.scenes[0]!.characters = [
      { id: "corpse", role: "leader", expression: "dead", action: "carried", prop: "none", position: "center", x: 0, z: 2 },
    ];
    expect(checkEraAndTime(s).some(e => e.includes("must be flanked by at least one carrier"))).toBe(true);

    s.scenes[0]!.characters = [
      { id: "corpse", role: "leader", expression: "dead", action: "seated_slumped", prop: "none", position: "right", x: 1.4, z: 1.8 },
    ];
    expect(checkEraAndTime(s).some(e => e.includes("is not sitting on any throne/chair"))).toBe(true);

    // Carried body behind carriers is rejected
    s.scenes[0]!.characters = [
      { id: "c1", role: "worker", expression: "neutral", action: "carry", prop: "none", position: "left", x: -1, z: 2.0 },
      { id: "corpse", role: "leader", expression: "dead", action: "carried", prop: "none", position: "center", x: 0, z: 1.9 },
    ];
    expect(checkEraAndTime(s).some(e => e.includes("is behind its carriers"))).toBe(true);

    // Seated body clipping inside throne base is rejected
    s.scenes[0]!.scene3d!.props = [{ type: "papal-throne", x: 1.4, z: 1.55, scale: 1 }];
    s.scenes[0]!.characters = [
      { id: "corpse", role: "leader", expression: "dead", action: "seated_slumped", prop: "none", position: "right", x: 1.4, z: 1.65 },
    ];
    expect(checkEraAndTime(s).some(e => e.includes("clips inside papal-throne base"))).toBe(true);

    // Properly seated in front of throne base passes
    s.scenes[0]!.characters = [
      { id: "corpse", role: "leader", expression: "dead", action: "seated_slumped", prop: "none", position: "right", x: 1.4, z: 1.88 },
    ];
    expect(checkEraAndTime(s)).toEqual([]);
  });

  test("enforces location-to-environment matching for cemetery, dungeon, and river scenes", () => {
    const s = baseScript();
    s.scenes[0]!.narration = "In January 897, Stephen dug up Formosus from his grave.";
    s.scenes[0]!.scene3d!.environment = "historic-town";
    expect(checkEraAndTime(s).some(e => e.includes('use "cemetery" or "basilica"'))).toBe(true);
    s.scenes[0]!.scene3d!.environment = "cemetery";
    expect(checkEraAndTime(s)).toEqual([]);

    s.scenes[0]!.narration = "He was thrown in prison in 897.";
    s.scenes[0]!.scene3d!.environment = "palace";
    expect(checkEraAndTime(s).some(e => e.includes('use "dungeon"'))).toBe(true);

    s.scenes[0]!.scene3d!.environment = "dungeon";
    s.scenes[0]!.scene3d!.dressing = [{ kind: "window", pos: [0, 4, -8] }];
    expect(checkEraAndTime(s).some(e => e.includes('modern "window" dressing does not belong in a medieval "dungeon"'))).toBe(true);
    s.scenes[0]!.scene3d!.dressing = [];

    s.scenes[0]!.narration = "They threw the body into the Tiber River in 897.";
    s.scenes[0]!.scene3d!.environment = "harbor";
    expect(checkEraAndTime(s).some(e => e.includes('use "riverbank"'))).toBe(true);
  });

  test("rejects direct time-of-day lighting contradictions", () => {
    const night = baseScript();
    night.scenes[0]!.narration = "At midnight in 897, they crept into the crypt.";
    night.scenes[0]!.scene3d!.lighting = "day";
    expect(checkEraAndTime(night).some(e => e.includes("explicitly describes nighttime"))).toBe(true);

    const day = baseScript();
    day.scenes[0]!.narration = "In broad daylight in 897, crowds gathered outside.";
    day.scenes[0]!.scene3d!.lighting = "night";
    expect(checkEraAndTime(day).some(e => e.includes("explicitly describes bright daylight"))).toBe(true);
  });
});
