import { expect, test } from "vitest";
import type { Camera3dPose } from "../../remotion/lib/camera3d.js";
import { arriving, covers, crossing, doorwayShape, leaving, PASSAGE_KINDS, veil, type Passage, type PassageKind } from "../../remotion/lib/passage.js";

const STREET: Camera3dPose = { pos: [1, 2.6, 11], lookAt: [0, 2, 0], fov: 46, roll: 0.02, up: [0, 1, 0] };
const ROOM: Camera3dPose = { pos: [-1, 3, 12], lookAt: [0.5, 1.8, -0.5], fov: 40, roll: 0, up: [0, 1, 0] };
const P = (through: PassageKind): Passage => ({ through, lead: 30, over: 22, settle: 24, ...(through === "doorway" ? { at: [2, 1.7, -3], size: [1.7, 3.4] } : {}) });
const gap = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

test.each(PASSAGE_KINDS)("%s: the cameras agree in speed while both places are drawn, and never jump", kind => {
  const p = P(kind), out = (t: number) => leaving(p, STREET, t).pos, into = (t: number) => arriving(p, ROOM, STREET, t).pos;
  for (let t = 1; t < p.over; t++) expect(gap(into(t), into(t - 1))).toBeCloseTo(gap(out(t), out(t - 1)), 5);
  for (const [way, from, to] of [[out, -p.lead - 5, p.over], [into, 0, p.over + p.settle + 5]] as const) {
    let before = gap(way(from + 1), way(from));
    for (let t = from + 2; t <= to; t++) { const now = gap(way(t), way(t - 1)); expect(Math.abs(now - before), `${kind} ${t}`).toBeLessThan(0.07); before = now; }
  }
});

test.each(PASSAGE_KINDS)("%s: starts and ends at the cameras' own places", kind => {
  const p = P(kind);
  expect(leaving(p, STREET, -p.lead)).toEqual(STREET);
  expect(arriving(p, ROOM, STREET, p.over + p.settle)).toEqual(ROOM);
  expect(arriving(p, ROOM, STREET, 0).fov).toBe(STREET.fov);
});

test.each([[1080, 1920], [1920, 1080]])("a doorway grows with the approach until it fills a %i×%i picture", (w, h) => {
  const p = P("doorway"), area = (t: number) => { const s = doorwayShape(p, leaving(p, STREET, t), w, h); return Math.abs(s.reduce((n, [x, y], i) => { const [a, b] = s[(i + 1) % 4]!; return n + x * b - a * y; }, 0)) / 2; };
  for (let t = 1; t < p.over - 2; t++) expect(area(t)).toBeGreaterThan(area(t - 1));
  expect(veil(p, STREET, 0, w, h)).toMatchObject({ kind: "doorway" });
  expect(covers(doorwayShape(p, leaving(p, STREET, p.over - 1), w, h), w, h)).toBe(true);
  expect(veil(p, STREET, p.over - 1, w, h)).toBeUndefined();
});

test.each(["dark", "cloud"] as const)("%s covers everything when the place changes, and nothing at the ends", kind => {
  const p = P(kind), at = (t: number) => veil(p, STREET, t, 1080, 1920) as { amount: number; shown: boolean };
  expect(at(0).amount).toBe(0);
  for (let t = 0; t < p.over; t++) if (at(t).shown !== at(Math.max(0, t - 1)).shown) { expect(at(t).amount).toBe(1); expect(at(t - 1).amount).toBe(1); }
  expect(at(p.over - 1).amount).toBeLessThan(0.1);
});

test("something close crosses the whole picture, against the camera's way", () => {
  for (const side of ["left", "right"] as const) {
    const p = { ...P("past"), side }, a = crossing(p, 0), b = crossing(p, 1);
    const [first, last] = side === "right" ? [a, b] : [b, a];
    expect(first.left).toBeGreaterThanOrEqual(side === "right" ? 1 : 1);
    expect(last.right).toBeLessThanOrEqual(0);
  }
});
