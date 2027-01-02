import { describe, expect, test } from "vitest";
import {
  CHAIR_SEAT_TOP,
  FACE_SKIN_FX_Z,
  FRONT_OF_FACE_ARM_ACTIONS,
  HEAD_GROUP_Z,
  TORSO_FRONT_SURFACE_MAX_Z,
  evaluateActor3d,
  evaluateActorPose,
  resolveCharacterProfileLayout,
  resolveRenderArmZ,
  seatedLegLayout,
  seatedSideLegs,
  sitAmount,
  viewWhileTurning,
} from "../../remotion/lib/actor3d.js";
import { hoseLimbPoints, jointedLimbPoints } from "../../remotion/lib/hoseLimb.js";
import { resolveCharacterObstacles } from "../../remotion/lib/obstacles3d.js";
import { CharacterSpecSchema } from "../../src/script/scriptJson.js";

describe("seated legs", () => {
  for (const h of [0.96, 1.0, 1.1]) {
    test(`thighs rest on the chair seat for body height ${h}`, () => {
      const L = seatedLegLayout(h);
      expect(L.thighY * h).toBeGreaterThan(CHAIR_SEAT_TOP);
      expect(L.thighY * h).toBeLessThan(CHAIR_SEAT_TOP + 0.05);
    });
  }

  test("knees and shins hang in front of the seat edge of a chair the sitter is placed on", () => {
    // Sitter 0.21 in front of the chair centre; the 0.8-deep seat's front edge is 0.19 in front of them.
    const L = seatedLegLayout(1);
    expect(L.kneeZ).toBeGreaterThan(0.4 - 0.21 + 0.1);
    expect(L.shoeZ).toBeGreaterThanOrEqual(L.kneeZ);
  });

  test("the knee is a leg, not a ball: the shin is far taller than wide and the thigh reaches the knee", () => {
    const L = seatedLegLayout(1);
    expect((L.shinTop - L.shinBottom) / L.shinW).toBeGreaterThan(3);
    expect(L.shinTop).toBeGreaterThanOrEqual(L.thighY);
    expect(seatedLegLayout(1, "sit_shocked").thighY).toBeGreaterThan(L.thighY);
  });
});

const spec = (action: string, reactions: object[] = []) => CharacterSpecSchema.parse({ role: "citizen", action, x: 0, z: 1, reactions });

describe("sitting down and standing up", () => {
  test.each([["standing", "sit_idle"], ["sit_type", "standing"]])("%s to %s is a movement of 0.4 to 0.7 s with no jump", (a, b) => {
    const s = spec(a, [{ atPct: 0.3, action: b }]);
    let prev: number[] | undefined;
    let moving = 0;
    for (let f = 0; f < 150; f++) {
      const st = evaluateActor3d(s, f, 150, 30);
      const pose = evaluateActorPose(st, f / 30, false);
      const sit = sitAmount(st);
      if (sit > 0 && sit < 1) moving++;
      const L = seatedLegLayout(1, st.action, sit);
      const now = [Math.max(0.64, 0.92 + pose.bodyOffsetY), L.thighY, L.kneeY, L.kneeZ, L.shinTop, L.shoeY, L.shoeZ];
      if (prev) for (const [k, v] of now.entries()) expect(Math.abs(v - prev[k]!), `frame ${f} part ${k}`).toBeLessThan(0.12);
      prev = now;
    }
    expect(moving / 30).toBeGreaterThanOrEqual(0.4);
    expect(moving / 30).toBeLessThanOrEqual(0.7);
  });

  test("the first bent frame matches a standing leg", () => {
    expect(seatedLegLayout(1, "sit_idle", 0)).toMatchObject({ thighY: 0.92, kneeY: 0.5, kneeZ: 0, shoeZ: 0 });
  });

  test("a scene that opens seated starts fully seated", () => {
    expect(sitAmount(evaluateActor3d(spec("sit_type"), 0, 150, 30))).toBe(1);
    expect(sitAmount(evaluateActor3d(spec("seated_perch"), 0, 150, 30))).toBe(0);
  });

  test("a character slides from beside the chair onto it", () => {
    const chair = [{ name: "chair", cx: 0, cz: 1, hx: 0.4, hz: 0.4, rotY: 0 }] as never;
    const s = spec("standing", [{ atPct: 0.3, action: "sit_idle" }]);
    let z: number | undefined;
    for (let f = 0; f < 150; f++) {
      const [st] = resolveCharacterObstacles([evaluateActor3d(s, f, 150, 30)], chair);
      if (z !== undefined) expect(Math.abs(st!.z - z), `frame ${f}`).toBeLessThan(0.12);
      z = st!.z;
    }
    expect(z).toBe(1);
  });
});

