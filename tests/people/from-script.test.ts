import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { palmOf } from "../../remotion/lib/people/hold.js";
import { playing, walksFor } from "../../remotion/lib/people/fromScript.js";
import { shapeBody } from "../../remotion/lib/people/figure.js";
import { bone, poseRig, rigOf, type Rig } from "../../remotion/lib/people/rig.js";
import { faceFor } from "../../remotion/lib/people/looks.js";
import { arrowsFromBows, placePeople, tracksOf } from "../../remotion/lib/people/stage.js";
import { actorKey, emergedAt, vanishScale } from "../../remotion/lib/actor3d.js";
import { carryOverCharacters } from "../../src/script/carryOver.js";
import { sceneCamera } from "../../remotion/lib/sceneCamera.js";
import { evaluateProjectile } from "../../remotion/lib/projectiles.js";
import { stageCast } from "../../remotion/lib/stageCast.js";
import { ScriptJsonSchema, type CharacterSpec, type Scene3dSpec } from "../../src/script/scriptJson.js";
import { model } from "./shared.js";
import { ActionProps } from "../../remotion/three/people/ActionProps.js";
import { HeldThings, ownThing } from "../../remotion/three/people/Held.js";
import { ownFor, type HeldName } from "../../remotion/lib/people/held.js";
import { gripOf } from "../../remotion/lib/people/hold.js";

const base = JSON.parse(readFileSync("tests/fixtures/people-3d/script.json", "utf8")), FPS = 30, FRAMES = 150;
const person = (id: string, more: object) => ({ id, role: "citizen", gender: "male", prop: "none", action: "standing", facing: "front", expression: "neutral", z: 0, x: 0, ...more });
/** A scene of a script, and everyone in it at any frame. */
function scene(cast: object[], scene3d: object = {}, frames = FRAMES) {
  const s = ScriptJsonSchema.parse({ ...base, scenes: [{ ...base.scenes[0], scene3d: { ...base.scenes[0].scene3d, setPieces: [], camera: "static", ...scene3d }, characters: cast }] }).scenes[0]!, people = (s.characters as CharacterSpec[]).map((c, i) => ("carry" in cast[i]! ? { ...c, carry: cast[i]!.carry } : c)) as CharacterSpec[], stage = s.scene3d! as Scene3dSpec;
  const tracks = tracksOf(stage, people, frames, FPS), rigs: Rig[] = people.map((c, i) => rigOf(model, shapeBody(model, faceFor(c, actorKey(c, i), "varied").figure))), walks = tracks.map(t => walksFor(t, FPS));
  const at = (i: number, frame: number, photo = false) => {
    const states = stageCast(stage, people, frame, Math.min(1, frame / (frames - 1)), frames, FPS), placed = placePeople(stage, people, states, frame / frames);
    const now = playing({ spec: people[i]!, state: states[i]!, rig: rigs[i]!, placed: placed[i]!, others: placed, track: tracks[i]!, walks: walks[i]!, frame, frames, fps: FPS, photo, actorId: people[i]!.id!, camera: [0, 2, 8], strength: 1, giftOf: k => people[k]?.holding });
    const pose = poseRig(rigs[i]!, now.stance), size = placed[i]!.size, world = (v: THREE.Vector3) => v.clone().multiplyScalar(size).applyAxisAngle(new THREE.Vector3(0, 1, 0), now.yaw - Math.PI / 2).add(new THREE.Vector3(...now.root));
    return { now, pose, size, world, rig: rigs[i]!, placed: placed[i]!, state: states[i]!, bone: (n: string) => world(pose.at[bone(n)]!), palm: (h: number) => world(palmOf(rigs[i]!, pose, h).middle) };
  };
  return { at, people, stage, frames };
}
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);
const walk = (more: object, mode = "walk", from = -2.4, to = 2.2) => person("ben", { x: from, choreography: [{ atPct: 0, x: from, z: 0 }, { atPct: 0.1, x: from, z: 0 }, { atPct: 0.8, x: to, z: 0.6, mode }, { atPct: 1, x: to, z: 0.6, mode: "stand" }], ...more });

