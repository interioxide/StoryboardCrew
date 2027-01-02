/** Measures whether limbs go through the trunk, the head or the ground. */
import * as THREE from "three";
import { ACTIONS } from "../../remotion/lib/people/actions/index.js";
import { done, type Ctx } from "../../remotion/lib/people/actions/core.js";
import { BONES } from "../../remotion/lib/people/bones.js";
import { shapeBody, type Body } from "../../remotion/lib/people/figure.js";
import { bone, poseRig, rigOf, type Pose, type Rig } from "../../remotion/lib/people/rig.js";
import { model } from "./shared.js";

const SPINE = ["root", "spine05", "spine04", "spine03", "spine02", "spine01"].map(n => (n === "root" ? 0 : bone(n)));
const LIMB = BONES.map(b => /^(upperarm|lowerarm|wrist|metacarpal|finger|clavicle|shoulder|upperleg|lowerleg|foot|toe|head|neck|jaw)/.test(b));
const TURNS = 24, ROWS = 24;
export type Bodied = { name: string; rig: Rig; body: Body; trunk: Float32Array; low: number; high: number; axis: number };
export function bodied(name: string, figure: Record<string, unknown>): Bodied {
  const body = shapeBody(model, { gender: "male", age: "young", build: "average", heritage: "southeast-asian", face: "oval", height: 1.7, ...figure } as never), rig = rigOf(model, body);
  const low = rig.hip - 0.05, high = rig.head[bone("neck01")]!.y - 0.06, trunk = new Float32Array(TURNS * ROWS), axis = rig.head[bone("spine03")]!.x + 0.015, { from, to } = model.meta.parts.body!;
  for (let i = from; i < to; i++) {
    let limb = 0; for (let k = 0; k < 4; k++) if (LIMB[model.boneIndex[i * 4 + k]!]) limb += model.boneWeight[i * 4 + k]!;
    const [x, y, z] = [0, 1, 2].map(k => body.points[i * 3 + k]!) as [number, number, number], row = Math.floor(((y - low) / (high - low)) * ROWS);
    if (limb > 0.4 || row < 0 || row >= ROWS) continue;
    const at = (Math.floor(((Math.atan2(z, x - axis) / (2 * Math.PI) + 1) % 1) * TURNS) % TURNS) + row * TURNS; trunk[at] = Math.max(trunk[at]!, Math.hypot(x - axis, z));
  }
  return { name, rig, body, trunk, low, high, axis };
}
/** Metres that a place is under the skin of the trunk; below 0 outside. */
export function depth(b: Bodied, pose: Pose, p: THREE.Vector3): number {
  let most = -1;
  SPINE.forEach((s, k) => {
    const q = p.clone().sub(pose.at[s]!).applyQuaternion(pose.turn[s]!.clone().invert()).add(b.rig.head[s]!), from = k ? b.rig.head[s]!.y : b.low, to = k < 5 ? b.rig.head[SPINE[k + 1]!]!.y : b.high;
    if (q.y < from - 0.01 || q.y > to + 0.01) return;
    const row = Math.floor(((q.y - b.low) / (b.high - b.low)) * ROWS); if (row < 0 || row >= ROWS) return;
    const r = b.trunk[(Math.floor(((Math.atan2(q.z, q.x - b.axis) / (2 * Math.PI) + 1) % 1) * TURNS) % TURNS) + row * TURNS]!;
    most = Math.max(most, r - Math.hypot(q.x - b.axis, q.z));
  });
  return most;
}
export const ctx = (rig: Rig, e: number, more: Partial<Ctx> = {}): Ctx => ({ r: rig, e, t: e + 0.4, stride: e * 0.9, strideLength: 1.2, gait: 0, seat: 0.56, aim: [0.93, 0.14, 0.35], ...more });
export const stanceOf = (b: Bodied, name: keyof typeof ACTIONS, e: number, left = false, more: Partial<Ctx> = {}) => done(ctx(b.rig, e, more), ACTIONS[name], left);
export type Fault = { what: string; by: number };
/** What is wrong with one moment, in metres. */
export function faults(b: Bodied, pose: Pose): Fault[] {
  const out: Fault[] = [], p = (n: string) => pose.at[bone(n)]!;
  for (const s of ["R", "L"]) {
    const [elbow, wrist, tip] = [p(`lowerarm01.${s}`), p(`wrist.${s}`), p(`finger3-3.${s}`)];
    for (const [what, at] of [["elbow", elbow], ["forearm", elbow.clone().lerp(wrist, 0.5)], ["wrist", wrist], ["fingers", tip]] as const) { const d = depth(b, pose, at); if (d > 0.005) out.push({ what: `${what}.${s} in trunk`, by: d }); if (at.y < 0.01) out.push({ what: `${what}.${s} in ground`, by: 0.01 - at.y }); }
    const head = pose.at[bone("head")]!.clone().add(new THREE.Vector3(0.02, 0.09, 0).applyQuaternion(pose.turn[bone("head")]!));
    for (const [what, at] of [["forearm", elbow.clone().lerp(wrist, 0.5)], ["wrist", wrist], ["fingers", tip]] as const) { const d = 0.075 - at.distanceTo(head); if (d > 0) out.push({ what: `${what}.${s} in head`, by: d }); }
    const [knee, foot, toe] = [p(`lowerleg01.${s}`), p(`foot.${s}`), p(`toe1-1.${s}`)];
    if (knee.y < 0.03) out.push({ what: `knee.${s} in ground`, by: 0.03 - knee.y });
    if (foot.y < 0.03) out.push({ what: `foot.${s} in ground`, by: 0.03 - foot.y });
    if (toe.y < -0.005) out.push({ what: `toes.${s} in ground`, by: -toe.y });
    const kd = depth(b, pose, knee); if (kd > 0.03) out.push({ what: `knee.${s} in trunk`, by: kd });
  }
  const h = p("head").y; if (h < 0.05) out.push({ what: "head in ground", by: 0.05 - h });
  return out;
}
export { ACTIONS, poseRig };
