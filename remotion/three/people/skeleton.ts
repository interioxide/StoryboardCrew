/** The bones as Three.js needs them: each one free in the person's own frame, set afresh for every frame. */
import * as THREE from "three";
import type { Pose, Rig } from "../../lib/people/rig.js";

export function makeSkeleton(rig: Rig): THREE.Skeleton {
  const bones = rig.head.map(() => new THREE.Bone());
  return new THREE.Skeleton(bones, rig.head.map(h => new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)));
}
export function setSkeleton(s: THREE.Skeleton, pose: Pose): void {
  s.bones.forEach((b, i) => { b.position.copy(pose.at[i]!); b.quaternion.copy(pose.turn[i]!); });
}
/** Where a point fixed to a bone at rest is now. */
export const ridden = (rig: Rig, pose: Pose, b: number, p: THREE.Vector3): THREE.Vector3 => p.clone().sub(rig.head[b]!).applyQuaternion(pose.turn[b]!).add(pose.at[b]!);

/** Points moved by their bones, as the graphics card moves them; for cloth that hangs from them. */
export function skinned(rig: Rig, pose: Pose, point: ArrayLike<number>, index: ArrayLike<number>, weight: ArrayLike<number>, i: number, out = new THREE.Vector3()): THREE.Vector3 {
  const p = new THREE.Vector3(point[i * 3], point[i * 3 + 1], point[i * 3 + 2]);
  out.set(0, 0, 0);
  for (let k = 0; k < 4; k++) { const w = weight[i * 4 + k]!; if (w) out.addScaledVector(ridden(rig, pose, index[i * 4 + k]!, p), w); }
  return out;
}
