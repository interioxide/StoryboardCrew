import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { checkScriptJson } from "../../src/script/checks.js";
import { applyBattlefieldStandoff } from "../../remotion/lib/battlefield.js";
import { parseScriptMd } from "../../src/script/scriptMd.js";
import { loadChannel } from "../../src/config/channel.js";
import { loadTemplates } from "../../src/config/templates.js";

const okJson = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
const okMd = () => ({ ...parseScriptMd(readFileSync("tests/fixtures/video-ok/script.md", "utf8")), status: "approved" as const });
const channel = loadChannel("channels/wizzy-en/channel.json");
const templates = loadTemplates();

test("checkScriptJson rejects hand-built ship setPieces on water without real-scale Watercraft3D props", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "dolly-in",
    shot: "WIDE",
    water: { layout: "full" },
    props: [],
    setPieces: [{ name: "flagship_hull", pos: [0, 0, 0], parts: [{ shape: "box", size: [4, 0.5, 2], pos: [0, 0, 0], color: "#6E4A2C" }] }],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes("hand-built ship setPiece"))).toBe(true);
});

test("checkScriptJson allows real-scale panokseon / turtle-ship / atakebune props on water", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "dolly-in",
    shot: "WIDE",
    water: { layout: "full" },
    props: [
      { type: "panokseon", x: 0, z: -2 },
      { type: "turtle-ship", x: -12, z: -10 },
      { type: "atakebune", x: 14, z: -16 },
    ],
    setPieces: [],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes("hand-built ship setPiece"))).toBe(false);
  expect(errs.some(e => e.includes("foreground watercraft"))).toBe(false);
});

test("checkScriptJson rejects miniature foreground watercraft (scale < 0.35)", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "dolly-in",
    shot: "WIDE",
    water: { layout: "full" },
    props: [{ type: "panokseon", x: 0, z: -4, scale: 0.25 }],
    setPieces: [],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes("foreground watercraft") && e.includes("toy"))).toBe(true);
});

test("checkScriptJson rejects Western tall windows in East Asian historical rooms and accepts lattice", () => {
  const doc = okJson();
  doc.topic = "Yi Sun-sin and the Joseon Dynasty";
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "dramatic",
    camera: "dolly-in",
    shot: "MS",
    enclosure: { type: "room", archStyle: "columns", windows: "tall", ceiling: "beamed" },
    props: [],
    setPieces: [],
  };
  const errsBad = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errsBad.some(e => e.includes("Western/modern glass panes"))).toBe(true);

  doc.scenes[1].scene3d.enclosure.windows = "lattice";
  const errsGood = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errsGood.some(e => e.includes("Western/modern glass panes"))).toBe(false);
});

test("checkScriptJson rejects empty battlefield scenes without crowd, projectiles, or fleet props", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "dramatic",
    camera: "dolly-in",
    shot: "WIDE",
    battlefield: { separation: 24, axis: "x" },
    crowd: [],
    projectiles: [],
    props: [],
    setPieces: [],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes("battlefield scene has no opposing crowd, projectiles, or multi-vessel fleet props"))).toBe(true);
});

test("checkScriptJson rejects characters or crowds submerged inside ship decks", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "raking-bow",
    shot: "MS",
    water: { layout: "full" },
    props: [{ type: "panokseon", x: 0, z: -2 }],
    crowd: [{ pos: [-2, -2], y: 0, faction: "ally", rows: 1, cols: 3 }],
    setPieces: [],
  };
  doc.scenes[1].characters = [
    { id: "hero", role: "leader", x: 0, z: -2, y: 0.2, action: "standing" },
  ];
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes('character "hero"') && e.includes("submerged"))).toBe(true);
  expect(errs.some(e => e.includes("crowd[0]") && e.includes("submerged"))).toBe(true);
});

test("checkScriptJson rejects ships colliding with mountain backdrop or intersecting hulls", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "diagonal-sweep",
    shot: "WIDE",
    water: { layout: "horizon" },
    backdrop: "mountains",
    props: [
      { type: "panokseon", x: 0, z: -14 },
      { type: "atakebune", x: 0, z: -10 },
      { type: "atakebune", x: 1.5, z: -10.5 },
    ],
    setPieces: [],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes("collides with mountain backdrop"))).toBe(true);
  expect(errs.some(e => e.includes("hulls physically intersect"))).toBe(true);
});

test("checkScriptJson rejects characters clipping permanent turtle-ship roof and crowds overhanging open water", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "day",
    camera: "raking-bow",
    shot: "MS",
    water: { layout: "full" },
    props: [{ type: "turtle-ship", x: 0, z: -4 }],
    crowd: [{ pos: [0, -14], faction: "ally", rows: 1, cols: 3 }],
    setPieces: [],
  };
  doc.scenes[1].characters = [
    { id: "boarder", role: "soldier", x: 0, z: -4, y: 2.8, action: "sword_swing" },
  ];
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes('clips through "turtle-ship permanent roof"'))).toBe(true);
  expect(errs.some(e => e.includes("overhangs open water"))).toBe(true);
});

test("checkScriptJson requires both ally and enemy crowds plus combat VFX/projectiles on battlefield scenes", () => {
  const doc = okJson();
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "dramatic",
    camera: "diagonal-sweep",
    shot: "WIDE",
    battlefield: { separation: 24, axis: "x" },
    crowd: [{ pos: [-4, -2], faction: "ally", rows: 1, cols: 4 }],
    vfx: [],
    projectiles: [],
    props: [],
    setPieces: [],
  };
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes('must stage BOTH "ally" and "enemy" crowd formations'))).toBe(true);
  expect(errs.some(e => e.includes("requires combat VFX and ballistic projectiles"))).toBe(true);
});

