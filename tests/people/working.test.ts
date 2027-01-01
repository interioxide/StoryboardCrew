/** 3D people at work in a one-take world: on real frames of a plan, for three bodies. */
import * as THREE from "three";
import { describe, expect, test } from "vitest";
import { FEELINGS, JOBS, type Job } from "../../remotion/lib/world/actions.js";
import { contacts, HAMMER, INTO, OUT_OF } from "../../remotion/lib/world/jobs.js";
import { HEIGHT } from "../../remotion/lib/world/limbs.js";
import { worldAt } from "../../remotion/lib/world/state.js";
import type { P3, PlannedEvent, ThingPlan } from "../../remotion/lib/world/types.js";
import { bone, poseRig, type Pose } from "../../remotion/lib/people/rig.js";
import { inHand, TOOL_LONG, working, type Working } from "../../remotion/lib/people/working.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { ev, world } from "../remotion/world-fixture.js";
import { bodied, faults, type Bodied } from "./contact.js";

const BODIES = [bodied("a man", { height: HEIGHT }), bodied("a stocky woman", { gender: "female", age: "middle", build: "stocky", height: HEIGHT }), bodied("a slim old man", { age: "elder", build: "slim", height: HEIGHT })];
const SOLE = 0.02, FPS = 30;
const person = { id: "ana", role: "worker", expression: "neutral", action: "standing" } as unknown as CharacterSpec;
const ANA: ThingPlan = { id: "ana", kind: "person", size: [0.6, HEIGHT, 0.6], at: [-14, 0, 2], standing: true, person };
const PLANK: ThingPlan = { id: "plank", kind: "beam", size: [0.3, 0.08, 2], from: [-13.5, 0, 2], at: [-9.45, 0, 2], standing: true };
const DECK: ThingPlan = { id: "deck", kind: "deck", size: [18, 0.6, 4], at: [0, 0, 0], standing: true };
const SPOT: Partial<Record<Job, P3>> = { dig: [-13, 0, 2], hammer: [-13.3, 1, 2], point: [-5, 2, -4] };
const job = (j: Job, from: number, to: number) => ev({ do: "work", thing: "ana", job: j, from, to, ...(SPOT[j] ? { at: SPOT[j]! } : {}) });
const react = (from: number, to: number, expression: (typeof FEELINGS)[number] = "shocked") => ev({ do: "react", thing: "ana", toward: "deck", expression, from, to });

type Seen = Working & { pose: Pose; at: P3; facing: number; grounded: boolean[] };
function seen(b: Bodied, events: PlannedEvent[], f: number, things = [ANA, PLANK, DECK]): Seen {
  const t = worldAt(world(events, [], things), f).things.find(x => x.id === "ana")!, doing = t.posed!.doing!, w = working({ doing, rig: b.rig, sole: SOLE, t: f / FPS });
  return { ...w, pose: poseRig(b.rig, w.stance), at: t.at, facing: t.facing, grounded: doing.base.feet.map((p, i) => p[1] < 0.101 && Math.abs(doing.base.pitch[i]!) < 0.001) };
}
/** From the body to the world. */
const out = (s: Seen, p: THREE.Vector3) => p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), s.facing).add(new THREE.Vector3(...s.at)).add(new THREE.Vector3(0, SOLE, 0));
const v = (p: readonly [number, number, number]) => new THREE.Vector3(...p);
const each = (from: number, to: number, step: number) => Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

