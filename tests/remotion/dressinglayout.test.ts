import { describe, expect, test } from "vitest";
import { dressingBlocksSightline, footprintPush, hiddenShowcaseDressingIndices, layoutDressing, resolveDressingLayout, snapToTabletopY, tabletopSurfaceAt } from "../../remotion/lib/dressing.js";
import { collectSceneObstacles } from "../../remotion/lib/obstacles3d.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import type { DressingItemSpec } from "../../src/script/scriptJson.js";

const item = (kind: DressingItemSpec["kind"], pos: [number, number, number], extra: Partial<DressingItemSpec> = {}) => ({ kind, pos, ...extra }) as DressingItemSpec;
const overlaps = (a: DressingItemSpec, b: DressingItemSpec) =>
  footprintPush(
    { cx: a.pos[0], cz: a.pos[2], ...half(a) },
    { cx: b.pos[0], cz: b.pos[2], ...half(b) },
    0,
  ) !== null;
const FP: Record<string, [number, number]> = { desk: [1.2, 0.55], chair: [0.4, 0.4], crate: [0.5, 0.5], sofa: [1.6, 0.7] };
const half = (d: DressingItemSpec) => ({ hx: FP[d.kind]![0], hz: FP[d.kind]![1], rotY: d.rotY ?? 0 });

describe("dressing layout", () => {
  test("the screenshot case: a chair overlapping a desk is pushed clear, the desk stays put", () => {
    const { items, moves } = resolveDressingLayout([item("desk", [2.4, 0, -1.4]), item("chair", [2.4, 0, -0.6])]);
    expect(items[0]!.pos).toEqual([2.4, 0, -1.4]);
    expect(items[1]!.pos[0]).toBeCloseTo(2.4);
    expect(items[1]!.pos[2]).toBeGreaterThan(-0.6);
    expect(overlaps(items[0]!, items[1]!)).toBe(false);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ index: 1, kind: "chair" });
  });

  test("things on a desk sit exactly on its top and travel with it", () => {
    const { items } = resolveDressingLayout([
      item("sofa", [0, 0, 0]),
      item("desk", [1.0, 0, 0.2]),
      item("mug", [1.3, 1.05, 0.2]),
      item("sticky-note", [0.8, 1.15, 0.2]),
    ]);
    // Desk (smaller than the sofa) moved; the mug and note moved with it and sit on the 1.15 top.
    const dx = items[1]!.pos[0] - 1.0, dz = items[1]!.pos[2] - 0.2;
    expect(Math.hypot(dx, dz)).toBeGreaterThan(0.1);
    expect(items[2]!.pos[0] - 1.3).toBeCloseTo(dx);
    expect(items[2]!.pos[1]).toBeCloseTo(1.15);
    expect(items[3]!.pos[1]).toBeCloseTo(1.15 + 0.125);
  });

  test("rotated footprints use the real oriented overlap", () => {
    const a = { cx: 0, cz: 0, hx: 1, hz: 0.1, rotY: Math.PI / 4 };
    expect(footprintPush(a, { cx: 1.2, cz: 0, hx: 0.1, hz: 0.1, rotY: 0 })).toBeNull();
    expect(footprintPush(a, { cx: 0.3, cz: -0.3, hx: 0.1, hz: 0.1, rotY: 0 })).not.toBeNull();
  });

  test("crowded rows settle without any overlaps, and a clean layout is left untouched", () => {
    const row = [0, 0.5, 1.0, 1.5].map(x => item("crate", [x, 0, 0]));
    const { items } = resolveDressingLayout(row);
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) expect(overlaps(items[i]!, items[j]!)).toBe(false);
    const clean = [item("desk", [0, 0, -1.4]), item("chair", [0, 0, -0.3]), item("mug", [0.3, 1.15, -1.4])];
    expect(resolveDressingLayout(clean).moves).toEqual([]);
  });

  test("rugs, wall items and walls' posters never move", () => {
    const { moves } = resolveDressingLayout([item("rug", [0, 0, 0]), item("sofa", [0, 0, 0]), item("poster", [0, 2.3, -3.4]), item("desk", [0, 0, -3.0])]);
    expect(moves).toEqual([]);
  });

  test("furniture is pushed out of a set piece, and a seated character moves with its chair", () => {
    const s3 = parseScene3d({
      setPieces: [{ name: "counter", pos: [0, 0, 0], parts: [{ shape: "box", size: [2, 1.2, 1], pos: [0, 0.6, 0], color: "#7A4E2D" }] }],
      dressing: [{ kind: "chair", pos: [0, 0, 0.7] }],
    });
    const mia = CharacterSpecSchema.parse({ id: "mia", role: "worker", action: "sit_write", x: 0, z: 0.7 });
    const { scene3d, characters } = layoutDressing(s3, [mia], collectSceneObstacles({ ...s3, dressing: [] }, 0));
    const chair = scene3d.dressing![0]!;
    expect(chair.pos[2]).toBeGreaterThan(0.9 - 1e-6);
    expect(characters[0]!.z).toBeCloseTo(chair.pos[2]);
  });

  test("tabletopSurfaceAt & snapToTabletopY prevent objects from sinking into Desk3D while leaving floor items grounded", () => {
    const props = [{ type: "desk", x: 0, y: 0, z: 0.55, scale: 1 }];
    const top = tabletopSurfaceAt(props, [], 0.45, 0.48);
    expect(top).toBeCloseTo(1.32);
    // Monitor/mug placed too low (e.g. y = 1.15) snaps flush onto the 1.32 Desk3D tabletop
    expect(snapToTabletopY(1.15, top)).toBeCloseTo(1.32);
    expect(snapToTabletopY(0.84, top)).toBeCloseTo(1.32);
    // Floor-level item (e.g. chair at y = 0) stays on the floor
    expect(snapToTabletopY(0, top)).toBe(0);
    // Outside desk footprint returns 0
    expect(tabletopSurfaceAt(props, [], 3.0, 0.48)).toBe(0);
  });
});

