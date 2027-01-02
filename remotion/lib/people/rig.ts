/** From a stance to the place and turn of every bone of one body. Pure. */
import * as THREE from "three";
import { BONES as NAMES } from "./bones.ts";
import type { Body } from "./figure.ts";
import { bendsOf, graspOf, gripAt, padOf } from "./grasp.ts";
import type { PeopleModel } from "./model.ts";
import { withinLimits, type Arm, type Leg, type Mark, type P3, type Stance, type Turn } from "./stance.ts";

const V = (p: P3) => new THREE.Vector3(...p);
export const bone = (name: string): number => { const i = NAMES.indexOf(name); if (i < 0) throw new Error(`no bone ${name}`); return i; };
const S = ["R", "L"] as const;

export type Rig = {
  /** Where each bone begins and ends at rest. */
  head: THREE.Vector3[]; tail: THREE.Vector3[]; parent: number[];
  /** Hip joint above the ground, length of leg (hip to ankle) and arm (shoulder to wrist), ankle height, half the gap of the hips. */
  hip: number; leg: number; arm: number; ankle: number; gap: number;
  /** Finger hinges and the frame of the hand, for each side. */
  hands: { fingers: THREE.Vector3; palm: THREE.Vector3; hinge: THREE.Vector3[] }[];
  eyes: { middle: THREE.Vector3; radius: number }[];
  /** Places on the skin at rest, on the right side, and the bone each belongs to. */
  marks: Record<Exclude<Mark, "root">, { bone: number; at: THREE.Vector3 }>;
  /** Wide clothes below the waist when standing: metres above the hip joints, and how far they reach forward, back and to the side. Hands stay clear of them. */
  skirt?: { up: number; front: number; back: number; side: number }[];
  /** Turned to look at something: the head to the left and up, and the chest a little after it. Added once to every stance. */
  look?: { head: readonly [number, number]; chest: number };
  /** How far the seat and the back are from the hip joints and spine. */
  seat: number; behind: number;
};