describe.each(BODIES.map(b => [b.name, b] as const))("%s", (_, b) => {
  test.each(["dig", "hammer"] as const)("%s: the tool is in the hand, where the job has it", j => {
    for (const f of each(Math.ceil(INTO * FPS), 120 - Math.ceil(OUT_OF * FPS), 2)) {
      const s = seen(b, [job(j, 0, 120)], f), held = inHand(b.rig, s.pose, s.tool!);
      expect(v(held.at).add(new THREE.Vector3(0, SOLE, 0)).distanceTo(v(s.tool!.at)), `frame ${f}`).toBeLessThan(0.03);
      if (j === "dig") {
        // The other hand is round the shaft: the line of it passes through the palm.
        const palm = s.pose.at[bone("finger3-1.L")]!.clone().lerp(s.pose.at[bone("wrist.L")]!, 0.3), from = palm.clone().sub(v(held.at)), d = v(held.dir);
        expect(from.sub(d.clone().multiplyScalar(from.dot(d))).length(), `frame ${f}`).toBeLessThan(0.075);
      }
    }
  });
  test.each([["dig", [0.87, 0, 0]], ["dig", [1, 0, 0]], ["dig", [1.08, 0.3, 0]], ["hammer", [0.55, 0.5, 0]], ["hammer", [0.85, 1.3, 0]]] as const)("%s at %j: no limb through the body", (j, [x, y]) => {
    const list = [ev({ do: "work", thing: "ana", job: j, at: [-14 + x, y, 2], from: 0, to: 150 })];
    for (const f of each(12, 142, 1)) expect(faults(b, seen(b, list, f).pose).filter(q => q.by > 0.02).map(q => `${q.what} ${(q.by * 100).toFixed(1)} cm, frame ${f}`)).toEqual([]);
  });
  test("every blow of the hammer lands on the spot", () => {
    for (const t of contacts("hammer", 4)) {
      const s = seen(b, [job("hammer", 0, 120)], t * FPS), h = inHand(b.rig, s.pose, s.tool!);
      const face = out(s, v(h.at).add(v(h.dir).multiplyScalar(TOOL_LONG.hammer)).add(new THREE.Vector3(0, -HAMMER.face, 0)));
      expect(face.distanceTo(v(SPOT.hammer!))).toBeLessThan(0.045);
    }
  });
  test("planted feet stay where they are, walking, carrying, working and turning round", () => {
    const list = [ev({ do: "cross", thing: "ana", carry: "plank", end: [-10, 0, 2], from: 0, to: 150 }), ev({ do: "work", thing: "ana", job: "dig", at: [-9, 0, 2], from: 160, to: 330 }), react(210, 290)];
    let last = seen(b, list, 0), worst = 0;
    for (let f = 1; f < 335; f++) {
      const s = seen(b, list, f);
      ["R", "L"].forEach((side, i) => { if (s.grounded[i] && last.grounded[i]) { const [p, q] = [s, last].map(x => out(x, x.pose.at[bone(`foot.${side}`)]!)) as [THREE.Vector3, THREE.Vector3]; worst = Math.max(worst, p.distanceTo(q)); } });
      last = s;
    }
    expect(worst).toBeLessThan(0.006);
  });
  test.each(JOBS)("%s, with a reaction in the middle: no jump, no limb through the body, and the tool never leaves the hand", j => {
    const list = [job(j, 10, 190), react(70, 140)], POINTS = ["head", "lowerarm01.R", "lowerarm01.L", "lowerleg01.R", "lowerleg01.L", "root"].map(bone);
    let last = seen(b, list, 8);
    for (let f = 9; f < 200; f++) {
      const s = seen(b, list, f);
      for (const p of POINTS) expect(s.pose.at[p]!.distanceTo(last.pose.at[p]!), `point ${p}, frame ${f}`).toBeLessThan(0.16);
      if (f % 3 === 0) expect(faults(b, s.pose).filter(x => x.by > 0.03).map(x => `${x.what} ${(x.by * 100).toFixed(1)} cm, frame ${f}`)).toEqual([]);
      if ((j === "dig" || j === "hammer") && f > 10 + INTO * FPS && f < 190 - OUT_OF * FPS) {
        expect(s.tool?.size, `frame ${f}`).toBeCloseTo(1, 1);
        expect(v(inHand(b.rig, s.pose, s.tool!).at).add(new THREE.Vector3(0, SOLE, 0)).distanceTo(v(s.tool!.at)), `frame ${f}`).toBeLessThan(0.035);
      }
      last = s;
    }
  });
  test.each(FEELINGS)("%s: turns the head to the thing, shows it, and settles", feeling => {
    const list = [react(30, 110, feeling)], rest = seen(b, list, 29), now = seen(b, list, 70), after = seen(b, list, 150);
    const ahead = new THREE.Vector3(0, 0, 0), eye = out(now, now.pose.at[bone("head")]!), to = new THREE.Vector3(0, 0.3, 0).sub(eye).setY(0).normalize();
    ahead.set(1, 0, 0).applyQuaternion(now.pose.turn[bone("head")]!).applyAxisAngle(new THREE.Vector3(0, 1, 0), now.facing).setY(0).normalize();
    expect(ahead.dot(to)).toBeGreaterThan(0.85);
    expect(now.face).not.toEqual(rest.face);
    expect(after.face).toEqual(rest.face);
    expect(faults(b, now.pose).filter(x => x.by > 0.03)).toEqual([]);
  });
});
test("every frame stands by itself", () => {
  const list = [job("dig", 0, 200), react(60, 130)], b = BODIES[0]!, one = seen(b, list, 97);
  seen(b, list, 180);
  expect(seen(b, list, 97)).toEqual(one);
});
