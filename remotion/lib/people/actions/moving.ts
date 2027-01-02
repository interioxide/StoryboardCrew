/** Getting from place to place, and falling. */
import { abs, again, arm, aroundIt, blend, bump, but, clamp, ease, footAt, going, HANDS, holding, idle, leg, LEGS, max, mix, on, PI, play, sin, stance, TAU, walkOr, wave, type Act, type Ctx, type P3, type Stance } from "./core.ts";
import { settle } from "../rig.ts";

const IN: P3 = [0, 0, -1], DOWN: P3 = [0, -1, 0];
const moving = (make: Act["make"], more: Partial<Act> = {}): Act => ({ family: "moving", own: true, make, ...more });

/** Flat out on the ground. `side` 1 lies on the front, -1 on the back. */
export function lying(c: Pick<Ctx, "r" | "t">, side: 1 | -1, bed = 0): Stance {
  const { r } = c, breath = 0.006 * sin(c.t * TAU * 0.22), up = bed + (side > 0 ? 0.115 : r.behind + 0.02), knee = 0.012;
  const foot = (z: number, bend: number) => leg([-side * (r.leg - bend), up - r.ankle - (side > 0 ? 0.03 : 0.035), z], { loose: 1, pitch: side > 0 ? -1.15 : -0.35, knee: 0, bend: side > 0 ? [0, 0.1, 1] : [0.2, 1, 0.15] });
  return stance({
    hips: [0, up - r.hip + breath, 0], pelvis: [0, side * (PI / 2 - 0.02), 0], chest: [0, side * PI / 2, 0], head: [side > 0 ? 0.9 : 0.12, side * PI / 2 + (side > 0 ? 0.05 : 0.14), 0],
    legs: [foot(0.12, knee), foot(0.13, knee * 0.4)],
    arms: side > 0 ? [on("root", [0.6, 0, -0.5], DOWN, { off: [0.72, bed + 0.03, 0.2], elbow: [0, 0.2, 1] }), on("root", [-0.8, 0, 0.2], [0, 1, 0], { off: [-0.02, bed + 0.03, 0.36], elbow: [0, 0.3, 1] })] : [on("root", [0.9, 0, 0.1], DOWN, { off: [0.06, bed + 0.03, 0.3], elbow: [0, 0.1, 1] }), on("root", [0.9, 0, 0.1], DOWN, { off: [0.0, bed + 0.03, 0.31], elbow: [0, 0.1, 1] })],
  });
}
/** Loses their feet and goes down forwards, landing on the hands. */
const fallForward = (c: Ctx, at = 0): Stance => {
  const b = idle(c), hands = (h: number, x: number) => on("root", [1, 0.35, 0], [0.35, -1, 0], { off: [x, h, 0.24], with: 0.4, elbow: [-0.2, 0.3, 1], shape: HANDS.open });
  return play({ ...c, e: c.e - at }, [[0, b], [0.22, but(b, { hips: [0.14, -0.08, 0], pelvis: [0, 0.5, 0], chest: [0, 0.65, 0], head: [0, 0.3, 0], R: arm([0.7, 0.1, 0.4], { shape: HANDS.splay }), L: arm([0.6, 0.25, 0.45], { shape: HANDS.splay }), FL: leg([-0.4, 0.12, 0.1], { pitch: -0.8 }) })], [0.48, but(b, { hips: [0.12, -0.5, 0], pelvis: [0, 1.15, 0], chest: [0, 1.25, 0], head: [0, 0.75, 0], R: hands(0.06, 0.78), L: hands(0.06, 0.74), FR: leg([-0.52, 0.06, 0.12], { loose: 1, pitch: -0.9 }), FL: leg([-0.56, 0.1, 0.12], { loose: 1, pitch: -0.9 }) })], [0.78, lying(c, 1)], [9, lying(c, 1)]]);
};
const fallBack = (c: Ctx, soft = 0): Stance => {
  const b = idle(c), s = 1 + soft;
  return play(c, [[0, b], [0.3 * s, but(b, { hips: [-0.08, -0.1, 0], chest: [0.1, -0.2, 0.1], head: [0.1, -0.3, 0.2], R: soft ? on("brow", [0.1, 0.4, -1], [-1, 0, 0], { off: [0.02, 0, 0], with: 0.4, elbow: [0.2, 0, 1] }) : arm([0.4, 0.2, 0.5], { shape: HANDS.splay }), L: arm([0.2, -0.5, 0.6]) })], [0.7 * s, but(b, { hips: [-0.32, -0.66, 0], pelvis: [0, -0.5, 0], chest: [0, -0.45, 0], head: [0, -0.2, 0], R: arm([-0.1, -0.5, 0.7]), L: arm([-0.2, -0.5, 0.7]), FR: leg([0.2, 0, 0.14]), FL: leg([0.14, 0, 0.14]) })], [1.05 * s, moved(lying(c, -1), -0.3)], [9, moved(lying(c, -1), -0.3)]]);
};
/** The whole pose along the ground. */
export function moved(s: Stance, x: number): Stance {
  const arms = s.arms.map(a => (a.spot?.on === "root" ? { ...a, spot: { ...a.spot, off: [a.spot.off[0] + x, a.spot.off[1], a.spot.off[2]] as P3 } } : a)) as unknown as Stance["arms"];
  return { ...s, hips: [s.hips[0] + x, s.hips[1], s.hips[2]], arms, legs: s.legs.map(l => ({ ...l, at: [l.at[0] + x, l.at[1], l.at[2]] as P3 })) as unknown as Stance["legs"] };
}
const running = (c: Ctx, wild = 0): Stance => {
  const s = walkOr(c, { stay: 0.4, lift: 0.24, low: 0.07, lean: 0.24 - 0.1 * wild, elbows: 1, bob: 0.045, swing: 1.25 }, idle(c));
  if (!wild) return s;
  const up = (k: number) => arm([0.35 + 0.1 * k, 0.62 + 0.15 * k, 0.4], { elbow: [-0.1, -0.4, 1], fingers: [0.2, 1, 0.3 * k], palm: [1, 0, 0], aim: 1, shape: HANDS.splay }), q = sin(c.t * 15);
  return but(s, { R: up(q), L: up(-q), head: [0.12 * sin(c.t * 4), -0.08, 0] });
};
function crawling(c: Ctx): Stance {
  const { r } = c, thigh = r.leg * 0.505, shin = r.leg * 0.49, p = c.stride, long = min2(c.strideLength, 0.7), k = c.gait;
  const slide = (ph: number) => { const f = footAt(ph, long, 0.6, 0.05); return { x: f.x * k, y: max(0, f.y - 0.002) * k * 0.7 }; };
  const knee = (ph: number) => { const f = slide(ph); return leg([-0.02 + f.x - shin * 0.99, 0.045 - r.ankle + f.y, 0.1], { loose: 1, pitch: -1.2, knee: 0 }); };
  const hand = (ph: number) => { const f = slide(ph); return on("root", [1, 0.1, 0], DOWN, { off: [0.6 + f.x, 0.035 + f.y, 0.15], with: 0.4, elbow: [-0.6, 0.1, 0.8], shape: HANDS.flat }); };
  return stance({ hips: [-0.02, thigh + 0.05 - r.hip, 0.02 * sin(p * TAU) * k], pelvis: [0.08 * sin(p * TAU) * k, 1.3, 0], chest: [-0.06 * sin(p * TAU) * k, 1.42, 0], head: [0, 0.75, 0], legs: [knee(p), knee(p + 0.5)], arms: [hand(p + 0.5), hand(p)] });
}
const min2 = (a: number, b: number) => (a < b ? a : b);
function swimming(c: Ctx): Stance {
  const t = c.t * TAU * 0.55, kick = (ph: number) => leg([-c.r.leg * 0.97, 0.72 - c.r.ankle + 0.09 * sin(c.t * 11 + ph), 0.09], { loose: 1, pitch: -1.1, bend: [0.2, -1, 0] });
  // Each arm goes over the water, in, and back below.
  const stroke = (ph: number) => { const a = t + ph; return arm([0.62 * -sin(a) * -1 * 0 + 0.75 * Math.cos(a) + 0.1, 0.05 + 0.62 * sin(a) * (sin(a) > 0 ? 0.75 : 1), 0.18 + 0.12 * max(0, sin(a))], { elbow: [-0.2, sin(a) > 0 ? 1 : 0.2, 0.7], fingers: [1, -0.3, 0], palm: DOWN, aim: 0.5, shape: HANDS.flat }); };
  const roll = 0.28 * sin(t);
  return stance({ hips: [0, 0.78 - c.r.hip, 0], pelvis: [0, 1.4, 0], chest: [roll * 0.4, 1.38, 0], head: [0.5 * max(0, sin(t)), 0.85, 0], arms: [stroke(0), stroke(PI)], legs: [kick(0), kick(PI)] });
}
function climbing(c: Ctx): Stance {
  const p = c.t * 0.8, q = sin(p * TAU), step = 0.3, up = (s: number) => step * 0.5 * s;
  const hand = (s: number) => on("root", [0.1, 0.35, -1], [1, 0, 0], { off: [0.36, 1.5 + up(s), 0.17], with: 0.5, shape: HANDS.grip, elbow: [-0.3, -0.9, 0.7] });
  return stance({ hips: [0, 0.16, 0.02 * q], pelvis: [0, 0.08, 0.03 * q], chest: [0, 0.1, -0.03 * q], head: [0, -0.3, 0], arms: [hand(q), hand(-q)], legs: [leg([0.26, 0.22 - up(q), 0.1], { pitch: 0.1, knee: 0.25 }), leg([0.26, 0.22 + up(q), 0.1], { pitch: 0.1, knee: 0.25 })] });
}
const marching = (c: Ctx): Stance => {
  const s = walkOr(c, { lift: 0.2, lean: -0.02, swing: 1.15, bob: 0.012 }, idle(c)), way = Math.cos(c.stride * TAU) * c.gait, a = (k: number) => arm([0.12 + 0.62 * k, -0.86 + 0.32 * max(0, k), 0.1], { elbow: [-1, -0.3, 0.2], shape: HANDS.fist });
  return but(s, { R: a(-way), L: a(way), head: [0, -0.03, 0] });
};

