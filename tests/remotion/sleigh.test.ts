import { describe, expect, it } from "vitest";
import { rigCentreX, taperedTube, teamPositions } from "../../remotion/lib/sleighGeometry.js";
import { Prop3dSchema } from "../../src/script/scriptJson.js";

describe("reindeer sleigh", () => {
  it("puts eight reindeer in four pairs ahead of the sleigh, and none when parked alone", () => {
    const team = teamPositions(8);
    expect(team).toHaveLength(8);
    expect(new Set(team.map(p => p[0])).size).toBe(4);
    expect(Math.min(...team.map(p => p[0]))).toBeGreaterThan(1.3);
    expect(teamPositions(0)).toEqual([]);
    expect(rigCentreX(0)).toBe(0);
  });

  it("builds a tube whose thickness follows the radii", () => {
    const geo = taperedTube([[0, 0, 0], [1, 0, 0]], [0.2, 0.1], 4, 8);
    geo.computeBoundingBox();
    expect(geo.boundingBox!.max.y).toBeCloseTo(0.2, 2);
  });

  it("is a script prop with an optional team size", () => {
    expect(Prop3dSchema.parse({ type: "reindeer-sleigh", x: 0, z: 0, reindeer: 4 }).reindeer).toBe(4);
  });
});
