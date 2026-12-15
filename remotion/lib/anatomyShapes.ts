import * as THREE from "three";

/** Sculpted anatomical ear outline (side = -1 left ear, +1 right ear; mode = front or side profile). */
export function makeEarShape(side: -1 | 1, mode: "front" | "side" = "front"): THREE.Shape {
  const s = new THREE.Shape();
  const w = mode === "side" ? 0.062 : 0.072;
  const h = mode === "side" ? 0.088 : 0.1;
  const d = mode === "side" ? -1 : side;
  // Upper helix arch -> outer rim -> tapered earlobe -> inner attachment
  s.moveTo(0, h * 0.85);
  s.bezierCurveTo(d * w * 0.95, h * 1.05, d * w * 1.15, h * 0.25, d * w * 0.92, -h * 0.35);
  s.bezierCurveTo(d * w * 0.78, -h * 0.92, d * w * 0.15, -h * 1.02, -d * w * 0.18, -h * 0.72);
  s.quadraticCurveTo(-d * w * 0.32, 0, 0, h * 0.85);
  s.closePath();
  return s;
}

/** Subtle C-shaped inner ear concha shadow curve. */
export function makeEarConchaShape(side: -1 | 1): THREE.Shape {
  const s = new THREE.Shape();
  const d = side;
  s.moveTo(d * 0.005, 0.042);
  s.bezierCurveTo(d * 0.036, 0.034, d * 0.038, -0.025, d * 0.008, -0.04);
  s.bezierCurveTo(d * 0.022, -0.018, d * 0.02, 0.018, d * 0.005, 0.042);
  s.closePath();
  return s;
}

/** Delicate front-view sculpted nose bridge & tip contour. */
export function makeFrontNoseBridgeShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.008, 0.046);
  s.quadraticCurveTo(0.004, 0.048, 0.012, 0.04);
  s.quadraticCurveTo(0.018, -0.006, 0.024, -0.032);
  s.quadraticCurveTo(0.006, -0.046, -0.016, -0.034);
  s.quadraticCurveTo(-0.002, -0.024, 0.002, -0.005);
  s.quadraticCurveTo(0.0, 0.022, -0.008, 0.046);
  s.closePath();
  return s;
}

/**
 * Anatomically tapered eyebrow contour: fuller inner brow head tapering cleanly to a fine outer tail.
 * `side = -1` (left brow, inner head on right +w/2); `side = +1` (right brow, inner head on left -w/2).
 */
export function makeTaperedBrowShape(w: number, h: number, arch: number, side: -1 | 1): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const innerX = -side * hw;
  const outerX = side * hw;
  const midX = side * hw * 0.12;
  const headH = h * 0.58;
  const midH = h * 0.44;
  const tailH = h * 0.14;

  s.moveTo(innerX, headH);
  s.quadraticCurveTo(midX, arch + midH, outerX, tailH);
  s.quadraticCurveTo(outerX + side * 0.006, 0, outerX, -tailH);
  s.quadraticCurveTo(midX, arch - midH * 0.78, innerX, -headH);
  s.quadraticCurveTo(innerX - side * 0.012, 0, innerX, headH);
  s.closePath();
  return s;
}

/** Fine curved upper-eyelid fold crease arc. */
export function makeEyelidCreaseShape(w: number, arch = 0.024): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const t = 0.0055;
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(0, arch + t, hw, 0);
  s.quadraticCurveTo(0, arch - t, -hw, 0);
  s.closePath();
  return s;
}

/** Contoured anatomical pelvis/hip bridge connecting lower torso seamlessly to upper thighs. */
export function makePelvisBridgeShape(w: number): THREE.Shape {
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw * 0.92, 0.1);
  s.lineTo(hw * 0.92, 0.1);
  s.quadraticCurveTo(hw * 1.02, -0.02, hw * 0.88, -0.11);
  s.quadraticCurveTo(hw * 0.35, -0.15, 0, -0.09);
  s.quadraticCurveTo(-hw * 0.35, -0.15, -hw * 0.88, -0.11);
  s.quadraticCurveTo(-hw * 1.02, -0.02, -hw * 0.92, 0.1);
  s.closePath();
  return s;
}

