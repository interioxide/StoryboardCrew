/** On a chair, at a desk, on the ground and in bed. */
import { abs, again, arm, bump, but, clamp, ease, HANDS, kneeling, leg, mix, on, PI, play, plus, seated, sin, TAU, wave, idle, type Act, type Ctx, type P3, type Stance } from "./core.ts";
import { lying, moved } from "./moving.ts";

const IN: P3 = [0, 0, -1], DOWN: P3 = [0, -1, 0], BACK: P3 = [-1, 0, 0], UP: P3 = [0, 1, 0], FWD: P3 = [1, 0, 0];
const sit = (make: Act["make"], more: Partial<Act> = {}): Act => ({ family: "seated", own: true, make, ...more });
/** The top of a desk in front of the seat. */
const desk = (c: Ctx) => (c.seat - 0.085) * 1.55;
const atDesk = (c: Ctx, x: number, z: number, h = 0.03, more = {}) => on("root", [1, -0.12, -0.25], DOWN, { off: [x, desk(c) + h, z], with: 0.6, elbow: [-0.6, -0.6, 0.8], shape: HANDS.rest, ...more });
/** `size`: how big the bite is, so that it and not the fingers is at the mouth. */
const eat = (c: Ctx, base: Stance, size = 0): Stance => {
  const t = again(c.e, 2.2), up = ease((t - 0.3) / 0.6) * (1 - ease((t - 1.35) / 0.6)), chew = 0.02 * sin(c.e * 13) * (1 - up);
  const plate = on("belly", [0.2, 0.05, -1], UP, { off: [0.24, 0.06, -0.06], with: 0.45, elbow: [-0.4, -0.9, 0.6], shape: HANDS.open }), pinch = [0.5, 0.5, 0.5, 0.52, 0.6, 0] as const;
  const low = on("belly", [0.35, -0.75, -0.5], [-0.4, -0.4, 0], { off: [0.25, 0.14, -0.01], with: 0.95, elbow: [-0.3, -0.7, 0.9], shape: pinch }), high = on("mouth", [-0.5, 0.35, -0.8], [-0.6, 0.6, 0], { off: [0.03 + size * 0.7, -0.012 - size, 0], with: 0.95, elbow: [0, -0.7, 0.9], shape: pinch });
  return plus(mix(c, but(base, { R: low, L: plate }), but(base, { R: high, L: plate }), up), { head: [0, 0.18 - 0.1 * up + chew, 0], chest: [0, 0.06, 0] });
};
export const eating = eat;
const asleep = { shut: true, ownGaze: true } as const;
const sleeper = (c: Ctx): Stance => { const s = lying(c, -1); return { ...s, head: [0.5, -PI / 2 + 0.14, 0], arms: [on("belly", [-0.3, -0.1, -1], BACK, { off: [0.035, 0.03, -0.01], elbow: [-0.6, 0, 1], shape: HANDS.rest }), s.arms[1]] }; };