function fkAnkle(rootX: number, rootY: number, upperRot: number, lowerRot: number, upperLen: number, lowerLen: number): [number, number] {
  const kx = rootX + upperLen * Math.sin(upperRot);
  const ky = rootY - upperLen * Math.cos(upperRot);
  const a = upperRot + lowerRot;
  return [kx + lowerLen * Math.sin(a), ky - lowerLen * Math.cos(a)];
}

describe("side-view seated legs", () => {
  for (const dir of [-1, 1] as const) {
    for (const h of [0.88, 0.96, 1.0, 1.1]) {
      test(`dir=${dir} height=${h}: thigh sits on seat, knee clears seat edge, ankles rest near floor with near/far separation`, () => {
        const L = seatedSideLegs(h, dir, "sit_weep", 1);
        expect(L.hipY * h).toBeGreaterThan(CHAIR_SEAT_TOP);
        expect(L.hipY * h).toBeLessThan(CHAIR_SEAT_TOP + 0.08);
        const nearHipX = L.nearLeg === "L" ? L.leftHipX : L.rightHipX;
        const nearRot = L.nearLeg === "L" ? L.legLRot : L.legRRot;
        const nearKneeX = nearHipX + L.upperLen * Math.sin(nearRot);
        expect(dir * nearKneeX).toBeGreaterThan(0.38);

        const ankleL = fkAnkle(L.leftHipX, L.hipY, L.legLRot, L.kneeLRot, L.upperLen, L.leftLowerLen);
        const ankleR = fkAnkle(L.rightHipX, L.hipY, L.legRRot, L.kneeRRot, L.upperLen, L.rightLowerLen);
        expect(ankleL[1]).toBeCloseTo(0.08, 2);
        expect(ankleR[1]).toBeCloseTo(0.08, 2);

        const nearZ = L.nearLeg === "L" ? L.leftLegZ : L.rightLegZ;
        const farZ = L.farLeg === "L" ? L.leftLegZ : L.rightLegZ;
        expect(nearZ).toBeGreaterThan(farZ);
      });
    }
  }

  test("left and right side seated poses are exact horizontal mirrors", () => {
    const right = seatedSideLegs(1, 1, "sit_idle", 1);
    const left = seatedSideLegs(1, -1, "sit_idle", 1);
    expect(left.hipY).toBeCloseTo(right.hipY, 6);
    expect(left.leftHipX).toBeCloseTo(-right.rightHipX, 6);
    expect(left.rightHipX).toBeCloseTo(-right.leftHipX, 6);
    expect(left.legLRot).toBeCloseTo(-right.legRRot, 6);
    expect(left.kneeLRot).toBeCloseTo(-right.kneeRRot, 6);
    expect(left.legRRot).toBeCloseTo(-right.legLRot, 6);
    expect(left.kneeRRot).toBeCloseTo(-right.kneeLRot, 6);
    expect(left.leftLegZ).toBeCloseTo(right.rightLegZ, 6);
    expect(left.rightLegZ).toBeCloseTo(right.leftLegZ, 6);
  });

  test("sit=0 matches standing leg and sit 0..1 transition stays grounded without jumps", () => {
    const s0 = seatedSideLegs(1, -1, "sit_idle", 0);
    expect(s0.hipY).toBeCloseTo(0.92, 6);
    expect(s0.upperLen).toBeCloseTo(0.42, 6);
    expect(s0.leftLowerLen).toBeCloseTo(0.42, 6);
    expect(s0.rightLowerLen).toBeCloseTo(0.42, 6);
    expect(s0.legLRot).toBeCloseTo(0, 6);
    expect(s0.legRRot).toBeCloseTo(0, 6);

    let prevAnkleY: number | undefined;
    for (let k = 0; k <= 20; k++) {
      const L = seatedSideLegs(1, -1, "sit_weep", k / 20);
      const ankleL = fkAnkle(L.leftHipX, L.hipY, L.legLRot, L.kneeLRot, L.upperLen, L.leftLowerLen);
      expect(ankleL[1]).toBeGreaterThanOrEqual(0.065);
      expect(ankleL[1]).toBeLessThanOrEqual(0.09);
      if (prevAnkleY !== undefined) {
        expect(Math.abs(ankleL[1] - prevAnkleY)).toBeLessThan(0.02);
      }
      prevAnkleY = ankleL[1];
    }
  });
});

