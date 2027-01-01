import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { ACTIONS } from "../../remotion/lib/people/actions/index.js";
import { done, idle } from "../../remotion/lib/people/actions/core.js";
import type { PropKind } from "../../remotion/lib/people/actions/core.js";
import { gapsOf, graspOf } from "../../remotion/lib/people/grasp.js";
import { armsFor, BOTH, closedOn, FISTS, heldBy, roundOf, WAY, type HeldName } from "../../remotion/lib/people/held.js";
import { gripOf, onHead, palmOf } from "../../remotion/lib/people/hold.js";
import { poseRig, settle, type Pose, type Rig } from "../../remotion/lib/people/rig.js";
import type { Arm } from "../../remotion/lib/people/stance.js";
import { ActionProps } from "../../remotion/three/people/ActionProps.js";
import { HeldThings, ownThing } from "../../remotion/three/people/Held.js";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { shaped } from "./worn.js";

// The label of a bottle is painted on a canvas, which does not exist here.
vi.stubGlobal("document", { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ width: 1, addColorStop: () => undefined }), set: () => true }) }) });

const BODIES = [["male", "young", "average"], ["female", "young", "slim"], ["male", "child", "average"]] as const, RIGS = BODIES.map(b => [`${b[0]} ${b[1]}`, shaped(b[0], b[1], b[2]).rig] as const);
const mm = (v: number) => Math.round(v * 1e4) / 10;
/** From the middle of a fist to the outside of what is in it, towards the palm and away from it, in millimetres; Infinity when nothing is there. */
function round(things: THREE.Object3D, r: Rig, p: Pose, i: number, radius: number): number[] {
  things.updateMatrixWorld(true);
  // A little along the handle and aslant, so that no ray runs along a seam or an end.
  const { palm, up, fingers } = palmOf(r, p, i), from = gripOf(r, p, i, radius).addScaledVector(up, 0.0061);
  return [1, -1].map(s => { const ray = new THREE.Raycaster(from, palm.clone().addScaledVector(fingers, 0.0371).normalize().multiplyScalar(s), 0, 0.15); const hits = ray.intersectObject(things, true).filter(h => h.object.visible && h.distance < radius + 0.015).map(h => h.distance); return hits.length ? mm(Math.max(...hits)) : Infinity; });
}
/** Rays have to find a wall from the inside too. */
const both = (o: THREE.Object3D) => o.traverse(x => { if (x instanceof THREE.Mesh) (x.material as THREE.Material).side = THREE.DoubleSide; });
const T = 0.6;
function holding(r: Rig, name: HeldName, left: boolean) {
  const [h] = heldBy({ id: "a", role: "citizen", appearance: { weaponOrProp: { style: name }, weaponHand: left ? "left" : "right" } } as unknown as CharacterSpec), item = h!.name === name ? h! : { ...h!, name, way: WAY[name] };
  const a = armsFor(item, T), s = idle({ t: 1 } as Parameters<typeof idle>[0]), arms = [...s.arms] as [Arm, Arm]; arms[item.hand] = a.hand; if (a.other) arms[item.hand ? 0 : 1] = a.other;
  const pose = poseRig(r, settle(r, { ...s, arms })), things = new HeldThings(); things.set([{ item, there: 1, calm: true }], { rig: r, pose, e: 1, t: T, desk: 1 }); both(things.root);
  return { pose, things: things.root, item };
}
function doing(r: Rig, action: keyof typeof ACTIONS, e: number, left = false, own?: HeldName) {
  const act = ACTIONS[action], props = act.props ?? [], names = own ? [own] : [];
  const s = closedOn(r, done({ r, e, t: e, stride: 0, strideLength: 1.2, gait: 0, seat: 0.56, aim: [0.93, 0.14, 0.35] } as Parameters<typeof done>[0], act, left), props, left, e, 1, names), pose = poseRig(r, s);
  const things = new ActionProps("#B98560", false, () => (own ? ownThing({ name: own, way: WAY[own], hand: 0, scale: 1 }) : undefined)); things.set(props, left, { rig: r, pose, e, t: e, desk: 1 }, 1, action); both(things.root);
  return { pose, things: things.root, stance: s };
}