test("checkScriptJson rejects 3+ consecutive flat broadside outdoor scenes", () => {
  const doc = okJson();
  // Ensure 3 consecutive body scenes with flat broadside cameras
  for (let i = 1; i <= 3; i++) {
    if (!doc.scenes[i]) break;
    doc.scenes[i].role = "body";
    doc.scenes[i].scene3d = {
      era: "modern",
      lighting: "day",
      camera: "dolly-in",
      shot: "MS",
      enclosure: { type: "open" },
      props: [],
      setPieces: [],
    };
  }
  const bodyOutdoorCount = doc.scenes.filter((s: any) => s.role === "body" && s.scene3d).length;
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  if (bodyOutdoorCount >= 3) {
    expect(errs.some(e => e.includes("3+ consecutive outdoor scenes use only flat broadside cameras"))).toBe(true);
  }
});

test("applyBattlefieldStandoff never detaches deck-bound sailors or crowds off ships into mid-air over open water", () => {
  const scene3d: any = {
    era: "early-modern",
    lighting: "day",
    camera: "diagonal-sweep",
    shot: "WIDE",
    water: { layout: "full" },
    battlefield: { separation: 24, axis: "x" },
    props: [
      { type: "panokseon", x: -4, z: -3.5, rotY: 2.75, scale: 1 },
      { type: "atakebune", x: 9, z: -19, rotY: -2.65, scale: 0.95 },
    ],
    crowd: [
      { pos: [-4, -3.5], y: 1.86, faction: "ally", rows: 1, cols: 4 },
      { pos: [3.8, -16.2], y: 1.5, faction: "enemy", rows: 1, cols: 3 },
    ],
    setPieces: [],
  };
  const chars: any[] = [
    { id: "admiral", role: "leader", faction: "ally", x: -4, z: -3.5, y: 1.86, action: "pointing" },
    { id: "jp", role: "soldier", faction: "enemy", x: 3.8, z: -16.2, y: 1.5, action: "pointing" },
  ];
  const staged = applyBattlefieldStandoff(scene3d, chars);
  expect(staged.characters[0].x).toBe(-4);
  expect(staged.characters[1].x).toBe(3.8);
  expect(staged.scene3d.crowd![0].pos[0]).toBe(-4);
});

test("checkScriptJson rejects relaxed standing actions in active battles and Western wide-brim hats in Joseon Korea", () => {
  const doc = okJson();
  doc.topic = "Yi Sun-sin and the Joseon Dynasty";
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "dramatic",
    camera: "diagonal-sweep",
    shot: "WIDE",
    battlefield: { separation: 24, axis: "x" },
    crowd: [
      { pos: [-4, -2], faction: "ally", rows: 1, cols: 3, behavior: "watch" },
      { pos: [4, -2], faction: "enemy", rows: 1, cols: 3, behavior: "battle" },
    ],
    vfx: [{ kind: "fire", pos: [0, 1, -2] }],
    projectiles: [{ kind: "arrow", from: [-4, 1.5, -2], to: [4, 1.5, -2], atPct: 0.2, durationPct: 0.4 }],
    props: [],
    setPieces: [],
  };
  doc.scenes[1].characters = [
    {
      id: "soldier_a",
      role: "soldier",
      faction: "ally",
      x: -4,
      z: 0,
      action: "standing",
      appearance: { headwear: { style: "wide-brim", color: "#18181B" } },
    },
  ];
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes('uses relaxed action "standing" during an active battle'))).toBe(true);
  expect(errs.some(e => e.includes('crowd[0] uses relaxed behavior "watch" during an active battle'))).toBe(true);
  expect(errs.some(e => e.includes('wears Western headwear "wide-brim" in a historical Korean setting'))).toBe(true);
});

test("checkScriptJson enforces dead X-X eyes, manned foreground battle ships, and layered battle VFX with splash", () => {
  const doc = okJson();
  doc.scenes[1].narration = "Walang nakaalam na patay na siya.";
  doc.scenes[1].scene3d = {
    era: "early-modern",
    lighting: "night",
    camera: "diagonal-sweep",
    shot: "WIDE",
    water: { layout: "full" },
    battlefield: { separation: 24, axis: "x" },
    props: [
      { type: "panokseon", x: 0, z: -2 },
      { type: "atakebune", x: 14, z: -18 },
    ],
    crowd: [
      { pos: [0, -2], faction: "ally", rows: 1, cols: 3, behavior: "archery" },
      { pos: [20, -2], faction: "enemy", rows: 1, cols: 3, behavior: "battle" },
    ],
    vfx: [{ kind: "fire", pos: [14, 3, -18] }],
    projectiles: [{ kind: "cannonball", from: [0, 2, -2], to: [14, 2, -18], atPct: 0.2, durationPct: 0.4 }],
    setPieces: [],
  };
  doc.scenes[1].characters = [
    { id: "fallen", role: "leader", faction: "ally", x: 0, z: -2, y: 1.86, action: "lying", expression: "sad" },
  ];
  const errs = checkScriptJson(doc, { scriptMd: okMd(), channel, templates });
  expect(errs.some(e => e.includes('must use expression "dead" (X X eyes)'))).toBe(true);
  expect(errs.some(e => e.includes('has zero crew onboard'))).toBe(true);
  expect(errs.some(e => e.includes('needs layered cinematic VFX'))).toBe(true);
  expect(errs.some(e => e.includes('needs "splash" water-droplet VFX'))).toBe(true);
});