it("nobody blinks in a single picture, such as the thumbnail, but a shut-eyed action stays shut", () => {
  const s = scene([person("ben", {}), person("ana", { action: "sleeping", x: 2 })]), all = Array.from({ length: FRAMES }, (_, f) => f);
  expect(Math.max(...all.map(f => s.at(0, f).now.blink))).toBe(1);
  expect(Math.max(...all.map(f => s.at(0, f, true).now.blink))).toBe(0);
  expect(s.at(1, 100, true).now.blink).toBe(1);
});

describe("feet on the ground", () => {
  for (const [name, spec, to] of [["walk", walk({}), 1], ["a turn while walking", walk({ facing: "front" }), 1], ["run", walk({ action: "running" }, "sprint", -3.4, 3), 1], ["sneak", walk({ action: "sneak" }, "walk", -1.2, 1), 1], ["march", walk({ action: "march" }), 1], ["child", walk({ build: "child" }), 1]] as const) it(`never slide: ${name}`, () => {
    const s = scene([spec]); let planted = 0, low = 1, last = [s.at(0, 0), s.at(0, 0)];
    for (let f = 1; f < FRAMES * to; f++) {
      const now = s.at(0, f), was = last[1]!; last = [was, now];
      for (const side of ["R", "L"]) {
        const [a, b] = [was.bone(`foot.${side}`), now.bone(`foot.${side}`)], ground = (now.rig.ankle + 0.003) * now.size; low = Math.min(low, b.y / now.size - now.rig.ankle);
        if (a.y > ground || b.y > ground) continue;
        planted++; expect(flat(a, b), `${side} frame ${f}`).toBeLessThan(0.022);
      }
    }
    expect(planted).toBeGreaterThan(60); expect(low).toBeGreaterThan(-0.02);
  });
  it("stops with both feet down, beside each other, and starts from there", () => {
    const s = scene([walk({})]);
    for (const f of [0, 8, 130, 149]) { const p = s.at(0, f), [r, l] = [p.bone("foot.R"), p.bone("foot.L")]; for (const v of [r, l]) expect(v.y / p.size).toBeLessThan(p.rig.ankle + 0.004); expect(flat(r, l) / p.size).toBeLessThan(0.34); expect(flat(r, l) / p.size).toBeGreaterThan(0.12); }
  });
  it("does not jump between standing, walking and acting", () => {
    const s = scene([walk({ reactions: [{ atPct: 0.45, action: "wave", expression: "happy" }, { atPct: 0.86, action: "bow_respect" }] })]); let last = s.at(0, 0);
    for (let f = 1; f < FRAMES; f++) { const now = s.at(0, f); for (const n of ["head", "wrist.R", "wrist.L", "foot.R", "foot.L", "lowerleg01.R", "lowerleg01.L"]) expect(now.bone(n).distanceTo(last.bone(n)) / now.size, `${n} frame ${f}`).toBeLessThan(0.3); last = now; }
  });
});

