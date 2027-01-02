import { describe, expect, it } from "vitest";
import { project, type Lens } from "../../remotion/lib/model/aim.js";
import type { P3 } from "../../remotion/lib/model/damSection.js";
import { burstLight, HABITS, starAt, starsOf } from "../../remotion/lib/model/fireworksBurst.js";
import {
  BURST_PATTERNS, CLEARANCE, FIREWORK_MOVES, FIREWORK_PLACES, fireworksCamera, fireworksErrors, fireworksSite, flightOf, MORTARS, outline, packed, placeAt, shellAt,
} from "../../remotion/lib/model/fireworksSite.js";

const FIGURES = { shell: 0.146, bore: 0.154, tube: 0.9, height: 180, width: 130 };
const plan = fireworksSite(FIGURES);
const TALL: Lens = { fovDeg: 27, aspect: 9 / 16, clear: { left: 0.05, right: 0.88, top: 0.08, bottom: 0.56 } };
const WIDE: Lens = { fovDeg: 27, aspect: 16 / 9, clear: { left: 0.05, right: 0.95, top: 0.08, bottom: 0.74 } };
const REST: P3 = [0, plan.rest, 0];
const HIGH: P3 = [0, 172, 0];

describe("launch site", () => {
  it("keeps the sheet's sizes, and sets each part above the last", () => {
    expect(plan.R * 2).toBeCloseTo(FIGURES.shell);
    expect(plan.plug).toBeLessThan(plan.plug + plan.bag);
    expect(plan.rest - plan.R).toBeCloseTo(plan.plug + plan.bag);
    expect(plan.rest + plan.R).toBeLessThan(plan.tube);
    expect(fireworksSite({ ...FIGURES, shell: 0.3, bore: 0.31 }).R).toBeCloseTo(0.15);
  });
  it("refuses figures that cannot be drawn", () => {
    expect(fireworksErrors(FIGURES)).toEqual([]);
    expect(fireworksErrors({ ...FIGURES, shell: 0.2 })).toHaveLength(1);
    expect(fireworksErrors({ ...FIGURES, height: 40 })).toHaveLength(1);
  });
  it("packs every star inside the paper, the same way every time", () => {
    for (const pattern of BURST_PATTERNS) {
      const stars = packed(plan, pattern);
      expect(packed(plan, pattern)).toEqual(stars);
      stars.forEach(s => expect(Math.hypot(...s.at) + s.size).toBeLessThan(plan.R - plan.paper));
    }
  });
  it("lays a heart out as its burst opens: a dip at the top and a point at the foot", () => {
    const heart = outline("heart", 200);
    const near = heart.filter(([x]) => Math.abs(x) < 0.05).map(p => p[1]);
    expect(Math.max(...near)).toBeLessThan(Math.max(...heart.map(p => p[1])) - 0.1);
    expect(Math.min(...near)).toBeCloseTo(Math.min(...heart.map(p => p[1])), 1);
  });
});

describe("the shell's climb", () => {
  const flight = flightOf([{ item: "lift", atPct: 0.2 }, { item: "burst", atPct: 0.8 }], 5);
  it("waits for its word, slows all the way up, and is at the burst when it bursts", () => {
    expect(shellAt(plan, flight, 0.99)).toEqual(REST);
    const y = Array.from({ length: 61 }, (_, i) => shellAt(plan, flight, 1 + i * 0.05)[1]);
    const speed = y.slice(1).map((v, n) => v - y[n]!);
    speed.slice(1).forEach((v, n) => expect(v).toBeLessThan(speed[n]!));
    expect(y.at(-1)).toBeCloseTo(plan.height);
    expect(speed.at(-1)! / speed[0]!).toBeLessThan(0.05);
  });
  it("is already high when it left before the scene, and in its mortar when nothing is said", () => {
    expect(shellAt(plan, flightOf([{ item: "lift" }], 5), 2)[1]).toBeGreaterThan(plan.height * 0.6);
    expect(shellAt(plan, flightOf([{ item: "burst", atPct: 0.5 }], 5), 0)[1]).toBeGreaterThan(plan.height * 0.6);
    expect(shellAt(plan, flightOf([{ item: "open" }], 5), 2)).toEqual(REST);
  });
});

