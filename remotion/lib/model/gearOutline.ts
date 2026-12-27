/** Involute tooth outlines. Pure; millimetres and radians, counter-clockwise, tooth 0 centred on angle 0. */
export type Outline = [number, number][];

const FLANK_STEPS = 5;
/** Gap left between meshing flanks, as a share of the tooth size. */
export const BACKLASH = 0.04;

const inv = (a: number) => Math.tan(a) - a;

export function toothOutline(
  teeth: number, module: number, pressureAngle: number,
  opts: { thickness: number; tip: number; root: number },
): Outline {
  const pitch = (teeth * module) / 2;
  const base = pitch * Math.cos(pressureAngle);
  // Half the angle a tooth covers at radius r; inside the base circle the flank runs straight to the middle.
  const half = (r: number) =>
    opts.thickness / (2 * pitch) + inv(pressureAngle) - inv(Math.acos(Math.min(1, base / Math.max(r, base))));
  const start = Math.max(opts.root, base);
  const flank = Array.from({ length: FLANK_STEPS + 1 }, (_, i) => start + ((opts.tip - start) * i) / FLANK_STEPS);
  const radii = start > opts.root ? [opts.root, ...flank] : flank;
  const out: Outline = [];
  const at = (r: number, a: number) => out.push([r * Math.cos(a), r * Math.sin(a)]);
  const step = (2 * Math.PI) / teeth;
  for (let t = 0; t < teeth; t++) {
    const centre = t * step;
    for (const r of radii) at(r, centre - half(r));
    for (const r of [...radii].reverse()) at(r, centre + half(r));
    at(opts.root, centre + step / 2);
  }
  return out;
}

export const circle = (radius: number, sides = 64): Outline =>
  Array.from({ length: sides }, (_, i) => [radius * Math.cos((i * 2 * Math.PI) / sides), radius * Math.sin((i * 2 * Math.PI) / sides)]);