describe("a hand round a handle", () => {
  it("closes until every finger touches it, for each size of hand and of handle", () => {
    for (const [who, r] of RIGS) for (const i of [0, 1]) for (const radius of [0.0055, 0.0135, 0.021, 0.0285]) gapsOf(r, i, radius, graspOf(r, i, radius)).forEach((gap, f) => { expect(Math.abs(gap), `${who} hand ${i} finger ${f} round ${radius}`).toBeLessThan(f ? 0.001 : 0.004); });
  });
});

describe("what someone holds", () => {
  const FIST = (Object.keys(WAY) as HeldName[]).filter(n => ["low", "hang", "upright", "shake", "shield", "roll"].includes(WAY[n]) && n !== "tambourine"); // Its rim is a hoop that is open on both sides, so a ray goes through.
  // Bent round, flat, or a ring whose wall is thinner than the hand that is on it.
  const LOOSE: Partial<Record<HeldName, number>> = { astrolabe: 8, lantern: 8, bow: 4, "magnifying-glass": 4 };
  for (const left of [false, true]) it(`is in the middle of the ${left ? "left" : "right"} fist, as thick as the fingers are open`, () => {
    const bad: string[] = [];
    for (const [who, r] of RIGS) for (const n of FIST) { const { pose, things, item } = holding(r, n, left), want = (WAY[n] === "shield" ? 0.014 : roundOf(n)) * 1000; for (const d of round(things, r, pose, item.hand, want / 1000)) if (!(Math.abs(d - want) < (LOOSE[n] ?? 3.5))) bad.push(`${who} ${n}: ${d} mm from the middle, the hand is open for ${want}`); }
    expect(bad).toEqual([]);
  });
  it("is in both hands when it needs both", () => {
    const where: Partial<Record<HeldName, [number, number]>> = { musket: [0.02, 0.018], matchlock: [0.02, 0.018], flute: [0.0095, 0.0095], drum: [0.0068, 0.0068] };
    for (const [who, r] of RIGS) for (const left of [false, true]) for (const [n, radius] of Object.entries(where)) { const { pose, things, item } = holding(r, n as HeldName, left); [item.hand, item.hand ? 0 : 1].forEach((i, k) => { for (const d of round(things, r, pose, i, radius![k]!)) expect(d, `${who} ${n} hand ${i}`).toBeLessThan(30); }); }
  });
  it("is played where its strings are: one hand before them, the other round the neck", () => {
    for (const [who, r] of RIGS) for (const left of [false, true]) for (const n of ["guitar", "lute"] as const) {
      const { pose, things, item } = holding(r, n, left), o = things.children[0]!, other = item.hand ? 0 : 1, top = n === "guitar" ? 0.052 : 0.006, inIt = (v: THREE.Vector3) => o.worldToLocal(v.clone()); things.updateMatrixWorld(true);
      const pick = inIt(pose.at[r.head.length - 1]!.clone().copy(palmOf(r, pose, item.hand).tip)), neck = inIt(gripOf(r, pose, other, 0.0185));
      expect(pick.z, `${who} ${n}: the strumming hand is before the strings`).toBeGreaterThan(top - 0.005); expect(pick.z, `${who} ${n}`).toBeLessThan(top + 0.07); expect(Math.abs(pick.x), `${who} ${n}`).toBeLessThan(0.1);
      expect(Math.abs(neck.x), `${who} ${n}: round the neck`).toBeLessThan(0.012); expect(Math.abs(neck.z - top), `${who} ${n}: round the neck`).toBeLessThan(0.03);
    }
  });
  it("has a way of its own for every name", () => { for (const n of Object.keys(WAY) as HeldName[]) expect(!!armsFor({ name: n, way: WAY[n] }, T).other, n).toBe(BOTH.has(WAY[n])); });
});

