import { test, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main as newVideoMain } from "../../src/cli/new-video.js";
import { BIO_PROP_TYPES, SPACE_PROP_TYPES, UNDERWATER_PROP_TYPES, ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { checkScriptJson, isMicroscopicScene, isSpaceScene, isUnderwaterScene, sceneWarnings } from "../../src/script/checks.js";
import { collectSceneObstacles } from "../../remotion/lib/obstacles3d.js";
import { layoutCallouts3d, projectWorldPoint } from "../../remotion/lib/callouts3d.js";
import { sceneTransitionStyle, transitionFrames } from "../../remotion/lib/transitions.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";

test("new-video creates brief.md without Mode: line in unified single mode", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-three-"));
  try {
    const out: string[] = [], err: string[] = [];
    expect(newVideoMain(["Roman Empire"], { root, today: "2026-11-29", log: s => out.push(s), err: s => err.push(s) })).toBe(0);
    const brief = readFileSync(join(root, "videos/kahit-ano-tl/roman-empire/brief.md"), "utf8");
    expect(brief).toContain("Topic: Roman Empire");
    expect(brief).not.toContain("Mode:");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("ScriptJsonSchema parses scene3d with setPieces, follow-actor, and 3D character choreography", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const extended = structuredClone(base);
  extended.scenes[0].scene3d = {
    ground: { kind: "cobble" },
    lighting: "noir",
    camera: "follow-actor",
    followTarget: "driver",
    props: [{ type: "tree", x: 0, z: -6, scale: 1.5 }],
    setPieces: [
      {
        name: "highway-sign",
        pos: [3, 0, -4],
        parts: [
          { shape: "cylinder", size: [0.2, 3, 0.2], pos: [0, 1.5, 0], color: "#64748B" },
          { shape: "sign", size: [2.4, 0.9, 0.12], pos: [0, 3.1, 0], color: "#FEF08A", text: "WATCH OUT" },
        ],
      },
    ],
  };
  extended.scenes[0].characters = [
    {
      id: "driver",
      role: "citizen",
      expression: "focused" === "focused" ? "determined" : "neutral",
      action: "running",
      position: "center",
      choreography: [
        { atPct: 0, x: -3, z: 2, mode: "walk" },
        { atPct: 1, x: 3, z: -2, mode: "sprint" },
      ],
      reactions: [{ atPct: 0.6, expression: "shocked", action: "gasp" }],
    },
  ];
  expect(ScriptJsonSchema.safeParse(extended).success).toBe(true);
});

test("checkScriptJson requires scene3d or geoMap on non-outro scenes and validates followTarget", () => {
  const dir = "tests/fixtures/video-ok";
  const channel = loadChannel("channels/wizzy-en/channel.json");
  const templates = loadTemplates();
  const researchMd = readFileSync(`${dir}/research.md`, "utf8");
  const scriptMd = { ...parseScriptMd(readFileSync(`${dir}/script.md`, "utf8")), status: "approved" as const };
  const j = JSON.parse(readFileSync(`${dir}/script.json`, "utf8"));
  delete j.scenes[0].scene3d;
  j.scenes[2].scene3d.camera = "follow-actor";
  j.scenes[2].scene3d.followTarget = "missing-hero";

  const errs = checkScriptJson(j, { channel, templates, scriptMd, researchMd });
  expect(errs).toContainEqual(expect.stringMatching(/^scene s1: must include scene3d or geoMap/));
  expect(errs).toContainEqual(expect.stringMatching(/^scene s3: followTarget "missing-hero" does not match/));
  expect(errs.some(e => e.includes("scene s5"))).toBe(false);
});

test("scene3d.practicals accepts up to 4 light sources and rejects 5", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const lamp = { type: "lamp", pos: [1, 1.6, -2] };
  const withN = (n: number) => {
    const j = structuredClone(base);
    j.scenes[0].scene3d = { enclosure: { type: "room" }, lighting: "night", camera: "static", practicals: Array.from({ length: n }, () => lamp) };
    return ScriptJsonSchema.safeParse(j).success;
  };
  expect(withN(4)).toBe(true);
  expect(withN(5)).toBe(false);
  const j = structuredClone(base);
  j.scenes[0].scene3d = { enclosure: { type: "room" }, lighting: "night", camera: "static", practicals: [{ type: "flashlight", pos: [0, 1.5, 1], target: [1, 0, 0], color: "#FFF1C1", intensity: 2 }] };
  expect(ScriptJsonSchema.safeParse(j).success).toBe(true);
});

test("characters and reaction beats accept lookAt; scripts without it still parse", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  expect(ScriptJsonSchema.safeParse(base).success).toBe(true);
  const j = structuredClone(base);
  j.scenes[0].scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "static" };
  j.scenes[0].characters = [
    { id: "hero", role: "citizen", lookAt: "camera" },
    { id: "boss", role: "executive", lookAt: "hero", reactions: [{ atPct: 0.5, expression: "angry", lookAt: "speaker" }] },
  ];
  const r = ScriptJsonSchema.safeParse(j);
  expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  const chars = r.data!.scenes[0]!.characters!;
  expect(chars[0]!.lookAt).toBe("camera");
  expect(chars[1]!.lookAt).toBe("hero");
  expect(chars[1]!.reactions![0]!.lookAt).toBe("speaker");
});

