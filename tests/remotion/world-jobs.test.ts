import { expect, test } from "vitest";
import { JOBS, type Job } from "../../remotion/lib/world/actions.js";
import { contacts, cycles, HAMMER, INTO, jobPose, OUT_OF, REACH, SHOVEL, wristFor } from "../../remotion/lib/world/jobs.js";
import { skeleton, STANDING } from "../../remotion/lib/world/limbs.js";
import { PICK_S, poseOf, type Posed } from "../../remotion/lib/world/people.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import type { P3, ThingPlan } from "../../remotion/lib/world/types.js";
import { ev, world } from "./world-fixture.js";

const far = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const spots = (job: "dig" | "hammer"): P3[] => { const r = REACH[job]; return [r.near, (r.near + r.far) / 2, r.far].flatMap(x => [r.low, (r.low + r.high) / 2, r.high].map((y): P3 => [x, y, 0])); };

test.each(["dig", "hammer"] as const)("%s: the hands stay on the handle all the way through", job => {
  for (const spot of job === "dig" ? spots(job) : spots(job))
    for (let t = INTO; t < 4 - OUT_OF; t += 1 / 30) {
      const p = jobPose(job, t, 4, spot);
      const { arms } = skeleton({ ...STANDING, ...p });
      p.hands.slice(0, job === "dig" ? 2 : 1).forEach((h, i) => expect(far(arms[i as 0 | 1].end, h), `${spot} hand ${i} at ${t.toFixed(2)}`).toBeLessThan(0.03));
      const grips = [p.tool!.at, p.tool!.at.map((v, i) => v + p.tool!.dir[i]! * SHOVEL.low) as unknown as P3];
      p.hands.slice(0, job === "dig" ? 2 : 1).forEach((h, i) => expect(far(h, grips[i]!)).toBeLessThan(0.06));
    }
});
test("every blow of the hammer lands on its spot, and there is a whole number of them", () => {
  const spot: P3 = [0.7, 1, 0];
  for (const s of [1.2, 2.1, 3.7]) {
    const at = contacts("hammer", s);
    expect(at).toHaveLength(cycles("hammer", s));
    for (const t of at) {
      const { tool } = jobPose("hammer", t, s, spot);
      const face = tool!.at.map((v, i) => v + tool!.dir[i]! * HAMMER.long + [0, -HAMMER.face, 0][i]!) as unknown as P3;
      expect(far(face, spot)).toBeLessThan(0.02);
      expect(t).toBeLessThan(s);
    }
  }
});
test("jobs without a tool strike nothing", () => expect(contacts("point", 3)).toEqual([]));

const ANA: ThingPlan = { id: "ana", kind: "person", size: [0.6, 1.75, 0.6], at: [-14, 0, 2], standing: true };
const PLANK: ThingPlan = { id: "plank", kind: "beam", size: [0.3, 0.08, 2], from: [-13.5, 0, 2], at: [-9.45, 0, 2], standing: true };
const points = (p: Posed): P3[] => { const s = skeleton(p.pose); return [...s.arms, ...s.legs].flatMap(l => [l.mid, l.end]).concat([s.neck]); };
const at = (events: Parameters<typeof world>[0], f: number, things = [ANA, PLANK]) => worldAt(world(events, [], things), f).things;
const job = (j: Job, from: number, to: number, spot?: P3) => ev({ do: "work", thing: "ana", job: j, from, to, ...(spot ? { at: spot } : {}) });
const SPOT: Partial<Record<Job, P3>> = { dig: [-13, 0, 2], hammer: [-13.3, 1, 2], point: [-5, 2, -4] };

test.each(JOBS)("%s: starts and stops without a jump, and ends at rest with no tool", j => {
  const events = [job(j, 30, 120, SPOT[j]), job("wipe", 105, 160)];
  for (const list of [events.slice(0, 1), events]) {
    let last = points(at(list, 28)[0]!.posed!);
    for (let f = 29; f < 175; f++) {
      const now = points(at(list, f)[0]!.posed!);
      // Hands may be quick; elbows, knees and neck are not.
      const joins = f < 31 || f === 120 || f === 121 || f > 159;
      now.forEach((p, i) => expect(far(p, last[i]!), `point ${i}, frame ${f}`).toBeLessThan(joins ? 0.05 : 0.32));
      last = now;
      // Taking over from a job that is still going adds no jump of its own.
      if (list.length > 1 && f >= 105 && f < 107) points(at(events.slice(0, 1), f)[0]!.posed!).forEach((p, i) => expect(far(p, now[i]!)).toBeLessThan(0.05));
    }
    const rest = at(list, 200)[0]!.posed!;
    expect(rest.tool).toBeUndefined();
    expect(rest.pointing).toBe(0);
  }
});
test("carrying: the plank starts where it lay, stays in both hands and is left at its place", () => {
  const p = [ev({ do: "cross", thing: "ana", carry: "plank", end: [-10, 0, 2], from: 0, to: 150 })];
  const find = (f: number) => { const t = at(p, f); return { ana: t.find(x => x.id === "ana")!, plank: t.find(x => x.id === "plank")! }; };
  expect(find(0).plank.at).toEqual(PLANK.from);
  for (let f = Math.ceil(0.36 * 30); f < 150 - 0.36 * 30; f++) {
    const { ana, plank } = find(f);
    const { arms } = skeleton(ana.posed!.pose);
    arms.forEach((a, i) => {
      const hand: P3 = [ana.at[0] + a.end[0], ana.at[1] + a.end[1], ana.at[2] + a.end[2]];
      expect(Math.abs(hand[0] - plank.at[0]) + Math.abs(hand[1] - plank.at[1] - 0.04), `hand ${i}, frame ${f}`).toBeLessThan(0.11);
    });
  }
  expect(find(Math.round(PICK_S * 30)).ana.at[0]).toBeCloseTo(-14, 1);
  expect(find(150).plank.at).toEqual(PLANK.at);
  expect(find(1150 - 300).plank.at).toEqual(PLANK.at);
});
