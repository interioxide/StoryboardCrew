import { describe, expect, it } from "vitest";
import {
  findCharacterSightlineBlockers,
  findFocusSightlineBlockers,
  hiddenOccludingDressingIndices,
  hiddenOccludingPropIndices,
  rayHitsAabb,
} from "../../remotion/lib/sightline.js";

describe("sightline character occlusion protection", () => {
  it("detects when a tall prop sits between the camera and a character", () => {
    const camPos = [0, 1.8, 4.5] as const;
    const sightlines = [{ charId: "worker_mei", camPos, target: [-0.9, 1.25, -1.0] as const }];
    const props = [
      { type: "microchip" as const, x: -0.9, y: 0.9, z: 0.6, scale: 0.8 },
      { type: "flag" as const, flag: "china", x: 1.8, y: 0, z: -3.0, scale: 1.0 },
    ];
    const hidden = hiddenOccludingPropIndices(props, sightlines);
    expect(hidden.has(0)).toBe(true);
    expect(hidden.has(1)).toBe(false);
  });

  it("does not hide low tabletops/desks or props behind the character", () => {
    const camPos = [0, 1.8, 4.5] as const;
    const sightlines = [{ charId: "narrator", camPos, target: [0, 1.25, 0.5] as const }];
    const props = [
      { type: "desk" as const, x: 0, y: 0, z: 1.2, scale: 1.0 },
      { type: "microchip" as const, x: 0, y: 0, z: -2.5, scale: 0.8 },
    ];
    const hidden = hiddenOccludingPropIndices(props, sightlines);
    expect(hidden.size).toBe(0);
  });

  it("hides tall dressing items blocking a character sightline while sparing desks", () => {
    const camPos = [0, 1.6, 4.0] as const;
    const sightlines = [{ charId: "host", camPos, target: [0.5, 1.25, 0.0] as const }];
    const dressing = [
      { kind: "plant" as const, pos: [0.3, 0, 1.8] as [number, number, number], scale: 1.2 },
      { kind: "desk" as const, pos: [0.5, 0, 1.0] as [number, number, number], scale: 1.0 },
    ];
    const hidden = hiddenOccludingDressingIndices(dressing, sightlines);
    expect(hidden.has(0)).toBe(true);
    expect(hidden.has(1)).toBe(false);
  });

  it("reports prop, dressing, and tall setPiece blockers for validation", () => {
    const blockers = findCharacterSightlineBlockers(
      {
        props: [{ type: "microchip", x: -0.8, y: 0.9, z: 0.8, scale: 0.8 }],
        dressing: [{ kind: "plant", pos: [1.0, 0, 1.8], scale: 1.2 }],
        setPieces: [
          {
            name: "tall_pillar",
            pos: [0, 0, 2.0],
            parts: [{ shape: "box", size: [0.8, 2.5, 0.8], pos: [0, 1.25, 0], color: "#555555" }],
          },
        ],
      },
      [
        { charId: "c1", camPos: [0, 1.6, 4.5], target: [-0.8, 1.25, -0.5] },
        { charId: "c2", camPos: [0, 1.6, 4.5], target: [1.0, 1.25, -0.5] },
        { charId: "c3", camPos: [0, 1.6, 4.5], target: [0.0, 1.25, -0.5] },
      ],
    );
    expect(blockers).toEqual(
      expect.arrayContaining([
        { charId: "c1", blocker: 'prop 0 "microchip"' },
        { charId: "c2", blocker: 'dressing 0 "plant"' },
        { charId: "c3", blocker: 'setPiece "tall_pillar"' },
      ]),
    );
  });

  it("checks 3D segment AABB bounds accurately", () => {
    expect(rayHitsAabb([0, 1.5, 5], [0, 1.25, -1], [-0.5, 0, 1], [0.5, 2.0, 2])).toBe(true);
    expect(rayHitsAabb([0, 1.5, 5], [0, 1.25, -1], [2.0, 0, 1], [3.0, 2.0, 2])).toBe(false);
  });

  it("detects when a non-focused setPiece encloses or blocks a focusDressing showcase camera", () => {
    const blockers = findFocusSightlineBlockers(
      {
        setPieces: [
          {
            name: "defense-table-empty",
            pos: [0.9, 0, 1.2],
            parts: [{ shape: "box", size: [1.3, 0.78, 0.75], pos: [0, 0.39, 0], color: "#5A3D2B" }],
          },
        ],
      },
      [{ pos: [0.9, 0.7, 1.25], target: [0.9, 0.5, 2.0] }],
      undefined,
      5,
    );
    expect(blockers).toEqual(['setPiece "defense-table-empty"']);
  });
});