export const MOVING = {
  running: moving(c => running(c), { face: "determined" }),
  run_panic: moving(c => running(c, 1), { face: "terrified" }),
  sneak: moving(c => { const s = walkOr(c, { stay: 0.66, lift: 0.16, low: 0.17, lean: 0.42, swing: 0.2, bob: 0.02, flat: true }, idle(c)), q = 0.05 * sin(c.stride * TAU), h = (z: number) => arm([0.55 + z, -0.08, 0.16], { elbow: [-0.3, -0.9, 0.5], fingers: [0.5, 0.2, -0.3], palm: DOWN, aim: 1, shape: [0.3, 0.45, 0.45, 0.45, 0.5, 0.4] }); return { ...but(s, { hips: [-0.06, min2(s.hips[1], -0.15), 0], R: h(q), L: h(-q) }), chest: [0, 0.42, 0], head: [0.25 * sin(c.t * 1.8), 0.12, 0] }; }, { face: "suspicious" }),
  march: moving(marching, { face: "determined" }),
  limp: moving(c => { const s = walkOr(c, { stay: 0.66, lift: 0.03, low: 0.05, swing: 0.4 }, idle(c)), k = bump(again(c.stride, 1), 0.3, 0.16) * c.gait; return { ...but(s, { R: on("thigh", [0.4, -0.8, -0.2], [-1, 0, 0], { off: [0.02, 0.05, 0.01], elbow: [-0.2, 0.1, 1.8] }) }), hips: [s.hips[0], s.hips[1] - 0.05 * k, s.hips[2] - 0.04 * k], chest: [0, 0.2 + 0.1 * k, 0.14 * k], head: [0, 0.12 + 0.08 * k, 0] }; }, { face: "worried" }),
  crawl: moving(crawling),
  swim_stroke: moving(swimming, { ownGaze: true }),
  climb_ladder: moving(climbing, { ownGaze: true }),
  falling: moving(c => { const q = c.t * 7, f = (a: number) => arm([0.35 * sin(q + a), 0.55 + 0.25 * sin(q * 0.8 + a), 0.7], { elbow: [-0.3, -0.2, 1], shape: HANDS.splay }); return stance({ hips: [0, 0.35, 0], pelvis: [0, -0.35 + 0.08 * sin(q * 0.4), 0.1], chest: [0.1 * sin(q * 0.5), -0.25, 0], head: [0, -0.1, 0], arms: [f(0), f(2)], legs: [leg([0.35 + 0.1 * sin(q), 0.42, 0.18], { loose: 0.8 }), leg([0.12 - 0.1 * sin(q), 0.35, 0.2], { loose: 0.8 })] }); }, { face: "terrified" }),
  collapse: moving(c => { const b = idle(c), k = kneelDown(c); return play(c, [[0, b], [0.55, k], [0.85, k], [1.35, lying(c, 1)], [9, lying(c, 1)]]); }, { face: "eyes_closed", ownGaze: true }),
  faceplant: moving(c => fallForward(c), { ownGaze: true, face: "shocked" }),
  trip_fall: moving(c => { const s = fallForward(c, 0.35); if (c.e < 0.35) return but(idle(c), { hips: [0.06 * ease(c.e / 0.35), -0.03, 0], chest: [0, 0.3 * ease(c.e / 0.35), 0], FR: leg([-0.2 * ease(c.e / 0.35), 0.06, 0.1], { pitch: -0.5 }), R: arm([0.4, -0.4, 0.6], { shape: HANDS.splay }), L: arm([0.3, -0.5, 0.6], { shape: HANDS.splay }) }); return blend(settle(c.r, but(idle(c), { hips: [0.06, -0.03, 0], chest: [0, 0.3, 0], FR: leg([-0.2, 0.06, 0.1], { pitch: -0.5 }), R: arm([0.4, -0.4, 0.6], { shape: HANDS.splay }), L: arm([0.3, -0.5, 0.6], { shape: HANDS.splay }) })), settle(c.r, s), ease((c.e - 0.35) / 0.2)); }, { ownGaze: true, face: "shocked" }),
  dive_cover: moving(c => { const s = lying(c, 1), h = on("nape", [-0.1, 0.55, -1], [1, 0, 0], { off: [-0.035, 0.07, 0.05], with: 0.6, elbow: [0, 0.4, 1] }); return play(c, [[0, idle(c)], [0.25, but(idle(c), { hips: [0.12, -0.25, 0], pelvis: [0, 0.8, 0], chest: [0, 0.95, 0], head: [0, 0.6, 0], R: arm([0.9, 0.2, 0.2]), L: arm([0.9, 0.2, 0.2]), FL: leg([-0.5, 0.05, 0.1], { pitch: -0.7 }) })], [0.6, { ...s, head: [0, PI / 2 + 0.05, 0], arms: [h, h] }], [9, { ...s, head: [0, PI / 2 + 0.05, 0], arms: [h, h] }]]); }, { face: "scared", ownGaze: true }),
  faint: moving(c => fallBack(c, 0.7), { face: "eyes_closed", ownGaze: true }),
  tumble: moving(c => { const a = again(c.e, 1.15) / 1.15 * TAU, { r } = c, tuck = stance({ hips: [-0.16, 0.42 - r.hip, 0], pelvis: [0, 0.75, 0], chest: [0, 1.6, 0], head: [0, 2.0, 0], arms: [on("shin", [0, -0.6, -1], [-1, 0, 0], { off: [0.03, 0, 0], elbow: [-0.2, 0, 1] }), on("shin", [0, -0.6, -1], [-1, 0, 0], { off: [0.03, 0, 0], elbow: [-0.2, 0, 1] })], legs: [leg([0.06, 0.06, 0.1], { loose: 1, knee: 0.1 }), leg([0.06, 0.06, 0.1], { loose: 1, knee: 0.1 })] }); return { ...settle(r, tuck), roll: a }; }, { face: "shocked", ownGaze: true }),
  carried: moving(c => { const s = lying(c, -1, 0.95); return { ...s, chest: [0, -1.25, 0], head: [0.1, -1.0, 0.1], arms: [on("belly", [0, -0.2, -1], [-1, 0, 0], { off: [0.02, 0, 0] }), arm([-0.35, -0.85, 0.25])], legs: s.legs.map(l => ({ ...l, at: [l.at[0] - 0.16, l.at[1] - 0.18, l.at[2]] as P3 })) as unknown as Stance["legs"] }; }, { ownGaze: true, face: "eyes_closed" }),
  push_cart: moving(c => { const s = walkOr(c, { low: 0.08, lean: 0.4, swing: 0, stay: 0.62 }, idle(c)), h = on("root", [0.5, 0.25, -0.9], [0.8, -0.6, 0], { off: [0.56, 0.98, 0.2], with: 0.5, shape: HANDS.grip, elbow: [-0.6, -0.7, 0.5] }); return { ...but(s, { R: h, L: h }), chest: [0, 0.42, 0], head: [0, 0.08, 0] }; }),
  pulling: moving(c => { const p = wave(c.e, 0.8), s = walkOr(c, { low: 0.1, lean: 0, swing: 0 }, but(idle(c), { ...LEGS.stride, FR: leg([-0.22, 0, 0.13], { yaw: 0.4 }), FL: leg([0.3, 0, 0.1], { pitch: 0.1 }) })), h = (x: number) => arm([x - 0.14 * p, -0.34, -0.04], { elbow: [-0.4, -0.8, 0.8], ...aroundIt([0.857, 0.29, 0.405], [0.5, -0.5, -0.7]), round: 0.012 }); return { ...but(s, { R: h(0.86), L: h(0.6) }), hips: [-0.16 - 0.05 * p, -0.14, 0], pelvis: [0, -0.1, 0], chest: [0, -0.2 - 0.06 * p, 0], head: [0, 0.02, 0] }; }, { props: [{ kind: "rope", by: "both" }], face: "determined" }),
  row: moving(c => { const t = c.t * TAU * 0.42, f = sin(t), up = Math.cos(t), s = sitLow(c); return { ...s, pelvis: [0, 0.12 * f, 0], chest: [0, 0.34 * f, 0], head: [0, 0.1 * f, 0], arms: [oar(f, up), oar(f, up)] }; }, { props: [{ kind: "oar", by: "both" }] }),
  ride_mount: moving(c => riding(c, 0)),
  cavalry_charge: moving(c => { const s = riding(c, 0.3); return but(s, { R: arm([0.82, 0.16, 0.2], { elbow: [-0.3, -0.7, 0.7], fingers: [0.7, -0.6, -0.1], palm: IN, aim: 1, shape: HANDS.grip }) }); }, { face: "determined" }),
  ride_moto: moving(c => { const s = riding(c, 0.3), h = on("root", [0.75, -0.2, -0.65], [0.4, -0.9, 0], { off: c.mount?.grip ?? [0.5, 1.02, 0.27], with: 0.5, shape: HANDS.grip, elbow: [-0.4, -0.5, 1] }), f = leg([0.06, 0.3, 0.17], { knee: 0.12 }); return but(s, { R: h, L: h, FR: c.mount?.pegs ? { ...s.legs[0], knee: 0.12 } : f, FL: c.mount?.pegs ? { ...s.legs[1], knee: 0.12 } : f }); }),
  steer_wheel: moving(c => { const q = 0.5 * sin(c.t * 0.9), w = (a: number) => holding("root", [0.44, 1.2 + 0.175 * sin(a), 0.175 * Math.cos(a)], 0.012, [0, Math.cos(a), -sin(a)], [0.83, 0.55 * sin(a), 0.55 * Math.cos(a)], { elbow: [-0.3, -0.9, 0.7] }); return but(idle(c), { ...LEGS.wide, chest: [0.12 * q, 0.08, 0], R: w(0.5 + q), L: w(0.5 - q) }); }, { family: "story", props: [{ kind: "steering", by: { at: [0.44, 1.2, 0] } }] }),
} satisfies Record<string, Act>;

