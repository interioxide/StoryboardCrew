import * as THREE from "three";
import { ShapeBuilder, fbm3, folds, meshFromDistance, sculptSphere, sdBone, sdEllipsoid, smin, smooth, type V3 } from "../lib/scienceShapes";
import { cached } from "./scienceMaterials";

/* All organs are seen from the front, so the body's right side is on the viewer's left. */

/** Tilt of the heart: the tip points down toward the viewer's right (the body's left). */
export const HEART_TILT = 0.5;

const heartSurface = (d: V3, lift = 0): V3 => {
  const y = d[1];
  const w = 0.5 * (1 - 0.3 * smooth(0.1, -1, y)) * (1 - 0.12 * smooth(0.5, 1, y)) + lift;
  // The groove between the two pumping chambers runs down the front.
  const groove = d[2] > 0 ? 0.022 * Math.exp(-(((d[0] - 0.12 - y * 0.12) / 0.09) ** 2)) * (1 - y * y) : 0;
  return [d[0] * w * 1.06, y * (0.62 + lift) - 0.12, d[2] * (w * 0.88 - groove)];
};

/** The two pumping chambers (ventricles). */
export const ventriclesGeometry = () => cached("ventricles", () => sculptSphere(d => {
  const n = fbm3(d[0] * 6, d[1] * 4, d[2] * 6, 4);
  // Yellowish fat collects near the top and along the groove, as on a real heart.
  const fat = Math.max(smooth(0.35, 0.8, d[1] + (n - 0.5) * 0.7), d[2] > 0 ? Math.exp(-(((d[0] - 0.12 - d[1] * 0.12) / 0.1) ** 2)) * 0.7 * smooth(-0.9, 0, d[1]) : 0);
  const c = new THREE.Color("#A32A26").lerp(new THREE.Color("#D9A86A"), fat * smooth(0.35, 0.6, n) * 0.75);
  return { p: heartSurface(d), color: `#${c.getHexString()}`, shade: 0.75 + n * 0.45 };
}, [96, 72]));

const lump = (key: string, r: V3, seed: number) => cached(key, () => sculptSphere(d => {
  const n = fbm3(d[0] * 3 + seed, d[1] * 3, d[2] * 3, 4);
  const k = 0.88 + n * 0.24;
  return { p: [d[0] * r[0] * k, d[1] * r[1] * k, d[2] * r[2] * k], shade: 0.78 + n * 0.4 };
}, [48, 32]));
export const rightAtriumGeometry = () => lump("ra", [0.25, 0.32, 0.27], 2);
export const leftAtriumGeometry = () => lump("la", [0.25, 0.2, 0.22], 8);

/** Arteries feeding the heart muscle (red) and a returning vein (blue), hugging the surface. */
export const coronaryGeometry = () => cached("coronary", () => {
  const b = new ShapeBuilder();
  const run = (pts: Array<[number, number]>, r: number, color: string) => b.tube(pts.map(([lon, lat]) =>
    heartSurface([Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)], 0.008)), u => r * (1 - 0.65 * u), color, 8, 40);
  const red = "#C5302A", blue = "#5C5F96";
  run([[0.3, 0.75], [0.2, 0.4], [0.16, 0], [0.08, -0.45], [0, -0.95]], 0.03, red);
  run([[0.2, 0.3], [0.5, 0.1], [0.75, -0.25], [0.85, -0.6]], 0.02, red);
  run([[0.16, -0.05], [0.45, -0.3], [0.55, -0.7]], 0.017, red);
  run([[0.17, 0.1], [-0.2, -0.1], [-0.5, -0.4]], 0.015, red);
  run([[-0.3, 0.7], [-0.75, 0.45], [-1.05, 0.1], [-1.1, -0.35], [-0.8, -0.7]], 0.028, red);
  run([[0.4, 0.65], [0.28, 0.35], [0.24, 0], [0.16, -0.5]], 0.019, blue);
  return b.build();
});

