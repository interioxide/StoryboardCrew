import { expect, test } from "vitest";
import { evaluateActor3d, evaluateActorPose, resolveCharacterProfileLayout } from "../../remotion/lib/actor3d.js";
import { meetPartners, STORY_ACTIONS, storyPose } from "../../remotion/lib/storyActions.js";
import { type ActorAction, ActorActionSchema, CharacterSpecSchema } from "../../src/script/scriptJson.js";

const ACTIONS = Object.keys(STORY_ACTIONS) as ActorAction[];
const FPS = 30;

type Arms = { armLRot: number; elbowLRot: number; armRRot: number; elbowRRot: number };
const hand = (x: number, a: number, e: number): [number, number] => [x + 0.34 * Math.sin(a) + 0.38 * Math.sin(a + e), 0.82 - 0.34 * Math.cos(a) - 0.38 * Math.cos(a + e)];
const hands = (p: Arms) => [hand(-0.38, p.armLRot, p.elbowLRot), hand(0.38, p.armRRot, p.elbowRRot)];
const moved = (a: Arms, b: Arms) => Math.max(...hands(a).map((h, i) => Math.hypot(h[0] - hands(b)[i]![0], h[1] - hands(b)[i]![1])));

test("every story action is a valid action", () => {
  expect(ACTIONS).toHaveLength(37);
  for (const a of ACTIONS) expect(ActorActionSchema.safeParse(a).success, a).toBe(true);
});

test.each(ACTIONS)("%s moves smoothly from standing, through its loop, into another action and back", action => {
  const start = STORY_ACTIONS[action]!.seated ? "sit_type" : "standing";
  const spec = CharacterSpecSchema.parse({ role: "citizen", action: start, expression: "neutral", reactions: [{ atPct: 0.1, action }, { atPct: 0.8, action: start }] });
  const total = 10 * FPS;
  for (const dir of [1, -1] as const) {
    let prev: ReturnType<typeof evaluateActorPose> | undefined;
    for (let f = 0; f < total; f++) {
      const pose = evaluateActorPose(evaluateActor3d(spec, f, total, FPS), f / FPS, false, undefined, dir, undefined, { actorId: "a" });
      for (const v of Object.values(pose)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      if (prev) {
        const at = `${action} frame ${f} dir ${dir}`;
        // Per frame: a hand under 0.3 units, legs, torso and head well under a visible snap.
        expect(moved(prev, pose), `${at} hands`).toBeLessThan(0.3);
        for (const k of ["legLRot", "legRRot", "kneeLRot", "kneeRRot"] as const) expect(Math.abs(pose[k] - prev[k]), `${at} ${k}`).toBeLessThan(0.36);
        expect(Math.abs(pose.torsoTiltZ - prev.torsoTiltZ), `${at} torso`).toBeLessThan(0.17);
        expect(Math.abs(pose.headTiltZ - prev.headTiltZ), `${at} head`).toBeLessThan(0.16);
        expect(Math.abs(pose.rootRotZ - prev.rootRotZ), `${at} fall`).toBeLessThan(0.16);
        expect(Math.abs(pose.bodyOffsetY - prev.bodyOffsetY), `${at} body`).toBeLessThan(0.05);
      }
      prev = pose;
    }
  }
});

test("a looping story action ends where it starts", () => {
  for (const a of ACTIONS) {
    const loop = STORY_ACTIONS[a]!.loop;
    if (loop === undefined) continue;
    const end = storyPose(a, loop - 1e-4, 1)!;
    const start = storyPose(a, loop + 1e-4, 1)!;
    for (const k of ["armL", "armR", "elbowL", "elbowR", "torsoTiltZ", "bodyOffsetY", "rootRotZ"] as const) expect(Math.abs(end[k] - start[k]), `${a} ${k}`).toBeLessThan(0.02);
  }
});

test("a story action mirrors for a character acting toward the left", () => {
  const right = storyPose("trip_fall", 1.4, 1)!;
  const left = storyPose("trip_fall", 1.4, -1)!;
  expect(right.rootRotZ).toBeLessThan(-1.2);
  expect(left.rootRotZ).toBeCloseTo(-right.rootRotZ);
  expect(left.armL).toBeCloseTo(-right.armR);
  // The sign of the cross always uses the figure's own right hand.
  expect(storyPose("sign_of_cross", 1, -1)).toEqual(storyPose("sign_of_cross", 1, 1));
});

test("huggers meet in the middle without jumping, and a lone hugger stays put", () => {
  const st = (x: number, sec: number) => ({ x, y: 0, z: 1, action: "hug" as ActorAction, prevAction: "standing" as ActorAction, actionElapsedSec: sec, facing: "front" });
  const at = (sec: number) => meetPartners([st(-1, sec), st(1, sec)]);
  expect(at(0)[0]!.x).toBeCloseTo(-1);
  let prev = -1;
  for (let f = 1; f <= 30; f++) {
    const x = at(f / FPS)[0]!.x;
    expect(Math.abs(x - prev)).toBeLessThan(0.08);
    prev = x;
  }
  const [a, b] = at(2);
  expect(b!.x - a!.x).toBeCloseTo(0.72);
  expect([a!.facing, b!.facing]).toEqual(["right", "left"]);
  expect(meetPartners([st(0, 2)])[0]!.x).toBe(0);
});

test("crawling is drawn from the side", () => {
  expect(resolveCharacterProfileLayout("right", "stand", "crawl").mode).toBe("side");
});
