import { describe, expect, it } from "vitest";
import { evaluateActor3d, evaluateActorPose } from "../../remotion/lib/actor3d.js";
import { LOOSE_SEC, syncArchers } from "../../remotion/lib/archery.js";
import { CharacterSpecSchema, type Scene3dSpec } from "../../src/script/scriptJson.js";

const FPS = 30;
const N = 301; // 10 s scene
const sceneSec = (N - 1) / FPS;

const archer = (id: string, x: number, action = "loose_arrow") =>
  CharacterSpecSchema.parse({
    id, role: "soldier", action, facing: "front-right", x, z: 0,
    appearance: { weaponOrProp: { style: "bow" } },
  });

const scene = (toX: number): Pick<Scene3dSpec, "projectiles"> => ({
  projectiles: [{ id: "volley", kind: "arrow", from: [-2, 1.7, 0], to: [toX, 0.2, 0], atPct: 0.5, count: 1 }],
});

const at = (sec: number, spec = archer("a", -2), sc = scene(4)) => {
  const f = Math.round(sec * FPS);
  return syncArchers([evaluateActor3d(spec, f, N, FPS)], sc, f / (N - 1), N, FPS)[0]!;
};

describe("archers aim, then release with their volley", () => {
  it("holds full draw, side-on toward the target, before the volley", () => {
    const st = at(2);
    expect(st.action).toBe("draw_bow");
    expect(st.facing).toBe("right");
  });

  it("looses on the volley's launch frame and nocks again afterwards", () => {
    const launch = 0.5 * sceneSec;
    expect(at(launch + 0.05).action).toBe("loose_arrow");
    const after = at(launch + LOOSE_SEC + 0.5);
    expect(after.action).toBe("draw_bow");
    expect(after.prevAction).toBe("loose_arrow");
  });

  it("turns to face a target on the left", () => {
    expect(at(2, archer("a", -2), scene(-9)).facing).toBe("left");
  });

  it("shoots on a steady rhythm when no volley is scripted", () => {
    const actions = new Set<string>();
    for (let t = 0; t < 6; t += 0.1) actions.add(at(t, archer("a", -2), { projectiles: [] }).action);
    expect(actions).toEqual(new Set(["draw_bow", "loose_arrow"]));
  });

  it("leaves everyone who is not shooting a bow alone", () => {
    const spec = CharacterSpecSchema.parse({ id: "b", role: "soldier", action: "pointing", x: -2, z: 0 });
    expect(at(2, spec).action).toBe("pointing");
  });
});

describe("draw_bow pose", () => {
  const hand = (x: number, a: number, e: number): [number, number] => [x + 0.34 * Math.sin(a) + 0.38 * Math.sin(a + e), 0.82 - 0.34 * Math.cos(a) - 0.38 * Math.cos(a + e)];

  for (const dir of [1, -1] as const) {
    it(`keeps the bow in the right hand, raised toward the target, with the string at the cheek (aiming ${dir > 0 ? "right" : "left"})`, () => {
      const base = evaluateActor3d(archer("a", 0, "draw_bow"), 60, N, FPS);
      const st = { ...base, facing: dir > 0 ? "right" as const : "left" as const, actionElapsedSec: 2, prevAction: "draw_bow" as const, actionBlend: 1, bodyBlend: 1 };
      const p = evaluateActorPose(st, 2, false, undefined, dir);
      const bowHand = hand(0.38, p.armRRot, p.elbowRRot);
      const stringHand = hand(-0.38, p.armLRot, p.elbowLRot);
      // Bow arm reaches out on the aiming side and is raised above shoulder height (a volley's arc).
      expect(Math.sign(bowHand[0] - 0.38)).toBe(dir);
      expect(bowHand[1]).toBeGreaterThan(0.82);
      // String hand anchored at the cheek: head height, near the body's centre line.
      expect(stringHand[1]).toBeGreaterThan(0.95);
      expect(Math.abs(stringHand[0])).toBeLessThan(0.25);
    });
  }
});
