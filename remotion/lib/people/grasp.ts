/** How the fingers of one body close round a handle, until each of them touches it. Pure. */
import * as THREE from "three";
import { BONES } from "./bones.ts";
import type { HandShape } from "./stance.ts";
import type { Rig } from "./rig.ts";

const S = ["R", "L"] as const, { max, min } = Math;
/** From wrist to middle knuckle, in metres, of the hand that the sizes below were measured on. */
const HAND = 0.113;
/** Flesh over the bones on the palm's side, for each part of each finger, and over the palm itself. */
const FLESH = [[0.02, 0.0135, 0.0115], [0.016, 0.0145, 0.0108], [0.017, 0.0145, 0.0115], [0.0165, 0.013, 0.0105], [0.0125, 0.0102, 0.0088]] as const, PALM = 0.024;
/** How far along the hand a handle lies: where the fingers begin to bend. */
const ALONG = 0.099;
/** How far fingers that spread at rest come together round a handle. */
const SIDE = 0.85;
/** The most that each joint of a finger bends. */
const MOST = [1.6, 1.85, 1.2] as const;

/** Fifteen bends (three for each finger from the thumb on, each counted from the hand) how the thumb comes over (round the hand's length, and round the palm's direction), and how the four fingers come together, side by side. */
export type Bends = readonly number[];
export const bendsOf = (s: HandShape): Bends => [0, 1, 2, 3, 4].flatMap(f => { let sum = 0; return [0, 1, 2].map(k => (sum += s[f]! * (f ? [1.35, 1.65, 1.05][k]! : [0.45, 0.6, 0.75][k]!))); }).concat(0, 0, 0, 0, 0, 0);
export const handSize = (r: Rig, i: number): number => r.head[BONES.indexOf(`wrist.${S[i]!}`)]!.distanceTo(r.head[BONES.indexOf(`finger3-1.${S[i]!}`)]!) / HAND;
/** Where the middle of a handle of this radius lies in the hand: along the fingers and out of the palm, from the wrist. */
export const gripAt = (r: Rig, i: number, radius: number): readonly [number, number] => { const k = handSize(r, i); return [ALONG * k, PALM * k + radius]; };

