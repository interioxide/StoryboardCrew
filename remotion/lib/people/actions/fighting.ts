/** Fighting, archery and arms. */
import { again, arm, aroundIt, blend, bump, but, clamp, ease, going, HANDS, holding, idle, leg, LEGS, mix, on, play, sin, walkOr, type Act, type Ctx, type P3, type Stance } from "./core.ts";
import { settle } from "../rig.ts";
import { riding } from "./moving.ts";

const IN: P3 = [0, 0, -1], DOWN: P3 = [0, -1, 0], FWD: P3 = [1, 0, 0];
const fight = (make: Act["make"], more: Partial<Act> = {}): Act => ({ family: "fighting", own: true, make, face: "determined", ...more });
const guard = (c: Ctx): Stance => but(idle(c), { hips: [0, -0.07, 0], FR: leg([-0.2, 0, 0.12], { yaw: 0.5 }), FL: leg([0.18, 0, 0.1]), chest: [0.3, 0.1, 0], head: [0, 0.05, 0], R: arm([0.38, -0.04, 0.06], { elbow: [-0.3, -1, 0.4], fingers: [0.6, 0.7, -0.4], palm: IN, aim: 1, shape: HANDS.fist }), L: arm([0.58, 0.02, 0.04], { elbow: [-0.3, -1, 0.4], fingers: [0.6, 0.7, -0.4], palm: IN, aim: 1, shape: HANDS.fist }) });
export const PUNCH = { loop: 1.5, lands: 0.42 };
const bowArm = (up: number) => arm([0.93, up, -0.16], { elbow: [-0.1, -0.6, 0.8], ...aroundIt([0, 1, 0], [0.87, up, 0.5]), round: 0.0155 });
/** Side-on to the target, the bow in the left hand and the string at the cheek. */
const aiming = (c: Ctx, drawn: number, up = 0.1): Stance => {
  const b = idle(c);
  const held = on("chin", [0.35, 0.15, -1], [-0.8, 0.1, -0.2], { off: [0.02 + 0.42 * (1 - drawn), 0.03 - 0.12 * (1 - drawn), 0.035], with: 0.8, elbow: [-0.7, 0.25, 0.9], shape: [0.5, 0.75, 0.75, 0.8, 0.9, 0] }), free = on("chin", [0.1, 0.4, -0.6], [-0.4, 0, -0.8], { off: [-0.02, 0.02, 0.09], with: 0.6, elbow: [-0.8, 0.15, 0.9], shape: HANDS.open });
  // The hand takes the string before it draws.
  const pose = (string: Stance["arms"][0]): Stance => but(b, { hips: [0, -0.03, 0], pelvis: [-0.75, 0, 0], chest: [-1.05, -0.03, 0], head: [-0.05, -up * 0.5, 0], L: arm([0.62, up, 0.68], { elbow: [-0.2, -0.7, 0.4], fingers: [0.0, 0.05, 1], palm: [0.9, 0, 0.2], aim: 0, shape: HANDS.grip }), R: string, FR: leg([-0.24, 0, 0.1], { yaw: 0.9 }), FL: leg([0.22, 0, 0.06], { yaw: 0 }) });
  return drawn >= 0.3 ? pose(held) : blend(settle(c.r, pose(free)), settle(c.r, pose(held)), ease(drawn / 0.3));
};
const swing = (c: Ctx): Stance => {
  const b = but(idle(c), { ...LEGS.lunge }), wind = but(b, { hips: [-0.06, -0.08, 0], FR: leg([-0.26, 0, 0.13], { yaw: 0.5 }), FL: leg([0.18, 0, 0.1]), chest: [-0.45, -0.12, 0], head: [0, 0, 0], R: arm([-0.02, 0.62, 0.5], { elbow: [-0.4, 0, 1], fingers: [0.25, 1, -0.1], palm: IN, aim: 1, shape: HANDS.grip }), L: arm([0.6, -0.1, 0.2]) });
  const cut = but(b, { chest: [0.5, 0.34, 0], head: [0, 0.12, 0], R: arm([0.72, -0.48, -0.25], { elbow: [-0.2, -0.3, 1], fingers: [0.6, -0.6, -0.5], palm: [-0.66, 0, -0.75], aim: 1, shape: HANDS.grip }), L: arm([-0.1, -0.6, 0.55]) }), mid = but(b, { chest: [0.05, 0.12, 0], R: arm([0.86, 0.22, 0.2], { elbow: [-0.2, -0.2, 1], fingers: [0.9, -0.1, -0.2], palm: IN, aim: 1, shape: HANDS.grip }), L: arm([0.3, -0.4, 0.4]) });
  return play(c, [[0, wind], [0.4, wind], [0.52, mid], [0.64, cut], [1.0, cut], [1.6, wind]], 1.6);
};

