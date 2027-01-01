/** A hand that turns a page holds it between finger and thumb all the way over. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { padOf, sheetOf, SHEET_ANGLE } from "../../remotion/lib/people/grasp.js";
import { edgeAt, pageWeight, type Page } from "../../remotion/lib/people/page.js";
import { findTurningPages } from "../../src/render/plan.js";
import { turningPage } from "../../src/script/turningPage.js";
import { BODIES } from "./pokes.js";

const PAGE: Page = { hinge: [0, 1.2, 0.42], width: 0.26, depth: 0.29, rotY: Math.PI, atPct: 0.2, durationPct: 0.3 };
describe("a page that is turned", () => {
  it.each(BODIES)("lies between the pads of finger and thumb of %s", (_, s) => {
    for (const i of [0, 1]) {
      const b = sheetOf(s.rig, i), gap = padOf(s.rig, i, b, 0).sub(padOf(s.rig, i, b, 1)), across = new THREE.Vector3(-Math.sin(SHEET_ANGLE), Math.cos(SHEET_ANGLE), 0);
      expect(gap.length()).toBeLessThan(0.016); expect(gap.dot(across)).toBeGreaterThan(-0.001); expect(gap.dot(across)).toBeLessThan(0.007);
      // No fingertip reaches through the sheet.
      for (const f of [2, 3, 4]) expect(padOf(s.rig, i, b, f).sub(padOf(s.rig, i, b, 1)).dot(across)).toBeLessThan(0.004);
    }
  });
  it("is held until it lies down, and its edge goes over from one side to the other", () => {
    expect(pageWeight(PAGE, 0.2)).toBe(1); expect(pageWeight(PAGE, 0.4)).toBe(1); expect(pageWeight(PAGE, 0.05)).toBe(0); expect(pageWeight(PAGE, 0.6)).toBe(0);
    const from = [0, 0.1] as const, a = edgeAt(PAGE, 0.1, from), m = edgeAt(PAGE, 0.2 + 0.3 * (1 - Math.SQRT1_2), from), z = edgeAt(PAGE, 0.6, from);
    expect(a.at[0]).toBeLessThan(-0.2); expect(z.at[0]).toBeGreaterThan(0.2); expect(m.at[1]).toBeCloseTo(1.2 + 0.26 * 0.94, 3); expect(a.at[2]).toBeLessThan(0.42);
  });
  it("is found by the name of its set piece, and only if it turns over", () => {
    const scene = (turns: number) => ({ setPieces: [{ name: "leaf", pos: [0, 1.15, 0.42], rotY: Math.PI, parts: [{ shape: "box", size: [0.256, 0.002, 0.29], pos: [0.13, 0.05, 0], color: "#FFFFFF", pivot: [-0.13, 0, 0], animate: { flip: { axis: "z", turns, atPct: 0.2, durationPct: 0.3 } } }] }] }) as never;
    const page = turningPage(scene(0.5), "leaf")!; expect(page.hinge[1]).toBeCloseTo(1.2); expect(page.hinge[0]).toBeCloseTo(0); expect(page.width).toBeCloseTo(0.258);
    expect(turningPage(scene(1), "leaf")).toBeUndefined(); expect(turningPage(scene(0.5), "other")).toBeUndefined();
    const cast = [{ id: "a", turnsPage: { arm: "right", piece: "leaf" } }] as never; expect(findTurningPages(cast, scene(0.5))[0]!.turnsPage!.page).toEqual(page);
  });
});
