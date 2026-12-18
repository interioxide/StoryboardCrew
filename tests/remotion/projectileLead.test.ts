import { describe, expect, it } from "vitest";
import { leadProjectileTargets, volleyImpactPct } from "../../remotion/lib/projectileLead.js";
import { evaluateCrowdOrigin } from "../../remotion/lib/crowd3d.js";
import { CrowdSchema, ProjectileSpecSchema } from "../../src/script/scriptJson.js";

const volley = (over: Record<string, unknown> = {}) =>
  ProjectileSpecSchema.parse({ kind: "arrow", from: [-2.4, 1.7, -0.8], to: [24.2, 0.9, -0.6], atPct: 0.4, durationPct: 0.28, count: 12, spread: 1.5, ...over });

describe("leadProjectileTargets", () => {
  it("lands a volley on a fleeing crowd where the crowd is at impact time", () => {
    const crowd = [CrowdSchema.parse({ pos: [22, -2.2], moveTo: [30, -3], faction: "enemy", rows: 3, cols: 6, spacing: 1.05, behavior: "panic" })];
    const [led] = leadProjectileTargets([volley()], crowd, [])!;
    const pct = volleyImpactPct(volley());
    const dur = 100;
    const at = evaluateCrowdOrigin(crowd[0]!, pct * (dur - 1), dur);
    expect(led!.to[0] - 24.2).toBeCloseTo(at.x - 22, 4);
    expect(led!.to[2] - -0.6).toBeCloseTo(at.z - -2.2, 4);
    expect(led!.to[0]).toBeGreaterThan(26);
  });

  it("leads a rider with moveTo and averages over several targets", () => {
    const chars = [{ x: 20.5, z: 0.45, moveTo: [26.5, 0.6] as [number, number] }];
    const [led] = leadProjectileTargets([volley({ to: [21, 0.9, 0] })], [], chars)!;
    expect(led!.to[0]).toBeGreaterThan(23);
  });

  it("leaves volleys alone when nobody they aim at moves, or leadTarget is false", () => {
    const chars = [{ x: 20.5, z: 0.45, moveTo: [26.5, 0.6] as [number, number] }];
    const still = [{ x: 5, z: 0 }];
    expect(leadProjectileTargets([volley({ to: [5, 1, 0] })], [], [...chars, ...still])![0]!.to).toEqual([5, 1, 0]);
    expect(leadProjectileTargets([volley({ to: [21, 1, 0], leadTarget: false })], [], chars)![0]!.to).toEqual([21, 1, 0]);
  });
});
