import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { done, footAt } from "../../remotion/lib/people/actions/core.js";
import { ACTIONS } from "../../remotion/lib/people/actions/index.js";
import { shapeBody } from "../../remotion/lib/people/figure.js";
import { bone, poseRig, rigOf, type Rig } from "../../remotion/lib/people/rig.js";
import { arm, blend, stance, STAND, withinLimits } from "../../remotion/lib/people/stance.js";
import { ctx } from "./contact.js";
import { model } from "./shared.js";

const rigs = (["female", "male"] as const).map(gender => rigOf(model, shapeBody(model, { gender, age: "young", build: "average", heritage: "southeast-asian", height: 1.7 })));
const NAMES = ["standing", "running", "sit_talk", "point_object", "shocked"] as const;
const poseOf = (name: (typeof NAMES)[number], t: number, r: Rig) => done(ctx(r, t, { gait: name === "running" ? 1 : 0 }), ACTIONS[name], false);

describe("a 3D pose", () => {
  it("keeps every bone at its length, in every action", () => {
    for (const r of rigs) for (const a of NAMES) for (let t = 0; t < 2; t += 0.21) {
      const p = poseRig(r, poseOf(a, t, r));
      r.parent.forEach((parent, i) => {
        if (parent < 0) return;
        const real = p.at[i]!.distanceTo(p.at[parent]!), rest = r.head[i]!.distanceTo(r.head[parent]!);
        expect(Math.abs(real - rest), `${a} ${t} ${model.meta.bones[i]!.name}`).toBeLessThan(0.004);
      });
    }
  });
  it("puts a hand where it is sent when that is in reach, and short of it when not", () => {
    const [r] = rigs as [typeof rigs[0]], to = (p: [number, number, number]) => { const s = poseRig(r!, stance({ arms: [arm(p), STAND.arms[1]] })); return s.at[bone("wrist.R")]!.distanceTo(s.at[bone("upperarm01.R")]!) / r!.arm; };
    expect(to([0.5, -0.3, 0.2])).toBeCloseTo(Math.hypot(0.5, 0.3, 0.2), 2);
    expect(to([3, 0, 0])).toBeLessThanOrEqual(1);
    expect(to([3, 0, 0])).toBeGreaterThan(0.98);
  });
  it("holds joints within what a body can do", () => {
    const s = withinLimits(stance({ chest: [3, 3, 3], head: [-9, 0, 0], shrug: 1 }));
    expect(Math.abs(s.chest[0])).toBeLessThanOrEqual(0.7);
    expect(Math.abs(s.head[0] - s.chest[0])).toBeLessThanOrEqual(1.2);
    expect(s.shrug).toBeLessThan(0.1);
    // Knees only bend forwards.
    for (const r of rigs) for (const a of NAMES) for (let t = 0; t < 1; t += 0.1) { const p = poseRig(r, poseOf(a, t, r)); for (const side of ["R", "L"]) { const [h, k, f] = ["upperleg01", "lowerleg01", "foot"].map(b => p.at[bone(`${b}.${side}`)]!); expect(k!.clone().sub(h!.clone().add(f!).multiplyScalar(0.5)).x + 0.02, `${a} ${t}`).toBeGreaterThan(0); } }
  });
  it("keeps a planted foot still on the ground while the body walks over it", () => {
    const long = 1.3, at = (phase: number) => footAt(phase, long, 0.6, 0.075).x + phase * long;
    for (let p = 0.02; p < 0.58; p += 0.04) expect(at(p)).toBeCloseTo(at(0.01), 6);
    // Someone always has a foot down.
    for (let p = 0; p < 1; p += 0.01) expect(Math.min(footAt(p, long, 0.6, 0.075).y, footAt(p + 0.5, long, 0.6, 0.075).y)).toBeLessThan(0.047);
  });
  it("is the same whatever was drawn before it", () => {
    const [r] = rigs as [typeof rigs[0]], key = (t: number) => poseRig(r!, poseOf("shocked", t, r!)).at.map(v => v.toArray().map(x => x.toFixed(9)).join()).join();
    const first = [0.1, 0.5, 0.9].map(key), back = [0.9, 0.5, 0.1].map(key).reverse();
    expect(back).toEqual(first);
  });
  it("blends from one stance to another without passing either", () => {
    const [r] = rigs as [typeof rigs[0]], a = poseOf("standing", 1, r!), b = poseOf("sit_talk", 1, r!);
    expect(blend(a, b, 0)).toBe(a); expect(blend(a, b, 1)).toBe(b);
    expect(blend(a, b, 0.5).hips[1]).toBeCloseTo((a.hips[1] + b.hips[1]) / 2, 9);
  });
});
