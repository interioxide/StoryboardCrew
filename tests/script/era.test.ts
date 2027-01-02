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
          ground: { kind: "cobble", color: "#B8A88E" },
          enclosure: { type: "room", wallColor: "#A89880", archStyle: "roman", windows: "stained-glass", ceiling: "none" },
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

  test("rejects vintage/modern era tag and modern skyline/asphalt/dressing/practicals in a medieval scene", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d = {
      ground: { kind: "asphalt", color: "#64748B" },
      backdrop: "skyline",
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
    expect(errs.some(e => e.includes('scene3d.backdrop "skyline" does not match "medieval"'))).toBe(true);
    expect(errs.some(e => e.includes('scene3d.ground.kind "asphalt" is anachronistic'))).toBe(true);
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
        ground: { kind: "asphalt", color: "#64748B" },
        backdrop: "skyline",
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

  test("catches redundant window dressing when modular enclosure already has windows", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d!.enclosure = { type: "room", windows: "stained-glass", archStyle: "roman", ceiling: "none" };
    s.scenes[0]!.scene3d!.dressing = [{ kind: "window", pos: [0, 4, -8] }];
    expect(checkEraAndTime(s).some(e => e.includes('redundant "window" dressing'))).toBe(true);
    s.scenes[0]!.scene3d!.dressing = [];
    expect(checkEraAndTime(s)).toEqual([]);
  });

  test("enforces historical era compatibility for interior window styles", () => {
    const medieval = baseScript();
    medieval.scenes[0]!.scene3d!.enclosure = { type: "room", windows: "panoramic", archStyle: "none", ceiling: "none" };
    expect(checkEraAndTime(medieval).some(e => e.includes('enclosure.windows "panoramic" is anachronistic'))).toBe(true);

    medieval.scenes[0]!.scene3d!.enclosure = { type: "room", windows: "blinds", archStyle: "none", ceiling: "none" };
    expect(checkEraAndTime(medieval).some(e => e.includes('enclosure.windows "blinds" is anachronistic'))).toBe(true);

    medieval.scenes[0]!.scene3d!.enclosure = { type: "room", windows: "arched", archStyle: "roman", ceiling: "vaulted" };
    expect(checkEraAndTime(medieval)).toEqual([]);

    const modern = baseScript();
    modern.topic = "Modern AI office";
    modern.scenes[0]!.narration = "In 2025, an office worker looked out over the city.";
    modern.scenes[0]!.onScreenText = ["2025"];
    modern.scenes[0]!.scene3d!.era = "modern";
    modern.scenes[0]!.scene3d!.enclosure = { type: "room", windows: "panoramic", archStyle: "none", ceiling: "flat" };
    expect(checkEraAndTime(modern)).toEqual([]);
  });

  test("enforces optional desk computer era check and accepts deskStyle presets", () => {
    const medieval = baseScript();
    medieval.scenes[0]!.scene3d!.props = [{ type: "desk", x: 0, z: -2, scale: 1, deskStyle: "conference", hasComputer: true }];
    expect(checkEraAndTime(medieval).some(e => e.includes("hasComputer: true is anachronistic"))).toBe(true);

    medieval.scenes[0]!.scene3d!.props = [{ type: "desk", x: 0, z: -2, scale: 1, deskStyle: "conference", hasComputer: false }];
    expect(checkEraAndTime(medieval)).toEqual([]);

    const modern = baseScript();
    modern.topic = "Modern office meeting";
    modern.scenes[0]!.narration = "In 2025, an office team reviewed plans at the table.";
    modern.scenes[0]!.onScreenText = ["2025"];
    modern.scenes[0]!.scene3d!.era = "modern";
    modern.scenes[0]!.scene3d!.props = [
      { type: "desk", x: -2, z: -2, scale: 1, deskStyle: "modern-table" },
      { type: "desk", x: 2, z: -2, scale: 1, deskStyle: "executive", hasComputer: true },
    ];
    expect(checkEraAndTime(modern)).toEqual([]);
  });

  test("rejects lazy primitive stand-ins for shoes, drums, grains, and held instruments", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d!.setPieces = [
      { name: "red-shoes", pos: [0, 0, -2], parts: [{ shape: "rounded-box", size: [0.12, 0.1, 0.3], pos: [0, 0, 0], color: "#C8242B" }] },
      { name: "stage-drum", pos: [1, 0, -2], parts: [{ shape: "cylinder", size: [0.6, 0.5, 0.6], pos: [0, 0.25, 0], color: "#A8672F" }] },
      { name: "rye-field", pos: [-1, 0, -2], parts: [{ shape: "cone", size: [0.12, 1.3, 0.12], pos: [0, 0.65, 0], color: "#C9B15E" }] },
    ];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes('use shape "shoe"'))).toBe(true);
    expect(errs.some(e => e.includes('use shape "drum"'))).toBe(true);
    expect(errs.some(e => e.includes('use shape "grain-stalk"'))).toBe(true);

    // Sculpted replacements pass cleanly
    s.scenes[0]!.scene3d!.setPieces = [
      { name: "red-shoes", pos: [0, 0, -2], parts: [{ shape: "shoe", size: [0.15, 0.16, 0.36], pos: [0, 0, 0], color: "#C8242B" }] },
      { name: "stage-drum", pos: [1, 0, -2], parts: [{ shape: "drum", size: [0.68, 0.56, 0.68], pos: [0, 0.28, 0], color: "#A8672F" }] },
      { name: "rye-field", pos: [-1, 0, -2], parts: [{ shape: "grain-patch", grainStyle: "ergot-rye", size: [4, 1.3, 2], pos: [0, 0, 0], color: "#C9B15E" }] },
    ];
    expect(checkEraAndTime(s)).toEqual([]);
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

  test("validates built-in flags and rejects unknown flags without flagSpec", () => {
    const ok = baseScript();
    ok.topic = "1960s South Korea and Philippines economy";
    ok.scenes[0]!.narration = "In 1965, Seoul grew rapidly.";
    ok.scenes[0]!.onScreenText = ["Seoul 1965"];
    ok.scenes[0]!.scene3d!.era = "vintage";
    ok.scenes[0]!.scene3d!.backdrop = "skyline";
    ok.scenes[0]!.scene3d!.ground = { kind: "asphalt", color: "#4A4E57" };
    ok.scenes[0]!.scene3d!.props = [{ type: "flag", flag: "south-korea", x: -2, z: -3, scale: 1 }];
    expect(checkEraAndTime(ok)).toEqual([]);

    const unknown = baseScript();
    unknown.scenes[0]!.scene3d!.props = [{ type: "flag", flag: "atlantis", x: -2, z: -3, scale: 1 }];
    expect(checkEraAndTime(unknown).some(e => e.includes("has no built-in renderer and no flagSpec"))).toBe(true);
  });

  test("rejects swapped left/right country flags and copy-pasted crate spam", () => {
    const s = baseScript();
    s.topic = "1960s South Korea and Philippines economy";
    const mkScene = (id: string, phX: number, krX: number, withCrate: boolean) => ({
      ...s.scenes[0]!,
      id,
      narration: "In 1965, Seoul and Manila compared growth.",
      onScreenText: ["1965"],
      scene3d: {
        ...s.scenes[0]!.scene3d!,
        era: "vintage" as const,
        backdrop: "skyline" as const,
        ground: { kind: "asphalt" as const, color: "#4A4E57" },
        props: [
          { type: "flag" as const, flag: "philippines", x: phX, z: -3, scale: 1 },
          { type: "flag" as const, flag: "south-korea", x: krX, z: -3, scale: 1 },
        ],
        dressing: withCrate ? [{ kind: "crate" as const, pos: [1.2, 0, 1.4] as [number, number, number] }] : [],
      },
    });
    s.scenes = [
      mkScene("s1", -2, 2, true),
      mkScene("s2", 2, -2, true),
      mkScene("s3", -2, 2, true),
      mkScene("s4", -2, 2, false),
    ];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes("swapped left/right sides"))).toBe(true);
    expect(errs.some(e => e.includes('"crate" dressing appears in 3/4'))).toBe(true);
  });

  test("rejects town backdrop behind ships on open horizon water", () => {
    const s = baseScript();
    s.topic = "1960s South Korea export port";
    s.scenes[0]!.narration = "In 1961, exports left the harbor.";
    s.scenes[0]!.onScreenText = ["1961 Port"];
    s.scenes[0]!.scene3d!.era = "vintage";
    s.scenes[0]!.scene3d!.backdrop = "town";
    s.scenes[0]!.scene3d!.water = { layout: "horizon" };
    s.scenes[0]!.scene3d!.props = [{ type: "ship", x: 0.8, z: -7.5, scale: 1.4 }];
    expect(checkEraAndTime(s).some(e => e.includes('backdrop "town" places houses in the open ocean'))).toBe(true);
  });

  test("rejects cobble ground on industrial infrastructure and foreground-ots occlusion in 9:16", () => {
    const s = baseScript();
    s.topic = "1960s industrial factory and congress";
    s.scenes[0]!.narration = "In 1965, factories expanded.";
    s.scenes[0]!.onScreenText = ["1965 Factory"];
    s.scenes[0]!.scene3d!.era = "vintage";
    s.scenes[0]!.scene3d!.backdrop = "none";
    s.scenes[0]!.scene3d!.ground = { kind: "cobble", color: "#555555" };
    s.scenes[0]!.scene3d!.props = [{ type: "factory", x: 0, z: -5, scale: 1 }];
    s.scenes[0]!.scene3d!.camera = "foreground-ots";
    s.scenes[0]!.characters = [
      { id: "a", role: "leader", x: -0.9, z: 0, position: "left", expression: "neutral", action: "standing", prop: "none" },
      { id: "b", role: "citizen", x: 0.9, z: 0, position: "right", expression: "neutral", action: "standing", prop: "none" },
    ];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes('ground.kind "cobble" does not match industrial infrastructure'))).toBe(true);
    expect(errs.some(e => e.includes('camera "foreground-ots" in 9:16 portrait occludes'))).toBe(true);
  });

  test("rejects anachronistic crowd wardrobe gear/headwear in pre-modern eras and allows historical gear", () => {
    const s = baseScript();
    s.scenes[0]!.scene3d!.era = "ancient";
    s.scenes[0]!.scene3d!.crowd = [
      {
        pos: [0, -4],
        rows: 2,
        cols: 4,
        wardrobe: {
          clothing: "armor-lamellar",
          headwear: "helmet-modern",
          gear: "rifle",
          shield: "round",
        },
      },
    ];
    const errs = checkEraAndTime(s);
    expect(errs.some(e => e.includes('wardrobe gear "rifle" is anachronistic'))).toBe(true);
    expect(errs.some(e => e.includes('wardrobe headwear "helmet-modern" is anachronistic'))).toBe(true);

    s.scenes[0]!.scene3d!.crowd = [
      {
        pos: [0, -4],
        rows: 2,
        cols: 4,
        wardrobe: {
          clothing: "armor-lamellar",
          headwear: "helmet-chinese",
          cape: "commander-only",
          footwear: "greaves",
          gear: "spear",
          shield: "round",
          accessories: ["pauldrons", "belt-plaque", "sash"],
          trimColor: "#C9A962",
        },
      },
    ];
    expect(checkEraAndTime(s)).toEqual([]);
  });
});
