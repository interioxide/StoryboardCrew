import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { beamMatrix, beamThickness, lampBeam, lowSun, sunInView, SUNBEAM, windowBeam, type V3 } from "../../remotion/lib/beams.js";

const window = windowBeam({ x: -0.5, y: 1, w: 1, h: 1.6 }, [0.3, -0.5, 1], "#FFFFFF", 1);
const lamp = lampBeam([0, 5, 0], [0, 0, 0], 0.4, "#FFFFFF", 1);
const middle = (b: typeof window): V3 => { const p = new THREE.Vector3(0.5, 0.5, 0.4).applyMatrix4(new THREE.Matrix4().fromArray(beamMatrix(b))); return [p.x, p.y, p.z]; };
/** Lit air seen from 6 m away, going all the way round. */
const round = (b: typeof window, high = 0.6) => Array.from({ length: 72 }, (_, i) => {
  const a = (i / 72) * Math.PI * 2, m = middle(b), eye: V3 = [m[0] + 6 * Math.cos(a), m[1] + high, m[2] + 6 * Math.sin(a)];
  return beamThickness(b, eye, [m[0] - eye[0], m[1] - eye[1], m[2] - eye[2]]);
});

describe("a beam of light", () => {
  it("has depth from every side, and never jumps as the camera goes round it", () => {
    for (const b of [window, lamp]) {
      const seen = round(b);
      expect(Math.min(...seen)).toBeGreaterThan(0.2);
      for (let i = 0; i < seen.length; i++) expect(Math.abs(seen[i]! - seen.at(i - 1)!)).toBeLessThan(0.45 * Math.max(seen[i]!, seen.at(i - 1)!));
    }
  });
  it("is thicker where more of it is looked through", () => {
    const m = middle(window), along = window.along, l = Math.hypot(...along), eye: V3 = [m[0] - (along[0] / l) * 9, m[1] - (along[1] / l) * 9, m[2] - (along[2] / l) * 9];
    expect(beamThickness(window, eye, along)).toBeGreaterThan(2 * beamThickness(window, [m[0] + 6, m[1], m[2]], [-1, 0, 0]));
  });
  it("shows only the part in front of a person standing in it", () => {
    const m = middle(lamp), eye: V3 = [m[0], m[1], m[2] + 6], all = beamThickness(lamp, eye, [0, 0, -1]);
    expect(beamThickness(lamp, eye, [0, 0, -1], 6) / all).toBeCloseTo(0.5, 1);
    expect(beamThickness(lamp, eye, [0, 0, -1], 2)).toBe(0);
  });
  it("starts at its window, runs with the light and ends on the floor", () => {
    expect(window.corner).toEqual([-0.5, 1, 0.12]);
    expect(1 + 1.6 + window.along[1]).toBeCloseTo(0);
    expect(window.along[0] / window.along[2]).toBeCloseTo(0.3);
  });
  it("is not there under a grey sky or flat light", () => expect([SUNBEAM.overcast, SUNBEAM.storm, SUNBEAM.clinical]).toEqual([0, 0, 0]));
});

describe("rays of a low sun", () => {
  it("need a low sun, or mist", () => {
    expect(lowSun([0, 0.2, -1])).toBe(1);
    expect(lowSun([0, 1, -0.5])).toBe(0);
    expect(lowSun([0, 1, -0.5], true)).toBeGreaterThan(0.5);
  });
  it("fade without a jump as the sun leaves the picture", () => {
    expect(sunInView(0.5, 0.5, true)).toBe(1);
    expect(sunInView(1.4, 0.5, true)).toBe(0);
    expect(sunInView(0.5, 0.5, false)).toBe(0);
    for (let x = 1; x < 1.4; x += 0.01) expect(Math.abs(sunInView(x, 0.5, true) - sunInView(x + 0.01, 0.5, true))).toBeLessThan(0.06);
  });
});
