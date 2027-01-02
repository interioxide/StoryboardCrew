import { describe, expect, it } from "vitest";
import { evaluateProjectile } from "../../remotion/lib/projectiles.js";
import { ProjectileSpecSchema } from "../../src/script/scriptJson.js";
import { checkEraAndTime } from "../../src/script/era.js";
import { parseScript } from "../scriptHelpers.js";

describe("ballistic projectiles & era rules", () => {
  it("evaluates parabolic arrow flight, tangent pitch, trails, and impact stick deterministically", () => {
    const spec = ProjectileSpecSchema.parse({
      id: "arrow-1",
      kind: "arrow",
      from: [-3, 1.5, 0],
      to: [3, 0.1, 0],
      arcHeight: 2.5,
      atPct: 0.2,
      durationPct: 0.4,
    });
    const before = evaluateProjectile(spec, 0.1, 0);
    expect(before.visible).toBe(false);
    expect(before.inFlight).toBe(false);

    const mid = evaluateProjectile(spec, 0.4, 0);
    expect(mid.visible).toBe(true);
    expect(mid.inFlight).toBe(true);
    // The arc traces the arrow's tip; the mesh centre sits 0.56 behind it along the flight direction
    expect(mid.pos[0] + mid.dir[0] * 0.56).toBeCloseTo(0, 4);
    expect(mid.pos[1]).toBeGreaterThan(3.0);
    expect(mid.trail.length).toBeGreaterThanOrEqual(2);

    const after = evaluateProjectile(spec, 0.8, 0);
    expect(after.impacted).toBe(true);
    expect(after.visible).toBe(true); // arrows stick by default
    expect(after.impactPos[0]).toBeCloseTo(3, 4);
    // The arrow's centre trails its tip along the flight direction, short of the strike point
    expect(after.pos[0]).toBeLessThan(3);
    expect(after.pos[0]).toBeGreaterThan(2.4);
  });

  it("plants landed arrows in the ground tip-first instead of leaving them at the aim height", () => {
    const spec = ProjectileSpecSchema.parse({
      kind: "arrow",
      from: [-2.4, 1.7, -0.8],
      to: [24, 0.9, -0.6],
      arcHeight: 4.5,
      atPct: 0.2,
      durationPct: 0.3,
      count: 8,
      spread: 1.5,
    });
    for (let i = 0; i < 8; i++) {
      const st = evaluateProjectile(spec, 0.95, i);
      expect(st.impacted).toBe(true);
      expect(st.impactPos[1]).toBe(0);
      // Tip (centre + dir * 0.56) is buried below ground, tail end sticks up out of it
      const tipY = st.pos[1] + st.dir[1] * 0.56;
      const tailY = st.pos[1] - st.dir[1] * 0.56;
      expect(tipY).toBeLessThan(0);
      expect(tailY).toBeGreaterThan(0.25);
      expect(st.dir[1]).toBeLessThan(-0.3); // nose down, not lying flat
    }
  });

  it("keeps landOn 'aim' projectiles at the authored impact height", () => {
    const spec = ProjectileSpecSchema.parse({
      kind: "spear", from: [-3, 1.6, 0], to: [3, 1.4, 0], atPct: 0.1, durationPct: 0.3, landOn: "aim",
    });
    const st = evaluateProjectile(spec, 0.9, 0);
    expect(st.impactPos[1]).toBeCloseTo(1.4, 6);
  });

  it("does not move bullets or cannonballs to the ground", () => {
    const spec = ProjectileSpecSchema.parse({ kind: "cannonball", from: [-3, 1, 0], to: [3, 0.8, 0], atPct: 0.1, durationPct: 0.3 });
    expect(evaluateProjectile(spec, 0.42, 0).impactPos[1]).toBeCloseTo(0.8, 6);
  });

  it("staggers volley instances with deterministic spread", () => {
    const spec = ProjectileSpecSchema.parse({
      kind: "arrow",
      from: [-4, 2, -2],
      to: [4, 0, -2],
      count: 6,
      spread: 1.5,
      atPct: 0.1,
      durationPct: 0.4,
    });
    const lead = evaluateProjectile(spec, 0.35, 0);
    const tail = evaluateProjectile(spec, 0.35, 5);
    expect(lead.progress).toBeGreaterThan(tail.progress);
    expect(lead.impactPos).not.toEqual(tail.impactPos);
  });

  it("blocks modern bullets in ancient scenes while allowing arrows and spears", () => {
    const baseScene = {
      id: "s1",
      role: "body" as const,
      narration: "Arrows flew across the battlefield.",
      sources: ["https://example.com"],
      template: "did-you-know",
      pose: "talking" as const,
      onScreenText: ["Battle"],
      templateProps: { text: "Battle" },
      scene3d: {
        era: "ancient" as const,
        camera: "dolly-in" as const,
        projectiles: [{ kind: "bullet" as const, from: [-2, 1, 0] as [number, number, number], to: [2, 1, 0] as [number, number, number] }],
      },
    };
    const script = parseScript({
      version: 1,
      slug: "test-era-proj",
      topic: "Ancient battle",
      voice: "am_fenrir",
      hook: { text: "Ancient battle test.", measuredSeconds: 1.5 },
      narrationSeconds: 10,
      scenes: [baseScene],
      metadata: {
        title: "Ancient Battle",
        description: "Test description.",
        hashtags: ["#shorts"],
        thumbnailText: "Ancient Battle",
      },
    });
    const errs = checkEraAndTime(script);
    expect(errs.some(e => e.includes('projectile "bullet"'))).toBe(true);

    script.scenes[0]!.scene3d!.projectiles![0]!.kind = "arrow";
    expect(checkEraAndTime(script).filter(e => e.includes("projectile"))).toHaveLength(0);
  });
});