describe("where people look", () => {
  const s = scene([person("ben", { lookAt: "camera", reactions: [{ atPct: 0.3, lookAt: "ana" }] }), person("ana", { x: 3, z: 1.2 })]), at = (f: number) => s.at(0, f);
  it("turns the eyes first, then the head, then the body", () => {
    const from = 40, eyes = (f: number) => Math.abs(at(f).now.gaze[0]), chest = (f: number) => Math.abs(s.at(0, f).pose.turn[bone("spine01")]!.angleTo(at(from).pose.turn[bone("spine01")]!)), head = (f: number) => at(f).pose.turn[bone("head")]!.angleTo(at(from).pose.turn[bone("head")]!);
    const when = (g: (f: number) => number, share: number) => { const most = Math.max(...Array.from({ length: 50 }, (_, i) => g(from + i))); for (let f = from; f < from + 50; f++) if (g(f) > most * share) return f; return 99; };
    expect(when(eyes, 0.6)).toBeLessThan(when(head, 0.5)); expect(when(head, 0.5)).toBeLessThan(when(chest, 0.75));
  });
  it("keeps eyes and neck within what they can do, whichever way someone faces", () => {
    for (const facing of ["front", "back", "left", "right", "front-left", "front-right", "back-left", "back-right"]) for (const lookAt of ["camera", "ana"]) {
      const p = scene([person("ben", { facing, lookAt }), person("ana", { x: 2, z: -2 })]).at(0, 60);
      expect(Math.abs(p.now.gaze[0]), facing).toBeLessThanOrEqual(0.53); expect(Math.abs(p.now.gaze[1])).toBeLessThanOrEqual(0.35);
      const twist = p.pose.turn[bone("spine01")]!.angleTo(p.pose.turn[bone("head")]!); expect(twist, facing).toBeLessThan(1.35);
    }
  });
  it("glances aside with the eyes alone", () => {
    const plain = scene([person("ben", { lookAt: "camera" })]), aside = scene([person("ben", { lookAt: "camera", eyeGlance: { direction: "left", atPct: 0.3, durationSec: 2 } })]);
    expect(Math.abs(aside.at(0, 75).now.gaze[0] - plain.at(0, 75).now.gaze[0])).toBeGreaterThan(0.15); expect(aside.at(0, 75).pose.at[bone("head")]!.distanceTo(plain.at(0, 75).pose.at[bone("head")]!)).toBeLessThan(1e-6);
  });
});

const BUILDS = [["average", "child"], ["tall", "short"], ["child", "tall"], ["average", "average"]] as const;
describe("two people", () => {
  for (const [a, b] of BUILDS) it(`meet each other's hands: ${a} and ${b}`, () => {
    const s = scene([person("ben", { x: -1.4, facing: "right", action: "handshake", build: a }), person("ana", { x: 1.4, facing: "left", action: "handshake", build: b })]);
    for (const f of [50, 90, 120]) expect(s.at(0, f).palm(0).distanceTo(s.at(1, f).palm(0)) / 1.5, `${a} ${b} frame ${f}`).toBeLessThan(0.075);
  });
  for (const [a, b] of BUILDS) it(`pass a gift that never leaves the hands: ${a} to ${b}`, () => {
    const s = scene([person("ben", { x: -1.4, facing: "right", build: a, holding: { kind: "gift-box", passTo: "ana", passAtPct: 0.4, passDurationPct: 0.25 } }), person("ana", { x: 1.4, facing: "left", build: b })]); let last: THREE.Vector3 | undefined;
    for (let f = 0; f < FRAMES; f++) {
      const both = [s.at(0, f), s.at(1, f)], held = both.filter(p => p.now.gift); expect(held.length, `frame ${f}`).toBe(1);
      const p = held[0]!, where = p.world(new THREE.Vector3(...p.now.gift!.at)); if (last) expect(where.distanceTo(last), `frame ${f}`).toBeLessThan(0.16); last = where;
      const near = Math.min(...both.flatMap(q => [q.palm(0), q.palm(1)]).map(h => h.distanceTo(where) / p.size)); expect(near, `frame ${f}`).toBeLessThan(0.2);
    }
    expect(s.at(1, 140).now.gift).toBeDefined(); expect(s.at(0, 140).now.gift).toBeUndefined();
  });
  it("turn to each other and come within reach, then stay where they are", () => {
    const s = scene([person("ben", { x: -2, facing: "front", action: "hug" }), person("ana", { x: 1, facing: "front", action: "hug" })]), [a, b] = [s.at(0, 120), s.at(1, 120)];
    expect(Math.hypot(a.placed.x - b.placed.x, a.placed.z - b.placed.z) / 1.5).toBeLessThan(0.6); expect(Math.sin(a.now.yaw)).toBeGreaterThan(0.9); expect(Math.sin(b.now.yaw)).toBeLessThan(-0.9);
  });
  it("answer each other by themselves", () => {
    const s = scene([person("ben", { x: -1.2, facing: "right", action: "punch" }), person("ana", { x: 1.2, facing: "left" })]); expect(s.at(1, 60).state.partnerDir).toBeDefined(); expect(s.at(1, 60).state.action).not.toBe("standing");
  });
});

