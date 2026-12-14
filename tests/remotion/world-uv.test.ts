import { describe, expect, test } from "vitest";
import { getBeveledBoxGeometry } from "../../remotion/lib/bevelGeo.js";

function uvSpan(geo: ReturnType<typeof getBeveledBoxGeometry>): { uSpan: number; vSpan: number } {
  const uv = geo.attributes.uv!;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return { uSpan: maxU - minU, vSpan: maxV - minV };
}

describe("world-space UV scaling (scaleBoxUvs / getBeveledBoxGeometry)", () => {
  test("elongated 4m x 0.2m beam and 0.5m x 0.5m crate maintain identical UV units per meter", () => {
    const beam = getBeveledBoxGeometry(4.0, 0.2, 0.2, 0.02, true);
    const crate = getBeveledBoxGeometry(0.5, 0.5, 0.5, 0.02, true);

    const beamSpan = uvSpan(beam);
    const crateSpan = uvSpan(crate);

    // 4m wide beam spans ~4.0 UV units along U; 0.5m crate spans ~0.5 UV units along U
    expect(beamSpan.uSpan).toBeCloseTo(4.0, 1);
    expect(crateSpan.uSpan).toBeCloseTo(0.5, 1);
    expect(beamSpan.uSpan / 4.0).toBeCloseTo(crateSpan.uSpan / 0.5, 1);
  });

  test("worldUv=false preserves standard 0..1 UVs for custom decals/signage", () => {
    const signBox = getBeveledBoxGeometry(3.0, 1.0, 0.1, 0.02, false);
    const span = uvSpan(signBox);
    expect(span.uSpan).toBeLessThanOrEqual(1.01);
    expect(span.vSpan).toBeLessThanOrEqual(1.01);
  });
});
