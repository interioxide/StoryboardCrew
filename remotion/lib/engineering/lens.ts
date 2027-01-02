/** Framing for the engineering stage: a narrow lens moved back, so a machine keeps its size and its edges stay parallel. */
export type Vec3 = [number, number, number];

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

/**
 * Camera position looking at the middle of `box` from `azimuth`/`elevation` (degrees), just far enough that the box
 * fills at most `fill` of the frame. `centreY` puts that middle at this share of the frame height from the top.
 */
export function frameBox(
  box: { min: Vec3; max: Vec3 },
  opts: { fovDeg: number; aspect: number; azimuth: number; elevation: number; fill: [number, number]; centreY: number },
): { pos: Vec3; lookAt: Vec3; distance: number } {
  const centre: Vec3 = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
  const az = (opts.azimuth * Math.PI) / 180;
  const el = (opts.elevation * Math.PI) / 180;
  const back: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  const tanV = Math.tan((opts.fovDeg * Math.PI) / 360);
  const tanH = tanV * opts.aspect;

  let distance = 0;
  for (const x of [box.min[0], box.max[0]]) {
    for (const y of [box.min[1], box.max[1]]) {
      for (const z of [box.min[2], box.max[2]]) {
        const rel = sub([x, y, z], centre);
        const toward = dot(rel, back);
        distance = Math.max(
          distance,
          Math.abs(dot(rel, right)) / (tanH * opts.fill[0]) + toward,
          Math.abs(dot(rel, up)) / (tanV * opts.fill[1]) + toward,
        );
      }
    }
  }
  const drop = (0.5 - opts.centreY) * 2 * distance * tanV;
  const lookAt: Vec3 = [centre[0] - up[0] * drop, centre[1] - up[1] * drop, centre[2] - up[2] * drop];
  return { pos: [lookAt[0] + back[0] * distance, lookAt[1] + back[1] * distance, lookAt[2] + back[2] * distance], lookAt, distance };
}