describe("crying", () => {
  const sorrow = (s: ReturnType<typeof scene>, f: number) => s.at(0, f).now.face["eyebrows-left-inner-up"] ?? 0;
  it("brings a sad face unless the script gives another, and starts when the script says", () => {
    expect(sorrow(scene([person("ben", {})]), 90)).toBeLessThan(0.05); expect(sorrow(scene([person("ben", { fx: "tears" })]), 90)).toBeGreaterThan(0.6);
    expect(sorrow(scene([person("ben", { fx: "tears", expression: "happy" })]), 90)).toBeLessThan(0.05);
  });
  it("is under way at once for someone who cries from the first frame, and begins dry otherwise", () => {
    expect(scene([person("ben", { fx: "tears" })]).at(0, 0).now.fx!.since).toBeGreaterThan(3);
    const later = scene([person("ben", { reactions: [{ atPct: 0.3, action: "standing", fx: "tears" }] })]); const first = Array.from({ length: FRAMES }, (_, f) => f).find(f => later.at(0, f).now.fx)!; expect(first).toBeGreaterThan(30); expect(later.at(0, first).now.fx!.since).toBeLessThan(0.1);
  });
});

describe("furniture, mounts and bows", () => {
  for (const [kind, top] of [["chair", 0.75], ["armchair", 0.7], ["sofa", 0.91]] as const) for (const build of ["average", "child", "stocky"]) it(`rests a seated ${build} person on a ${kind}`, () => {
    const p = scene([person("ben", { action: "sit_idle", build, x: 0.2 })], { dressing: [{ kind, pos: [0.2, 0, 0] }] }).at(0, 60), hip = p.bone("upperleg01.R").y - p.rig.seat * p.size;
    expect(hip).toBeGreaterThan(top - 0.04); expect(hip).toBeLessThan(top + 0.09);
  });
  it("lays a sleeper along the bed with the head at the pillows, and points the camera there", () => {
    const s = scene([person("ben", { action: "sleeping" })], { dressing: [{ kind: "bed", pos: [0, 0, 0] }], camera: "static", shot: "CU" }), p = s.at(0, 60);
    expect(p.bone("head").z).toBeLessThan(-0.7); expect(p.bone("foot.R").z).toBeGreaterThan(0.6); expect(p.bone("spine03").y).toBeGreaterThan(0.88); expect(p.bone("spine03").y).toBeLessThan(1.15);
    const input = { scene3d: s.stage, characters: s.people, durationFrames: FRAMES, fps: FPS, width: 1080, height: 1920, people3d: true } as Parameters<typeof sceneCamera>[0], { pose } = sceneCamera(input, 60), c = new THREE.PerspectiveCamera(pose.fov, 9 / 16, 0.1, 100);
    c.position.set(...pose.pos); c.lookAt(...pose.lookAt); c.updateMatrixWorld(); const seen = p.bone("head").project(c); expect(Math.abs(seen.x)).toBeLessThan(0.7); expect(Math.abs(seen.y)).toBeLessThan(0.8);
  });
  for (const action of ["faint", "trip_fall", "collapse", "crawl", "crouch_inspect"]) it(`keeps someone in the picture who does this: ${action}`, () => {
    const s = scene([person("ben", { facing: "right", reactions: [{ atPct: 0.3, action }] })], { shot: "MS" }), input = { scene3d: s.stage, characters: s.people, durationFrames: FRAMES, fps: FPS, width: 1080, height: 1920, people3d: true } as Parameters<typeof sceneCamera>[0];
    for (let f = 0; f < FRAMES; f += 10) { const { pose } = sceneCamera(input, f), c = new THREE.PerspectiveCamera(pose.fov, 9 / 16, 0.1, 100); c.position.set(...pose.pos); c.lookAt(...pose.lookAt); c.updateMatrixWorld(); const p = s.at(0, f).bone("head").project(c); expect(Math.abs(p.x), `${f}`).toBeLessThan(0.95); expect(p.y, `${f}`).toBeGreaterThan(-0.6); expect(p.y, `${f}`).toBeLessThan(0.95); }
  });
  it("shoots the arrow from the bow, level, whichever way the archer faces", () => {
    for (const [facing, to, more] of [["right", 6, {}], ["left", -6, {}], ["right", 6, { build: "child" }]] as const) {
      const s = scene([person("ben", { action: "draw_bow", facing, ...more })], { projectiles: [{ kind: "arrow", from: [0.4, 2, 0], to: [to, 1.5, 0], atPct: 0.5, durationPct: 0.2 }] }), p = arrowsFromBows(s.stage, s.people, FRAMES, FPS).projectiles![0]!;
      expect(new THREE.Vector3(...p.from).distanceTo(s.at(0, 73).palm(1)), facing).toBeLessThan(0.15 * s.at(0, 73).size);
      const early = evaluateProjectile(p, 0.51); expect(Math.abs(early.dir[1]), facing).toBeLessThan(0.15); expect(Math.sign(early.dir[0])).toBe(Math.sign(to));
    }
    const volley = scene([person("ben", { action: "draw_bow" })], { projectiles: [{ kind: "arrow", from: [0, 2, 0], to: [6, 0, 0], count: 5 }] }); expect(arrowsFromBows(volley.stage, volley.people, FRAMES, FPS).projectiles).toEqual(volley.stage.projectiles);
  });
  it("lets the string go on the frame that the arrows of the scene leave", () => {
    const s = scene([person("ben", { action: "draw_bow", facing: "right" })], { projectiles: [{ kind: "arrow", from: [0.4, 2, 0], to: [6, 1.5, 0], atPct: 0.5, durationPct: 0.2 }] }), goes = Array.from({ length: FRAMES }, (_, f) => f).find(f => s.at(0, f).now.props.action === "loose_arrow")!;
    expect(Math.abs(goes - 0.5 * (FRAMES - 1))).toBeLessThanOrEqual(2); expect(s.at(0, goes).now.props.kept).toBe(true);
    const string = (f: number) => { const p = s.at(0, f); return p.palm(0).distanceTo(p.palm(1)) / p.size; }; expect(string(goes - 1)).toBeGreaterThan(0.6);
  });
  it("puts a rider's hips on the saddle, hands on the grips and feet on the pegs", () => {
    const moto = JSON.parse(readFileSync("tests/fixtures/realistic-rest/script.json", "utf8")).scenes.find((x: { id: string }) => x.id === "k"), s = scene(moto.characters.map((c: object) => ({ ...c, id: "r", gender: "male" })), moto.scene3d), p = s.at(0, 60), b = p.placed.bike!;
    const spot = (v: readonly [number, number, number], side: number) => new THREE.Vector3(p.placed.x + Math.sin(p.now.yaw) * v[0], p.placed.y + v[1], p.placed.z + v[2] * side);
    expect(p.bone("upperleg01.R").y - p.rig.seat * p.size).toBeCloseTo(p.placed.y + b.saddle[1], 1);
    for (const [i, side] of [[0, 1], [1, -1]] as const) { expect(p.palm(i).distanceTo(spot(b.grip, side)) / p.size).toBeLessThan(0.1); expect(p.bone(`foot.${i ? "L" : "R"}`).distanceTo(spot(b.pegs[i]!, side)) / p.size).toBeLessThan(0.16); }
  });
});

