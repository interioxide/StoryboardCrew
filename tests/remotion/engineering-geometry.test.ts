import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { engineLayout, engineSolids, SOLID_PART, springGeometry } from "../../remotion/lib/engineering/geometry.js";
import { ENGINE_PARTS } from "../../remotion/lib/engineering/parts.js";
import type { EngineDims } from "../../remotion/lib/engineering/kinematics.js";

const d: EngineDims = {
  bore: 50, stroke: 55.6, rodLength: 83.4, compressionRatio: 9,
  ivoBtdc: 10, ivcAbdc: 50, evoBbdc: 40, evcAtdc: 12, sparkBtdc: 25,
  valveLift: 6, intakeValveDiameter: 24, exhaustValveDiameter: 21,
};

/** Edges not shared by an even number of triangles, after welding equal positions: 0 for a closed solid. */
function openEdges(g: THREE.BufferGeometry): number {
  const p = g.getAttribute("position");
  const ids = new Map<string, number>();
  const weld = (i: number) => {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000) + 0).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const n = g.index ? g.index.count : p.count;
  const edges = new Map<string, number>();
  for (let i = 0; i < n; i += 3) {
    const tri = [0, 1, 2].map(k => weld(g.index ? g.index.getX(i + k) : i + k));
    if (new Set(tri).size < 3) continue;
    for (let k = 0; k < 3; k++) {
      const e = [tri[k]!, tri[(k + 1) % 3]!].sort((a, b) => a - b).join("-");
      edges.set(e, (edges.get(e) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter(c => c % 2 !== 0).length;
}

const size = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  return g.boundingBox!;
};

describe("engine solids", () => {
  const solids = engineSolids(d);

  it("has one closed solid or more for every named part", () => {
    expect(new Set(Object.values(SOLID_PART))).toEqual(new Set(ENGINE_PARTS));
    for (const [name, list] of Object.entries(solids) as [string, THREE.BufferGeometry[]][]) {
      expect(list.length, name).toBeGreaterThan(0);
      list.forEach((g, i) => expect(openEdges(g), `${name} ${i}`).toBe(0));
    }
  });

  it("is sized from the sheet", () => {
    const piston = size(solids.piston[0]!);
    expect(piston.max.x - piston.min.x).toBeCloseTo(d.bore - 0.3, 1);
    const [big, small] = solids.rod;
    const centre = (g: THREE.BufferGeometry) => size(g).getCenter(new THREE.Vector3()).y;
    expect(centre(small!) - centre(big!)).toBeCloseTo(d.rodLength, 1);
    expect(size(solids.intakeValve[0]!).max.x).toBeCloseTo(d.intakeValveDiameter / 2, 1);
    expect(engineLayout(d).deckY).toBeCloseTo(d.rodLength + d.stroke / 2 + 18 + d.stroke / 8, 6);
    expect(size(engineSolids({ ...d, stroke: 60 }).block[0]!).max.y).toBeGreaterThan(size(solids.block[0]!).max.y);
  });

  it("builds once per set of dimensions", () => {
    expect(engineSolids({ ...d })).toBe(solids);
  });

  it("records each spring vertex's height share", () => {
    const g = springGeometry(6.5, 1, 20);
    expect(g.getAttribute("t").count).toBe(g.getAttribute("position").count);
    expect(size(g).max.y).toBeCloseTo(21, 0);
  });
});