describe("bursts", () => {
  it.each(BURST_PATTERNS)("throws at least 200 stars in a %s that slow, sag and go out one by one", pattern => {
    const stars = starsOf(pattern, 2);
    expect(stars.length).toBeGreaterThanOrEqual(200);
    expect(starsOf(pattern, 2)).toEqual(stars);
    expect(new Set(stars.map(s => s.burns.toFixed(3))).size).toBeGreaterThan(50);
    const [a, b, c, d] = [0, 0.3, 1.2, 1.5].map(t => starAt(stars[5]!, pattern, 65, t)) as [P3, P3, P3, P3];
    const far = (p: P3, q: P3) => Math.hypot(p[0] - q[0], p[2] - q[2]);
    expect(far(c, d)).toBeLessThan(far(a, b) / 2);
    const middle = (t: number) => stars.reduce((sum, s) => sum + starAt(s, pattern, 65, t)[1] - s.way[1] * 65 * (1 - Math.exp(-HABITS[pattern].drag * t)), 0) / stars.length;
    expect(middle(2)).toBeLessThan(middle(1));
    expect(middle(1)).toBeLessThan(0);
  });
  it("squashes a heart turned edge on", () => {
    const wide = (tilt: number) => { const x = starsOf("heart", 1, tilt).map(s => s.way[0]); return Math.max(...x) - Math.min(...x); };
    expect(wide(85)).toBeLessThan(wide(0) * 0.45);
  });
  it("gives no light before it opens and fades after", () => {
    expect(burstLight("peony", -0.01)).toBe(0);
    expect(burstLight("peony", 0.1)).toBeGreaterThan(burstLight("peony", 1));
    expect(burstLight("peony", 9)).toBeLessThan(0.01);
  });
});

/** Solid things the camera must keep out of. */
const inside = ([x, y, z]: P3, shell: P3) => {
  const b = plan.bore / 2 + plan.wall;
  const tube = Array.from({ length: MORTARS }, (_, i) => (i - (MORTARS - 1) / 2) * plan.gap).some(at => y < plan.tube && Math.hypot(x - at, z) < b);
  const crate = Math.abs(x - plan.crate[0]) < 0.24 && Math.abs(z - plan.crate[2]) < 0.2 && y < plan.crate[1];
  return tube || crate || Math.hypot(x - shell[0], y - shell[1], z - shell[2]) < plan.R * 1.1;
};

describe.each([["tall", TALL], ["wide", WIDE]] as const)("fireworks camera, %s picture", (_, lens) => {
  it.each(FIREWORK_PLACES)("ends with the %s in the clear part of the frame", look => {
    for (const shell of [REST, HIGH]) for (const move of FIREWORK_MOVES) {
      const seen = fireworksCamera(plan, [{ look, move, atPct: 0, join: false }], lens, 1, shell);
      const { at, half } = placeAt(plan, look, shell);
      const [x, y] = project(seen, lens, at);
      expect(x).toBeGreaterThan(lens.clear.left);
      expect(x).toBeLessThan(lens.clear.right);
      expect(y).toBeGreaterThan(lens.clear.top);
      expect(project(seen, lens, [at[0], at[1] - half[1], at[2]])[1]).toBeLessThan(lens.clear.bottom + 0.04);
      expect(project(seen, lens, [at[0], at[1] + half[1], at[2]])[1]).toBeGreaterThan(lens.clear.top - 0.04);
    }
  });
  it.each(FIREWORK_PLACES)("keeps out of the ground and everything solid on the way to the %s", look => {
    for (const shell of [REST, HIGH]) for (const move of FIREWORK_MOVES) for (let i = 0; i <= 40; i++) {
      const { pos } = fireworksCamera(plan, [{ look, move, atPct: 0, join: false }], lens, i / 40, shell);
      expect(pos[1]).toBeGreaterThanOrEqual(CLEARANCE);
      expect(inside(pos, shell)).toBe(false);
    }
  });
  it("stands no lower than a person in far shots, so the ground reaches the foot of the frame", () => {
    for (const look of ["sky", "display"] as const) for (const move of FIREWORK_MOVES) for (const t of [0, 0.5, 1]) {
      expect(fireworksCamera(plan, [{ look, move, atPct: 0, join: false }], lens, t, REST).pos[1]).toBeGreaterThan(1.4);
    }
  });
  it("carries on without a jump into any joined shot, clear of everything solid", () => {
    for (const from of FIREWORK_PLACES) for (const look of FIREWORK_PLACES) {
      const shots = [{ look: from, move: "drift", atPct: 0, join: false }, { look, move: "drift", atPct: 0.5, join: true }] as const;
      const [a, b] = [0.4999999, 0.5].map(t => fireworksCamera(plan, shots, lens, t, REST));
      const off = Math.hypot(...a!.pos.map((v, n) => v - a!.lookAt[n]!));
      a!.pos.forEach((v, n) => expect(Math.abs(v - b!.pos[n]!)).toBeLessThan(off * 0.001 + 1e-6));
      for (let i = 0; i <= 20; i++) expect(inside(fireworksCamera(plan, shots, lens, 0.5 + i / 40, REST).pos, REST)).toBe(false);
    }
  });
});