test("a reaction beat needs exactly one of atPct or atWord", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const withBeat = (beat: object) => {
    const j = structuredClone(base);
    j.scenes[0].characters = [{ role: "citizen", reactions: [beat] }];
    return ScriptJsonSchema.safeParse(j).success;
  };
  expect(withBeat({ atWord: 3, expression: "shocked" })).toBe(true);
  expect(withBeat({ atPct: 0.5, expression: "shocked" })).toBe(true);
  expect(withBeat({ atPct: 0.5, atWord: 3 })).toBe(false);
  expect(withBeat({ expression: "shocked" })).toBe(false);
});

test("scene3d.shots: up to 4, each with exactly one of atPct/atWord", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const withShots = (shots: object[]) => {
    const j = structuredClone(base);
    j.scenes[0].scene3d = { enclosure: { type: "room" }, lighting: "day", camera: "dolly-in", shots };
    return ScriptJsonSchema.safeParse(j).success;
  };
  expect(withShots([{ atWord: 3, camera: "close-up-push", shot: "CU" }, { atPct: 0.7, camera: "orbit-left", followTarget: "hero" }])).toBe(true);
  expect(withShots(Array.from({ length: 5 }, (_, i) => ({ atPct: i / 5, camera: "static" })))).toBe(false);
  expect(withShots([{ camera: "static" }])).toBe(false);
  expect(withShots([{ atPct: 0.5, atWord: 2, camera: "static" }])).toBe(false);
});

test("microscopic & internal-body schema: fluid/vessel enclosures, tissue/none grounds, micro-particles, bio props, and organic materials", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].scene3d = {
    enclosure: { type: "vessel", wallColor: "#8F1D2C", trimColor: "#B93245", radius: 6, pulseRate: 1.2 },
    ground: { kind: "none" },
    weather: "micro-particles",
    lighting: "dramatic",
    camera: "dolly-in",
    props: BIO_PROP_TYPES.map((type, i) => ({ type, x: i - 3, y: 0.5, z: -2 - i * 0.4, scale: 1 })),
    setPieces: [
      {
        name: "organelle-pod",
        pos: [0, 1.2, -3],
        parts: [
          { shape: "sphere", size: [1.4, 1.4, 1.4], pos: [0, 0, 0], color: "#38BDF8", material: "membrane" },
          { shape: "capsule", size: [0.4, 0.8, 0.4], pos: [0.3, 0, 0], color: "#B84A5E", material: "tissue" },
        ],
      },
    ],
  };
  j.scenes[0].characters = [];
  j.scenes[1].scene3d = {
    enclosure: { type: "fluid" },
    ground: { kind: "tissue", color: "#B84A5E" },
    weather: "micro-particles",
    lighting: "day",
    camera: "orbit-left",
    props: [{ type: "cell", x: 0, z: -2, scale: 1.2 }],
  };

  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  const sc0 = parsed.data!.scenes[0]!.scene3d!;
  expect(isMicroscopicScene(sc0)).toBe(true);
  // Bio props should be non-blocking in ground obstacle collection
  expect(collectSceneObstacles({ ...sc0, camera: "static", setPieces: [] }, 0)).toEqual([]);
});

test("sceneWarnings allows pure bio hooks without characters and warns on aerial drone cameras inside a vessel", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].characters = [];
  j.scenes[0].scene3d = {
    enclosure: { type: "vessel", radius: 6, pulseRate: 1 },
    weather: "micro-particles",
    lighting: "dramatic",
    camera: "dolly-in",
    shots: [{ atPct: 0.4, camera: "orbit-left" }],
    props: [
      { type: "red-blood-cell", x: -1.5, z: -2, scale: 1 },
      { type: "virus", x: 0.4, z: -2.5, scale: 1.1 },
    ],
  };
  const okWarnings = sceneWarnings(j);
  expect(okWarnings.some(w => w.includes("no one is on screen"))).toBe(false);
  expect(okWarnings.some(w => w.includes("vessel tunnel"))).toBe(false);

  j.scenes[0].scene3d.camera = "drone-pull-away";
  const badWarnings = sceneWarnings(j);
  expect(badWarnings.some(w => w.includes("vessel tunnel"))).toBe(true);
});

