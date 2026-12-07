import { expect, test } from "vitest";
import { resolveInfoBoardPos } from "../../remotion/lib/infoBoards.js";
import type { InfoBoardSpec, SetPieceSpec } from "../../src/script/scriptJson.js";

test("resolveInfoBoardPos pushes board out of intersecting setPiece and lifts above foreground characters", () => {
  const houseLeft: SetPieceSpec = {
    name: "barangay_house_left",
    pos: [-3.3, 0, -2.8],
    parts: [
      { shape: "rounded-box", size: [2.6, 2.5, 5.2], pos: [0, 1.25, 0], material: "stone", color: "#6F757D" },
      { shape: "box", size: [2.75, 1.9, 5.0], pos: [0.05, 3.45, 0], material: "wood", color: "#5C4B3E" },
    ],
  };
  const board: InfoBoardSpec = {
    variant: "board",
    title: "2016–2022 TALLY",
    lines: ["OPISYAL (PNP/PDEA): 6,252", "HUMAN RIGHTS: 12K–30K"],
    pos: [-1.65, 1.85, -1.6],
    rotY: 0.35,
    scale: 0.95,
  };
  const chars: readonly (readonly [number, number])[] = [
    [-0.95, -0.3],
    [0.95, 0.2],
    [-1.3, -3.2],
  ];

  const [x, y] = resolveInfoBoardPos(board, [houseLeft], chars);
  // Lifted above head height (2.55)
  expect(y).toBeGreaterThanOrEqual(2.55);
  // Pushed right of barangay_house_left's right wall (-3.3 + 0.05 + 2.75/2 = -1.875)
  const boardHalfX = ((2.4 + 0.12) * 0.95 * Math.cos(0.35)) / 2;
  expect(x - boardHalfX).toBeGreaterThan(-1.875);
});

test("resolveInfoBoardPos leaves already-clear boards untouched and never lifts price tags", () => {
  const clearBoard: InfoBoardSpec = {
    variant: "screen",
    title: "THE HAGUE · NOV 2026",
    pos: [1.35, 3.1, -4.3],
    rotY: -0.25,
    scale: 0.85,
  };
  const chars: readonly (readonly [number, number])[] = [[0, -0.5]];
  expect(resolveInfoBoardPos(clearBoard, [], chars)).toEqual([1.35, 3.1, -4.3]);

  const tag: InfoBoardSpec = {
    variant: "tag",
    title: "₱755",
    pos: [0.2, 1.2, -0.5],
  };
  expect(resolveInfoBoardPos(tag, [], [[0.1, 0.2]])).toEqual([0.2, 1.2, -0.5]);
});
