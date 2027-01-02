import { describe, expect, it } from "vitest";
import { findFlagCollisions, resolveFlagCollisions } from "../../remotion/lib/flagClearance.ts";
import { withResolvedDressing } from "../../remotion/lib/stageCast.ts";
import { worldZonesFor } from "../../remotion/lib/worldPlacement.ts";
import type { Prop3dSpec, Scene3dSpec } from "../../src/script/scriptJson.js";

describe("flag collision detection and render-time auto-clearance", () => {
  it("detects a deck flag colliding with a historic ship's mainmast/mainsail and nudges it clear", () => {
    const props: Prop3dSpec[] = [
      { type: "flag", flag: "custom", x: -2.6, y: 1.53, z: -1.4, scale: 1 },
      { type: "ship", x: -0.8, y: -0.55, z: 0.2, rotY: 0, scale: 1 },
    ];
    const issues = findFlagCollisions(props, [], [], "renaissance");
    expect(issues.length).toBe(1);
    expect(issues[0]!.obstacleLabel).toMatch(/mainmast\/mainsail/i);

    const scene3d = {
      water: { layout: "full" },
      lighting: "day",
      era: "renaissance",
      props,
      setPieces: [],
    } as unknown as Scene3dSpec;
    const zones = worldZonesFor(scene3d);
    const cleared = resolveFlagCollisions(props, [], [], zones, "renaissance");
    expect(findFlagCollisions(cleared, [], [], "renaissance")).toEqual([]);
  });

  it("detects flag collisions with characters and tall props and clears them via withResolvedDressing", () => {
    const scene3d = {
      ground: { kind: "grass" },
      lighting: "day",
      era: "modern",
      props: [
        { type: "flag", flag: "PH", x: 0, z: 0, scale: 1 },
        { type: "tree", x: 0.8, z: 0, scale: 1.2 },
      ],
      setPieces: [],
    } as unknown as Scene3dSpec;
    const characters = [{ id: "hero", role: "citizen", x: 0.1, z: 0.1, action: "standing", expression: "neutral", prop: "none", position: "center" }] as never;

    expect(findFlagCollisions(scene3d.props, [], characters, "modern").length).toBe(1);
    const resolved = withResolvedDressing(scene3d, characters);
    expect(findFlagCollisions(resolved.scene3d.props, [], resolved.characters, "modern")).toEqual([]);
  });
});