describe("jointedLimbPoints", () => {
  test("starts at root, ends at ankle, and keeps seated knee above thigh bow", () => {
    const L = seatedSideLegs(1, -1, "sit_weep", 1);
    const root: [number, number] = [L.rightHipX, L.hipY];
    const expectedEnd = fkAnkle(root[0], root[1], L.legRRot, L.kneeRRot, L.upperLen, L.rightLowerLen);
    const jointed = jointedLimbPoints(root, L.legRRot, L.kneeRRot, L.upperLen, L.rightLowerLen);
    const hose = hoseLimbPoints(root, L.legRRot, L.kneeRRot, L.upperLen, L.rightLowerLen, 12);

    expect(jointed[0]).toEqual(root);
    expect(jointed[jointed.length - 1]![0]).toBeCloseTo(expectedEnd[0], 6);
    expect(jointed[jointed.length - 1]![1]).toBeCloseTo(expectedEnd[1], 6);

    // Points along the thigh/knee bend stay above 0.74 (no downward hose bow through the seat)
    const kneeZonePts = jointed.slice(0, 7);
    expect(Math.min(...kneeZonePts.map((p) => p[1]))).toBeGreaterThanOrEqual(0.74);
    expect(Math.min(...hose.slice(0, 7).map((p) => p[1]))).toBeLessThan(0.65);
  });
});

describe("resolveRenderArmZ", () => {
  test("clears torso front surface (belt/buckle) across full 360° camera sweep and keeps rear arm behind torso", () => {
    const actor = { facing: "front" as const, moveMode: "stand" as const, action: "standing" as const, facingYaw: 0 };
    for (let deg = 0; deg <= 360; deg += 2) {
      const camYaw = -(deg * Math.PI) / 180;
      const prof = viewWhileTurning(actor, camYaw, "world");
      const rL = resolveRenderArmZ(prof.leftArmZ, { frontOfFace: false, isRight: false });
      const rR = resolveRenderArmZ(prof.rightArmZ, { frontOfFace: false, isRight: true });
      if (prof.leftArmZ >= 0) {
        expect(rL - 0.006, `deg=${deg} left`).toBeGreaterThan(TORSO_FRONT_SURFACE_MAX_Z);
      } else {
        expect(rL + 0.015, `deg=${deg} left behind`).toBeLessThan(-0.006);
      }
      if (prof.rightArmZ >= 0) {
        expect(rR - 0.006, `deg=${deg} right`).toBeGreaterThan(TORSO_FRONT_SURFACE_MAX_Z);
      } else {
        expect(rR + 0.015, `deg=${deg} right behind`).toBeLessThan(-0.006);
      }
    }

    // Preserves relative near/far ordering when one front arm is significantly nearer than the other
    expect(resolveRenderArmZ(0.075, { isRight: false })).toBeGreaterThan(resolveRenderArmZ(0.01, { isRight: true }));

    // Front-of-face actions stay strictly in front of skin-level tears and head group
    for (const action of FRONT_OF_FACE_ARM_ACTIONS) {
      expect(resolveRenderArmZ(0.07, { frontOfFace: true, isRight: false }), `${action} L`).toBeGreaterThan(HEAD_GROUP_Z + FACE_SKIN_FX_Z);
      expect(resolveRenderArmZ(0.07, { frontOfFace: true, isRight: true }), `${action} R`).toBeGreaterThan(HEAD_GROUP_Z + FACE_SKIN_FX_Z);
    }

    // Side-view two-handed actions (work_tool, hammer_forge, clap, etc.): near arm ink outline (z - 0.006)
    // must sit strictly in front of the far arm's hand (z + 0.015) so the two arms never visually fuse together.
    for (const action of ["work_tool", "hammer_forge", "clap", "pray", "dig_shovel"] as const) {
      for (const facing of ["right", "left"] as const) {
        const prof = resolveCharacterProfileLayout(facing, "stand", action);
        const rL = resolveRenderArmZ(prof.leftArmZ, { isRight: false, isFar: prof.dir === -1 });
        const rR = resolveRenderArmZ(prof.rightArmZ, { isRight: true, isFar: prof.dir === 1 });
        const nearZ = prof.dir === 1 ? rL : rR;
        const farZ = prof.dir === 1 ? rR : rL;
        expect(nearZ - 0.006, `${action} ${facing} near ink clears far hand`).toBeGreaterThan(farZ + 0.015);
        if (prof.isSide) {
          // Pure side profile: far arm + hand must sit strictly BEHIND the chest/torso (z < 0).
          expect(farZ + 0.015, `${action} ${facing} far arm behind chest`).toBeLessThan(0);
          expect(prof.farLimbShade ?? 1, `${action} ${facing} far arm shaded`).toBeLessThan(0.95);
        }
      }
    }
  });
});
