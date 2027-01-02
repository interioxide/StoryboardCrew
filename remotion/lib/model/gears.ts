/** Toothed wheels and how they mesh. */
import { BACKLASH, circle, toothOutline, type Outline } from "./gearOutline.ts";
import {
  add, registerConnection, registerPart, scale, unit,
  type Axis, type ConnectionKind, type Mate, type PartContext, type PartKind, type Vec,
} from "./registry.ts";

const AXES = ["x", "y", "z"] as const;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** The two directions angles are measured in for a wheel on `axis`: from the first towards the second is positive. */
export const basis = (axis: Axis): [Vec, Vec] =>
  axis === "x" ? [unit("y"), unit("z")] : axis === "y" ? [unit("z"), unit("x")] : [unit("x"), unit("y")];

const pitchRadius = (c: PartContext) => (c.size.module! * c.values.teeth!) / 2;

/** The teeth of an external wheel, or for a ring the toothed hole (which is shaped like the wheel that fills it). */
export function gearTeeth(c: PartContext, ring: boolean): Outline {
  const m = c.size.module!;
  const r = pitchRadius(c);
  return toothOutline(c.values.teeth!, m, rad(c.values.pressureAngle!), ring
    ? { thickness: (Math.PI * m) / 2 + BACKLASH * m, tip: r + 1.25 * m, root: r - m }
    : { thickness: (Math.PI * m) / 2 - BACKLASH * m, tip: r + m, root: r - 1.25 * m });
}

function gear(summary: string, extra: { values?: Record<string, string>; ring?: boolean }): PartKind {
  return {
    summary,
    sizes: ["module", "width"],
    values: { teeth: "count", pressureAngle: "angle", ...extra.values },
    options: { axis: AXES },
    axis: "x",
    material: "forged-steel",
    points: ({ size, axis }) => {
      const end = scale(unit(axis), size.width! / 2);
      return { middle: [0, 0, 0], axis: [0, 0, 0], front: end, back: scale(end, -1) };
    },
    shapes: c => {
      const m = c.size.module!;
      const r = pitchRadius(c);
      // A cone gear's width runs along its sloping face, so along the axis it is shorter the flatter the cone.
      const along = c.apex ? Math.abs(c.apex) / Math.hypot(c.apex, r) : 1;
      const placed = { type: "extrude" as const, at: [0, 0, 0] as Vec, axis: unit(c.axis), half: (c.size.width! * along) / 2, twist: c.twist ?? 0, ...(c.apex ? { apex: c.apex } : {}) };
      return [extra.ring
        ? {
            ...placed, radius: r + 2.5 * m, inner: r - m, outline: circle(r + 2.5 * m), hole: gearTeeth(c, true),
            // The hole's "teeth" are the ring's gaps, half a tooth round from the ring's own.
            turn: (c.turn ?? 0) + Math.PI / c.values.teeth!,
          }
        : { ...placed, radius: r + m, outline: gearTeeth(c, false), turn: c.turn ?? 0 }];
    },
  };
}

registerPart("gear", gear("A spur gear: straight teeth.", {}));
registerPart("helical-gear", gear("A gear with slanted teeth, quieter than a spur gear.", { values: { helixAngle: "angle" } }));
registerPart("ring-gear", gear("A ring with teeth on the inside, as in a planetary set.", { ring: true }));
registerPart("bevel-gear", gear("A cone-shaped gear that turns a drive through a right angle.", {}));

const cone = gear("", {});
registerPart("crown-gear", {
  ...cone,
  summary: "A large bevel ring with an open middle, as on a differential. `bore` is the diameter of the opening.",
  sizes: ["module", "width", "bore"],
  shapes: c => cone.shapes(c).map(s => (s.type === "extrude" ? { ...s, inner: c.size.bore! / 2, hole: circle(c.size.bore! / 2).reverse() } : s)),
});

const sameTeeth = (a: PartContext, b: PartContext) =>
  Math.abs(a.size.module! - b.size.module!) > 1e-6 ? "have different tooth sizes"
    : a.values.pressureAngle !== b.values.pressureAngle ? "have different pressure angles"
    : null;

/** A direction `degrees` round a wheel on `axis`. */
function around(axis: Axis, angle: number): Vec {
  const [u, v] = basis(axis);
  return add(scale(u, Math.cos(angle)), scale(v, Math.sin(angle)));
}

const external: ConnectionKind = {
  summary: "Outside gears in mesh: they turn opposite ways, at speeds set by their tooth counts. `options.angle` says where the second sits.",
  places: true,
  turn: ({ from, to }) => -from.values.teeth! / to.values.teeth!,
  mate: (from, to, options): Mate | string => {
    const wrong = sameTeeth(from, to);
    if (wrong) return wrong;
    if (from.axis !== to.axis) return "must lie along the same axis";
    const angle = rad(Number(options.angle ?? 0));
    return { offset: scale(around(from.axis, angle), pitchRadius(from) + pitchRadius(to)), contact: [angle, angle + Math.PI], sense: -1 };
  },
};
registerConnection("mesh", external);

