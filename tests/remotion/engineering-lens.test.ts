import { describe, expect, it } from "vitest";
import { frameBox } from "../../remotion/lib/engineering/lens.js";

const flat = { min: [-1, 0, 0] as [number, number, number], max: [1, 1, 0] as [number, number, number] };
const share = (fovDeg: number, aspect: number) => {
  const { distance } = frameBox(flat, { fovDeg, aspect, azimuth: 0, elevation: 0, fill: [0.9, 0.5], centreY: 0.5 });
  const half = Math.tan((fovDeg * Math.PI) / 360) * distance;
  return [2 / (2 * half * aspect), 1 / (2 * half)] as const;
};

describe("engineering lens", () => {
  it.each([9 / 16, 16 / 9])("frames the same with a narrow and a normal lens at aspect %f", aspect => {
    const normal = share(40, aspect);
    const narrow = share(15, aspect);
    expect(narrow[0]).toBeCloseTo(normal[0], 9);
    expect(narrow[1]).toBeCloseTo(normal[1], 9);
    expect(Math.max(narrow[0] / 0.9, narrow[1] / 0.5)).toBeCloseTo(1, 9);
  });
});
