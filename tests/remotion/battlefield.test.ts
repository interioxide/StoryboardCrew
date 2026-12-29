import { expect, test } from "vitest";
import { applyBattlefieldStandoff, battlefieldExtent, factionCentroid } from "../../remotion/lib/battlefield.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScene3d } from "../scriptHelpers.js";

test("applyBattlefieldStandoff separates ally and enemy armies to requested real-world distance", () => {
  const s3d = parseScene3d({
    lighting: "dramatic",
    camera: "focus-shift",
    battlefield: { separation: 30, axis: "x" },
    crowd: [
      { pos: [-2, -3], faction: "ally", rows: 2, cols: 4 },
      { pos: [2, -3], faction: "enemy", rows: 2, cols: 4 },
    ],
  });
  const chars = [
    CharacterSpecSchema.parse({ id: "zhao_yun", role: "leader", faction: "ally", x: -1.5, z: 0, action: "charge" }),
    CharacterSpecSchema.parse({ id: "cao_cao", role: "leader", faction: "enemy", x: 1.5, z: 0, action: "pointing" }),
  ];

  const res = applyBattlefieldStandoff(s3d, chars);
  const ally = factionCentroid(res.scene3d, res.characters, "ally")!;
  const enemy = factionCentroid(res.scene3d, res.characters, "enemy")!;
  expect(enemy[0] - ally[0]).toBeCloseTo(30, 2);
  expect(res.scene3d.crowd![1]!.pos[0] - res.scene3d.crowd![0]!.pos[0]).toBeGreaterThan(28);
  expect(battlefieldExtent(res.scene3d, res.characters)).toBeGreaterThan(15);
});

test("applyBattlefieldStandoff shifts crowd moveTo alongside pos to preserve travel vector", () => {
  const s3d = parseScene3d({
    lighting: "dramatic",
    camera: "focus-shift",
    battlefield: { separation: 24, axis: "x" },
    crowd: [
      { pos: [-2, 0], faction: "ally", rows: 2, cols: 4 },
      { pos: [2, 0], moveTo: [-4, 0], faction: "enemy", rows: 2, cols: 4, behavior: "march" },
    ],
  });
  const chars = [
    CharacterSpecSchema.parse({ id: "ally_1", role: "soldier", faction: "ally", x: -2, z: 0, action: "standing" }),
    CharacterSpecSchema.parse({ id: "enemy_1", role: "soldier", faction: "enemy", x: 2, z: 0, action: "standing" }),
  ];

  const res = applyBattlefieldStandoff(s3d, chars);
  const enemyCrowd = res.scene3d.crowd![1]!;
  expect(enemyCrowd.pos[0]).toBeCloseTo(12, 2);
  expect(enemyCrowd.moveTo![0]).toBeCloseTo(6, 2);
  expect(enemyCrowd.moveTo![0] - enemyCrowd.pos[0]).toBeCloseTo(-6, 4);
});