export function rigOf(m: PeopleModel, body: Body): Rig {
  const at = (i: number) => new THREE.Vector3().fromArray(body.points, i * 3);
  const head = m.meta.bones.map(b => at(b.head)), tail = m.meta.bones.map(b => at(b.tail)), parent = m.meta.bones.map(b => b.parent);
  const dist = (...names: string[]) => names.slice(1).reduce((sum, n, i) => sum + head[bone(names[i]!)]!.distanceTo(head[bone(n)]!), 0);
  const hands = S.map((s, i) => {
    const wrist = head[bone(`wrist.${s}`)]!, knuckle = (f: number) => head[bone(`finger${f}-1.${s}`)]!;
    const fingers = knuckle(3).clone().sub(wrist).normalize();
    // Out of the palm: square to the fingers and to the row of knuckles.
    const palm = new THREE.Vector3().crossVectors(knuckle(2).clone().sub(knuckle(5)), fingers).multiplyScalar(i ? -1 : 1).normalize();
    const hinge = [1, 2, 3, 4, 5].map(f => {
      const along = tail[bone(`finger${f}-3.${s}`)]!.clone().sub(knuckle(f)).normalize();
      const towards = f === 1 ? knuckle(4).clone().addScaledVector(palm, 0.03).sub(tail[bone(`finger1-3.${s}`)]!).normalize() : palm;
      return new THREE.Vector3().crossVectors(along, towards).normalize();
    });
    return { fingers, palm, hinge };
  });
  const hips = [0, 1].map(i => head[bone(`upperleg01.${S[i]!}`)]!);
  const eyes = m.meta.eyes.map(e => ({ middle: at(e.middle), radius: at(e.front).distanceTo(at(e.middle)) }));
  const { from, to } = m.meta.parts.body!, P = body.points, hipY = (hips[0]!.y + hips[1]!.y) / 2, neckY = head[bone("neck01")]!.y;
  /** The furthest the trunk or head goes in a direction, at a height. */
  const edge = (y: number, way: "front" | "back" | "side", near = 0.03, within = 0.2) => {
    let most = -Infinity;
    for (let i = from; i < to; i++) { const [x, py, z] = [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!]; if (Math.abs(py - y) > near || (way === "side" ? Math.abs(z) > within : Math.abs(z) > 0.035)) continue; most = Math.max(most, way === "front" ? x : way === "back" ? -x : z); }
    return way === "back" ? -most : most;
  };
  // Faces are measured by the gap between the eyes, as a child's is larger for the body.
  const eye = eyes.find(e => e.middle.z > 0)!.middle, u = eye.z / 0.0318, H = (dy: number) => eye.y + dy * u;
  const trunk = (y: number) => bone(["spine05", "spine04", "spine03", "spine02", "spine01"][Math.max(0, Math.min(4, Math.floor(((y - hipY) / (neckY - hipY)) * 5)))]!);
  const face = (dy: number, z = 0, x?: number) => ({ bone: bone("head"), at: new THREE.Vector3(x ?? edge(H(dy), "front", 0.008), H(dy), z * u) });
  const body2 = (y: number, x: number, z: number) => ({ bone: trunk(y), at: new THREE.Vector3(x, y, z) });
  const chestY = neckY - 0.17, bellyY = hipY + 0.13, waistY = hipY + 0.1, legBone = (n: string) => head[bone(`${n}.R`)]!;
  const knee = legBone("lowerleg01"), shin = legBone("foot"), arm0 = legBone("upperarm01");
  let low = Infinity; for (let i = from; i < to; i++) { const [x, y, z] = [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!]; if (z > 0.04 && z < 0.13 && x < -0.03 && Math.abs(y - hipY) < 0.16) low = Math.min(low, y); }
  return {
    eyes, seat: Math.min(0.13, Math.max(0.07, hipY - low)), behind: Math.max(0.09, -Math.min(edge(chestY, "back"), edge(hipY, "back"))),
    marks: {
      chin: face(-0.108), mouth: face(-0.07), nose: face(-0.04), brow: face(0.045), temple: face(0.02, 0.068, eye.x - 0.045 * u), ear: face(-0.012, 0.078, eye.x - 0.085 * u), eye: face(0, 0.0318, eye.x + 0.014),
      crown: { bone: bone("head"), at: new THREE.Vector3(eye.x - 0.075 * u, Math.max(...Array.from({ length: to - from }, (_, i) => P[(from + i) * 3 + 1]!)), 0) }, nape: { bone: bone("neck02"), at: new THREE.Vector3(edge(neckY + 0.05, "back"), neckY + 0.05, 0.02) },
      shoulder: { bone: bone("clavicle.R"), at: new THREE.Vector3(arm0.x + 0.01, arm0.y + 0.055, arm0.z - 0.02) },
      heart: body2(chestY, edge(chestY, "front"), -0.045), chest: body2(chestY, edge(chestY, "front"), 0.02), belly: body2(bellyY, edge(bellyY, "front"), 0.02),
      waist: body2(waistY, 0.015, edge(waistY, "side")), back: body2(waistY, edge(waistY, "back"), 0.05),
      thigh: { bone: bone("upperleg02.R"), at: legBone("upperleg01").clone().lerp(knee, 0.72).add(new THREE.Vector3(0.075, 0, 0)) }, knee: { bone: bone("lowerleg01.R"), at: knee.clone().add(new THREE.Vector3(0.055, 0, 0)) }, shin: { bone: bone("lowerleg01.R"), at: knee.clone().lerp(shin, 0.5).add(new THREE.Vector3(0.05, 0, 0)) },
    },
    head, tail, parent, hands,
    hip: (hips[0]!.y + hips[1]!.y) / 2, gap: Math.abs(hips[0]!.z - hips[1]!.z) / 2,
    leg: head[bone("upperleg01.R")]!.distanceTo(head[bone("lowerleg01.R")]!) + head[bone("lowerleg01.R")]!.distanceTo(head[bone("foot.R")]!),
    arm: head[bone("upperarm01.R")]!.distanceTo(head[bone("lowerarm01.R")]!) + dist("lowerarm01.R", "wrist.R"),
    ankle: head[bone("foot.R")]!.y,
  };
}

