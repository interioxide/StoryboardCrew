import { expect, test } from "vitest";
import { computeTabletopSetPieceLifts, setPieceLocalMinY } from "../../remotion/lib/setPieceGround.js";
import type { SetPieceSpec } from "../../src/script/scriptJson.js";

test("computeTabletopSetPieceLifts lifts centered lathe bottles/bowls flush onto tabletops without moving already-grounded items or lamps", () => {
  const pieces: SetPieceSpec[] = [
    {
      name: "filipino_dining_table",
      pos: [0, 0, 0.55],
      parts: [
        { shape: "rounded-box", size: [2.5, 0.1, 1.15], pos: [0, 0.82, 0], color: "#7A5638" },
        { shape: "rounded-box", size: [2.3, 0.015, 0.42], pos: [0, 0.88, 0], color: "#D4BC8B" },
      ],
    },
    {
      name: "hero_modern_ketchup_bottle",
      pos: [0, 0.89, 0.55],
      parts: [
        { shape: "lathe", lathePreset: "bottle", size: [0.18, 0.54, 0.18], pos: [0, 0, 0], color: "#D62828" },
        { shape: "cylinder", size: [0.075, 0.06, 0.075], pos: [0, 0.31, 0], color: "#E9B949" },
      ],
    },
    {
      name: "already_grounded_jar",
      pos: [0.5, 0.89, 0.55],
      parts: [
        { shape: "cylinder", size: [0.14, 0.3, 0.14], pos: [0, 0.15, 0], color: "#EFEAE0" },
      ],
    },
    {
      name: "dining_pendant_lamp",
      pos: [0, 2.45, 0.55],
      parts: [
        { shape: "dome", size: [0.54, 0.28, 0.54], pos: [0, 0, 0], color: "#B8935E" },
      ],
    },
  ];

  const lifts = computeTabletopSetPieceLifts(pieces);
  // Table itself never lifts
  expect(lifts[0]).toBe(0);
  // Bottle centered at pos[1]=0.89 with h=0.54 (bottom at 0.62) lifts flush onto runner topY = 0.8875
  expect(setPieceLocalMinY(pieces[1]!)).toBeCloseTo(-0.27, 4);
  expect(pieces[1]!.pos[1] + lifts[1]! + setPieceLocalMinY(pieces[1]!)).toBeCloseTo(0.8875, 4);
  // Already-grounded jar needs zero lift
  expect(lifts[2]).toBe(0);
  // Ceiling pendant lamp is untouched
  expect(lifts[3]).toBe(0);
});

test("computeTabletopSetPieceLifts does not double-lift bottom-grounded SmallObjects3D shapes", () => {
  const pieces: SetPieceSpec[] = [
    {
      name: "lab_workbench",
      pos: [0, 0, 0.5],
      parts: [{ shape: "rounded-box", size: [2.4, 0.1, 0.9], pos: [0, 0.85, 0], color: "#7A5638" }],
    },
    {
      name: "ketchup_bottle_grounded",
      pos: [0, 0.9, 0.5],
      parts: [{ shape: "bottle-labeled", size: [0.16, 0.44, 0.16], pos: [0, 0, 0], color: "#D62828" }],
    },
  ];
  const lifts = computeTabletopSetPieceLifts(pieces);
  expect(setPieceLocalMinY(pieces[1]!)).toBe(0);
  expect(lifts[1]).toBe(0);
});