test("anatomy silhouette, organ props, micro_dive transition, and 3D world-space callout layout", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].scene3d = {
    enclosure: { type: "fluid" },
    lighting: "day",
    camera: "dolly-in",
    props: [
      { type: "body-silhouette", highlightOrgan: "heart", x: 0, z: -2, scale: 1 },
      { type: "organ-heart", x: -2, z: -3, scale: 1 },
      { type: "organ-lungs", x: 2, z: -3, scale: 1 },
      { type: "organ-brain", x: -1, z: -4, scale: 1 },
      { type: "organ-digestive", x: 1, z: -4, scale: 1 },
    ],
    callouts: [
      { target: [0.1, 2.2, -2], label: "Heart", sublabel: "Pumps oxygenated blood", side: "right", color: "#EF4444", atWord: 2 },
      { target: [0.0, 2.3, -2], label: "Lungs", side: "right", color: "#FB7185", atPct: 0.1 },
    ],
  };
  j.scenes[1].transition = "micro_dive";
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);

  // micro_dive overlap & styles
  expect(transitionFrames("micro_dive", 30)).toBe(14);
  const outStyle = sceneTransitionStyle("micro_dive", "out", 0.5, 1080, 1920);
  const inStyle = sceneTransitionStyle("micro_dive", "in", 0.5, 1080, 1920);
  expect(outStyle.transform).toContain("scale(");
  expect(inStyle.clipPath).toContain("circle(");

  // 3D callout projection + anti-overlap on same side
  const pose = { pos: [0, 1.8, 5] as [number, number, number], lookAt: [0, 1.8, -2] as [number, number, number], up: [0, 1, 0] as [number, number, number], fov: 42, roll: 0 };
  const centerPt = projectWorldPoint([0, 1.8, -2], pose, 1080, 1920);
  expect(centerPt).not.toBeNull();
  expect(centerPt!.x).toBeCloseTo(540, 0);
  expect(centerPt!.y).toBeCloseTo(960, 0);

  const placed = layoutCallouts3d(
    [
      { target: [0.1, 2.2, -2], label: "Heart", side: "right", atPct: 0 },
      { target: [0.1, 2.25, -2], label: "Aorta", side: "right", atPct: 0 },
    ],
    pose,
    1080,
    1920,
    0.5,
  );
  expect(placed).toHaveLength(2);
  expect(Math.abs(placed[1]!.boxY - placed[0]!.boxY)).toBeGreaterThanOrEqual(100);
});

// A scene holds at most 16 props, so the cosmic ones are checked in two halves.
test.each([[0, 9], [9, 99]])("outer-space schema: space enclosure, space-dust weather, cosmic props %i to %i, and pure cosmic hooks", (from, to) => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].characters = [];
  j.scenes[0].scene3d = {
    enclosure: { type: "space" },
    weather: "space-dust",
    lighting: "dramatic",
    camera: "orbit-left",
    shots: [{ atPct: 0.4, camera: "dolly-in" }],
    props: SPACE_PROP_TYPES.slice(from, to).map((type, i) => ({
      type,
      ...(type === "planet" ? { planetStyle: "ringed" as const, hasRing: true } : {}),
      x: i - 4,
      y: 0.5,
      z: -3 - i * 0.4,
      scale: 1,
    })),
  };
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  const sc0 = parsed.data!.scenes[0]!.scene3d!;
  expect(isSpaceScene(sc0)).toBe(true);
  expect(collectSceneObstacles({ ...sc0, camera: "static", setPieces: [] }, 0)).toEqual([]);
  const warnings = sceneWarnings(j);
  expect(warnings.some(w => w.includes("no one is on screen"))).toBe(false);
});

test("underwater schema: underwater enclosure, seabed ground, bubbles weather, all 10 marine props, and pure marine hooks", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].characters = [];
  j.scenes[0].scene3d = {
    enclosure: { type: "underwater" },
    ground: { kind: "seabed" },
    weather: "bubbles",
    lighting: "day",
    camera: "orbit-left",
    shots: [{ atPct: 0.4, camera: "dolly-in" }],
    props: UNDERWATER_PROP_TYPES.map((type, i) => ({
      type,
      x: i - 5,
      y: 0,
      z: -3 - i * 0.4,
      scale: 1,
    })),
  };
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  const sc0 = parsed.data!.scenes[0]!.scene3d!;
  expect(isUnderwaterScene(sc0)).toBe(true);
  expect(collectSceneObstacles({ ...sc0, camera: "static", setPieces: [] }, 0)).toEqual([]);
  const warnings = sceneWarnings(j);
  expect(warnings.some(w => w.includes("no one is on screen"))).toBe(false);
});