export type Pose = { at: THREE.Vector3[]; turn: THREE.Quaternion[] };

const turned = ([yaw, bend, tip]: Turn) => new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, yaw, -bend, "YZX"));
/** A frame with y along `along` and x as near to `front` as it can be. */
function frame(along: THREE.Vector3, front: THREE.Vector3): THREE.Quaternion {
  const y = along.clone().normalize(), z = new THREE.Vector3().crossVectors(front, y);
  if (z.lengthSq() < 1e-8) z.crossVectors(Math.abs(y.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), y);
  z.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
}
/** What turns something lying along `a` with its front at `af` so that it lies along `b` with its front at `bf`. */
const carry = (a: THREE.Vector3, af: THREE.Vector3, b: THREE.Vector3, bf: THREE.Vector3) => frame(b, bf).multiply(frame(a, af).invert());

/** Two bones to a target, with the joint between them on the side of `pole`. */
function bend(root: THREE.Vector3, target: THREE.Vector3, upper: number, lower: number, pole: THREE.Vector3, floor = -9): { mid: THREE.Vector3; end: THREE.Vector3 } {
  const to = target.clone().sub(root), far = Math.max(Math.abs(upper - lower) + 0.01, Math.min(upper + lower - 0.0015, to.length()));
  const u = to.lengthSq() > 1e-10 ? to.normalize() : new THREE.Vector3(0, -1, 0);
  const side = pole.clone().addScaledVector(u, -pole.dot(u));
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0).addScaledVector(u, -u.x);
  side.normalize();
  const along = (upper * upper - lower * lower + far * far) / (2 * far), out = Math.sqrt(Math.max(0, upper * upper - along * along));
  // A knee that would go into the ground turns to the side, as far as it must.
  const low = root.y + u.y * along;
  if (out > 1e-4 && low + side.y * out < floor) {
    const other = new THREE.Vector3().crossVectors(u, side), most = Math.hypot(side.y, other.y), want = Math.min(1, (floor - low) / out / Math.max(1e-6, most)), top = Math.atan2(other.y, side.y), by = Math.acos(Math.max(-1, want));
    const turn = [top - by, top + by].map(v => Math.atan2(Math.sin(v), Math.cos(v))).reduce((a, b) => (Math.abs(a) <= Math.abs(b) ? a : b));
    side.multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
  }
  return { mid: root.clone().addScaledVector(u, along).addScaledVector(side, out), end: root.clone().addScaledVector(u, far) };
}

const Y = new THREE.Vector3(0, 1, 0);
/** Lowest a knee joint can be. */
const KNEE = 0.052;
/** How thick a rolled-up body is round some of its joints. */
const THICK: readonly (readonly [string, number])[] = [["head", 0.13], ["spine01", 0.1], ["spine03", 0.12], ["spine05", 0.13], ["lowerleg01.R", 0.05], ["lowerleg01.L", 0.05], ["foot.R", 0.06], ["foot.L", 0.06], ["toe1-1.R", 0.035], ["toe1-1.L", 0.035], ["lowerarm01.R", 0.04], ["lowerarm01.L", 0.04]];
/** Collar bone of an arm that goes `to`, and where its shoulder joint is then. */
function shoulderOf(r: Rig, s: Stance, at: THREE.Vector3[], turn: THREE.Quaternion[], to: P3, i: number) {
  const side = S[i]!, out = i ? -1 : 1, b = (name: string) => bone(`${name}.${side}`), chest = turned(s.chest);
  // The collar bone goes up with a raised arm and forward with a reaching one.
  const lift = Math.max(0, to[1] + 0.25) * 0.42 + s.shrug * 5, reach = Math.max(0, to[0] - 0.45) * 0.35 - Math.max(0, -to[2]) * 0.1;
  const collar = chest.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-lift * out, reach * out, 0))), next = chest.clone().slerp(collar, 1.15);
  const hang = (child: number, from: THREE.Vector3, parent: number, q: THREE.Quaternion) => from.clone().add(r.head[child]!.clone().sub(r.head[parent]!).applyQuaternion(q));
  const p = r.parent[b("clavicle")]!, c = hang(b("clavicle"), at[p]!, p, turn[p]!), sh = hang(b("shoulder01"), c, r.parent[b("shoulder01")]!, collar);
  return { collar, next, clavicle: c, shoulder: sh, root: hang(b("upperarm01"), sh, b("shoulder01"), next) };
}