/** Great vessels: aorta with its three branches, the pulmonary trunk and arteries, the two venae cavae and the lung veins. */
export const greatVesselsGeometry = () => cached("great-vessels", () => {
  const b = new ShapeBuilder(), red = "#BE2F2A", blue = "#4A5C9E";
  b.tube([[-0.04, 0.3, 0.04], [-0.12, 0.62, 0.08], [-0.06, 0.92, 0.02], [0.14, 1.0, -0.1], [0.28, 0.82, -0.22], [0.27, 0.4, -0.3], [0.25, -0.1, -0.34]], u => 0.125 - u * 0.035, red, 20, 60);
  for (const [x, z, dx] of [[-0.06, 0.03, -0.12], [0.06, -0.04, -0.01], [0.17, -0.11, 0.08]] as const)
    b.tube([[x, 0.94, z], [x + dx * 0.5, 1.12, z], [x + dx, 1.3, z]], 0.043, red, 12, 12);
  b.tube([[0.14, 0.22, 0.27], [0.12, 0.46, 0.25], [0.12, 0.62, 0.1], [0.13, 0.68, -0.08]], u => 0.125 - u * 0.02, blue, 20, 30);
  b.tube([[0.12, 0.66, -0.06], [0.32, 0.7, -0.1], [0.58, 0.64, -0.12]], u => 0.085 - u * 0.02, blue, 16, 20);
  b.tube([[0.12, 0.66, -0.08], [-0.2, 0.64, -0.16], [-0.58, 0.58, -0.14]], u => 0.085 - u * 0.02, blue, 16, 24);
  b.tube([[-0.34, 1.12, -0.04], [-0.34, 0.8, -0.04], [-0.32, 0.4, -0.02]], 0.095, blue, 18, 20);
  b.tube([[-0.3, -0.75, -0.14], [-0.3, -0.4, -0.12], [-0.3, 0, -0.06]], 0.095, blue, 18, 20);
  for (const [x, y] of [[-0.6, 0.38], [-0.58, 0.22], [0.6, 0.42], [0.6, 0.26]] as const)
    b.tube([[x, y, -0.2], [x * 0.6, y, -0.2], [x * 0.3, 0.3, -0.18]], 0.045, red, 12, 14);
  return b.build();
});

/**
 * One lung. `side` -1 is the right lung (viewer's left, three lobes); 1 is the left lung (two lobes and a
 * notch for the heart). Origin is where the airway enters.
 */
export const lungGeometry = (side: 1 | -1) => cached(`lung:${side}`, () => sculptSphere(d => {
  const out = d[0] * side, y = d[1];
  // Narrow rounded tip, wide base cut off by the diaphragm.
  const round = Math.max(0.05, Math.hypot(d[0], d[2])) ** -0.3;
  const width = 0.35 * round * (1 - 0.4 * smooth(-0.4, 1, y));
  const Y = y > 0 ? y * 0.68 : -0.74 * (1 - (1 + y) ** 1.4);
  let x = d[0] * width * (out < 0 ? 0.62 : 1.06), z = d[2] * 0.36 * round * (1 - 0.3 * smooth(-0.2, 1, y));
  let bottom = 0;
  if (y < -0.5) bottom = 0.12 * smooth(-0.5, -1, y) * (0.6 - out * 0.8);
  if (side === 1) x += side * 0.1 * Math.exp(-(((Y + 0.3) / 0.24) ** 2)) * smooth(0.3, -0.7, out) * smooth(-0.5, 0.3, d[2]);
  // Creases between lobes.
  const oblique = Y + 0.12 + z * -0.95 + out * 0.12, level = Y - 0.12;
  let cut = Math.exp(-((oblique / 0.022) ** 2));
  if (side === -1 && oblique > 0) cut = Math.max(cut, Math.exp(-((level / 0.02) ** 2)) * smooth(-0.3, 0.1, d[2]));
  const n = fbm3(d[0] * 5 + side * 3, d[1] * 5, d[2] * 5, 4), cell = fbm3(d[0] * 17, d[1] * 17, d[2] * 17, 2);
  const k = 1 - cut * 0.09 + (n - 0.5) * 0.04;
  x = x * k + side * 0.35; z *= k;
  return { p: [x, Y * k + bottom - 0.06, z], shade: (0.78 + n * 0.3 + (cell - 0.5) * 0.28) * (1 - cut * 0.5) };
}, [150, 110]));