test("vehicle interior enclosures: car-interior, aircraft-interior, cockpit, train-interior, and bus-interior parse cleanly, enforce CU/ECU framing, and warn on aerial drone cameras", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  for (const type of ["car-interior", "aircraft-interior", "cockpit", "train-interior", "bus-interior"] as const) {
    const j = structuredClone(base);
    j.scenes[0].scene3d = {
      enclosure: { type },
      lighting: "night",
      camera: "orbit-left",
      shot: "CU",
    };
    const parsed = ScriptJsonSchema.safeParse(j);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(sceneWarnings(j).some(w => w.includes("close-up camera angle"))).toBe(false);

    j.scenes[0].scene3d.shot = "MS";
    expect(sceneWarnings(j).some(w => w.includes("close-up camera angle"))).toBe(true);

    j.scenes[0].scene3d.shot = "CU";
    j.scenes[0].scene3d.camera = "drone-pull-away";
    const badWarnings = sceneWarnings(j);
    expect(badWarnings.some(w => w.includes(type))).toBe(true);
  }
});

test("SetPiecePartSpec accepts expanded PBR world material kinds", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  const newMaterials = ["brick", "plaster", "stucco", "rock", "bark", "roof-tile", "asphalt", "snow", "sand", "foliage", "ceramic", "plastic"] as const;
  j.scenes[0].scene3d = {
    lighting: "day",
    camera: "dolly-in",
    setPieces: [
      {
        name: "pbr-wall-test",
        pos: [0, 0, -3],
        parts: newMaterials.map((mat, i) => ({
          shape: "box",
          size: [0.5, 0.5, 0.5],
          pos: [i * 0.6 - 3, 0.25, 0],
          color: "#9A7B5C",
          material: mat,
        })),
      },
    ],
  };
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
});

test("prison enclosure: parses cleanly, enforces ceiling (never none), and warns when prison scenes use generic room", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].scene3d = {
    enclosure: { type: "prison", wallColor: "#6C665C", trimColor: "#48443D", ceiling: "flat" },
    lighting: "noir",
    camera: "dolly-in",
    shot: "MS",
    setPieces: [
      {
        name: "cell_front_bars",
        pos: [0, 0, 1],
        parts: [{ shape: "cylinder", size: [0.05, 5.4, 0.05], pos: [0, 2.7, 0], color: "#3A3D42", material: "metal" }],
      },
    ],
  };
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  expect(sceneWarnings(j).some(w => w.includes('enclosure.type: "prison"'))).toBe(false);

  // WIDE shot inside prison warns just like indoor rooms
  j.scenes[0].scene3d.shot = "WIDE";
  expect(sceneWarnings(j).some(w => w.includes("WIDE inside an indoor prison"))).toBe(true);

  // Prison scene using generic room enclosure triggers prison rule warning
  j.scenes[0].scene3d.shot = "MS";
  j.scenes[0].scene3d.enclosure = { type: "room", wallColor: "#6C665C", ceiling: "flat" };
  expect(sceneWarnings(j).some(w => w.includes('enclosure.type: "prison"'))).toBe(true);
});

test("ScriptJsonSchema parses new small-object shapes, culinary lathe/organic presets, and PBR food materials", () => {
  const base = JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  const j = structuredClone(base);
  j.scenes[0].scene3d = {
    enclosure: { type: "room" },
    lighting: "day",
    camera: "dolly-in",
    setPieces: [
      {
        name: "culinary_table_test",
        pos: [0, 0.85, 0],
        parts: [
          { shape: "lathe", lathePreset: "plate", size: [0.32, 0.04, 0.32], pos: [0, 0, 0], color: "#F2EDE2", material: "ceramic-glazed" },
          { shape: "sphere", organicPreset: "food-mound", size: [0.18, 0.09, 0.18], pos: [0, 0.04, 0], color: "#F7F4EC", material: "food-grain" },
          { shape: "food-banana-bunch", size: [0.28, 0.18, 0.22], pos: [-0.3, 0, 0], color: "#E9B949", secondaryColor: "#5B7A3E", material: "food-fruit" },
          { shape: "utensil-spoon", size: [0.05, 0.02, 0.22], pos: [0.24, 0, 0], color: "#CBD5E1", material: "brushed-metal" },
          { shape: "bottle-labeled", size: [0.14, 0.36, 0.14], pos: [0.4, 0, 0], color: "#D62828", secondaryColor: "#F4EFE4", material: "food-sauce" },
          { shape: "cookware-pot", size: [0.36, 0.28, 0.36], pos: [-0.5, 0, 0], color: "#A85A3B", material: "terracotta" },
          { shape: "woven-tray", size: [0.42, 0.06, 0.42], pos: [0, 0, -0.35], color: "#C4A26B", material: "wicker" },
        ],
      },
    ],
  };
  const parsed = ScriptJsonSchema.safeParse(j);
  expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
});
