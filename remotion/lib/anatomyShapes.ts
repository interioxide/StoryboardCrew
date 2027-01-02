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

export type EyeShapeKind = "round" | "almond" | "hooded" | "wide";
export type NoseShapeKind = "straight" | "button" | "aquiline" | "broad";

/**
 * Sculpted per-eyeShape sclera contour (`side = -1` left eye, `+1` right eye).
 * Gives `almond` a tapered outer canthus, `hooded` a flatter upper lid line, `wide` a fuller upper arch,
 * and `round` a clean organic oval instead of a rigid rounded rectangle.
 */
export function makeEyeScleraShape(w: number, h: number, eyeShape: EyeShapeKind = "round", side: -1 | 1 = 1): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  if (eyeShape === "almond") {
    const innerX = -side * hw;
    const outerX = side * hw;
    s.moveTo(innerX, -hh * 0.14);
    s.bezierCurveTo(innerX * 0.4, hh * 1.05, outerX * 0.45, hh * 1.12, outerX, hh * 0.16);
    s.bezierCurveTo(outerX * 0.55, -hh * 0.96, innerX * 0.45, -hh * 0.98, innerX, -hh * 0.14);
    s.closePath();
    return s;
  }
  if (eyeShape === "hooded") {
    s.moveTo(-hw, 0);
    s.bezierCurveTo(-hw * 0.65, hh * 0.78, hw * 0.65, hh * 0.78, hw, 0);
    s.bezierCurveTo(hw * 0.72, -hh * 1.08, -hw * 0.72, -hh * 1.08, -hw, 0);
    s.closePath();
    return s;
  }
  const topLift = eyeShape === "wide" ? 1.14 : 1.04;
  s.moveTo(-hw, 0);
  s.bezierCurveTo(-hw * 0.72, hh * topLift, hw * 0.72, hh * topLift, hw, 0);
  s.bezierCurveTo(hw * 0.72, -hh * 1.02, -hw * 0.72, -hh * 1.02, -hw, 0);
  s.closePath();
  return s;
}

/** Tapered curved upper-lash ink arc following the eye's upper rim. */
export function makeUpperLashArcShape(w: number, archH: number, thickness = 0.015): THREE.Shape {
  const hw = w * 0.52;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(0, archH + thickness, hw, 0);
  s.quadraticCurveTo(0, archH - thickness * 0.35, -hw, 0);
  s.closePath();
  return s;
}

/** Graceful downward-curved tapered blink stroke (replaces flat straight bar when eyes are closed). */
export function makeBlinkArcShape(w: number, dip = 0.024, thickness = 0.016): THREE.Shape {
  const hw = w * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0.004);
  s.quadraticCurveTo(0, -dip + thickness * 0.5, hw, 0.004);
  s.quadraticCurveTo(0, -dip - thickness * 0.7, -hw, 0.004);
  s.closePath();
  return s;
}

/**
 * Sculpted front-view nose shadow wedge + delicate tip arc, parameterized by `noseShape`.
 * Replaces the old straight tilted stick + flat bar with clean modern vector anatomy.
 */
export function makeFrontNoseShapes(noseShape: NoseShapeKind = "straight"): { bridge: THREE.Shape; tipArc: THREE.Shape; nostrilSpan: number } {
  const wScale = noseShape === "broad" ? 1.32 : noseShape === "button" ? 0.85 : noseShape === "aquiline" ? 0.92 : 1.0;
  const hScale = noseShape === "button" ? 0.72 : noseShape === "aquiline" ? 1.14 : 1.0;

  const bridge = new THREE.Shape();
  bridge.moveTo(-0.004 * wScale, 0.048 * hScale);
  bridge.quadraticCurveTo(0.012 * wScale, 0.044 * hScale, 0.016 * wScale, 0.012 * hScale);
  bridge.quadraticCurveTo(0.022 * wScale, -0.018 * hScale, 0.028 * wScale, -0.034 * hScale);
  bridge.quadraticCurveTo(0.004 * wScale, -0.048 * hScale, -0.016 * wScale, -0.036 * hScale);
  bridge.quadraticCurveTo(0.002 * wScale, -0.022 * hScale, 0.004 * wScale, 0.006 * hScale);
  bridge.quadraticCurveTo(0.002 * wScale, 0.032 * hScale, -0.004 * wScale, 0.048 * hScale);
  bridge.closePath();

  const tipArc = new THREE.Shape();
  const tw = 0.028 * wScale;
  const ty = -0.032 * hScale;
  tipArc.moveTo(-tw, ty + 0.008);
  tipArc.quadraticCurveTo(0, ty - 0.014, tw, ty + 0.008);
  tipArc.quadraticCurveTo(0, ty - 0.004, -tw, ty + 0.008);
  tipArc.closePath();

  return { bridge, tipArc, nostrilSpan: 0.022 * wScale };
}