/** Windpipe splitting into the two main airways, which branch again as they enter the lungs. */
export const airwayGeometry = () => cached("airway", () => {
  const b = new ShapeBuilder(), c = "#E6CDBE";
  b.tube([[0, 1.02, 0.02], [0, 0.7, 0.02], [0, 0.36, 0]], 0.082, c, 20, 20);
  b.tube([[0, 0.4, 0], [-0.1, 0.26, 0], [-0.27, 0.1, 0]], u => 0.075 - u * 0.02, c, 16, 16);
  b.tube([[0, 0.4, 0], [0.13, 0.26, 0], [0.32, 0.13, 0]], u => 0.068 - u * 0.018, c, 16, 16);
  for (let i = 0; i < 10; i++) {
    const y = 0.45 + i * 0.056;
    // Cartilage rings are C-shaped: open at the back.
    b.tube(Array.from({ length: 11 }, (_, k) => { const a = -0.75 + (k / 10) * (Math.PI + 1.5); return [Math.cos(a) * 0.083, y, 0.02 + Math.sin(a) * 0.083] as V3; }), 0.015, "#F3E4DA", 8, 30);
  }
  return b.build();
});

/** Brain from above and around: two folded halves with a deep split, side lobes, and shadowed creases. */
export const cerebrumGeometry = () => cached("cerebrum", () => sculptSphere(d => {
  const [x, y, z] = d;
  const wx = fbm3(x * 2 + 3, y * 2, z * 2, 2) - 0.5, wz = fbm3(x * 2, y * 2 + 7, z * 2, 2) - 0.5;
  const crease = Math.exp(-((folds(x + wx * 0.3, y, z + wz * 0.3, 13) / 0.2) ** 2));
  const split = Math.exp(-((x / 0.055) ** 2)) * smooth(-0.45, 0.05, y + Math.abs(z) * 0.25);
  const side = Math.abs(x);
  // Sylvian fissure: the groove above the side (temporal) lobe.
  const sylvian = Math.exp(-(((y + 0.16 - z * 0.22) / 0.05) ** 2)) * smooth(0.45, 0.75, side) * smooth(-0.35, 0.05, z);
  const under = smooth(-0.35, -0.95, y);
  const k = 1 - crease * 0.07 - split * 0.24 - sylvian * 0.13;
  const X = x * 0.56 * k * (1 + 0.04 * smooth(0.2, -0.4, y)), Y = y * (y < 0 ? 0.42 - under * 0.08 : 0.5) * k, Z = z * 0.7 * k * (z > 0 ? 1 - side * 0.06 : 1);
  return { p: [X, Y + 0.14, Z], shade: 1 - Math.max(crease * 0.5, split * 0.7, sylvian * 0.6) };
}, [240, 160]));

/** Little brain at the back, with its fine sideways leaves. */
export const cerebellumGeometry = () => cached("cerebellum", () => sculptSphere(d => {
  const leaf = 0.5 + 0.5 * Math.cos((d[1] + Math.abs(d[0]) * 0.12) * 46);
  const mid = Math.exp(-((d[0] / 0.12) ** 2)) * 0.12;
  const k = 1 - (1 - leaf) * 0.035 - mid;
  return { p: [d[0] * 0.38 * k, d[1] * 0.2 * k, d[2] * 0.25 * k], shade: 0.62 + leaf * 0.38 };
}, [64, 140]));
export const brainstemGeometry = () => cached("brainstem", () => new ShapeBuilder().tube(
  [[0, 0.02, -0.1], [0, -0.22, -0.13], [0, -0.42, -0.2], [0, -0.72, -0.24]], u => 0.075 + 0.055 * Math.exp(-(((u - 0.34) / 0.16) ** 2)) - 0.02 * u, "#FFFFFF", 20, 40).build());

