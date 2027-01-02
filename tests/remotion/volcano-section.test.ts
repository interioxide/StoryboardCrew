import { describe, expect, it } from "vitest";
import { CLEARANCE, project, solve, VOLCANO_MOVES, volcanoCamera, eyeOf, type Lens } from "../../remotion/lib/model/volcanoCamera.js";
import { ashPlume, bombs, puffs, steamPlume } from "../../remotion/lib/model/volcanoAsh.js";
import { bubbleSize, coneAt, CUT_PLACES, LAKE, landAt, placeAt, REACH, VOLCANO_PLACES, volcanoErrors, volcanoSection } from "../../remotion/lib/model/volcanoSection.js";

const FIGURES = { height: 2438, radius: 7500, crater: 400, pipe: 300, zone: { depth: 7500, width: 4500, height: 3000 }, layers: 8, column: 10000 };
const plan = volcanoSection(FIGURES);
const TALL: Lens = { fovDeg: 27, aspect: 9 / 16, clear: { left: 0.05, right: 0.88, top: 0.08, bottom: 0.56 } };
const WIDE: Lens = { fovDeg: 27, aspect: 16 / 9, clear: { left: 0.05, right: 0.95, top: 0.08, bottom: 0.74 } };

describe("volcano shape", () => {
  it("keeps the sheet's height, foot and crater", () => {
    expect(coneAt(FIGURES, FIGURES.crater)).toBeCloseTo(2438);
    expect(coneAt(FIGURES, FIGURES.radius)).toBe(0);
    expect(coneAt(FIGURES, 0)).toBeLessThan(2438);
  });
  it("is not the same on both sides, and is the same every time", () => {
    const left = [1500, 2000, 2500].map(x => landAt(FIGURES, -x, 0));
    const right = [1500, 2000, 2500].map(x => landAt(FIGURES, x, 0));
    expect(left.some((y, n) => Math.abs(y - right[n]!) > 60)).toBe(true);
    expect([1500, 2000, 2500].map(x => landAt(FIGURES, -x, 0))).toEqual(left);
  });
  it("holds a lava lake that only spills through the break in the rim, where the lava starts", () => {
    const lake = FIGURES.height * LAKE;
    const rim = Array.from({ length: 360 }, (_, d) => {
      const a = (d / 180) * Math.PI;
      return { a, y: Math.max(...Array.from({ length: 30 }, (_, i) => landAt(FIGURES, Math.cos(a) * 200 * (1 + i / 15), Math.sin(a) * 200 * (1 + i / 15)))) };
    });
    const spills = rim.filter(t => t.y <= lake + 5);
    const way = Math.atan2(plan.lava[1]![2], plan.lava[1]![0]);
    expect(spills.length).toBeGreaterThan(3);
    spills.forEach(t => expect(Math.abs(t.a - way)).toBeLessThan(0.5));
    const [x, y, z] = plan.lava[0]!;
    expect(y).toBeCloseTo(lake);
    expect(landAt(FIGURES, x, z)).toBeLessThan(lake);
  });

  it("runs lava downhill all the way", () => {
    expect(plan.lava.length).toBeGreaterThan(12);
    plan.lava.slice(1).forEach((p, n) => expect(p[1]).toBeLessThan(plan.lava[n]![1]));
  });
  it("grows from a small cone to the full one", () => {
    expect(coneAt(FIGURES, 2000, 0.2)).toBeLessThan(coneAt(FIGURES, 2000, 0.6));
    expect(coneAt(FIGURES, 2000, 0.6)).toBeLessThan(coneAt(FIGURES, 2000, 1));
  });
  it("grows bubbles as they rise", () => {
    expect([0, 0.3, 0.6, 1].map(bubbleSize)).toEqual([0, 0.3, 0.6, 1].map(bubbleSize).sort((a, b) => a - b));
  });
  it("refuses figures that cannot be drawn", () => {
    expect(volcanoErrors(FIGURES)).toEqual([]);
    expect(volcanoErrors({ ...FIGURES, pipe: 500 })).toHaveLength(1);
  });
});