/** Soft contoured cheek/temple core shadow crescent clipped cleanly inside the head silhouette. */
export function makeFaceCoreShadowShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.24, 0.76);
  s.bezierCurveTo(0.36, 0.64, 0.4, 0.44, 0.36, 0.22);
  s.bezierCurveTo(0.31, 0.08, 0.19, 0.0, 0.06, -0.012);
  s.bezierCurveTo(0.18, 0.06, 0.27, 0.18, 0.29, 0.36);
  s.bezierCurveTo(0.31, 0.52, 0.28, 0.66, 0.24, 0.76);
  s.closePath();
  return s;
}

/**
 * Organic contoured open-mouth cavity, fitted upper teeth, and curved tongue shapes
 * for speaking/shouting visemes (replaces boxy rounded-rectangle open mouths).
 */
export function makeOpenMouthContours(
  w: number,
  h: number,
  isRound = false,
): { cavity: THREE.Shape; rim: THREE.Shape; upperTeeth: THREE.Shape; tongue: THREE.Shape } {
  const buildCavity = (cw: number, ch: number): THREE.Shape => {
    const hw = cw * 0.5;
    const hh = ch * 0.5;
    const s = new THREE.Shape();
    if (isRound) {
      // Soft vertical-oval O/U shape
      s.moveTo(-hw, 0);
      s.bezierCurveTo(-hw, hh * 1.12, hw, hh * 1.12, hw, 0);
      s.bezierCurveTo(hw, -hh * 1.14, -hw, -hh * 1.14, -hw, 0);
      s.closePath();
      return s;
    }
    // Natural upper lip arch (gentle cupid dip) + deeper rounded jaw-drop lower curve
    s.moveTo(-hw, hh * 0.26);
    s.bezierCurveTo(-hw * 0.55, hh * 1.05, hw * 0.55, hh * 1.05, hw, hh * 0.26);
    s.bezierCurveTo(hw * 0.92, -hh * 0.88, hw * 0.42, -hh * 1.14, 0, -hh * 1.14);
    s.bezierCurveTo(-hw * 0.42, -hh * 1.14, -hw * 0.92, -hh * 0.88, -hw, hh * 0.26);
    s.closePath();
    return s;
  };

  const cavity = buildCavity(w, h);
  const rim = buildCavity(w + 0.022, h + 0.02);

  // Fitted upper teeth band hugging the upper mouth arch
  const tw = w * 0.41;
  const hh = h * 0.5;
  const toothBottom = Math.max(-hh * 0.1, hh * 0.78 - Math.min(0.036, h * 0.34));
  const upperTeeth = new THREE.Shape();
  upperTeeth.moveTo(-tw, hh * 0.48);
  upperTeeth.quadraticCurveTo(0, hh * 0.94, tw, hh * 0.48);
  upperTeeth.lineTo(tw * 0.9, toothBottom);
  upperTeeth.quadraticCurveTo(0, toothBottom - 0.008, -tw * 0.9, toothBottom);
  upperTeeth.closePath();

  // Curved lower tongue cushion hugging the bottom cavity floor
  const tgw = w * 0.32;
  const tongueTop = -hh * 0.26;
  const tongue = new THREE.Shape();
  tongue.moveTo(-tgw, -hh * 0.72);
  tongue.quadraticCurveTo(0, tongueTop, tgw, -hh * 0.72);
  tongue.quadraticCurveTo(0, -hh * 1.06, -tgw, -hh * 0.72);
  tongue.closePath();

  return { cavity, rim, upperTeeth, tongue };
}

/** Subtle curved lower-lip shadow crescent placed cleanly below closed/smiling mouths. */
export function makeLowerLipShadowShape(w: number): THREE.Shape {
  const hw = w * 0.28;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.quadraticCurveTo(0, -0.016, hw, 0);
  s.quadraticCurveTo(0, -0.006, -hw, 0);
  s.closePath();
  return s;
}