/** Gullet, J-shaped stomach and the first bend of the small intestine, as one open tube. */
export const stomachGeometry = () => cached("stomach", () => new ShapeBuilder().tube(
  [[0.03, 1.12, -0.04], [0.04, 0.86, -0.03], [0.12, 0.72, 0], [0.34, 0.7, 0.04], [0.42, 0.48, 0.1], [0.26, 0.26, 0.14], [0.03, 0.2, 0.12], [-0.16, 0.24, 0.06], [-0.24, 0.1, 0.02], [-0.16, -0.06, 0]],
  u => 0.052 + 0.15 * smooth(0.27, 0.43, u) * (1 - smooth(0.52, 0.76, u)) + 0.012 * Math.sin(u * 60) * smooth(0.4, 0.5, u) * (1 - smooth(0.7, 0.8, u)), "#FFFFFF", 28, 120).build());
/** Small intestine: one long folded tube filling the middle, ending at the start of the colon. */
export const smallBowelGeometry = () => cached("small-bowel", () => {
  const pts: V3[] = [[-0.16, -0.06, 0]];
  // Three layers of tall hairpin loops, running left and right in turn.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const s = r % 2 ? -1 : 1, up = i % 4 === 1 || i % 4 === 2;
    pts.push([s * (i / 11 - 0.5) * 0.52, -0.2 - r * 0.17 + (up ? 0.062 : -0.062), 0.05 + Math.sin(i * 1.3 + r * 2) * 0.05]);
  }
  pts.push([-0.3, -0.64, 0.06], [-0.41, -0.55, 0.03]);
  return new ShapeBuilder().tube(pts, 0.046, "#FFFFFF", 14, 340).build();
});
/** Large intestine: up the body's right, across, down the left, then the S-bend to the exit. Pouched all along. */
export const colonGeometry = () => cached("colon", () => new ShapeBuilder().tube(
  [[-0.42, -0.68, 0.02], [-0.43, -0.4, 0.03], [-0.44, -0.08, 0.02], [-0.36, 0.05, 0.06], [-0.12, 0, 0.13], [0.14, 0, 0.13], [0.38, 0.1, 0.04], [0.46, 0, 0.0], [0.46, -0.36, 0.01], [0.42, -0.62, 0.03], [0.24, -0.74, 0.07], [0.1, -0.68, 0.03], [0.02, -0.8, -0.02], [0, -1.0, -0.04]],
  u => (0.088 - 0.022 * u) * (0.84 + 0.2 * Math.abs(Math.sin(u * Math.PI * 25)) ** 0.6), "#FFFFFF", 22, 300).build());
/** Liver: a big wedge, thick on the body's right and tapering across to the left. */
export const liverGeometry = () => cached("liver", () => sculptSphere(d => {
  const thin = smooth(0.9, -0.5, d[0]);
  const n = fbm3(d[0] * 3, d[1] * 3, d[2] * 3 + 4, 3);
  const line = Math.exp(-(((d[0] - 0.25) / 0.03) ** 2)) * smooth(0, 0.5, d[2]);
  const y = d[1] * (0.13 + 0.17 * thin) * (d[1] < 0 ? 1.15 : 1) - (1 - thin) * -0.06 - (d[1] < 0 ? 0.08 * thin : 0);
  return { p: [d[0] * 0.43 - 0.19, y + 0.5, d[2] * (0.13 + 0.12 * thin) * (1 - line * 0.05) + 0.02], shade: (0.82 + n * 0.3) * (1 - line * 0.35) };
}, [80, 52]));
export const pancreasGeometry = () => cached("pancreas", () => new ShapeBuilder().tube(
  [[-0.16, 0.08, 0], [0, 0.1, -0.02], [0.2, 0.18, -0.04], [0.4, 0.28, -0.06]], u => 0.062 - u * 0.03 + 0.006 * Math.sin(u * 70), "#FFFFFF", 14, 60).build());