import { readFileSync } from "node:fs";
import { sceneWarnings } from "../../src/script/checks.js";
import { parseScene3d } from "../scriptHelpers.js";

describe("layout validation", () => {
  const raw = () => JSON.parse(readFileSync("tests/fixtures/video-ok/script.json", "utf8"));
  test("reports where an overlapping chair renders, and a sitter with no seat", () => {
    const j = raw();
    j.scenes[0].scene3d.dressing = [{ kind: "desk", pos: [2.4, 0, -1.4] }, { kind: "chair", pos: [2.4, 0, -0.6] }];
    j.scenes[0].characters = [{ id: "mia", role: "worker", action: "sit_write", x: -1, z: 0.4 }];
    const w = sceneWarnings(j).join("\n");
    expect(w).toMatch(/dressing 1 "chair" overlapped the desk; it renders at pos \[2\.4, 0, -0\.39\]/);
    expect(w).toMatch(/"mia" sits \(sit_write\) at \(-1, 0\.4\) with no chair/);
    j.scenes[0].scene3d.dressing[1].pos = [2.4, 0, -0.39];
    j.scenes[0].characters[0].x = 2.4;
    j.scenes[0].characters[0].z = -0.39;
    const ok = sceneWarnings(j).join("\n");
    expect(ok).not.toMatch(/dressing 1 "chair"/);
    expect(ok).not.toMatch(/with no chair/);
  });

  test("showcase sightline culling hides a foreground trash-can blocking a showcased object, keeps clear items & focusDressing", () => {
    // Exact s4 case: macro-prop-orbit looking from [1.65, 1.02, 2.05] to pillar at [1.65, 0.45, -0.55].
    const items = [
      item("trash-can", [1.55, 0, 0.75]), // directly between camera and showcased pillar
      item("chair", [0, 0, -0.36]),       // off to the side
      item("plant", [1.65, 0, -2.5]),     // behind the pillar
      item("rug", [1.65, 0, 0.75]),       // flat floor rug never blocks sightline
    ];
    const sightlines = [
      { pos: [0.85, 1.02, 1.92] as const, lookAt: [1.65, 0.45, -0.55] as const },
      { pos: [1.65, 1.02, 2.05] as const, lookAt: [1.65, 0.45, -0.55] as const },
      { pos: [2.45, 1.02, 1.92] as const, lookAt: [1.65, 0.45, -0.55] as const },
    ];
    expect(dressingBlocksSightline(items[0]!, sightlines[1]!.pos, sightlines[1]!.lookAt)).toBe(true);
    expect(dressingBlocksSightline(items[1]!, sightlines[1]!.pos, sightlines[1]!.lookAt)).toBe(false);
    expect(dressingBlocksSightline(items[2]!, sightlines[1]!.pos, sightlines[1]!.lookAt)).toBe(false);
    expect(dressingBlocksSightline(items[3]!, sightlines[1]!.pos, sightlines[1]!.lookAt)).toBe(false);

    const hidden = hiddenShowcaseDressingIndices(items, sightlines);
    expect([...hidden]).toEqual([0]);
    // Never hides the showcased focusDressing item itself.
    expect([...hiddenShowcaseDressingIndices(items, sightlines, 0)]).toEqual([]);
  });

  test("sceneWarnings flags a dressing obstacle blocking a focusSetPiece showcase shot", () => {
    const j = raw();
    j.scenes[0].scene3d.camera = "macro-prop-orbit";
    j.scenes[0].scene3d.focusSetPiece = "pillar";
    j.scenes[0].scene3d.setPieces = [
      { name: "pillar", pos: [1.65, 0, -0.55], parts: [{ shape: "cylinder", size: [0.65, 0.9, 0.65], pos: [0, 0.45, 0], color: "#8EB8CC" }] },
    ];
    j.scenes[0].scene3d.dressing = [{ kind: "trash-can", pos: [1.55, 0, 0.75] }];
    const w = sceneWarnings(j).join("\n");
    expect(w).toMatch(/dressing 0 "trash-can" blocks camera sightline to focusSetPiece "pillar"/);
  });
});
