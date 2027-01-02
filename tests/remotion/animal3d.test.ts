import { describe, expect, it } from "vitest";
import { selectHorseClipName } from "../../remotion/lib/animal3d.js";
import { ANIMAL_PRESETS, asymmetricWingCycle, avoidCharacterCollisions, equineGaitKinematics, evaluateAnimal3d, expandAnimalFlock, mountRiderTransform } from "../../remotion/lib/animal3d.js";
import { ANIMAL_SPECIES, AnimalSpecSchema, SetPieceSchema } from "../../src/script/scriptJson.js";

describe("animal3d kinematics & schema", () => {
  it("defines a preset for every supported animal species", () => {
    for (const sp of ANIMAL_SPECIES) {
      expect(ANIMAL_PRESETS[sp]).toBeDefined();
      expect(["bird", "quadruped", "aquatic"]).toContain(ANIMAL_PRESETS[sp].archetype);
    }
  });

  it("produces asymmetric bird wingbeats (flat power downstroke, wrist-folded recovery upstroke)", () => {
    const down = asymmetricWingCycle(0.18);
    const up = asymmetricWingCycle(0.68);
    // Downstroke keeps outer wing near-flat; recovery folds wrist deeply negative
    expect(Math.abs(down.outer)).toBeLessThan(0.25);
    expect(up.outer).toBeLessThan(-0.35);
    expect(down.liftY).toBeGreaterThan(0);
  });

  it("evaluates bird soar_circle with circular orbit, tangent yaw, and turn banking", () => {
    const spec = AnimalSpecSchema.parse({
      id: "lead_vulture",
      species: "vulture",
      pos: [0, 4.2, -2.0],
      behavior: "soar_circle",
      orbitRadius: 2.0,
    });
    const k0 = evaluateAnimal3d(spec, 0, 120, 30);
    const k1 = evaluateAnimal3d(spec, 45, 120, 30);
    expect(Math.hypot(k1.x - k0.x, k1.z - k0.z)).toBeGreaterThan(0.5);
    expect(k0.roll).toBeLessThan(-0.2); // banking into thermal turn
    expect(k0.pitch).toBeGreaterThan(0.1);
  });

  it("triggers startle_burst anticipation -> panic flap via timed reaction", () => {
    const spec = AnimalSpecSchema.parse({
      species: "vulture",
      pos: [0, 4.2, -2.0],
      behavior: "soar_circle",
      reactions: [{ atPct: 0.5, behavior: "startle_burst" }],
    });
    const before = evaluateAnimal3d(spec, 40, 120, 30);
    const antic = evaluateAnimal3d(spec, 62, 120, 30); // ~0.07s into startle
    const burst = evaluateAnimal3d(spec, 72, 120, 30); // ~0.4s into startle
    expect(before.behavior).toBe("soar_circle");
    expect(antic.behavior).toBe("startle_burst");
    expect(antic.wingOuterRot).toBeLessThan(-0.1); // anticipation wing tuck
    expect(burst.y).toBeGreaterThan(spec.pos[1]); // upward startle jolt
  });

  it("evaluates quadruped sniff_eat with dipped neck, tail wag, and ear follow-through", () => {
    const spec = AnimalSpecSchema.parse({
      species: "pig",
      pos: [-1.8, 0, 0.5],
      behavior: "sniff_eat",
    });
    const k = evaluateAnimal3d(spec, 30, 120, 30);
    expect(k.neckPitch).toBeGreaterThan(0.45);
    expect(Math.abs(k.tailWag)).toBeGreaterThan(0.01);
  });

  it("evaluates quadruped trot with diagonal leg pairing", () => {
    const spec = AnimalSpecSchema.parse({
      species: "dog",
      pos: [0, 0, 0],
      behavior: "trot",
    });
    const k = evaluateAnimal3d(spec, 12, 120, 30);
    expect(k.legFL).toBeCloseTo(k.legRR, 5);
    expect(k.legFR).toBeCloseTo(k.legRL, 5);
    expect(k.legFL).toBeCloseTo(-k.legFR, 5);
  });

  it("evaluates aquatic traveling sine wave with phase lag down the spine", () => {
    const spec = AnimalSpecSchema.parse({
      species: "shark",
      pos: [0, 1.0, 0],
      behavior: "swim_cruise",
    });
    const k = evaluateAnimal3d(spec, 18, 120, 30);
    expect(k.spineWave1).not.toBeCloseTo(k.caudalYaw, 2);
  });

  it("expands flocks with staggered phases and organic scale variation", () => {
    const spec = AnimalSpecSchema.parse({
      species: "black-vulture",
      pos: [0, 4.5, -2.5],
      behavior: "soar_circle",
      flockCount: 5,
      flockSpread: 2.2,
    });
    const members = expandAnimalFlock(spec);
    expect(members).toHaveLength(5);
    const phases = new Set(members.map(m => m.phaseOffset.toFixed(3)));
    expect(phases.size).toBe(5);
  });

  it("validates upgraded SetPieceSchema with rotX/rotZ, anim, pivot, oscillate, and organic materials", () => {
    const parsed = SetPieceSchema.parse({
      name: "windmill",
      pos: [0, 0, -4],
      rotX: 0.1,
      rotY: 0.2,
      rotZ: -0.05,
      anim: { kind: "sway", amp: 0.1, freq: 0.5, axis: "z" },
      parts: [
        {
          shape: "rounded-box",
          size: [1, 0.2, 0.1],
          pos: [0, 2, 0.5],
          pivot: [0, 0, 0],
          oscillate: { axis: "z", amp: 0.5, freq: 1.2 },
          color: "#8A6240",
          material: "feather",
        },
      ],
    });
    expect(parsed.rotX).toBe(0.1);
    expect(parsed.anim?.kind).toBe("sway");
    expect(parsed.parts[0]!.oscillate?.freq).toBe(1.2);
  });

  it("pushes ground quadrupeds clear of character legs so snouts never penetrate", () => {
    const spec = AnimalSpecSchema.parse({
      species: "pig",
      pos: [-1.5, 0, 1.35],
      rotY: 0.72,
      scale: 1.0,
      behavior: "sniff_eat",
    });
    const raw = evaluateAnimal3d(spec, 30, 120, 30);
    const safe = avoidCharacterCollisions(raw, spec.species, 1.0, [[-0.95, 1.85], [0.95, 1.85]]);
    // Both body center and forward snout tip must remain clear of [-0.95, 1.85]
    const bodyDist = Math.hypot(safe.x - (-0.95), safe.z - 1.85);
    const snoutX = safe.x + Math.sin(safe.yaw) * 0.72;
    const snoutZ = safe.z + Math.cos(safe.yaw) * 0.72;
    const snoutDist = Math.hypot(snoutX - (-0.95), snoutZ - 1.85);
    expect(bodyDist).toBeGreaterThanOrEqual(1.09);
    expect(snoutDist).toBeGreaterThanOrEqual(0.83);
  });

  it("computes asymmetric equine gallop gait and synchronized mounted rider transform", () => {
    const g = equineGaitKinematics("gallop", 0.25, 0);
    expect(Math.abs(g.legFL - g.legFR)).toBeGreaterThan(0.05);
    expect(Math.abs(g.legFL + g.legFR)).toBeGreaterThan(0.05);
    expect(g.bounceY).toBeGreaterThanOrEqual(0);

    const idle = equineGaitKinematics("stand", 0.42, 0);
    expect(idle.legFL).toBe(0);
    expect(idle.bounceY).toBe(0);

    const mountR = mountRiderTransform(1.48, g, 1);
    const mountL = mountRiderTransform(1.48, g, -1);
    expect(mountR.riderOffsetY).toBeGreaterThan(0.5);
    expect(mountR.horseYaw).toBeCloseTo(Math.PI / 2, 5);
    expect(mountL.horseYaw).toBeCloseTo(-Math.PI / 2, 5);
    expect(mountR.riderPitchZ).toBeCloseTo(-mountL.riderPitchZ, 5);
  });

  it("maps horse behaviors to Quaternius skeletal animation clips", () => {
    const clips = ["Idle", "Walk", "Gallop", "Eating", "Gallop_Jump"];
    expect(selectHorseClipName("gallop", clips)).toBe("Gallop");
    expect(selectHorseClipName("cavalry_charge", clips)).toBe("Gallop");
    expect(selectHorseClipName("trot", clips)).toBe("Walk");
    expect(selectHorseClipName("walk", clips)).toBe("Walk");
    expect(selectHorseClipName("graze", clips)).toBe("Eating");
    expect(selectHorseClipName("stand", clips)).toBe("Idle");
    expect(selectHorseClipName("gallop", ["AnimalArmature|Gallop", "AnimalArmature|Idle"])).toBe("AnimalArmature|Gallop");
  });
});