/** Finds, for this body, where hands go that were put on a place. Stances are blended after this, never before. */
export function settle(r: Rig, given: Stance): Stance {
  const l = r.look, wanted = !l || given.looked ? given : { ...given, looked: true, head: [given.head[0] + l.head[0], given.head[1] - l.head[1], given.head[2]] as Turn, chest: [given.chest[0] + l.chest, given.chest[1], given.chest[2]] as Turn };
  if (!wanted.arms.some(a => a.spot || a.round !== undefined)) return wanted;
  const s = withinLimits(wanted), p = poseRig(r, { ...s, roll: 0, arms: s.arms.map(({ spot: _, ...a }) => a) as unknown as Stance["arms"] });
  const arms = s.arms.map((given, i) => {
    const { round, lift, ...rest } = given, a: Arm = round === undefined ? rest : { ...rest, bends: graspOf(r, i, round).map((v, n) => (n > 2 && n < 15 ? v * (1 - 0.3 * (lift?.[Math.floor(n / 3) - 1] ?? 0)) : v)) };
    if (!a.spot) return a;
    const { spot, ...plain } = a, out = i ? -1 : 1, side = spot.across ? -out : out, long = r.head[bone(`wrist.${S[i]!}`)]!.distanceTo(r.tail[bone(`finger3-3.${S[i]!}`)]!);
    let target: THREE.Vector3, q = new THREE.Quaternion();
    if (spot.on === "root") target = new THREE.Vector3(spot.off[0], spot.off[1], spot.off[2] * out);
    else {
      const m = r.marks[spot.on], paired = /shoulder|thigh|knee|shin/.test(spot.on), b = paired && side < 0 ? bone(BONE_OTHER(m.bone)) : m.bone;
      q = p.turn[b]!; const at = m.at.clone(); at.z *= side;
      target = at.add(new THREE.Vector3(spot.off[0], spot.off[1], spot.off[2] * out)).sub(r.head[b]!).applyQuaternion(q).add(p.at[b]!);
    }
    const way = (v: P3) => new THREE.Vector3(v[0], v[1], v[2] * out).normalize().applyQuaternion(q), f = way(a.fingers), n = way(a.palm);
    const flat = n.clone().addScaledVector(f, -n.dot(f)).normalize();
const thumb = new THREE.Vector3().crossVectors(f, flat).multiplyScalar(out), held = spot.grip === undefined ? spot.hold : gripAt(r, i, spot.grip), pad = spot.tip === undefined ? undefined : padOf(r, i, a.bends ?? bendsOf(a.shape), spot.tip);
    const wrist = pad ? target.addScaledVector(f, -pad.x).addScaledVector(flat, -pad.y).addScaledVector(thumb, -pad.z) : held ? target.addScaledVector(f, -held[0]).addScaledVector(flat, -held[1]) : target.addScaledVector(f, -long * spot.with).addScaledVector(flat, -0.016 * Math.min(1, spot.with * 2));
    // Told as other arms are: turned with the chest, and outwards positive.
    const back = (v: THREE.Vector3): P3 => { const w = v.clone().applyAxisAngle(Y, -s.chest[0]); return [w.x, w.y, w.z * out]; };
    let to: P3 = [0.3, -0.3, 0.1];
    for (let k = 0; k < 4; k++) { const { root } = shoulderOf(r, s, p.at, p.turn, to, i); to = back(wrist.clone().sub(root).divideScalar(r.arm)); }
    return { ...plain, to, fingers: back(f), palm: back(flat) };
  });
  return { ...wanted, arms: arms as unknown as Stance["arms"] };
}
const BONE_OTHER = (i: number) => NAMES[i]!.replace(/\.R$/, ".L");

