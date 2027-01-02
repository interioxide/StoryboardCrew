import { describe, expect, test } from "vitest";
import { HEAD_HALF_W, HEAD_SPAN_Y, STAFF_FACE_MAX_LEAN, staffFaceClearance } from "../../remotion/lib/actor3d.js";

const head = { x: 0, y: 1.1, scale: 0.78 };
/** Shaft x at height y for a shaft gripped at g with rotation rot (+Z leans the top toward −x). */
const xAt = (g: readonly [number, number], rot: number, y: number) => g[0] - (y - g[1]) * Math.tan(rot);
const faceBottom = head.y + HEAD_SPAN_Y[0] * head.scale;
const faceTop = head.y + HEAD_SPAN_Y[1] * head.scale;
const halfW = HEAD_HALF_W * head.scale;

describe("staffFaceClearance", () => {
  test("a spear gripped at mid-chest (crossed arms) leans until the shaft clears the whole face", () => {
    const grip = [0.04, 0.45] as const;
    const lean = staffFaceClearance("spear", grip, 0, head, 1);
    expect(lean).not.toBe(0);
    for (const y of [faceBottom, (faceBottom + faceTop) / 2, faceTop]) expect(Math.abs(xAt(grip, lean, y) - head.x)).toBeGreaterThan(halfW);
    expect(Math.abs(lean)).toBeLessThanOrEqual(STAFF_FACE_MAX_LEAN);
  });

  test("leans toward the grip's side, and toward the holding arm when the grip is dead centre", () => {
    expect(staffFaceClearance("pike", [0.15, 0.4], 0, head, 1)).toBeLessThan(0); // top toward +x
    expect(staffFaceClearance("pike", [-0.15, 0.4], 0, head, 1)).toBeGreaterThan(0); // top toward −x
    expect(staffFaceClearance("halberd", [0, 0.4], 0, head, -1)).toBeGreaterThan(0);
  });

  test("leaves a spear alone when it is already beside the head, held flat, or not a staff", () => {
    expect(staffFaceClearance("spear", [0.75, 0.3], 0, head, 1)).toBe(0); // hand at the side
    expect(staffFaceClearance("spear", [0.05, 0.45], Math.PI / 2, head, 1)).toBe(0); // horizontal
    expect(staffFaceClearance("spear", [0.05, 0.45], Math.PI, head, 1)).toBe(0); // pointing down
    expect(staffFaceClearance("katana", [0.05, 0.45], 0, head, 1)).toBe(0);
    expect(staffFaceClearance(undefined, [0.05, 0.45], 0, head, 1)).toBe(0);
  });
});