describe("what an action brings", () => {
  const CASES: [keyof typeof ACTIONS, number, PropKind | number | readonly [number, number], "hand" | "other" | "both"][] = [
    ["sword_swing", 1, "sword", "hand"], ["hammer_forge", 1, "hammer", "hand"], ["work_tool", 1, "tool", "hand"], ["gavel_bang", 1, "gavel", "hand"], ["karaoke_sing", 1, "mic", "hand"], ["fan_self", 1, "fan", "hand"], ["pour_flask", 1, "beaker", "other"],
    ["draw_bow", 1, "bow", "other"], ["mounted_archery", 1, "bow", "other"], ["block_shield", 1, 0.014, "other"], ["quick_draw", 1, 0.0155, "hand"], ["megaphone_shout", 1, 0.0155, "hand"], ["toast_drink", 1, "glass", "hand"], ["jeepney_hang", 1, "pole", "hand"],
    ["aim_weapon", 1, 0.02, "both"], ["protest", 1, "sign", "both"], ["ring_bell", 1, "bell-rope", "both"], ["pulling", 1, "rope", "both"], ["row", 1, "oar", "both"], ["steer_wheel", 1, 0.012, "both"], ["binoculars", 1, 0.0235, "both"], ["telescope_look", 1, [0.0175, 0.021], "both"],
  ];
  // Not as round as a handle, or held a little aslant.
  const LOOSE: Partial<Record<keyof typeof ACTIONS, number>> = { aim_weapon: 14, telescope_look: 9, binoculars: 9, draw_bow: 7, mounted_archery: 7 };
  for (const [action, e, what, by] of CASES) it(`${action}: is in the fist`, () => {
    const bad: string[] = [];
    for (const [who, r] of RIGS) for (const left of [false, true]) { const { pose, things } = doing(r, action, e, left), acting = left ? 1 : 0, open = (i: number) => (typeof what === "number" ? what : typeof what === "string" ? FISTS[what]! : what[i === acting ? 0 : 1]!); for (const i of by === "both" ? [0, 1] : [by === "hand" ? acting : 1 - acting]) { const radius = open(i); for (const d of round(things, r, pose, i, radius)) if (!(Math.abs(d - radius * 1000) < (LOOSE[action] ?? 3.5))) bad.push(`${who}${left ? " left-handed" : ""} hand ${i}: ${d} mm, open for ${radius * 1000}`); } }
    expect(bad).toEqual([]);
  });
  it("gives way to a gun or a shield of one's own, in the same hands", () => {
    const r = RIGS[0]![1]; for (const own of ["musket", "matchlock"] as const) { const { pose, things } = doing(r, "aim_weapon", 1, false, own); for (const i of [0, 1]) for (const d of round(things, r, pose, i, 0.02)) expect(d, `${own} hand ${i}`).toBeLessThan(34); }
    for (const own of ["round-shield", "kalasag", "buckler"] as const) { const { pose, things } = doing(r, "block_shield", 1, false, own); for (const d of round(things, r, pose, 1, 0.014)) expect(Math.abs(d - 14), own).toBeLessThan(3.5); }
  });
  it("points a gun at the horizon", () => { for (const [who, r] of RIGS) for (const left of [false, true]) { const { pose } = doing(r, "aim_weapon", 1, left), d = gripOf(r, pose, left ? 0 : 1, 0.02).sub(gripOf(r, pose, left ? 1 : 0, 0.02)).normalize(); expect(Math.abs(d.y), who).toBeLessThan(0.09); expect(d.x, who).toBeGreaterThan(0.98); } });
  it("thrusts a spear with both hands on the shaft, or one beside a shield", () => {
    for (const [who, r] of RIGS) for (const e of [0.2, 0.8]) { const { pose, things } = doing(r, "sword_swing", e, false, "spear"); for (const i of [0, 1]) for (const d of round(things, r, pose, i, roundOf("spear"))) expect(Math.abs(d - 14.5), `${who} at ${e} s, hand ${i}`).toBeLessThan(9); }
  });
  it("goes to the mouth when it is for the mouth", () => {
    for (const [who, r] of RIGS) { const { pose } = doing(r, "karaoke_sing", 1), head = gripOf(r, pose, 0, 0.0135).addScaledVector(palmOf(r, pose, 0).up, 0.115); expect(head.distanceTo(onHead(r, pose, "mouth").at), who).toBeLessThan(0.07); }
  });
  it("is held with the thumb up, not with the arm twisted round", () => { const r = RIGS[0]![1]; for (const a of ["draw_bow", "protest", "ring_bell", "jeepney_hang", "block_shield"] as const) { const { pose } = doing(r, a, 1), hands = a === "draw_bow" || a === "block_shield" ? [1] : a === "jeepney_hang" ? [0] : [0, 1]; for (const i of hands) expect(palmOf(r, pose, i).up.y, `${a} hand ${i}`).toBeGreaterThan(0.6); } });
});
