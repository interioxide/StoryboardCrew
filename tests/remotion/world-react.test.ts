import { expect, test } from "vitest";
import { jobClock, jobTime, reacting, SLOW_S } from "../../remotion/lib/world/react.js";
import { worldCues } from "../../remotion/lib/world/sounds.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import type { ThingPlan } from "../../remotion/lib/world/types.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { ev, world } from "./world-fixture.js";

const ANA: ThingPlan = { id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-14, 0, 2], standing: true }, DECK: ThingPlan = { id: "deck", kind: "deck", size: [18, 0.6, 4], at: [0, 0, 0], standing: true };
const react = ev({ do: "react", thing: "ana", toward: "deck", expression: "shocked", from: 60, to: 120 });
const ana = (events: Parameters<typeof world>[0], f: number, things: ThingPlan[] = [ANA, DECK]) => worldAt(world(events, [], things), f).things.find(t => t.id === "ana")!;

test("a job's clock runs, stands still through a reaction, and runs on without a jerk", () => {
  const pause = [[2, 4]] as const;
  expect(jobClock(1.5, pause)).toBe(1.5);
  expect(jobClock(2.5, pause)).toBeCloseTo(jobClock(3.5, pause), 6);
  expect(jobClock(6, pause)).toBeCloseTo(6 - 2 + SLOW_S, 6);
  let speed = 1;
  for (let t = 0; t < 6; t += 1 / 30) { const now = (jobClock(t + 1 / 30, pause) - jobClock(t, pause)) * 30; expect(now).toBeGreaterThanOrEqual(-1e-9); expect(Math.abs(now - speed)).toBeLessThan(0.14); speed = now; }
});
test("jobTime turns the clock round", () => { for (const run of [0.5, 1.9, 2.3, 3.5]) expect(jobClock(jobTime(run, [[2, 4]], 8), [[2, 4]])).toBeCloseTo(run, 4); });
test("a reaction comes and goes within its time", () => expect([0, 1, 2.4, 3].map(t => Math.round(reacting(t, 2.4)))).toEqual([0, 1, 0, 0]));

test("someone with their back to it turns round, without a jump", () => {
  const back: ThingPlan = { ...ANA, at: [-14, 0, 0] }, walk = ev({ do: "cross", thing: "ana", end: [-16, 0, 0], from: 0, to: 50 }), list = [walk, react], see = (f: number) => ana(list, f, [back, DECK]);
  expect(Math.cos(see(59).facing)).toBeLessThan(-0.9);
  let last = see(59).facing;
  for (let f = 60; f < 130; f++) { const now = see(f).facing, by = Math.abs(Math.atan2(Math.sin(now - last), Math.cos(now - last))); expect(by).toBeLessThan(0.35); last = now; }
  expect(Math.cos(last)).toBeGreaterThan(0.7);
});
test("someone at work turns back to it", () => {
  const job = ev({ do: "work", thing: "ana", job: "dig", at: [-15, 0, 2], from: 0, to: 200 });
  expect(ana([job, react], 190).facing).toBeCloseTo(ana([job], 190).facing, 4);
});
test("no blow sounds while the hammer waits, and none is lost", () => {
  const job = ev({ do: "work", thing: "ana", job: "hammer", at: [-13.3, 1, 2], from: 0, to: 200 });
  const post: ThingPlan = { id: "post", kind: "beam", size: [0.3, 1, 0.3], at: [-13.3, 0, 2], standing: true };
  const hits = (events: Parameters<typeof world>[0]) => worldCues(world(events, [], [ANA, DECK, post]), () => ({ pos: [0, 2, 5] })).filter(c => /hammer/.test(c.name)).map(c => c.frame);
  const now = hits([job, react]);
  expect(now.length).toBeGreaterThan(1);
  expect(now.filter(f => f > 60 + SLOW_S * 30 + 1 && f < 120 - SLOW_S * 30 - 1)).toEqual([]);
  expect(now.every(f => f < 200)).toBe(true);
});
test("only 3D people carry what 3D people need", () => {
  expect(ana([], 0).posed!.doing).toBeUndefined();
  expect(ana([], 0, [{ ...ANA, person: { id: "ana" } as unknown as CharacterSpec }]).posed!.doing).toBeDefined();
});
