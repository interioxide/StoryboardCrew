/** Where a held thing goes, from the pose of one body. Pure. */
import * as THREE from "three";
import { gripAt } from "./grasp.ts";
import { bone, type Pose, type Rig } from "./rig.ts";

export type Frame = { at: THREE.Vector3; turn: THREE.Quaternion };
const basis = (x: THREE.Vector3, y: THREE.Vector3): THREE.Quaternion => {
  const a = y.clone().normalize(), z = new THREE.Vector3().crossVectors(x, a);
  if (z.lengthSq() < 1e-8) z.crossVectors(new THREE.Vector3(0.3, 0.2, 1), a);
  z.normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(a, z), a, z));
};
export const S = ["R", "L"] as const;
/** The palm of a hand: `fingers` along them, `palm` out of it, `up` out of the thumb's side of a fist, all in the body's frame. */
export function palmOf(r: Rig, p: Pose, i: number) {
  const s = S[i]!, w = bone(`wrist.${s}`), q = p.turn[w]!, h = r.hands[i]!, dir = (v: THREE.Vector3) => v.clone().applyQuaternion(q);
  const fingers = dir(h.fingers), palm = dir(h.palm), long = r.head[w]!.distanceTo(r.head[bone(`finger3-1.${s}`)]!);
  const up = dir(r.head[bone(`finger2-1.${s}`)]!.clone().sub(r.head[bone(`finger5-1.${s}`)]!)); up.addScaledVector(fingers, -up.dot(fingers)).normalize();
  return { fingers, palm, up, wrist: p.at[w]!, long, middle: p.at[w]!.clone().addScaledVector(fingers, long * 1.0).addScaledVector(palm, 0.026), tip: p.at[bone(`finger2-3.${s}`)]!.clone().lerp(p.at[bone(`finger1-3.${s}`)]!, 0.5).addScaledVector(fingers, 0.012) };
}
/** The middle of a handle of this radius in a closed hand. */
export function gripOf(r: Rig, p: Pose, i: number, radius: number): THREE.Vector3 { const h = palmOf(r, p, i), [x, y] = gripAt(r, i, radius); return h.wrist.clone().addScaledVector(h.fingers, x).addScaledVector(h.palm, y); }
/** Round a handle in a fist: y goes up out of the fist, x out of the palm. */
export const fist = (r: Rig, p: Pose, i: number, radius = 0.0135): Frame => { const h = palmOf(r, p, i); return { at: gripOf(r, p, i, radius), turn: basis(h.palm, h.up) }; };
/** Flat in a hand, as a phone is: y goes along the fingers, x out of the palm. */
export const flat = (r: Rig, p: Pose, i: number): Frame => { const h = palmOf(r, p, i); return { at: h.middle, turn: basis(h.palm, h.fingers) }; };
/** Between thumb and first finger: y goes back up over the hand. */
export const pinch = (r: Rig, p: Pose, i: number): Frame => { const h = palmOf(r, p, i); return { at: h.tip, turn: basis(h.palm, h.up.clone().multiplyScalar(0.75).addScaledVector(h.fingers, -0.65)) }; };
/** Held by both hands: y goes from the left hand to the right one, x the way the palms face or, when they face each other, forward. */
export function between(r: Rig, p: Pose, radius?: number): Frame & { wide: number; right: THREE.Vector3; left: THREE.Vector3 } {
  const [a, b] = [0, 1].map(i => { const h = palmOf(r, p, i); return radius === undefined ? h : { ...h, middle: gripOf(r, p, i, radius) }; }) as [ReturnType<typeof palmOf>, ReturnType<typeof palmOf>], y = a.middle.clone().sub(b.middle), x = a.palm.clone().add(b.palm);
  if (x.length() < 0.7) x.add(a.fingers).add(b.fingers);
  return { at: a.middle.clone().add(b.middle).multiplyScalar(0.5), turn: basis(x, y), wide: y.length(), right: a.middle, left: b.middle };
}
/** Before the eyes: x looks forward, y up. */
export function eyes(r: Rig, p: Pose): Frame {
  const h = bone("head"), m = r.eyes[0]!.middle.clone().add(r.eyes[1]!.middle).multiplyScalar(0.5);
  return { at: m.sub(r.head[h]!).applyQuaternion(p.turn[h]!).add(p.at[h]!), turn: p.turn[h]!.clone() };
}
export function onHead(r: Rig, p: Pose, mark: "crown" | "mouth"): Frame {
  const h = bone("head"); return { at: r.marks[mark].at.clone().sub(r.head[h]!).applyQuaternion(p.turn[h]!).add(p.at[h]!), turn: p.turn[h]!.clone() };
}
/** How far the bar behind a shield is from its middle, and how much above it on a long one. */
export const BAR = 0.082, HIGH = 0.17;
/** A shield: its front is y and its top x. Held by a bar in the fist, or with `strap` worn on the forearm. */
export function shieldAt(r: Rig, p: Pose, i: number, strap: boolean, above = 0): Frame {
  const h = palmOf(r, p, i);
  if (!strap) return { at: gripOf(r, p, i, 0.014).addScaledVector(h.fingers, BAR).addScaledVector(h.up, -above), turn: basis(h.up, h.fingers) };
  const f = forearm(r, p, i), up = new THREE.Vector3(0, 1, 0), out = h.palm.clone().negate(); if (out.x < 0) out.negate(); out.y *= 0.2; out.normalize();
  return { at: f.at.add(new THREE.Vector3(0, 0.07, 0).applyQuaternion(f.turn)).addScaledVector(out, 0.062).add(new THREE.Vector3(0, -0.08, 0)), turn: basis(up, out) };
}
/** Along a forearm: y goes from the wrist to the elbow, x out of the palm's side. */
export function forearm(r: Rig, p: Pose, i: number): Frame { const s = S[i]!, w = p.at[bone(`wrist.${s}`)]!, e = p.at[bone(`lowerarm01.${s}`)]!; return { at: w.clone(), turn: basis(palmOf(r, p, i).palm, e.clone().sub(w)) }; }
export { basis };