registerConnection("internal-mesh", {
  summary: "A gear running inside a ring gear: both turn the same way. `options.angle` says which side it sits.",
  places: true,
  turn: ({ from, to }) => from.values.teeth! / to.values.teeth!,
  mate: (from, to, options): Mate | string => {
    const wrong = sameTeeth(from, to);
    if (wrong) return wrong;
    if (from.axis !== to.axis) return "must lie along the same axis";
    const angle = rad(Number(options.angle ?? 0));
    const gap = pitchRadius(from) - pitchRadius(to);
    if (!gap) return "need a ring with more teeth than the gear inside it";
    // From the ring's centre the gear is `gap` out; from the gear's centre the ring is `gap` back.
    return { offset: scale(around(from.axis, angle), gap), contact: [angle, angle], sense: 1 };
  },
});

const side = (value: string | undefined) => (value === "-" ? -1 : 1);

registerConnection("bevel-mesh", {
  summary: "Cone gears at right angles. `options.apex` (+ or -) is the way along the first axis to where the cones meet, `options.side` the same for the second.",
  places: true,
  turn: ({ from, to, options }) => -side(options.apex) * side(options.side) * (from.values.teeth! / to.values.teeth!),
  mate: (from, to, options): Mate | string => {
    const wrong = sameTeeth(from, to);
    if (wrong) return wrong;
    if (from.axis === to.axis) return "must be on axes at right angles";
    const [sa, sb] = [side(options.apex), side(options.side)];
    // Each gear's centre is the other's pitch radius short of the point where the two cones meet.
    const a = scale(unit(from.axis), sa * pitchRadius(to));
    const b = scale(unit(to.axis), sb * pitchRadius(from));
    const angleOf = (axis: Axis, d: Vec) => {
      const [u, v] = basis(axis);
      return Math.atan2(v[0] * d[0] + v[1] * d[1] + v[2] * d[2], u[0] * d[0] + u[1] * d[1] + u[2] * d[2]);
    };
    const radialA = scale(unit(to.axis), -sb);
    const radialB = scale(unit(from.axis), -sa);
    const cross = (p: Vec, q: Vec): Vec => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const ta = cross(unit(from.axis), radialA);
    const tb = cross(unit(to.axis), radialB);
    return {
      offset: add(a, scale(b, -1)),
      contact: [angleOf(from.axis, radialA), angleOf(to.axis, radialB)],
      sense: Math.sign(ta[0] * tb[0] + ta[1] * tb[1] + ta[2] * tb[2]),
      apex: [sa * pitchRadius(to), sb * pitchRadius(from)],
    };
  },
});

registerConnection("carried", {
  summary: "The second part spins on an arm of the first and goes round with it, as a planet or a differential's small gear does.",
  places: false,
  turn: "carried",
});

const engaged = (options: Record<string, string>) => (options.engaged === "false" ? null : 1);
for (const [name, summary] of [
  ["clutch", "Two shafts a clutch joins: one speed while `options.engaged` is not \"false\"."],
  ["collar", "A gear a sliding collar locks to its shaft while `options.engaged` is not \"false\"."],
] as const) {
  registerConnection(name, { summary, places: false, turn: ({ options }) => engaged(options) });
}

registerConnection("rolls", {
  summary: "Something outside the model sets the second part's speed, as the road does a wheel's: `options.ratio` times the first's.",
  places: false,
  turn: ({ options }) => Number(options.ratio ?? 1),
});

/**
 * The starting angle (and twist, radians per millimetre) of a gear so that its gap meets the other's tooth.
 * `a` is the gear already set; contact angles and the tooth counts are each gear's own.
 */
export function meshPhase(
  a: { turn: number; twist: number; teeth: number; contact: number }, b: { teeth: number; contact: number }, sense: number,
): { turn: number; twist: number } {
  const pa = (2 * Math.PI) / a.teeth;
  const pb = (2 * Math.PI) / b.teeth;
  const x = (a.contact - a.turn) / pa;
  const along = x - Math.floor(x);
  return { turn: b.contact - sense * along * pb - pb / 2, twist: (sense * a.twist * pb) / pa };
}

/** How many times the drive's turning force reaches `target`, losses ignored: the speed it gives up. */
export function idealTorque(a: { motion: Record<string, { rpm: number }> }, drive: string, target: string): number {
  return Math.abs(a.motion[drive]!.rpm / a.motion[target]!.rpm);
}

/** The twist of a helical gear nothing else decides. */
export const ownTwist = (c: PartContext) => (c.values.helixAngle ? Math.tan(rad(c.values.helixAngle)) / pitchRadius(c) : 0);