/** The joints and tip of one finger in the hand's own frame: along the fingers, out of the palm, to the thumb's side. */
function chain(r: Rig, i: number, f: number) {
  const s = S[i]!, h = r.hands[i]!, wrist = r.head[BONES.indexOf(`wrist.${s}`)]!, up = new THREE.Vector3().crossVectors(h.fingers, h.palm).multiplyScalar(i ? -1 : 1);
  const own = (v: THREE.Vector3) => new THREE.Vector3(v.dot(h.fingers), v.dot(h.palm), v.dot(up)), p = [1, 2, 3].map(k => own(r.head[BONES.indexOf(`finger${f + 1}-${k}.${s}`)]!.clone().sub(wrist)));
  p.push(own(r.tail[BONES.indexOf(`finger${f + 1}-3.${s}`)]!.clone().sub(wrist)));
  // A turn keeps its sense only in a frame that is not mirrored.
  return { p, hinge: own(h.hinge[f]!).multiplyScalar(i ? -1 : 1) };
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
type Chain = ReturnType<typeof chain>;
function bent(c: Chain, b: readonly number[], roll = 0, swing = 0): THREE.Vector3[] {
  const q0 = new THREE.Quaternion().setFromAxisAngle(Y, swing).multiply(new THREE.Quaternion().setFromAxisAngle(X, roll)), out = [c.p[0]!.clone()];
  for (let k = 0; k < 3; k++) out.push(c.p[k + 1]!.clone().sub(c.p[k]!).applyAxisAngle(c.hinge, b[k]!).applyQuaternion(q0).add(out[k]!));
  return out;
}
/** Where the pad of a fingertip is, from the wrist, in the hand's own frame. */
export function padOf(r: Rig, i: number, b: Bends, f: number): THREE.Vector3 {
  const c = chain(r, i, f), turn = f ? b[16 + f]! : b[16]!, roll = f ? 0 : b[15]!, q = bent(c, b.slice(f * 3, f * 3 + 3), roll, turn), along = q[3]!.clone().sub(q[2]!).normalize(), axis = c.hinge.clone().applyAxisAngle(X, roll).applyAxisAngle(Y, turn);
  return q[3]!.clone().addScaledVector(along, -0.004).add(new THREE.Vector3().crossVectors(axis, along).normalize().multiplyScalar(FLESH[f]![2] * 0.7 * handSize(r, i)));
}

/** How far the last joint of the first finger has turned from the palm in `sheetOf`, in radians. */
export const SHEET_ANGLE = 1.12;
const FINGERS_ON_SHEET = [[0.6, 1.02, SHEET_ANGLE], [0.57, 0.98, SHEET_ANGLE], [0.5, 0.9, 1], [0.42, 0.8, 0.9]] as const, sheets = new WeakMap<Rig["hands"], Map<number, Bends>>();
/** Finger and thumb on the two sides of a sheet of paper, pad against pad. The sheet runs on from the fingertips. */
export function sheetOf(r: Rig, i: number): Bends {
  const mine = sheets.get(r.hands) ?? new Map<number, Bends>(), before = mine.get(i); sheets.set(r.hands, mine); if (before) return before;
  const made = (t: readonly number[]): Bends => [t[0]!, t[0]! + t[1]!, t[0]! + t[1]! + t[2]!, ...FINGERS_ON_SHEET.flat(), t[3]!, t[4]!, 0, 0, 0, 0], start = made([0.1, 0.2, 0.2, 0, 0]);
  const across = new THREE.Vector3(-Math.sin(SHEET_ANGLE), Math.cos(SHEET_ANGLE), 0), first = padOf(r, i, start, 1), goal = first.clone().setZ(first.z * 0.65 + padOf(r, i, start, 2).z * 0.35).addScaledVector(across, 0.002);
  // How far a thumb's joints go: the three bends, then its roll and its swing.
  const low = [-0.35, 0, -0.15, -0.9, -0.9], high = [0.9, 0.9, 1, 0.9, 0.9], calm = [0.15, 0.25, 0.25, 0, 0], cost = (t: readonly number[]) => padOf(r, i, made(t), 0).distanceTo(goal) + t.reduce((a, v, n) => a + 0.0006 * (v - calm[n]!) ** 2, 0);
  let best = calm, least = cost(best);
  for (let step = 0.4; step > 0.004; step *= 0.6) for (let again = 0; again < 12; again++) { const was = least; for (let n = 0; n < 5; n++) for (const s of [-step, step]) { const t = best.map((v, m) => (m === n ? Math.min(high[n]!, Math.max(low[n]!, v + s)) : v)), c = cost(t); if (c < least) { best = t; least = c; } } if (least === was) break; }
  const b = made(best); mine.set(i, b); return b;
}

const known = new WeakMap<Rig["hands"], Map<string, Bends>>();
/** Round a handle that lies across the palm, its axis to the thumb's side. */
export function graspOf(r: Rig, i: number, radius: number): Bends {
  const mine = known.get(r.hands) ?? known.set(r.hands, new Map()).get(r.hands)!, key = `${i}/${radius.toFixed(4)}`, had = mine.get(key); if (had) return had;
  const k = handSize(r, i), [x, y] = gripAt(r, i, radius), off = (p: THREE.Vector3) => Math.hypot(p.x - x, p.y - y), out: number[] = new Array(21).fill(0), fingers: THREE.Vector3[][] = [];
  for (let f = 1; f < 5; f++) {
    const c = chain(r, i, f), b = [0, 0, 0], beside = SIDE * Math.atan2(-c.hinge.x, c.hinge.z);
    for (let j = 0; j < 3; j++) {
      // Closes this joint until its part of the finger lies on the handle.
      const clear = (a: number) => { const t = [...b]; for (let n = j; n < 3; n++) t[n] = a; const q = bent(c, t, 0, beside), need = radius + FLESH[f]![j]! * k; let d = 9; for (const u of [0.4, 0.55, 0.7, 0.85, 1]) d = min(d, off(q[j]!.clone().lerp(q[j + 1]!, u))); return d - need; };
      const from = j ? b[j - 1]! : 0; let a = from; const end = from + MOST[j]!;
      while (a < end && clear(a) > 0) a += 0.04;
      if (a > from && a < end) { let lo = a - 0.04, hi = a; for (let n = 0; n < 10; n++) { const m = (lo + hi) / 2; if (clear(m) > 0) lo = m; else hi = m; } a = lo; }
      for (let n = j; n < 3; n++) b[n] = min(a, end);
    }
    out.splice(f * 3, 3, ...b); out[16 + f] = beside; fingers.push(bent(c, b, 0, beside));
  }
  // The thumb closes from the other side, on the handle or on the first finger where that is in the way.
  const c = chain(r, i, 0), first = fingers[0]!, cost = (v: readonly number[]) => {
    const q = bent(c, [v[0]! * 0.35, v[0]!, v[0]! + v[1]!], v[2], v[3]); let sum = 0;
    for (const [j, u, w] of [[1, 0.5, 0.2], [1, 1, 0.3], [2, 0.5, 0.7], [2, 0.9, 1]] as const) {
      const p = q[j]!.clone().lerp(q[j + 1]!, u), flesh = FLESH[0][j]! * k, d = off(p) - radius - flesh; sum += w * (d < 0 ? 30 * d * d : d * d);
      for (let n = 0; n < 3; n++) { const a = first[n]!, e = first[n + 1]!.clone().sub(a), t = max(0, min(1, p.clone().sub(a).dot(e) / e.lengthSq())), near = p.distanceTo(a.clone().addScaledVector(e, t)) - flesh - 0.009 * k; if (near < 0) sum += 12 * near * near; }
    }
    // Its tip is past the handle, across from the palm.
    const tip = q[3]!; sum += 0.35 * max(0, y + radius * 0.5 - tip.y) ** 2 + 0.25 * max(0, x - 0.012 - tip.x) ** 2;
    return sum + 2e-6 * (v[0]! ** 2 + v[1]! ** 2 + 3 * v[2]! ** 2 + 3 * v[3]! ** 2);
  };
  let best = [0.4, 0.3, 0, 0], low = cost(best); const range = [[0, 1.3], [0, 1.2], [-0.9, 0.9], [-0.7, 0.7]] as const;
  for (let step = 0.4; step > 0.004; step *= 0.6) for (let round = 0; round < 6; round++) { let better = false; for (let n = 0; n < 4; n++) for (const s of [-step, step]) { const v = [...best]; v[n] = max(range[n]![0], min(range[n]![1], v[n]! + s)); const e = cost(v); if (e < low - 1e-12) { best = v; low = e; better = true; } } if (!better) break; }
  out[0] = best[0]! * 0.35; out[1] = best[0]!; out[2] = best[0]! + best[1]!; out[15] = best[2]!; out[16] = best[3]!;
  mine.set(key, out); return out;
}
/** For tests: how far the pads are from the handle, below 0 inside it, the thumb first. */
export function gapsOf(r: Rig, i: number, radius: number, b: Bends): number[] {
  const [x, y] = gripAt(r, i, radius), k = handSize(r, i);
  return [0, 1, 2, 3, 4].map(f => { const q = bent(chain(r, i, f), b.slice(f * 3, f * 3 + 3), f ? 0 : b[15], f ? b[16 + f] : b[16]); let d = 9; for (let j = f ? 0 : 1; j < 3; j++) for (const u of [0.5, 0.75, 1]) { const p = q[j]!.clone().lerp(q[j + 1]!, u); d = min(d, Math.hypot(p.x - x, p.y - y) - radius - FLESH[f]![j]! * k); } return d; });
}
