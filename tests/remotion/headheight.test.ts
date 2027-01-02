import { expect, test } from "vitest";
import { headHeight } from "../../remotion/lib/actor3d.js";

test("headHeight follows raised and horizontal characters so close-ups keep the face in frame", () => {
  expect(headHeight({}, { y: 0 })).toBeCloseTo(2.5);
  expect(headHeight({ y: 1.38 }, { y: 0 })).toBeCloseTo(3.88); // standing on an altar
  expect(headHeight({}, { y: 0.3 })).toBeCloseTo(2.8); // mid-jump
  expect(headHeight({}, { y: 0, action: "carried" })).toBeCloseTo(1.12);
  expect(headHeight({ y: 0.5 }, { y: 0, action: "lying" })).toBeCloseTo(0.76);
});

test("headPoint puts close-ups on the face end of a carried or lying body, not its middle", async () => {
  const { headPoint } = await import("../../remotion/lib/actor3d.js");
  expect(headPoint({}, { x: 1, y: 0, z: 2 })).toEqual([1, 2.5, 2]);
  const carried = headPoint({}, { x: 0.95, y: 0, z: 2.02, action: "carried" });
  expect(carried[0]).toBeCloseTo(0.95 - 1.35);
  expect(carried[1]).toBeCloseTo(1.12);
  expect(carried[2]).toBeCloseTo(2.02 + 0.14);
  const lying = headPoint({ y: 0.5 }, { x: 0, y: 0, z: 0, action: "lying" });
  expect(lying[0]).toBeCloseTo(-1.28);
  expect(lying[1]).toBeCloseTo(0.76);
  expect(lying[2]).toBeCloseTo(0);
});
