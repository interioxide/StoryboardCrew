/** Two people together. Both work out the same meeting places from where they stand, so hands and bodies meet. */
import { abs, arm, but, clamp, ease, HANDS, idle, kneeling, leg, LEGS, max, min, mix, on, play, sin, wave, walkOr, type Act, type Ctx, type Mate, type P3, type Stance } from "./core.ts";

const IN: P3 = [0, 0, -1], DOWN: P3 = [0, -1, 0], UP: P3 = [0, 1, 0], BACK: P3 = [-1, 0, 0], FWD: P3 = [1, 0, 0];
const pair = (make: (c: Ctx, m: Mate) => Stance, gap: number, more: Partial<Act> = {}): Act => ({ family: "pair", make: c => make(c, c.mate ?? { x: gap, z: 0, tall: 1 }), gap, ...more });
/** Half way to the other, at a height both can reach: the mean of the same place on two bodies. */
const between = (m: Mate, height: number): P3 => [m.x / 2, (height * (1 + m.tall)) / 2, m.z / 2];

const shake = (c: Ctx, m: Mate): Stance => {
  const p = between(m, 1.02), pump = 0.03 * sin((c.e - 0.5) * 11) * ease((c.e - 0.45) / 0.2) * (1 - ease((c.e - 1.7) / 0.5));
  return mix(c, idle(c), but(idle(c), { ...LEGS.stride, FR: leg([0.12, 0, 0.1]), FL: leg([-0.1, 0, 0.12], { yaw: 0.35 }), chest: [0.14, 0.1, 0], head: [0, 0.04, 0], R: on("root", [1, 0.1, 0], IN, { off: [p[0], p[1] + pump, p[2] + 0.004], with: 0.42, elbow: [-0.7, -0.7, 0.4], shape: [0.35, 0.4, 0.45, 0.5, 0.5, 0] }) }), ease(c.e / 0.45));
};
/** Arms round the other's back, heads past each other. */
const hug = (c: Ctx, m: Mate): Stance => {
  const s = 0.012 * sin(c.t * 1.8), back = m.x + 0.1, down = m.tall < 0.85 ? 1 - m.tall : 0;
  return mix(c, idle(c), but(idle(c), { hips: [0.03, -0.02 - 0.25 * down, 0], pelvis: [0, 0.04 + down, 0], chest: [0.05, 0.1 + s + 1.2 * down, -0.04], head: [-0.32, 0.12 + 0.7 * down, -0.18], R: on("root", [0.25, 0.35, -1], BACK, { off: [back, clamp(1.36 * m.tall, 0.8, 1.55), 0.0 + m.z], with: 0.5, elbow: [0.1, -0.35, 1] }), L: on("root", [0.25, 0.2, -1], BACK, { off: [back, clamp(1.17 * m.tall, 0.7, 1.45), 0.02 - m.z], with: 0.5, elbow: [0.1, -0.5, 1] }) }), ease(c.e / 0.55));
};
export const HUGS = new Set(["hug", "kneel_hug"]);