export const FIGHTING = {
  sword_swing: fight(swing, { props: [{ kind: "sword", by: "hand" }], face: "angry" }),
  // The stock in the shoulder and the barrel under the eye; one hand behind the trigger, the other under the wood.
  aim_weapon: fight(c => { const b = idle(c), k = 0.004 * sin(c.t * 5); return mix(c, b, but(b, { hips: [0.02, -0.06, 0], FR: leg([-0.2, 0, 0.12], { yaw: 0.6 }), FL: leg([0.2, 0, 0.09]), chest: [-0.5, 0.08, 0.06], head: [-0.03, 0.06, 0.26], shrug: 0.05, R: holding("eye", [0.2, -0.094 + k, 0.03], 0.02, [0.95, 0.3, 0], [0.35, -1, 0], { lift: [1, 0, 0, 0], elbow: [-0.3, -0.6, 1] }), L: holding("eye", [0.45, -0.08 + k, -0.03], 0.02, [1, 0, 0], [0, -0.25, -1], { across: true, elbow: [-0.1, -1, 0.3] }) }), ease(c.e / 0.4)); }, { props: [{ kind: "gun", by: "both" }] }),
  block_shield: fight(c => { const b = guard(c), hit = bump(again(c.e, 1.7), 0.8, 0.09); return but(b, { hips: [-0.04 - 0.04 * hit, -0.14, 0], chest: [0.35, 0.16, 0], head: [0, 0.14, 0], L: arm([0.6 - 0.1 * hit, 0.0, -0.12], { elbow: [-0.2, -0.8, 0.8], ...aroundIt([0, 1, 0], [1, 0, 0.05]), round: 0.014 }), R: arm([0, -0.5, 0.42], { shape: HANDS.grip, elbow: [-1, -0.2, 0.5] }) }); }, { props: [{ kind: "shield", by: "other" }], fixed: true }),
  charge: fight(c => { const run = walkOr(c, { stay: 0.4, lift: 0.22, low: 0.08, lean: 0.32, elbows: 1, bob: 0.04 }, but(guard(c), LEGS.lunge)); return but(run, { chest: [run.chest[0] * 0.4, 0.34, 0], head: [0, 0.04, 0], R: arm([0.72, 0.1 + 0.04 * sin(c.t * 16), 0.22], { elbow: [-0.4, -0.5, 0.9], fingers: [0.6, 0.7, -0.1], palm: IN, aim: 1, shape: HANDS.grip }) }); }, { face: "shouting" }),
  throw: fight(c => {
    const b = idle(c), wind = but(b, { hips: [-0.08, -0.06, 0], FR: leg([-0.2, 0, 0.12], { yaw: 0.6 }), FL: leg([0.16, 0.05, 0.1]), pelvis: [-0.3, 0, 0], chest: [-0.65, -0.18, 0], head: [0, -0.02, 0], R: arm([-0.32, 0.42, 0.55], { elbow: [-0.6, 0.2, 1], fingers: [-0.4, 0.9, 0], palm: [1, 0.3, 0], aim: 1, shape: HANDS.grip }), L: arm([0.8, 0.1, 0.2]) });
    const go = but(b, { ...LEGS.lunge, chest: [0.3, 0.2, 0], head: [0, 0, 0], R: arm([0.86, 0.35, 0.15], { elbow: [-0.3, -0.1, 1], fingers: [1, 0.2, 0], palm: DOWN, aim: 1, shape: HANDS.open }), L: arm([-0.1, -0.6, 0.45]) }), end = but(b, { ...LEGS.lunge, chest: [0.6, 0.48, 0], head: [0, 0.12, 0], R: arm([0.6, -0.55, -0.1], { shape: HANDS.open }), L: arm([-0.2, -0.65, 0.45]) });
    return play(c, [[0, b], [0.4, wind], [0.62, wind], [0.77, go], [0.98, end], [1.22, end], [1.6, b]], 1.6);
  }),
  draw_bow: fight(c => aiming(c, ease(c.e / 0.9)), { props: [{ kind: "bow", by: "other" }], fixed: true }),
  loose_arrow: fight(c => blend(settle(c.r, aiming(c, 1)), settle(c.r, aiming(c, 0)), ease(c.e / 0.08)), { props: [{ kind: "bow", by: "other" }], fixed: true }),
  mounted_archery: fight(c => { const r = riding(c, 0.05), a = aiming(c, ease(c.e / 0.9), 0.05); return { ...r, chest: [-0.65, 0, 0], head: [-0.05, 0, 0], arms: a.arms }; }, { props: [{ kind: "bow", by: "other" }], fixed: true }),
  quick_draw: fight(c => { const b = but(idle(c), { ...LEGS.wide }); return play(c, [[0, but(b, { chest: [0, 0.06, 0], R: on("waist", [0.2, -0.95, 0], IN, { off: [0.02, -0.12, 0.06], with: 0.5, elbow: [-0.8, 0, 0.8], shape: HANDS.open }) })], [0.35, but(b, { R: on("waist", [0.3, -0.9, 0], IN, { off: [0.02, -0.12, 0.05], with: 0.5, elbow: [-0.8, 0, 0.8], shape: HANDS.grip }) })], [0.52, but(b, { chest: [0.12, 0.02, 0], R: arm([0.78, -0.12, 0.05], { elbow: [-0.6, -0.8, 0.5], fingers: FWD, palm: IN, aim: 1, round: 0.0155, lift: [0.7, 0, 0, 0] }) })], [0.6, but(b, { chest: [0.12, -0.02, 0], R: arm([0.72, -0.02, 0.05], { elbow: [-0.6, -0.8, 0.5], fingers: [1, 0.3, 0], palm: IN, aim: 1, round: 0.0155, lift: [0.3, 0, 0, 0] }) })], [0.85, but(b, { chest: [0.12, 0.02, 0], R: arm([0.78, -0.12, 0.05], { elbow: [-0.6, -0.8, 0.5], fingers: FWD, palm: IN, aim: 1, round: 0.0155, lift: [0.7, 0, 0, 0] }) })]]); }, { props: [{ kind: "pistol", by: "hand", when: e => e > 0.36 }] }),
  punch: { family: "pair", own: true, face: "angry", make: c => {
    const g = guard(c), m = c.mate ?? { x: 0.88, z: 0, tall: 1 }, wind = but(g, { chest: [-0.55, 0.06, 0], hips: [-0.05, -0.08, 0], R: arm([-0.05, -0.18, 0.42], { elbow: [-1, -0.3, 0.6], shape: HANDS.fist }) });
    const hit = but(g, { hips: [0.1, -0.12, 0], FR: leg([-0.3, 0.04, 0.12], { yaw: 0.4, pitch: -0.4 }), FL: leg([0.24, 0, 0.1]), pelvis: [0.2, 0.05, 0], chest: [0.5, 0.18, 0], head: [0, 0.05, 0], R: on("root", [1, 0.05, -0.05], DOWN, { off: [clamp(m.x - 0.07, 0.4, 0.95), 1.45 * m.tall, m.z * 0.8 - 0.02], with: 0.4, elbow: [-0.4, -0.3, 1], shape: HANDS.fist }) });
    return play(c, [[0, g], [0.28, wind], [PUNCH.lands, hit], [0.54, hit], [0.95, g]], PUNCH.loop);
  } },
  take_hit: { family: "pair", own: true, face: "shocked", make: c => { const b = idle(c), t = again(c.e, PUNCH.loop) - PUNCH.lands, k = t < 0 ? 0 : ease(t / 0.07) * (1 - ease((t - 0.35) / 0.5)); return mix(c, b, but(b, { hips: [-0.12, -0.06, 0], pelvis: [0.1, -0.05, 0], chest: [0.35, -0.22, 0.1], head: [0.6, -0.2, 0.16], R: arm([0.3, -0.5, 0.55], { shape: HANDS.splay }), L: arm([0.35, -0.3, 0.6], { shape: HANDS.splay }), FL: leg([-0.28, 0.0, 0.14], { yaw: 0.4 }) }), k); } },
  dodge: fight(c => { const g = guard(c), t = again(c.e, 1.7), k = ease((t - 0.2) / 0.18) * (1 - ease((t - 0.75) / 0.35)); return mix(c, g, but(g, { hips: [-0.1, -0.24, 0.14], pelvis: [0, 0, 0.15], chest: [0.2, -0.02, 0.42], head: [0, 0.02, 0.4], FR: leg([-0.12, 0, 0.3], { yaw: 0.4, knee: 0.35 }), FL: leg([0.12, 0, 0.12]) }), k); }, { face: "surprised" }),
} satisfies Record<string, Act>;
void going;
