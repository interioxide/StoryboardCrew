import { describe, expect, test } from "vitest";
import { CHAIR_SEAT_TOP, evaluateActor3d, evaluateActorPose, seatedLegLayout, sitAmount } from "../../remotion/lib/actor3d.js";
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