/** Delicate front-view sculpted nose bridge & tip contour. */
export function makeFrontNoseBridgeShape(): THREE.Shape {
  return makeFrontNoseShapes("straight").bridge;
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

export type FootwearSilhouetteKind = "shoes" | "sneakers" | "boots" | "barefoot" | "barefoot-front" | "barefoot-back" | "back";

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
    // Boot FOOT only (heel counter, instep, toe) centered around ankle x = -0.042, sole grounded at y = -0.068.
    // The tall shaft is a separate shin-aligned piece (`makeBootShaftShape`) so the ankle can articulate.
    s.moveTo(-0.112, 0.064);
    s.quadraticCurveTo(-0.042, 0.078, 0.022, 0.056);
    s.quadraticCurveTo(0.05, 0.032, 0.088, 0.018);
    s.bezierCurveTo(0.148, 0.006, 0.16, -0.032, 0.146, -0.068);
    s.lineTo(-0.12, -0.068);
    s.quadraticCurveTo(-0.128, -0.015, -0.112, 0.064);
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
  if (kind === "barefoot-back") {
    // Dedicated bare heel & tapered Achilles tendon silhouette from behind, sole at y = -0.068
    s.moveTo(-0.072, 0.056);
    s.quadraticCurveTo(0, 0.064, 0.072, 0.056);
    s.bezierCurveTo(0.082, 0.015, 0.102, -0.025, 0.092, -0.062);
    s.quadraticCurveTo(0, -0.072, -0.092, -0.062);
    s.bezierCurveTo(-0.102, -0.025, -0.082, 0.015, -0.072, 0.056);
    s.closePath();
    return s;
  }
  if (kind === "barefoot-front") {
    // Foreshortened front-facing bare foot (inner big toe on -X, tapering out to pinky on +X; mirrored per legSide).
    // Ankle centered at x = -0.042 so Footwear2D's ankle pivot offset keeps it aligned cleanly under the shin.
    s.moveTo(-0.095, 0.052);
    s.quadraticCurveTo(-0.042, 0.058, 0.012, 0.05);
    // Outer forefoot slope to pinky toe (+X)
    s.bezierCurveTo(0.052, 0.02, 0.096, -0.008, 0.108, -0.036);
    // Five-toe stepped forefoot contour (pinky -> ring -> middle -> index -> prominent medial big toe)
    s.quadraticCurveTo(0.112, -0.062, 0.072, -0.066);
    s.quadraticCurveTo(0.03, -0.07, -0.018, -0.07);
    s.quadraticCurveTo(-0.076, -0.072, -0.108, -0.048);
    // Medial arch & inner ankle malleolus curve
    s.bezierCurveTo(-0.118, -0.022, -0.108, 0.022, -0.095, 0.052);
    s.closePath();
    return s;
  }
  if (kind === "barefoot") {
    // Side/3-4 bare foot: tapered Achilles & malleolus, arched instep, distinct big-toe rise + subtle arch hollow
    s.moveTo(-0.094, 0.052);
    s.quadraticCurveTo(-0.028, 0.042, 0.042, 0.022);
    // Instep to raised big-toe crest
    s.bezierCurveTo(0.088, 0.016, 0.128, 0.01, 0.146, -0.018);
    s.quadraticCurveTo(0.154, -0.048, 0.128, -0.064);
    // Forefoot ball -> natural plantar arch hollow -> rounded heel pad
    s.quadraticCurveTo(0.078, -0.068, 0.042, -0.06);
    s.quadraticCurveTo(-0.004, -0.046, -0.054, -0.066);
    s.quadraticCurveTo(-0.11, -0.068, -0.114, -0.02);
    s.quadraticCurveTo(-0.11, 0.022, -0.094, 0.052);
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

/** Boot shaft top height above the ankle joint (ankle-frame units). */
export const BOOT_SHAFT_TOP = 0.17;

/**
 * Shin-aligned boot shaft in ANKLE space: the ankle joint is at (0, 0) and the shaft points up (+Y) along the shin.
 * Its bottom is a semicircle hugging the ankle, so the joint stays seamless at any shaft rotation against the planted foot.
 */
export function makeBootShaftShape(): THREE.Shape {
  const s = new THREE.Shape();
  const r = 0.06;
  const cy = 0.012;
  s.moveTo(-0.074, BOOT_SHAFT_TOP);
  s.lineTo(0.074, BOOT_SHAFT_TOP);
  s.quadraticCurveTo(0.07, 0.07, r, cy);
  s.absarc(0, cy, r, 0, Math.PI, true);
  s.quadraticCurveTo(-0.07, 0.07, -0.074, BOOT_SHAFT_TOP);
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