const oar = (f: number, up: number) => arm([0.62 + 0.26 * f, -0.3 + 0.1 * up, 0.0], { elbow: [-0.7, -0.6, 0.7], ...aroundIt([0.2 * f, 0.46 + 0.08 * up, -1], [1, 0, 0]), round: 0.016 });
function sitLow(c: Ctx): Stance { return stance({ hips: [0, 0.34 - c.r.hip, 0], legs: [leg([0.52, 0.02, 0.13], { pitch: 0.35, knee: 0.15 }), leg([0.52, 0.02, 0.13], { pitch: 0.35, knee: 0.15 })] }); }
/** Astride, at a height set by the mount; `lean` forwards. */
export function riding(c: Ctx, lean: number): Stance {
  const b = sin(c.t * TAU * 1.6) * c.gait, h = on("belly", [0.85, 0.1, -0.4], IN, { off: [0.27, 0.06 + 0.01 * b, 0.05], with: 0.5, shape: HANDS.grip, elbow: [-0.6, -0.8, 0.5] });
  const m = c.mount, legs = m?.pegs ? m.pegs.map(p => leg([p[0], p[1] - c.r.ankle, p[2]], { knee: 0.35, yaw: 0.2 })) as unknown as Stance["legs"] : undefined;
  return stance({ hips: m ? [m.hip[0], m.hip[1] - c.r.hip + 0.02 * b, 0] : [0, 0.02 * b, 0], pelvis: [0, lean * 0.5, 0], chest: [0, lean + 0.04 * b, 0], head: [0, lean * 0.2, 0], arms: [h, h], legs: legs ?? [leg([0.16, 0.3, 0.33], { knee: 0.55, yaw: 0.3, pitch: 0.12 }), leg([0.16, 0.3, 0.33], { knee: 0.55, yaw: 0.3, pitch: 0.12 })] });
}
function kneelDown(c: Ctx): Stance {
  const r = c.r, thigh = r.leg * 0.505, shin = r.leg * 0.49, foot = leg([0.02 - shin, 0.045 - r.ankle, 0.12], { loose: 1, pitch: -1.2 });
  return stance({ hips: [-0.02, thigh + 0.05 - r.hip, 0], pelvis: [0, 0.1, 0], chest: [0, 0.35, 0.06], head: [0, 0.75, 0.1], legs: [foot, foot], arms: [arm([0.15, -0.95, 0.14]), arm([0.1, -0.95, 0.14])] });
}
void abs; void clamp;
