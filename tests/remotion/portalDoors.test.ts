import { expect, test } from "vitest";
import { portalDoorAngleRad } from "../../remotion/lib/portalDoors.js";
import { SetPiecePartSchema } from "../../src/script/scriptJson.js";

test("portal-doors schema accepts hinge timing fields and defaults cleanly", () => {
  const parsed = SetPiecePartSchema.safeParse({
    shape: "portal-doors",
    size: [3.2, 3.6, 0.5],
    color: "#6B3F24",
    secondaryColor: "#5C544B",
    openAtPct: 0.2,
    openDurationPct: 0.4,
    openAngleDeg: 100,
  });
  expect(parsed.success).toBe(true);
});

test("portalDoorAngleRad stays closed before openAtPct, eases smoothly open, holds, and is frame-deterministic", () => {
  const opts = { openAtPct: 0.2, openDurationPct: 0.4, openAngleDeg: 90 };
  expect(portalDoorAngleRad(0, opts)).toBe(0);
  expect(portalDoorAngleRad(0.2, opts)).toBe(0);

  const mid = portalDoorAngleRad(0.4, opts);
  expect(mid).toBeCloseTo(Math.PI / 4, 4);
  expect(portalDoorAngleRad(0.6, opts)).toBeCloseTo(Math.PI / 2, 4);
  expect(portalDoorAngleRad(0.95, opts)).toBeCloseTo(Math.PI / 2, 4);

  // Out-of-order determinism
  expect(portalDoorAngleRad(0.4, opts)).toBe(mid);
});
