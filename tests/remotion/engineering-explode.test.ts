import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { engineSolids } from "../../remotion/lib/engineering/geometry.js";
import { partBounds } from "../../remotion/lib/engineering/bounds.js";
import { EXPLODE_STEPS, explodeOffset } from "../../remotion/lib/engineering/explode.js";
import { ENGINE_PARTS, type EnginePart } from "../../remotion/lib/engineering/parts.js";
import type { EngineDims } from "../../remotion/lib/engineering/kinematics.js";

const d: EngineDims = {
  bore: 50, stroke: 55.6, rodLength: 83.4, compressionRatio: 9,
  ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 40, evcAtdc: 12, sparkBtdc: 25,
  valveLift: 6, intakeValveDiameter: 24, exhaustValveDiameter: 21,
};
const PISTON_GROUP = ["piston", "piston-rings", "piston-pin", "connecting-rod"] as const;

/** The piston group at one pose, around the piston pin. */
const at = (name: "piston" | "rings" | "pin" | "rod", part: EnginePart, amount: number) => {
  const box = new THREE.Box3();
  for (const g of engineSolids(d)[name]) {
    g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  if (name === "rod") box.translate(new THREE.Vector3(0, -d.rodLength, 0));
  return box.translate(new THREE.Vector3(...explodeOffset(part, amount)));
};

describe("exploded view", () => {
  it("has a step for every part and returns each exactly", () => {
    expect(Object.keys(EXPLODE_STEPS).sort()).toEqual([...ENGINE_PARTS].sort());
    for (const part of ENGINE_PARTS) expect(explodeOffset(part, 0)).toEqual([0, 0, 0]);
  });

  it("moves the named parts and whatever has to come off first", () => {
    const moved = (p: EnginePart) => explodeOffset(p, 1, PISTON_GROUP).some(v => v !== 0);
    expect(["cylinder-block", "cylinder-head", "camshaft", "timing-drive", "piston"].every(p => moved(p as EnginePart))).toBe(true);
    expect(moved("crankshaft")).toBe(false);
    expect(explodeOffset("piston", 1, ["camshaft"])).toEqual([0, 0, 0]);
    expect(explodeOffset("cylinder-head", 1, ["spark-plug"])).toEqual([0, 0, 0]);
  });

  it("separates the piston group completely", () => {
    const rings = at("rings", "piston-rings", 1);
    const piston = at("piston", "piston", 1);
    const pin = at("pin", "piston-pin", 1);
    expect(rings.min.y).toBeGreaterThan(piston.max.y - 3.5);
    expect(pin.min.z).toBeGreaterThan(piston.max.z);
    expect(pin.min.z).toBeGreaterThan(at("rod", "connecting-rod", 1).max.z);
  });

  it("takes the rings off over the crown before the piston moves", () => {
    for (const amount of [0.56, 0.6, 0.65]) expect(explodeOffset("piston", amount)[1]).toBe(0);
    expect(explodeOffset("piston-rings", 0.65)[1]).toBeGreaterThan(0);
  });

  it("leaves no part inside another along the bore once open", () => {
    const span = (p: EnginePart) => {
      const b = partBounds(d)[p];
      const y = explodeOffset(p, 1)[1];
      return [b.min.y + y, b.max.y + y];
    };
    const stack: EnginePart[] = [
      "piston-rings", "cylinder-block", "cylinder-head", "intake-valve", "valve-springs", "intake-rocker", "camshaft",
    ];
    stack.slice(1).forEach((outer, i) => expect(span(outer)[0]!, outer).toBeGreaterThan(span(stack[i]!)[1]!));
  });

  it("moves outer parts first and farther, so none overtakes another on the way", () => {
    const stack: EnginePart[] = ["piston", "piston-rings", "cylinder-block", "cylinder-head", "intake-valve", "camshaft"];
    for (let amount = 0; amount <= 1; amount += 0.01) {
      stack.slice(1).forEach((outer, i) =>
        expect(explodeOffset(outer, amount)[1]).toBeGreaterThanOrEqual(explodeOffset(stack[i]!, amount)[1]));
    }
  });
});