export const SEATED = {
  sit_idle: sit(seated),
  seated_slumped: sit(c => { const s = seated(c); return but(s, { hips: [0.1, s.hips[1] - 0.01, 0], pelvis: [0, -0.3, 0], chest: [0, 0.18, 0.06], head: [0, 0.5, 0.1], R: arm([0.2, -0.85, 0.2]), L: on("thigh", [0.8, -0.5, -0.3], DOWN, { off: [-0.02, 0.05, 0], shape: HANDS.rest }) }); }, { face: "sad" }),
  seated_perch: sit(c => { const s = seated(c); return but(s, { hips: [0.02, s.hips[1] + 0.04, 0], chest: [0, 0.24, 0], head: [0, 0.08, 0], R: on("knee", [0.4, -0.7, -0.5], DOWN, { off: [-0.02, 0.055, 0], shape: HANDS.rest }), L: on("knee", [0.4, -0.7, -0.5], DOWN, { off: [-0.05, 0.055, 0], shape: HANDS.rest }), FL: leg([0.18, 0.09, 0.14], { pitch: -0.7 }) }); }),
  seated_lounge: sit(c => { const s = seated(c); return but(s, { hips: [0.08, s.hips[1], 0], pelvis: [0, -0.34, 0], chest: [0, -0.3, 0.03], head: [0, -0.04, 0], R: arm([-0.12, -0.12, 0.9], { elbow: [-0.2, -0.6, 0.6], fingers: [0.3, -0.5, 0.8], palm: DOWN, aim: 0.8 }), FR: leg([0.62, 0.1, -0.02], { knee: 0.1, pitch: 0.3, loose: 0.4 }), FL: leg([0.5, 0, 0.1], { pitch: 0.15 }) }); }, { face: "smug" }),
  feet_on_desk: sit(c => { const s = seated(c), h = on("nape", [0.1, 0.2, -1], FWD, { off: [-0.03, 0.05, 0.03], with: 0.6, elbow: [0.1, 0.3, 1], shape: HANDS.rest }), up = desk(c) + 0.03; return but(s, { hips: [0.06, s.hips[1], 0], pelvis: [0, -0.4, 0], chest: [0, -0.36, 0], head: [0, -0.02, 0], R: h, L: h, FR: leg([0.86, up + 0.06, 0.03], { loose: 1, pitch: 0.1, bend: [0.3, 1, 0] }), FL: leg([0.82, up, 0.06], { loose: 1, pitch: 0.1, bend: [0.3, 1, 0] }) }); }, { face: "smug" }),
  spin_chair: sit(c => { const s = seated(c), b = 0.5 * sin(c.e * 0.0), out = arm([0.35, -0.1, 0.85], { shape: HANDS.open }); return but(s, { chest: [b, -0.16, 0], head: [0, -0.12, 0], R: out, L: out, FR: leg([0.52, 0.16, 0.12], { loose: 0.6 }), FL: leg([0.52, 0.16, 0.12], { loose: 0.6 }) }); }, { face: "excited" }),
  sit_talk: sit(c => { const s = seated(c), p = wave(c.e, 0.8), q = wave(c.e + 0.5, 0.55); return but(s, { chest: [0.08 * (q - 0.5), 0.1, 0], head: [0.06 * (p - 0.5), 0.05 + 0.05 * p, 0], R: arm([0.62, -0.42 + 0.16 * p, 0.16 + 0.1 * p], { elbow: [-0.4, -0.9, 0.4], fingers: [0.9, 0.2, 0.2], palm: [0.1, 0.8, -0.5], aim: 1, shape: HANDS.open }) }); }),
  sit_type: sit(c => { const s = seated(c), k = (n: number) => 0.012 * abs(sin(c.e * 11 + n)); return but(s, { chest: [0, 0.16, 0], head: [0, 0.18, 0], R: atDesk(c, 0.5, 0.09, 0.045 + k(0), { shape: [0.2, 0.3 + 8 * k(1), 0.35 + 8 * k(2.2), 0.35 + 8 * k(3.1), 0.4, 0.3] }), L: atDesk(c, 0.5, 0.09, 0.045 + k(1.7), { shape: [0.2, 0.3 + 8 * k(2.6), 0.35 + 8 * k(0.4), 0.35 + 8 * k(1.3), 0.4, 0.3] }) }); }, { props: [{ kind: "laptop", by: { at: [0.62, -1, 0] } }], ownGaze: true }),
  sit_write: sit(c => { const s = seated(c), x = 0.03 * sin(c.e * 9), z = 0.05 * sin(c.e * 0.9); return but(s, { chest: [0.05, 0.26, 0], head: [0.05, 0.46, 0.06], R: atDesk(c, 0.47 + x * 0.4, 0.06 + z + x * 0.3, 0.05, { shape: [0.55, 0.45, 0.5, 0.65, 0.7, 0], palm: [0, -0.6, -0.8] }), L: atDesk(c, 0.4, 0.16) }); }, { props: [{ kind: "pen", by: "hand" }, { kind: "paper", by: { at: [0.47, -1, 0.05] } }], ownGaze: true }),
  sit_read: sit(c => { const s = seated(c), h = on("belly", [0.8, 0.35, -0.4], [-0.3, 0.8, -0.5], { off: [0.3, 0.16, 0.08], with: 0.5, shape: [0.2, 0.3, 0.3, 0.3, 0.35, 0.2], elbow: [-0.4, -0.9, 0.5] }); return but(s, { chest: [0, 0.08, 0], head: [0.05 * sin(c.e * 1.2), 0.42, 0], R: h, L: h }); }, { props: [{ kind: "book", by: "both" }], ownGaze: true }),
  sit_shocked: sit(c => { const s = seated(c), k = ease(c.e / 0.25), h = arm([0.5, 0, 0.3], { elbow: [-0.2, -0.9, 0.6], fingers: UP, palm: FWD, aim: 1, shape: HANDS.splay }); return mix(c, s, but(s, { pelvis: [0, -0.2, 0], chest: [0, -0.2, 0], head: [0, -0.12, 0], shrug: 0.04, R: h, L: h }), k); }, { face: "shocked" }),
  sit_raise_hand: sit(c => { const s = seated(c); return mix(c, s, but(s, { chest: [0, -0.03, -0.06], head: [0, -0.06, 0], R: arm([0.1, 0.97, 0.14 + 0.03 * sin(c.e * 5)], { elbow: [0, 0, 1], fingers: UP, palm: FWD, aim: 1, shape: HANDS.flat }) }), ease(c.e / 0.5)); }),
  sit_cheer: sit(c => { const s = seated(c), p = wave(c.e, 1.7), h = (k: number) => arm([0.15, 0.82 + 0.1 * k, 0.4], { elbow: [0, 0, 1], shape: HANDS.fist }); return mix(c, s, but(s, { chest: [0, -0.12, 0], head: [0, -0.14, 0], R: h(p), L: h(1 - p) }), ease(c.e / 0.3)); }, { face: "excited" }),
  sit_sleep: sit(c => { const s = seated(c), b = 0.03 * sin(c.t * 1.4); return but(s, { hips: [0.05, s.hips[1], 0], pelvis: [0, -0.24, 0], chest: [0, -0.05 + b, 0.04], head: [0.1, 0.55 + b, 0.22], R: on("belly", [0.3, -0.2, -1], BACK, { off: [0.02, -0.03, -0.02], shape: HANDS.rest }), L: on("belly", [0.3, -0.2, -1], BACK, { off: [0.04, -0.04, -0.02], shape: HANDS.rest }) }); }, asleep),
  sleep_desk: sit(c => { const s = seated(c), b = 0.012 * sin(c.t * 1.4); return but(s, { hips: [0.05, s.hips[1], 0], pelvis: [0, 0.4, 0], chest: [0, 0.98 + b, 0], head: [0.75, 1.15 + b, 0.1], R: atDesk(c, 0.55, -0.12, 0.03, { fingers: [0.2, 0, -1] }), L: atDesk(c, 0.62, -0.1, 0.03, { fingers: [0.2, 0, -1] }) }); }, asleep),
  wake_startled: sit(c => { const s = seated(c), k = ease((c.e - 0.1) / 0.18), z = sin(c.t * 20) * 0.01 * k, h = arm([0.35, -0.55, 0.5], { shape: HANDS.splay, fingers: [0.8, -0.2, 0.3], palm: DOWN, aim: 1 }); return mix(c, but(s, { chest: [0, 0.2, 0], head: [0.1, 0.6, 0.2] }), but(s, { chest: [0, -0.14 + z, 0], head: [0.4 * sin(clamp(c.e - 0.5, 0, 9) * 3), -0.08, 0], shrug: 0.04, R: h, L: h }), k); }, { face: "shocked" }),
  sit_laugh: sit(c => { const s = seated(c), t = again(c.e, 3), f = bump(t, 1.9, 0.6), b = bump(t, 0.6, 0.5), z = 0.02 * sin(c.e * 24); return but(s, { chest: [0, -0.18 * b + 0.42 * f + z, 0], head: [0, -0.32 * b + 0.42 * f + z, 0.06], shrug: 0.02, R: on("belly", [0.1, -0.1, -1], BACK, { off: [0.02, 0, -0.02] }), L: on("thigh", [0.8, -0.4, -0.3], DOWN, { off: [-0.02, 0.05 + 0.08 * abs(sin(c.e * 8)) * f, 0] }) }); }, { face: "laughing", ownGaze: true }),
  sit_eat: sit(c => eat(c, seated(c)), { props: [{ kind: "plate", by: "other" }], ownGaze: true }),
  sit_weep: sit(c => { const s = seated(c), z = 0.025 * sin(c.e * 9) * wave(c.e, 0.4), h = on("eye", [0.05, 0.9, -0.42], BACK, { off: [0.012, -0.01, 0.004], with: 0.62, elbow: [0.3, -1, 0.4] }); return but(s, { chest: [0, 0.42 + z, 0], head: [0, 0.72 + z, 0], shrug: 0.02 + z, R: h, L: h }); }, { face: "crying", shut: true, ownGaze: true }),
  // On the ground or a bed.
  lying: { family: "resting", own: true, ownGaze: true, make: c => lying(c, -1) },
  sleeping: { family: "resting", own: true, make: sleeper, ...asleep },
} satisfies Record<string, Act>;
void kneeling; void idle; void moved; void play; void TAU; void IN;