describe("fields of a script", () => {
  const plain = scene([person("ben", { facing: "right" })]), far = (s: ReturnType<typeof scene>, f: number, h: number) => s.at(0, f).palm(h).distanceTo(plain.at(0, f).palm(h));
  it("motionSegments move an arm and leave the other", () => { const s = scene([person("ben", { facing: "right", motionSegments: [{ arm: "right", pose: "reach", start: 0.2, end: 0.4 }] })]); expect(far(s, 10, 0)).toBeLessThan(1e-6); expect(far(s, 90, 0)).toBeGreaterThan(0.6); expect(far(s, 90, 1)).toBeLessThan(1e-6); });
  it("handTargets reach a point and come back", () => { const s = scene([person("ben", { facing: "right", handTargets: [{ arm: "right", atPct: 0.3, durationPct: 0.3, point: [0.5, 0.2], space: "partner" }] })]); expect(far(s, 65, 0)).toBeGreaterThan(0.6); expect(far(s, 140, 0)).toBeLessThan(0.02); });
  it("holding keeps both hands on it whatever the action", () => { const s = scene([person("ben", { action: "wave", holding: { kind: "myrrh" } })]), p = s.at(0, 80), g = p.world(new THREE.Vector3(...p.now.gift!.at)); for (const h of [0, 1]) expect(p.palm(h).distanceTo(g) / p.size).toBeLessThan(0.16); });
  it("a gesture is laid over whatever the body does", () => { const s = scene([person("ben", { facing: "right", gesture: "thumbs_up" })]); expect(Math.max(far(s, 60, 0), far(s, 60, 1))).toBeGreaterThan(0.4); });
  it("an expression begins with its reaction", () => { const s = scene([person("ben", { reactions: [{ atPct: 0.5, expression: "shocked" }] })]), key = (f: number) => JSON.stringify(s.at(0, f).now.face); expect(key(70)).toBe(key(60)); expect(key(82)).not.toBe(key(70)); expect(key(140)).not.toBe(key(70)); });
  it("effects count from the moment that they come", () => { const s = scene([person("ben", { reactions: [{ atPct: 0.5, fx: "tears" }] })]); expect(s.at(0, 60).now.fx).toBeUndefined(); expect(s.at(0, 90).now.fx!.kind).toBe("tears"); expect(s.at(0, 90).now.fx!.since).toBeCloseTo((90 - 75) / 30, 0); });
});

