import { describe, expect, it } from "vitest";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import {
  checkSideFacingCoherence,
  findCharacterSightlineBlockers,
  findCharacterToCharacterBlockers,
  findFocusSightlineBlockers,
  findLensCharacterCollisions,
  hiddenOccludingDressingIndices,
  hiddenOccludingPropIndices,
  rayHitsAabb,
} from "../../remotion/lib/sightline.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";
import { parseScene3d } from "../scriptHelpers.js";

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

describe("character-to-character sightlines, lens clearance, and side-view coherence", () => {
  it("flags foreground standing character blocking followTarget judge, but ignores collapsed or laterally offset characters", () => {
    const camPos = [0, 2.5, 1.8] as const;
    const judgeFace = [0, 1.85, -5.15] as const;
    expect(
      findCharacterToCharacterBlockers(camPos, "judge", judgeFace, [
        { charId: "judge", pos: [0, 0, -5.15], seated: true },
        { charId: "yang", pos: [0, 0, 0.48] },
      ]),
    ).toEqual(["yang"]);

    // Lying/collapsed foreground character stays low (height <= 0.65m), leaving judge unobstructed
    expect(
      findCharacterToCharacterBlockers(camPos, "judge", judgeFace, [
        { charId: "judge", pos: [0, 0, -5.15], seated: true },
        { charId: "yang", pos: [0, 0, 0.48], lying: true },
      ]),
    ).toEqual([]);

    // Offset OTS foreground character does not intersect the judge ray
    expect(
      findCharacterToCharacterBlockers([-2.4, 2.5, 2.2], "judge", judgeFace, [
        { charId: "judge", pos: [0, 0, -5.15], seated: true },
        { charId: "yang", pos: [0, 0, 0.48] },
      ]),
    ).toEqual([]);
  });

  it("detects when a showcase orbit lens passes within 1.15u of a standing character", () => {
    const chars = [{ charId: "clerk", pos: [0.85, 0, 0.95] as const }];
    expect(findLensCharacterCollisions([1.05, 1.5, 1.2], chars, 1.15)).toEqual(["clerk"]);
    expect(findLensCharacterCollisions([2.4, 1.5, 1.8], chars, 1.15)).toEqual([]);
  });

  it("detects when a steep right-side camera flips a left-facing character into rear view", () => {
    const gentle = checkSideFacingCoherence("left", "world", [-0.78, 2.17, 9.11], [0.7, 0, 1.1]);
    expect(gentle.flippedToRear).toBe(false);
    expect(gentle.resolvedView).toBe("left");

    const steepRight = checkSideFacingCoherence("left", "world", [3.3, 2.6, 7.1], [0.7, 0, 1.1]);
    expect(steepRight.flippedToRear).toBe(true);
    expect(steepRight.resolvedView).toMatch(/back/);
  });

  it("sceneCamera automatically avoids blocking foreground characters and lens-character collisions, leaving clean shots unchanged", () => {
    // 1. Blocked judge sightline (dolly-in behind defendant) -> resolved pose has zero character blockers
    const courtScene3d = parseScene3d({
      enclosure: { type: "room" },
      camera: "dolly-in",
      shot: "CU",
      followTarget: "judge",
      props: [],
      setPieces: [],
    });
    const courtChars = [
      { ...CharacterSpecSchema.parse({ id: "yang", role: "executive", x: 0, z: 0.48, action: "beg_plead" }), startAction: "beg_plead", startExpression: "worried" } as any,
      { ...CharacterSpecSchema.parse({ id: "judge", role: "leader", x: 0, z: -5.15, action: "sit_idle" }), startAction: "sit_idle", startExpression: "angry" } as any,
    ];
    const courtCam = sceneCamera(
      { scene3d: courtScene3d, characters: courtChars, durationFrames: 90, fps: 30, width: 1080, height: 1920 },
      45,
    );
    expect(
      findCharacterToCharacterBlockers(courtCam.pose.pos, "judge", [0, 1.5, -5.15], [
        { charId: "yang", pos: [0, 0, 0.48] },
        { charId: "judge", pos: [0, 0, -5.15], seated: true },
      ]),
    ).toEqual([]);
    expect(
      findLensCharacterCollisions(courtCam.pose.pos, [
        { charId: "yang", pos: [0, 0, 0.48] },
        { charId: "judge", pos: [0, 0, -5.15], seated: true },
      ]),
    ).toEqual([]);

    // 2. Macro-prop-orbit near clerk -> camera pushed clear (>= 1.15u from clerk)
    const orbitScene3d = parseScene3d({
      enclosure: { type: "room" },
      camera: "macro-prop-orbit",
      focusSetPiece: "safe_box",
      props: [],
      setPieces: [
        {
          name: "safe_box",
          pos: [1.55, 0, -2.0],
          parts: [{ shape: "box", size: [1.0, 1.3, 0.9], pos: [0, 0.65, 0], color: "#333333" }],
        },
      ],
    });
    const clerk = [{ ...CharacterSpecSchema.parse({ id: "clerk", role: "citizen", x: 0.85, z: 0.95, action: "standing" }), startAction: "standing", startExpression: "neutral" } as any];
    for (const f of [0, 30, 60, 89]) {
      const orbitCam = sceneCamera(
        { scene3d: orbitScene3d, characters: clerk, durationFrames: 90, fps: 30, width: 1080, height: 1920 },
        f,
      );
      expect(findLensCharacterCollisions(orbitCam.pose.pos, [{ charId: "clerk", pos: [0.85, 0, 0.95] }], 1.15)).toEqual([]);
    }

    // 3. Clean unobstructed shot stays at its exact nominal z (> 2.5u)
    const cleanScene3d = parseScene3d({
      enclosure: { type: "open" },
      camera: "dolly-in",
      shot: "MS",
      followTarget: "hero",
      props: [],
      setPieces: [],
    });
    const hero = [{ ...CharacterSpecSchema.parse({ id: "hero", role: "citizen", x: 0, z: 0, action: "standing" }), startAction: "standing", startExpression: "happy" } as any];
    const cleanCam = sceneCamera(
      { scene3d: cleanScene3d, characters: hero, durationFrames: 90, fps: 30, width: 1080, height: 1920 },
      45,
    );
    expect(cleanCam.pose.pos[0]).toBeCloseTo(0, 1);
    expect(cleanCam.pose.pos[2]).toBeGreaterThan(2.5);
  });
});