/** Whole body as one seamless skin, standing with palms forward. */
export const bodyGeometry = () => cached("body", () => {
  const sdf = ([px, y, z]: V3) => {
    const p: V3 = [Math.abs(px), y, z];
    // Torso: ribcage, waist, hips.
    let d = sdEllipsoid(p, [0, 2.26, -0.01], [0.3, 0.42, 0.185]);
    d = smin(d, sdBone(p, [0.1, 2.56, -0.03], [0.36, 2.49, -0.02], 0.09, 0.085), 0.12);
    d = smin(d, sdEllipsoid(p, [0, 1.92, 0], [0.235, 0.34, 0.15]), 0.14);
    d = smin(d, sdEllipsoid(p, [0.05, 1.68, -0.01], [0.24, 0.2, 0.17]), 0.12);
    // Neck, skull, jaw, nose, ears.
    d = smin(d, sdBone(p, [0, 2.6, -0.03], [0, 2.84, 0], 0.095, 0.085), 0.09);
    let h = sdEllipsoid(p, [0, 3.12, -0.02], [0.178, 0.225, 0.215]);
    h = smin(h, sdEllipsoid(p, [0, 2.95, 0.06], [0.115, 0.115, 0.12]), 0.08);
    h = smin(h, sdBone(p, [0, 3.09, 0.18], [0, 3.03, 0.215], 0.016, 0.026), 0.03);
    h = smin(h, sdEllipsoid(p, [0.182, 3.05, -0.02], [0.018, 0.05, 0.032]), 0.015);
    d = smin(d, h, 0.05);
    // Arms, with hands, fingers and thumb.
    let a = sdBone(p, [0.4, 2.47, -0.02], [0.52, 2.0, -0.02], 0.088, 0.06);
    a = smin(a, sdBone(p, [0.52, 2.0, -0.02], [0.63, 1.6, 0.05], 0.064, 0.038), 0.04);
    a = smin(a, sdEllipsoid(p, [0.655, 1.5, 0.06], [0.055, 0.085, 0.032]), 0.03);
    for (let i = 0; i < 4; i++) a = smin(a, sdBone(p, [0.615 + i * 0.028, 1.45, 0.065], [0.622 + i * 0.034, 1.33 + Math.abs(i - 1.4) * 0.018, 0.075], 0.0165, 0.013), 0.008);
    a = smin(a, sdBone(p, [0.69, 1.53, 0.07], [0.745, 1.43, 0.09], 0.019, 0.014), 0.02);
    d = smin(d, a, 0.06);
    // Legs and feet.
    let l = sdBone(p, [0.14, 1.6, 0], [0.155, 0.95, 0.01], 0.145, 0.078);
    l = smin(l, sdBone(p, [0.155, 0.95, 0.01], [0.16, 0.16, -0.02], 0.078, 0.045), 0.05);
    l = smin(l, sdEllipsoid(p, [0.16, 0.7, -0.04], [0.075, 0.2, 0.08]), 0.05);
    l = smin(l, sdBone(p, [0.16, 0.06, -0.05], [0.19, 0.04, 0.17], 0.05, 0.036), 0.05);
    return smin(d, l, 0.05);
  };
  return meshFromDistance(sdf, [-0.82, -0.04, -0.3], [0.82, 3.42, 0.32], 0.0195);
});

/** Faint skeleton cue: the spine and ribs. */
export const spineGeometry = () => cached("spine", () => {
  const b = new ShapeBuilder();
  for (let i = 0; i < 24; i++) {
    const y = 1.62 + i * 0.053, z = -0.09 + Math.sin(i * 0.3) * 0.025;
    b.tube([[-0.022, y, z], [0.022, y, z]], 0.022, "#FFFFFF", 8, 3);
  }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const y = 2.52 - i * 0.062, w = 0.15 + 0.1 * Math.sin(((i + 1.5) / 10) * Math.PI);
    b.tube([[s * 0.02, y, -0.1], [s * w, y - 0.02, -0.08], [s * w * 1.05, y - 0.07, 0.04], [s * 0.05, y - 0.09, 0.14]], 0.0085, "#FFFFFF", 6, 24);
  }
  return b.build();
});
