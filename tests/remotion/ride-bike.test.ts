import { expect, test } from "vitest";
import { PEDAL_ANKLE_BACK, evaluateActor3d, evaluateActorPose, resolveCharacterProfileLayout, viewWhileTurning } from "../../remotion/lib/actor3d.js";
import { forwardTwoBone } from "../../remotion/lib/ik2d.js";
import { bikeRideIssues, footrestParts, legStretch, rideFitFor } from "../../remotion/lib/rideFit.js";

const rider = (facing: "left" | "right", moving = true) => ({
  id: "r", role: "citizen", expression: "neutral", action: "ride_moto", prop: "none", position: "center", facing, x: 0, y: 0.2,
  ...(!moving ? { choreography: [{ atPct: 0, x: 0, z: 0, mode: "stand" }, { atPct: 1, x: 0, z: 0, mode: "stand" }] } : {}),
  ...(moving ? { choreography: [{ atPct: 0, x: 0, z: 0, mode: "walk" }, { atPct: 1, x: facing === "left" ? -4 : 4, z: 0, mode: "walk" }] } : {}),
}) as never;

/** Foot positions in the rider's own space, after the leg group's vertical squash. */
const feet = (pose: ReturnType<typeof evaluateActorPose>) => {
  const k = legStretch(pose.bodyOffsetY);
  const end = (u: number, l: number) => { const e = forwardTwoBone([0, 0.92], u, l, 0.42, 0.42).end; return [e[0], e[1] * k] as const; };
  return { L: end(pose.legLRot, pose.kneeLRot), R: end(pose.legRRot, pose.kneeRRot) };
};

test("a bike rider has one leg on each side of the bike, both drawn, at any camera angle", () => {
  for (const facing of ["left", "right"] as const) {
    const p = resolveCharacterProfileLayout(facing, "sprint", "ride_moto");
    const [near, far] = facing === "right" ? [p.leftLegZ, p.rightLegZ] : [p.rightLegZ, p.leftLegZ];
    expect(near).toBeGreaterThan(0.2);
    expect(far).toBeLessThan(-0.15);
    expect(p.hideFarLeg).toBeFalsy();
    const angled = viewWhileTurning({ facing, moveMode: "stand", action: "ride_moto" }, 0.5);
    expect(angled.isSide).toBe(true);
  }
  // A horse's barrel still hides the far leg.
  expect(resolveCharacterProfileLayout("right", "stand", "ride_mount").hideFarLeg).toBe(true);
});

test("without a footrest both knees bend forward and the feet stay up, even when the bike moves at walking pace", () => {
  for (const facing of ["left", "right"] as const) {
    const dir = facing === "left" ? -1 : 1;
    for (const f of [5, 30, 60]) {
      const pose = evaluateActorPose(evaluateActor3d(rider(facing), f, 90, 30), f / 30, false);
      for (const [u, k, foot] of [[pose.legLRot, pose.kneeLRot, feet(pose).L], [pose.legRRot, pose.kneeRRot, feet(pose).R]] as const) {
        expect(u * dir).toBeGreaterThan(0.4);
        expect(k * dir).toBeLessThan(-0.3);
        expect(foot[0] * dir).toBeGreaterThan(0.1);
      }
    }
  }
});

test("feet land on the vehicle's footrest", () => {
  const piece = { name: "motor", pos: [0.4, 0, 0.1], attachTo: "r", footrest: { pos: [-0.1, 0.5] } };
  const ride = rideFitFor([piece] as never, rider("right"))!;
  expect(ride.foot[0]).toBeCloseTo(0.3);
  expect(ride.foot[1]).toBeCloseTo(0.3);
  expect(ride.z).toBeCloseTo(0.1);
  const pose = evaluateActorPose(evaluateActor3d(rider("right"), 30, 90, 30), 1, false, undefined, 1, undefined, { ride });
  for (const foot of Object.values(feet(pose))) {
    expect(foot[0]).toBeCloseTo(0.3 - PEDAL_ANKLE_BACK, 1);
    expect(foot[1]).toBeCloseTo(0.38, 1); // the ankle, 0.08 above the sole
  }
});

test("pedals turn as the bike travels, half a turn apart, and hold still when it stops", () => {
  const piece = { name: "bike", pos: [0.4, 0, 0], attachTo: "r", footrest: { pos: [-0.1, 0.5], crank: 0.14 } };
  const at = (moving: boolean, f: number) => {
    const ride = rideFitFor([piece] as never, rider("right", moving))!;
    return feet(evaluateActorPose(evaluateActor3d(rider("right", moving), f, 90, 30), f / 30, false, undefined, 1, undefined, { ride }));
  };
  const a = at(true, 40), b = at(true, 46);
  expect(Math.hypot(a.L[0] - b.L[0], a.L[1] - b.L[1])).toBeGreaterThan(0.03);
  expect((a.L[0] + a.R[0]) / 2).toBeCloseTo(0.3 - PEDAL_ANKLE_BACK, 1);
  const c = at(false, 40), d = at(false, 46);
  expect(Math.hypot(c.L[0] - d.L[0], c.L[1] - d.L[1])).toBeLessThan(0.02);
});

test("validation names a bike with no footrest, one out of reach, and a bike lifted off the road", () => {
  const good = { name: "bike", pos: [0.4, 0, 0], attachTo: "r", footrest: { pos: [-0.1, 0.5] } };
  expect(bikeRideIssues([rider("right")], [good] as never)).toEqual([]);
  expect(bikeRideIssues([rider("right")], [{ ...good, footrest: undefined }] as never)[0]).toMatch(/footrest/);
  expect(bikeRideIssues([rider("right")], [{ ...good, footrest: { pos: [0.9, 0.1] } }] as never)[0]).toMatch(/reach/);
  const lifted = { ...(rider("right") as object), choreography: [{ atPct: 0, x: 0, y: 0.3, z: 0 }, { atPct: 1, x: 3, y: 0.3, z: 0 }] } as never;
  expect(bikeRideIssues([lifted], [good] as never)[0]).toMatch(/road/);
});

test("the drawn pedals follow the feet: one per side, opposite each other, or one fixed footpeg bar", () => {
  const [, near, , far] = footrestParts({ pos: [0, 0.5], crank: 0.1 }, 1.3);
  expect(near!.pos[2]).toBeGreaterThan(0);
  expect(far!.pos[2]).toBeLessThan(0);
  expect(near!.pos[0]).toBeCloseTo(-far!.pos[0]);
  expect(footrestParts({ pos: [0, 0.5] }, 1.3)).toHaveLength(1);
});