describe.each([["tall", TALL], ["wide", WIDE]] as const)("volcano camera, %s picture", (_, lens) => {
  it.each(VOLCANO_PLACES)("ends with the %s in the clear part of the frame", look => {
    const open = Number(CUT_PLACES.includes(look));
    for (const move of VOLCANO_MOVES) {
      const seen = volcanoCamera(plan, [{ look, move, atPct: 0, join: false }], lens, 1, { open });
      const { at, half } = placeAt(plan, look);
      const [x, y] = project(seen, lens, at);
      expect(x).toBeGreaterThan(lens.clear.left);
      expect(x).toBeLessThan(lens.clear.right);
      expect(y).toBeGreaterThan(lens.clear.top);
      expect(y).toBeLessThan(lens.clear.bottom);
      // Its lowest point too, so captions never cover it.
      expect(project(seen, lens, [at[0], at[1] - half[1], at[2]])[1]).toBeLessThan(lens.clear.bottom + 0.03);
      expect(project(seen, lens, [at[0], at[1] + half[1], at[2]])[1]).toBeGreaterThan(lens.clear.top - 0.03);
    }
  });
  it.each(VOLCANO_PLACES)("stays out of the ground on the way to the %s", look => {
    const open = Number(CUT_PLACES.includes(look));
    for (const move of VOLCANO_MOVES) {
      for (let i = 0; i <= 60; i++) {
        const { pos: [x, y, z] } = volcanoCamera(plan, [{ look, move, atPct: 0, join: false }], lens, i / 60, { open });
        if (open && z > 0) continue;
        expect(y).toBeGreaterThanOrEqual(landAt(plan, x, z) + CLEARANCE - 1e-6);
      }
    }
  });
  it("does not need lifting where a shot ends", () => {
    for (const look of VOLCANO_PLACES.filter(p => !CUT_PLACES.includes(p))) {
      const [x, y, z] = eyeOf(solve(plan, look, lens));
      expect(y).toBeGreaterThan(landAt(plan, x, z) + CLEARANCE);
    }
  });
  it("carries on without a jump into a joined shot", () => {
    const shots = [{ look: "summit", move: "drift", atPct: 0, join: false }, { look: "zone", move: "descend", atPct: 0.5, join: true }] as const;
    const [a, b] = [0.4999999, 0.5].map(t => volcanoCamera(plan, shots, lens, t, { open: 1 }));
    a!.pos.forEach((v, n) => expect(Math.abs(v - b!.pos[n]!)).toBeLessThan(1));
    a!.lookAt.forEach((v, n) => expect(Math.abs(v - b!.lookAt[n]!)).toBeLessThan(1));
  });
});

it("never backs the camera off the edge of the land", () => {
  for (const lens of [TALL, WIDE]) for (const look of VOLCANO_PLACES) for (const move of VOLCANO_MOVES) for (const t of [0, 0.5, 1]) {
    const { pos: [x, , z] } = volcanoCamera(plan, [{ look, move, atPct: 0, join: false }], lens, t, { open: Number(CUT_PLACES.includes(look)) });
    // With the front cut away there is no land before the camera, only the sky round it all.
    expect(Math.hypot(x, z)).toBeLessThan(CUT_PLACES.includes(look) ? 85000 : FIGURES.radius * REACH * 0.8);
  }
});

describe("ash and steam", () => {
  it("shows nothing before the event, and the same thing every time after it", () => {
    for (const plume of [ashPlume(plan), steamPlume(plan)]) {
      expect(puffs(plan, plume, 0)).toEqual([]);
      expect(puffs(plan, plume, 3)).toEqual(puffs(plan, plume, 3));
      expect(puffs(plan, plume, 3).length).toBeGreaterThan(10);
    }
    expect(bombs(plan, -1)).toEqual([]);
  });
});

it("ends each move exactly where the shot was aimed", () => {
  for (const move of VOLCANO_MOVES) {
    const seen = volcanoCamera(plan, [{ look: "cut", move, atPct: 0, join: false }], TALL, 1, { open: 1 });
    eyeOf(solve(plan, "cut", TALL)).forEach((v, n) => expect(seen.pos[n]).toBeCloseTo(v, 3));
  }
});

it("comes back above the ground when the cut closes for an outside shot", () => {
  for (const t of [0.6, 0.65, 0.8, 1]) {
    const { pos: [x, y, z] } = volcanoCamera(plan, [{ look: "gas", move: "push", atPct: 0, join: false }, { look: "column", move: "push", atPct: 0.6, join: false }], TALL, t, { open: 0 });
    expect(y).toBeGreaterThanOrEqual(landAt(plan, x, z) + CLEARANCE - 1e-6);
  }
});