export function poseRig(r: Rig, wanted: Stance): Pose {
  const s = withinLimits(wanted);
  const n = r.head.length, at: THREE.Vector3[] = new Array(n), turn: THREE.Quaternion[] = new Array(n);
  const follow = (i: number, q?: THREE.Quaternion) => {
    const p = r.parent[i]!;
    turn[i] = q ?? turn[p]!.clone();
    at[i] = at[p]!.clone().add(r.head[i]!.clone().sub(r.head[p]!).applyQuaternion(turn[p]!));
  };
  const pelvis = turned(s.pelvis), chest = turned(s.chest), face = turned(s.head);
  const between = (a: THREE.Quaternion, b: THREE.Quaternion, k: number) => a.clone().slerp(b, k);

  // Hips first: the middle of the hip joints is where the stance puts it.
  const middle = r.head[bone("upperleg01.R")]!.clone().add(r.head[bone("upperleg01.L")]!).multiplyScalar(0.5);
  const hips = new THREE.Vector3(s.hips[0], r.hip + s.hips[1], s.hips[2]);
  turn[0] = pelvis;
  at[0] = hips.clone().sub(middle.clone().sub(r.head[0]!).applyQuaternion(pelvis));
  [0.12, 0.35, 0.62, 0.88, 1].forEach((k, i) => follow(bone(`spine0${5 - i}`), between(pelvis, chest, k)));
  [0.3, 0.55, 0.8].forEach((k, i) => follow(bone(`neck0${i + 1}`), between(chest, face, k)));
  follow(bone("head"), face.clone());

  s.arms.forEach((a, i) => armOf(a, i));
  s.legs.forEach((l, i) => legOf(l, i));
  if (s.roll) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s.roll), middle2 = new THREE.Vector3(s.hips[0] + 0.12, 0.46, 0);
    at.forEach((p, i) => { p.sub(middle2).applyQuaternion(q).add(middle2); turn[i] = q.clone().multiply(turn[i]!); });
    const low = Math.min(...THICK.map(([b, thick]) => at[bone(b)]!.y - thick)); at.forEach(p => { p.y -= low; });
  }
  return { at, turn };

  function armOf(a: Arm, i: number) {
    const side = S[i]!, out = i ? -1 : 1, b = (name: string) => bone(`${name}.${side}`);
    const toward = (p: P3) => new THREE.Vector3(p[0], p[1], p[2] * out).applyAxisAngle(new THREE.Vector3(0, 1, 0), s.chest[0]);
    const { collar, next, root } = shoulderOf(r, s, at, turn, a.to, i);
    follow(b("clavicle"), collar);
    follow(b("shoulder01"), next);
    const up = b("upperarm01"), low = b("lowerarm01"), wrist = b("wrist");
    const pole = toward(a.elbow), goal = root.clone().add(toward(a.to).multiplyScalar(r.arm));
    clear(goal, out); goal.y = Math.max(goal.y, 0.03);
    const { mid, end } = bend(root, goal, r.head[up]!.distanceTo(r.head[low]!), r.head[low]!.distanceTo(r.head[wrist]!), pole);
    const restUp = r.head[low]!.clone().sub(r.head[up]!), restLow = r.head[wrist]!.clone().sub(r.head[low]!);
    // At rest the elbow's outer side is away from the line from shoulder to wrist.
    const restPole = r.head[low]!.clone().sub(r.head[up]!.clone().add(r.head[wrist]!).multiplyScalar(0.5));
    const bendSide = mid.clone().sub(root.clone().add(end).multiplyScalar(0.5));
    const point = bendSide.lengthSq() > 1e-4 ? bendSide : pole;
    const upTurn = carry(restUp, restPole, mid.clone().sub(root), point), lowTurn = carry(restLow, restPole, end.clone().sub(mid), point);
    at[up] = root; turn[up] = between(collar.clone().multiply(untwisted(upTurn, collar, restUp)), upTurn, 0.5);
    follow(b("upperarm02"), upTurn);
    at[low] = mid; turn[low] = lowTurn;
    // The hand, and the twist of the forearm that carries it.
    const hand = r.hands[i]!, free = lowTurn.clone();
    const aimed = carry(hand.fingers, hand.palm, toward(a.fingers), toward(a.palm));
    const held = between(free, aimed, a.aim);
    turn[b("lowerarm02")] = lowTurn.clone().multiply(twistOf(lowTurn.clone().invert().multiply(held), restLow, 0.55));
    at[b("lowerarm02")] = mid.clone().add(r.head[b("lowerarm02")]!.clone().sub(r.head[low]!).applyQuaternion(lowTurn));
    at[wrist] = end; turn[wrist] = held;
    for (let k = 1; k <= 4; k++) follow(b(`metacarpal${k}`));
    const bends = a.bends ?? bendsOf(a.shape);
    for (let f = 1; f <= 5; f++) {
      const spread = (f === 1 ? 0.25 : [0, 0.16, 0.02, -0.1, -0.22][f - 1]!) * (a.bends ? 0 : a.shape[5]), open = new THREE.Quaternion().setFromAxisAngle(hand.palm, (spread + (f === 1 ? bends[16]! : bends[15 + f]!)) * out);
      if (f === 1) open.multiply(new THREE.Quaternion().setFromAxisAngle(hand.fingers, bends[15]! * out));
      for (let k = 1; k <= 3; k++) follow(b(`finger${f}-${k}`), held.clone().multiply(open).multiply(new THREE.Quaternion().setFromAxisAngle(hand.hinge[f - 1]!, bends[f * 3 - 4 + k]!)));
    }
  }

  /** Moves a hanging hand out of a skirt, away from the middle of the body. */
  function clear(goal: THREE.Vector3, out: number) {
    if (!r.skirt || s.hips[1] < -0.3) return;
    const p = goal.clone().sub(hips).applyAxisAngle(Y, -s.pelvis[0]), still = Math.min(1, (s.hips[1] + 0.3) / 0.15);
    let k = 1;
    // The hand hangs a little below the wrist.
    for (const low of [0, 0.06, 0.12]) for (let j = 0; j + 1 < r.skirt.length; j++) {
      const [a, b] = [r.skirt[j]!, r.skirt[j + 1]!], y = p.y - low; if (y > a.up || y < b.up) continue;
      const t = (a.up - y) / (a.up - b.up), w = (n: "front" | "back" | "side") => a[n] + (b[n] - a[n]) * t + 0.03;
      k = Math.min(k, Math.hypot(p.x / (p.x > 0 ? w("front") : w("back")), p.z / w("side")));
    }
    if (k >= 1 || p.z * out < 0.02) return;
    const by = 1 + (1 / Math.max(0.35, k) - 1) * still; p.x *= by; p.z *= by;
    goal.copy(p.applyAxisAngle(Y, s.pelvis[0]).add(hips));
  }

  function legOf(l: Leg, i: number) {
    const side = S[i]!, out = i ? -1 : 1, b = (name: string) => bone(`${name}.${side}`);
    follow(b("pelvis"));
    const up = b("upperleg01"), low = b("lowerleg01"), foot = b("foot");
    follow(up);
    const root = at[up]!, ankle = new THREE.Vector3(l.at[0], r.ankle + l.at[1], l.at[2] * out);
    const pole = new THREE.Vector3(Math.cos(l.knee), 0.25, Math.sin(l.knee) * out), other = Math.min(1, Math.hypot(...l.bend));
    if (other > 0) pole.multiplyScalar(1 - other).add(new THREE.Vector3(l.bend[0], l.bend[1], l.bend[2] * out));
    const { mid, end } = bend(root, ankle, r.head[up]!.distanceTo(r.head[low]!), r.head[low]!.distanceTo(r.head[foot]!), pole, KNEE);
    const restUp = r.head[low]!.clone().sub(r.head[up]!), restLow = r.head[foot]!.clone().sub(r.head[low]!), front = new THREE.Vector3(1, 0, 0);
    const bendSide = mid.clone().sub(root.clone().add(end).multiplyScalar(0.5)), point = bendSide.lengthSq() > 4e-4 ? bendSide : pole;
    const upTurn = carry(restUp, front, mid.clone().sub(root), point), lowTurn = carry(restLow, front, end.clone().sub(mid), point);
    turn[up] = between(pelvis, upTurn, 0.8); at[up] = root;
    // The first half must still end where the second begins.
    turn[b("upperleg02")] = upTurn; at[b("upperleg02")] = root.clone().add(r.head[b("upperleg02")]!.clone().sub(r.head[up]!).applyQuaternion(upTurn));
    at[low] = mid; turn[low] = lowTurn;
    follow(b("lowerleg02"));
    const toe = r.head[b("toe1-1")]!.clone().sub(r.head[foot]!), restYaw = Math.atan2(toe.z * out, toe.x);
    const yaw = -(l.yaw - restYaw) * out;
    at[foot] = end;
    const grounded = (pitch: number) => new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(pitched(restYaw * out, pitch)), hanging = (pitch: number) => lowTurn.clone().multiply(pitched(restYaw * out, pitch));
    turn[foot] = between(grounded(l.pitch), hanging(l.pitch), l.loose);
    // Toes stop at the ground.
    const tip = toe.clone().applyQuaternion(turn[foot]!), deep = 0.006 - end.y - tip.y;
    if (l.loose > 0 && deep > 0) { const flat = Math.hypot(tip.x, tip.z), long = tip.length(), rise = Math.asin(Math.max(-1, Math.min(1, (tip.y + deep) / long))) - Math.atan2(tip.y, flat); if (flat > 1e-4) turn[foot]!.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-tip.z / flat, 0, tip.x / flat), rise)); }
    // On tiptoe the toes stay flat.
    follow(b("toe1-1"), l.loose > 0 ? between(grounded(Math.max(l.pitch, l.pitch * 0.25)), turn[foot]!, l.loose) : grounded(Math.max(l.pitch, l.pitch * 0.25)));
  }
}

/** Toes up about the ankle, for a foot that points `yaw` to its side at rest. */
function pitched(yaw: number, pitch: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), pitch);
}
/** `full` without its twist about the bone, as seen from what the bone hangs on. */
function untwisted(full: THREE.Quaternion, from: THREE.Quaternion, along: THREE.Vector3): THREE.Quaternion {
  const own = from.clone().invert().multiply(full), a = along.clone().normalize();
  return new THREE.Quaternion().setFromUnitVectors(a, a.clone().applyQuaternion(own));
}
/** A share of the twist of `q` about a bone. */
function twistOf(q: THREE.Quaternion, along: THREE.Vector3, k: number): THREE.Quaternion {
  const a = along.clone().normalize(), d = a.x * q.x + a.y * q.y + a.z * q.z;
  let angle = 2 * Math.atan2(d, q.w);
  if (angle > Math.PI) angle -= 2 * Math.PI;
  if (angle < -Math.PI) angle += 2 * Math.PI;
  return new THREE.Quaternion().setFromAxisAngle(a, angle * k);
}