export const PAIRS = {
  handshake: pair(shake, 0.95, { fixed: true, face: "happy" }),
  hug: pair(hug, 0.42, { fixed: true, shut: true, ownGaze: true, face: "happy" }),
  kneel_hug: pair((c, m) => { const k = kneeling(c.r), y = 0.98 * m.tall; return mix(c, idle(c), but(idle(c), { hips: k.hips, FR: k.FR, FL: k.FL, pelvis: [0, 0.08, 0], chest: [0, 0.14, 0], head: [-0.3, 0.05, -0.15], R: on("root", [0.25, 0.3, -1], BACK, { off: [m.x + 0.08, min(1.05, y + 0.1), m.z], elbow: [0, -0.3, 1] }), L: on("root", [0.25, 0.15, -1], BACK, { off: [m.x + 0.08, min(0.92, y - 0.08), -m.z], elbow: [0, -0.4, 1] }) }), ease(c.e / 0.7)); }, 0.38, { own: true, fixed: true, shut: true, ownGaze: true, face: "happy" }),
  hand_over: pair((c, m) => { const p = between(m, 1.08), b = idle(c); return play(c, [[0, but(b, { R: on("belly", [0.6, 0.1, -0.7], [0, 1, -0.2], { off: [0.17, 0.08, 0], with: 0.5, elbow: [-0.5, -0.8, 0.6] }) })], [0.7, but(b, { ...LEGS.stride, FR: leg([0.12, 0, 0.1]), FL: leg([-0.1, 0, 0.12]), chest: [0.15, 0.12, 0], head: [0, 0.08, 0], R: on("root", [1, 0.05, -0.15], UP, { off: [min(0.62, p[0]), p[1], p[2]], with: 0.7, elbow: [-0.6, -0.8, 0.4], shape: HANDS.flat }) })]]); }, 1),
  shove: pair((c, m) => { const b = idle(c), t = c.e % 1.45, h = (x: number) => on("root", [0.15, 1, 0], FWD, { off: [x, 1.32 * m.tall, 0.13], with: 0.45, elbow: [-0.5, -0.6, 0.7], shape: HANDS.open }), k = ease((t - 0.22) / 0.14) * (1 - ease((t - 0.6) / 0.5)); return mix(c, but(b, { hips: [-0.06, -0.06, 0], FR: leg([-0.22, 0, 0.13], { yaw: 0.4 }), FL: leg([0.18, 0, 0.1]), chest: [0, -0.04, 0], R: h(0.32), L: h(0.32) }), but(b, { hips: [0.1, -0.1, 0], FR: leg([-0.3, 0.04, 0.13], { yaw: 0.4, pitch: -0.4 }), FL: leg([0.24, 0, 0.1]), chest: [0, 0.32, 0], head: [0, 0.05, 0], R: h(clamp(m.x - 0.12, 0.4, 0.8)), L: h(clamp(m.x - 0.12, 0.4, 0.8)) }), k); }, 0.85, { own: true, fixed: true, face: "angry" }),
  pat_shoulder: pair((c, m) => { const p = 0.06 * abs(sin(c.e * 5.5)); return mix(c, idle(c), but(idle(c), { chest: [0.15, 0.05, 0], head: [0, 0.04, 0.05], R: on("root", [0.85, -0.25, -0.2], DOWN, { off: [m.x + 0.02, 1.46 * m.tall + 0.02 + p, m.z - 0.17], with: 0.55, elbow: [-0.3, -0.6, 0.8] }) }), ease(c.e / 0.45)); }, 0.75, { fixed: true }),
  arrest: pair((c, m) => { const h = (y: number, z: number) => on("root", [0.8, 0, -0.6], IN, { off: [clamp(m.x - 0.08, 0.35, 0.75), y * m.tall, m.z + z], with: 0.5, elbow: [-0.4, -0.6, 0.8], shape: HANDS.grip }); return mix(c, idle(c), but(idle(c), { ...LEGS.stride, chest: [0, 0.12, 0], R: h(1.25, 0.2), L: h(1.05, 0.2) }), ease(c.e / 0.4)); }, 0.7, { fixed: true, own: true, face: "determined" }),
  // The younger one takes the elder's hand to their own forehead.
  mano_po: pair((c, m) => { const k = ease((c.e - 0.35) / 0.5) * (1 - ease((c.e - 2.1) / 0.6)), g = ease(c.e / 0.4), p = manoAt(m, 1 / m.tall); return mix(c, idle(c), but(idle(c), { hips: [-0.05 * k, -0.03 * k, 0], pelvis: [0, 0.18 * k, 0], chest: [0, 0.1 + 0.4 * k, 0], head: [0, 0.1 + 0.62 * k, 0], R: on("root", [1, 0.15, -0.1], UP, { off: [p[0], p[1] - 0.02, p[2]], with: 0.7, elbow: [-0.6, -0.8, 0.5], shape: [0.2, 0.4, 0.4, 0.4, 0.45, 0] }) }), g); }, 0.78, { fixed: true, shut: false, ownGaze: true }),
  offer_hand: pair((c, m) => { const p = manoAt({ ...m, tall: m.tall }, 1); return mix(c, idle(c), but(idle(c), { chest: [0.05, 0.04, 0], head: [0, 0.14, 0], R: on("root", [1, -0.05, -0.1], DOWN, { off: [m.x - p[0], p[1] + 0.012, p[2]], with: 0.72, elbow: [-0.3, -0.6, 1.1], shape: HANDS.rest }) }), ease(c.e / 0.4)); }, 0.78, { fixed: true, face: "happy" }),
  dragged_away: pair((c, m) => { const t = sin(c.e * 5.2), h = (y: number, x: number) => on("root", [0.9, 0.1, -0.4], DOWN, { off: [clamp(m.x - x, 0.3, 0.62), y * min(1, m.tall), m.z * 0.5], with: 0.4, elbow: [-0.4, -0.8, 0.6], shape: HANDS.splay }); return but(idle(c), { hips: [-0.12, -0.12 + 0.01 * t, 0], pelvis: [0, -0.12, 0], chest: [0.06 * t, -0.24, 0], head: [0.12 * t, -0.1, 0.1], R: h(1.12, 0.12), L: h(1.04, 0.18), FR: leg([0.26, 0, 0.13], { pitch: 0.3 }), FL: leg([0.16, 0, 0.13], { pitch: 0.25 }) }); }, 0.6, { own: true, face: "terrified" }),
} satisfies Record<string, Act>;
/** Where the hands of a mano meet, from the one who bows: near their forehead. `tall` is the bower's own height against the elder's. */
function manoAt(m: Mate, tall: number): P3 { return [min(0.42, m.x * 0.52), clamp(1.22 * (tall === 1 ? m.tall : 1), 0.7, 1.35), m.z / 2]; }
void max; void wave; void walkOr;