describe("coming, going and playing on", () => {
  it("emerge is unseen, then faint, then solid", () => { const e = { startPct: 0.2, endPct: 0.6, initialOpacity: 0.3 }, at = [0, 0.19, 0.2, 0.4, 0.6, 1].map(p => emergedAt(e, p)); expect(at.slice(0, 2)).toEqual([0, 0]); expect(at[2]).toBeCloseTo(0.3); expect(at[3]).toBeCloseTo(0.65); expect(at.slice(4)).toEqual([1, 1]); expect(emergedAt(undefined, 0)).toBe(1); });
  it("hideAtPct takes someone away by that moment, and is not seen before it", () => { expect(vanishScale(0.5, 20, FRAMES, FPS)).toBe(1); expect(vanishScale(0.5, 75, FRAMES, FPS)).toBe(0); expect(vanishScale(undefined, 149, FRAMES, FPS)).toBe(1); });
  it("continues plays on from how someone ended", () => {
    const cast = (more: object) => ScriptJsonSchema.parse({ ...base, scenes: [{ ...base.scenes[0], characters: [person("ben", more)] }] }).scenes[0]!, one = { action: "sit_weep", expression: "crying", x: 0.6 };
    const [, next] = carryOverCharacters([cast(one), cast({ continues: true, x: 0.6 })].map(c => ({ ...c, durationSec: 5 })) as Parameters<typeof carryOverCharacters>[0]), a = scene([person("ben", one)]).at(0, 149), b = scene(next! as object[]).at(0, 0);
    expect(b.now.stance.hips[1]).toBeCloseTo(a.now.stance.hips[1], 1); for (const n of ["head", "wrist.R", "wrist.L", "foot.R"]) expect(a.bone(n).distanceTo(b.bone(n)) / a.size, n).toBeLessThan(0.08);
  });
});

