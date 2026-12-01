import { test, expect } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main as newVideoMain } from "../../src/cli/new-video.js";
import { ScriptJsonSchema } from "../../src/script/scriptJson.js";
import { checkScriptJson } from "../../src/script/checks.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";

test("new-video creates brief.md without Mode: line in unified single mode", () => {
  const root = mkdtempSync(join(tmpdir(), "nv-three-"));
  try {
    const out: string[] = [], err: string[] = [];
    expect(newVideoMain(["Roman Empire"], { root, today: "2026-11-29", log: s => out.push(s), err: s => err.push(s) })).toBe(0);
    const brief = readFileSync(join(root, "videos/wizzy-en/roman-empire/brief.md"), "utf8");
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