export type FootwearSilhouetteKind = "shoes" | "sneakers" | "boots" | "barefoot" | "back";

/**
 * Sculpted anatomical vector footwear & bare-foot silhouettes (facing right; mirrored for left).
 * Centered so the sole rests near y = -0.065.
 */
export function makeFootwearShape(kind: FootwearSilhouetteKind): THREE.Shape {
  const s = new THREE.Shape();
  if (kind === "back") {
    // Clean heel counter view from behind, centered at x = 0, sole at y = -0.068
    s.moveTo(-0.095, 0.055);
    s.quadraticCurveTo(0, 0.072, 0.095, 0.055);
    s.quadraticCurveTo(0.115, -0.01, 0.105, -0.068);
    s.lineTo(-0.105, -0.068);
    s.quadraticCurveTo(-0.115, -0.01, -0.095, 0.055);
    s.closePath();
    return s;
  }
  if (kind === "boots") {
    // Tall contoured boot shaft centered around ankle x = -0.042, sole grounded at y = -0.068
    s.moveTo(-0.108, 0.145);
    s.lineTo(0.024, 0.145);
    s.quadraticCurveTo(0.036, 0.045, 0.088, 0.018);
    s.bezierCurveTo(0.148, 0.006, 0.16, -0.032, 0.146, -0.068);
    s.lineTo(-0.12, -0.068);
    s.quadraticCurveTo(-0.128, -0.015, -0.108, 0.145);
    s.closePath();
    return s;
  }
  if (kind === "sneakers") {
    // Athletic curved collar centered around ankle x = -0.042, rounded toe cap, flat foxing sole at y = -0.068
    s.moveTo(-0.105, 0.055);
    s.quadraticCurveTo(-0.042, 0.035, 0.012, 0.064);
    s.bezierCurveTo(0.065, 0.048, 0.115, 0.024, 0.152, -0.002);
    s.quadraticCurveTo(0.166, -0.03, 0.15, -0.068);
    s.lineTo(-0.116, -0.068);
    s.quadraticCurveTo(-0.126, -0.015, -0.105, 0.055);
    s.closePath();
    return s;
  }
  if (kind === "barefoot") {
    // Arched instep centered around ankle x = -0.042, rounded heel, sculpted toe contour
    s.moveTo(-0.098, 0.045);
    s.quadraticCurveTo(-0.025, 0.032, 0.045, 0.018);
    s.bezierCurveTo(0.102, 0.012, 0.145, -0.008, 0.142, -0.044);
    s.quadraticCurveTo(0.132, -0.066, 0.052, -0.062);
    s.quadraticCurveTo(-0.005, -0.05, -0.055, -0.066);
    s.quadraticCurveTo(-0.112, -0.066, -0.112, -0.015);
    s.quadraticCurveTo(-0.112, 0.024, -0.098, 0.045);
    s.closePath();
    return s;
  }
  // Dress shoes: sculpted heel counter centered around ankle x = -0.042, arched vamp, sleek toe box, sole at y = -0.068
  s.moveTo(-0.104, 0.052);
  s.quadraticCurveTo(-0.042, 0.028, 0.012, 0.06);
  s.bezierCurveTo(0.068, 0.044, 0.12, 0.018, 0.156, -0.01);
  s.quadraticCurveTo(0.166, -0.038, 0.146, -0.068);
  s.lineTo(-0.012, -0.068);
  s.lineTo(-0.032, -0.056);
  s.lineTo(-0.052, -0.068);
  s.lineTo(-0.114, -0.068);
  s.quadraticCurveTo(-0.124, -0.012, -0.104, 0.052);
  s.closePath();
  return s;
}

/** Returns build-aware limb thickness multiplier so arms & legs match torso build proportions. */
export function buildLimbScale(
  build: "slim" | "average" | "stocky" | "tall" | "short" | "child" | undefined,
  isFeminine = false,
): number {
  if (build === "stocky") return 1.15;
  if (build === "child") return 0.92;
  if (build === "slim") return 0.86;
  if (isFeminine) return 0.92;
  return 1.0;
}