describe("a script's people in 3D", () => {
  it("are the same whatever was drawn before them", () => {
    const s = scene([walk({}), person("ana", { x: 3 })]), key = (f: number) => JSON.stringify(s.at(0, f).now), first = key(60); key(5); key(140); expect(key(60)).toBe(first);
  });
  it("have the camera nearer without moving the face on screen, and 2D ones do not", () => {
    const script = ScriptJsonSchema.parse(base).scenes[1]!, input = { scene3d: script.scene3d!, characters: script.characters!, durationFrames: 90, fps: FPS, width: 1080, height: 1920, staticMode: true } as Parameters<typeof sceneCamera>[0];
    const two = sceneCamera(input, 0).pose, three = sceneCamera({ ...input, people3d: true }, 0).pose, c = script.characters![0]!, y = 1.53 * tracksOf(script.scene3d! as Scene3dSpec, script.characters!, 2, FPS)[0]!.size, away = (p: typeof two) => Math.hypot(p.pos[0] - c.x!, p.pos[1] - y, p.pos[2] - c.z!);
    expect(away(three) / away(two)).toBeCloseTo(0.5, 1); expect(sceneCamera({ ...input, people3d: false }, 0).pose).toEqual(two);
    const cam = new THREE.PerspectiveCamera(three.fov, 9 / 16, 0.1, 100); cam.position.set(...three.pos); cam.lookAt(...three.lookAt); cam.updateMatrixWorld(); const seen = new THREE.Vector3(c.x!, y, c.z!).project(cam); expect(seen.y).toBeGreaterThan(0.1); expect(seen.y).toBeLessThan(0.75);
  });
});

describe("what hands hold in a scene", () => {
  /** From the middle of a fist to the nearest wall of anything held, in the direction of the palm and away from it. */
  const walls = (at: ReturnType<ReturnType<typeof scene>["at"]>, i: number, radius: number, frame: number, own: HeldName) => {
    const { now, pose, rig } = at, things = new HeldThings(), props = new ActionProps("#B98560", false, kind => { const n = ownFor(kind, [own]), h = now.held.find(x => x.item.name === n); return h && ownThing(h.item); }), all = new THREE.Group().add(things.root, props.root);
    const moment = { rig, pose, e: now.props.e, t: frame / FPS, desk: now.desk }; things.set(now.held, moment); props.set(now.props.uses, now.props.left, moment, now.props.there, now.props.action, now.props.flies, now.props.kept);
    all.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).side = THREE.DoubleSide; }); all.updateMatrixWorld(true);
    const { palm, up, fingers } = palmOf(rig, pose, i), from = gripOf(rig, pose, i, radius).addScaledVector(up, 0.006);
    return [1, -1].map(k => Math.min(1, ...new THREE.Raycaster(from, palm.clone().addScaledVector(fingers, 0.037).normalize().multiplyScalar(k), 0, 0.2).intersectObject(all, true).filter(h => h.object.visible).map(h => h.distance)));
  };
  const cases: [string, HeldName, object, number[], number][] = [["standing", "spear", {}, [0], 0.0145], ["standing", "katana", {}, [0], 0.0135], ["march", "baton", {}, [0], 0.0155], ["standing", "musket", {}, [0, 1], 0.02], ["aim_weapon", "musket", {}, [0, 1], 0.02], ["sword_swing", "kampilan", {}, [0], 0.0135]];
  for (const [action, name, more, hands, radius] of cases) it(`keeps a ${name} in the fist while ${action}`, () => {
    const s = scene([person("a", { action, appearance: { weaponOrProp: { style: name } }, ...more })]);
    for (const frame of [60, 75, 90, 120]) for (const i of hands) for (const d of walls(s.at(0, frame), i, radius, frame, name)) expect(d, `frame ${frame} hand ${i}`).toBeLessThan(radius + 0.016);
  });
});
