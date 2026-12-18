import * as THREE from "three";

/**
 * Outlines and anchor points for characters seen from the side and at a three-quarter angle. Everything faces right;
 * the left view is a mirror image. Head units: 0 = the neck, about 0.86 = the crown. Torso units: 0 = the middle of the torso.
 */
export type Pt = [number, number];
export type ProfileMode = "side" | "three-quarter" | "back-three-quarter";

/** A smooth closed outline through the given points. */
export function outline(points: Pt[], perPoint = 6): Pt[] {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "centripetal");
  return curve.getPoints(points.length * perPoint).slice(0, -1).map(p => [p.x, p.y]);
}

/** Left and right edge of an outline at a height, or undefined above and below it. */
export function edgesAt(pts: Pt[], y: number): [number, number] | undefined {
  const xs: number[] = [];
  pts.forEach(([x1, y1], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
  });
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : undefined;
}

/** Anatomical front-facing head outline (rounded cranium, subtle cheekbone/temple taper, natural jawline & chin; bounds x ∈ [-0.41, 0.41], y ∈ [-0.02, 0.86]). */
export const FRONT_HEAD_OUTLINE: Pt[] = outline([
  [0, 0.86], [0.22, 0.835], [0.365, 0.72], [0.41, 0.56], // right cranium & temple
  [0.402, 0.39], [0.372, 0.24], [0.285, 0.1], [0.155, 0.008], // right cheek & tapered jaw
  [0, -0.02], // rounded chin
  [-0.155, 0.008], [-0.285, 0.1], [-0.372, 0.24], [-0.402, 0.39], // left jaw & cheek
  [-0.41, 0.56], [-0.365, 0.72], [-0.22, 0.835], // left temple & cranium
]);

/** Organic contoured front hair crowns (head-relative local coords centered at y = 0.74, matching default hair group). */
export const FRONT_HAIR_OUTLINES = {
  short: outline([
    [-0.415, -0.285], [-0.43, -0.12], [-0.445, 0.06], [-0.34, 0.21], [-0.1, 0.255], [0.16, 0.245], [0.37, 0.17], [0.445, 0.03], [0.43, -0.12], [0.415, -0.285],
    [0.375, -0.27], [0.36, -0.13], [0.365, -0.04], [0.24, -0.06], [0.1, 0.01], [-0.06, -0.065], [-0.24, -0.055], [-0.365, -0.035], [-0.36, -0.13], [-0.375, -0.27],
  ]),
  slick: outline([
    [-0.41, -0.27], [-0.425, -0.11], [-0.44, 0.07], [-0.31, 0.2], [0.0, 0.235], [0.31, 0.2], [0.44, 0.07], [0.425, -0.11], [0.41, -0.27],
    [0.37, -0.255], [0.355, -0.12], [0.36, -0.02], [0.18, 0.03], [-0.04, 0.015], [-0.24, 0.025], [-0.36, -0.02], [-0.355, -0.12], [-0.37, -0.255],
  ]),
  longCrown: outline([
    [-0.45, -0.16], [-0.46, 0.08], [-0.33, 0.22], [0.0, 0.25], [0.33, 0.22], [0.46, 0.08], [0.45, -0.16],
    [0.36, -0.04], [0.18, 0.01], [0.02, 0.045], [-0.16, 0.005], [-0.36, -0.04],
  ]),
  longBack: outline([
    [-0.45, 0.1], [-0.49, -0.18], [-0.51, -0.52], [-0.44, -0.78], [-0.22, -0.84], [0, -0.81], [0.22, -0.84], [0.44, -0.78], [0.51, -0.52], [0.49, -0.18], [0.45, 0.1],
  ]),
};

/**
 * Three-quarter hair crowns (facing right, head-relative local coords centered at y = 0.78).
 * Keeps the full tapered near-side sideburn (-X) above the ear while pulling the far-side hairline (+X)
 * snugly onto the far forehead edge above the brow so hair never dangles over the far eye.
 */
export const THREE_QUARTER_HAIR_OUTLINES = {
  short: outline([
    [-0.41, -0.285], [-0.43, -0.12], [-0.445, 0.06], [-0.34, 0.21], [-0.1, 0.255], [0.14, 0.24], [0.33, 0.165], [0.405, 0.04], [0.39, -0.055],
    [0.34, -0.065], [0.22, -0.055], [0.08, 0.01], [-0.08, -0.065], [-0.24, -0.055], [-0.36, -0.035], [-0.355, -0.13], [-0.37, -0.27],
  ]),
  slick: outline([
    [-0.405, -0.27], [-0.425, -0.11], [-0.44, 0.07], [-0.31, 0.2], [-0.02, 0.235], [0.26, 0.195], [0.395, 0.06], [0.385, -0.045],
    [0.335, -0.05], [0.16, 0.025], [-0.06, 0.015], [-0.24, 0.025], [-0.355, -0.02], [-0.35, -0.12], [-0.365, -0.255],
  ]),
  longCrown: outline([
    [-0.445, -0.16], [-0.455, 0.08], [-0.33, 0.22], [-0.02, 0.25], [0.28, 0.215], [0.41, 0.07], [0.395, -0.07],
    [0.32, -0.04], [0.16, 0.01], [0.0, 0.045], [-0.17, 0.005], [-0.355, -0.04],
  ]),
  longBack: outline([
    [-0.455, 0.1], [-0.495, -0.18], [-0.51, -0.52], [-0.44, -0.78], [-0.22, -0.84], [-0.02, -0.81], [0.18, -0.835], [0.38, -0.77], [0.43, -0.5], [0.415, -0.18], [0.395, 0.08],
  ]),
};

/**
 * Back-three-quarter hair crowns (facing away-right, head-relative local coords centered at y = 0.78).
 * Full rear cranium and nape coverage sweeping across the back of the skull (-X) with a clean taper on the far cheek (+X).
 */
export const BACK_THREE_QUARTER_HAIR_OUTLINES = {
  short: outline([
    [-0.415, -0.34], [-0.43, -0.14], [-0.435, 0.06], [-0.33, 0.21], [-0.08, 0.255], [0.16, 0.235], [0.33, 0.145], [0.375, 0.01], [0.34, -0.15],
    [0.24, -0.28], [0.06, -0.35], [-0.14, -0.36], [-0.31, -0.35],
  ]),
  slick: outline([
    [-0.41, -0.32], [-0.425, -0.12], [-0.43, 0.07], [-0.3, 0.2], [-0.02, 0.235], [0.22, 0.19], [0.355, 0.06], [0.33, -0.12],
    [0.2, -0.26], [0.02, -0.33], [-0.18, -0.34], [-0.33, -0.33],
  ]),
  longCrown: outline([
    [-0.44, -0.22], [-0.45, 0.06], [-0.32, 0.22], [-0.02, 0.25], [0.24, 0.205], [0.37, 0.06], [0.35, -0.16],
    [0.22, -0.28], [0.0, -0.32], [-0.24, -0.3],
  ]),
  longBack: outline([
    [-0.445, 0.1], [-0.485, -0.18], [-0.5, -0.52], [-0.43, -0.78], [-0.22, -0.84], [-0.02, -0.81], [0.16, -0.83], [0.33, -0.76], [0.375, -0.48], [0.365, -0.18], [0.35, 0.08],
  ]),
};

/**
 * Far-side (+X) sidehair placement rule for front vs. three-quarter views (head always faces +X before left mirroring):
 * - `"front"`: render the far-side temple/sideburn lock normally in front of the head edge.
 * - `"behind"`: push long hanging far-side locks behind the head (`z = -0.068`) so they frame the far shoulder without covering the far eye.
 * - `"hide"`: omit short/medium far-side temple sideburns in three-quarter view so hair never dangles across the far eye.
 */
const LONG_HANGING_HAIR = new Set(["long", "long-layered", "half-up", "wavy", "bob", "side-swept"]);
export function farSideHairPlacement(style: string, threeQuarter: boolean, absYawRad?: number): "front" | "behind" | "hide" {
  if (!threeQuarter) return "front";
  if (absYawRad !== undefined && absYawRad < 0.65) return "front";
  return LONG_HANGING_HAIR.has(style) ? "behind" : "hide";
}

/** Geometry-derived horizontal fit for front-drawn hair/headwear placed on a three-quarter or back-three-quarter cranium. */
export function hairTransformForProfile(
  mode: "front" | ProfileMode,
  customHeadPts?: Pt[],
): { offsetX: number; scaleX: number } {
  if (!customHeadPts && mode !== "three-quarter" && mode !== "back-three-quarter") return { offsetX: 0, scaleX: 1 };
  const frontE = edgesAt(FRONT_HEAD_OUTLINE, 0.56);
  const tqE = edgesAt(customHeadPts ?? (mode === "front" ? FRONT_HEAD_OUTLINE : HEAD_OUTLINES[mode]), 0.56);
  if (!frontE || !tqE) return { offsetX: -0.018, scaleX: 0.94 };
  const frontW = frontE[1] - frontE[0];
  const tqW = tqE[1] - tqE[0];
  const tqCenter = (tqE[0] + tqE[1]) / 2;
  return { offsetX: tqCenter, scaleX: Math.min(1, tqW / frontW) };
}

export const HEAD_OUTLINES: Record<ProfileMode, Pt[]> = {
  side: outline([
    [-0.02, 0.86], [0.2, 0.825], [0.34, 0.72], [0.375, 0.58], [0.348, 0.47], // forehead to the bridge of the nose
    [0.415, 0.39], [0.472, 0.325], [0.448, 0.285], [0.375, 0.275], // nose
    [0.405, 0.24], [0.375, 0.21], [0.392, 0.175], [0.345, 0.135], // lips
    [0.368, 0.07], [0.322, 0.0], [0.21, -0.025], [0.03, -0.01], // chin and tapered jaw
    [-0.15, 0.035], [-0.3, 0.125], [-0.4, 0.28], [-0.43, 0.48], [-0.375, 0.7], [-0.23, 0.82], // back of the skull
  ]),
  "three-quarter": outline([
    [0, 0.862], [0.25, 0.822], [0.372, 0.67], [0.388, 0.55], [0.362, 0.45], // brow to the far eye socket
    [0.392, 0.32], [0.338, 0.14], [0.21, 0.0], [0.055, -0.025], // far cheek & tapered jaw to chin
    [-0.175, 0.008], [-0.335, 0.135], [-0.41, 0.36], [-0.398, 0.6], [-0.258, 0.8],
  ]),
  "back-three-quarter": outline([
    [-0.02, 0.862], [0.22, 0.82], [0.345, 0.68], [0.37, 0.52], // far crown & brow silhouette
    [0.355, 0.34], [0.305, 0.16], [0.19, 0.02], [0.03, -0.02], // far cheek & jaw turning away
    [-0.16, 0.005], [-0.325, 0.125], [-0.405, 0.34], [-0.412, 0.56], [-0.355, 0.74], [-0.21, 0.835], // full near rear skull & nape
  ]),
};

/** Signed polygon area (>0 CCW, <0 CW) used to normalize winding before morphing. */
function polygonArea(pts: Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    a += x1 * y2 - x2 * y1;
  }
  return a * 0.5;
}

/**
 * Resamples a closed 2D outline into `count` arc-length-spaced vertices with consistent clockwise winding
 * starting at the top crown (maximum Y, closest to x = 0) so any two head silhouettes morph cleanly.
 */
export function resampleClosedOutline(pts: Pt[], count = 48): Pt[] {
  const n = pts.length;
  if (n === 0 || count <= 0) return [];
  // Normalize to clockwise winding (negative area: crown -> right forehead -> chin -> back of skull).
  const ordered = polygonArea(pts) > 0 ? [...pts].reverse() : [...pts];
  let crownIdx = 0;
  for (let i = 1; i < n; i++) {
    const cur = ordered[i]!;
    const best = ordered[crownIdx]!;
    if (cur[1] > best[1] + 1e-4 || (Math.abs(cur[1] - best[1]) <= 1e-4 && Math.abs(cur[0]) < Math.abs(best[0]))) {
      crownIdx = i;
    }
  }
  const rotated: Pt[] = [];
  for (let i = 0; i < n; i++) rotated.push(ordered[(crownIdx + i) % n]!);

  const cum: number[] = [0];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = rotated[i]!;
    const [x2, y2] = rotated[(i + 1) % n]!;
    total += Math.hypot(x2 - x1, y2 - y1);
    cum.push(total);
  }
  if (total <= 1e-6) return Array.from({ length: count }, () => rotated[0]!);

  const out: Pt[] = [];
  let seg = 0;
  for (let i = 0; i < count; i++) {
    const target = (i / count) * total;
    while (seg < n - 1 && cum[seg + 1]! < target) seg++;
    const segLen = cum[seg + 1]! - cum[seg]! || 1;
    const t = Math.max(0, Math.min(1, (target - cum[seg]!) / segLen));
    const [x1, y1] = rotated[seg]!;
    const [x2, y2] = rotated[(seg + 1) % n]!;
    out.push([+(x1 + (x2 - x1) * t).toFixed(5), +(y1 + (y2 - y1) * t).toFixed(5)]);
  }
  return out;
}

const MORPH_VERTEX_COUNT = 48;
const HEAD_KEY_FRONT = resampleClosedOutline(FRONT_HEAD_OUTLINE, MORPH_VERTEX_COUNT);
const HEAD_KEY_TQ = resampleClosedOutline(HEAD_OUTLINES["three-quarter"], MORPH_VERTEX_COUNT);
const HEAD_KEY_SIDE = resampleClosedOutline(HEAD_OUTLINES.side, MORPH_VERTEX_COUNT);
const HEAD_KEY_BTQ = resampleClosedOutline(HEAD_OUTLINES["back-three-quarter"], MORPH_VERTEX_COUNT);
const headMorphCache = new Map<number, Pt[]>();

/**
 * Continuously morphs the right-facing head silhouette across `absYawRad` in `[0, PI]`:
 * `0°` (front) → `45°` (three-quarter) → `90°` (side) → `135°` (back-three-quarter) → `180°` (back/front skull).
 * Quantized to 2° buckets (≤ 91 cached outlines) so Three.js `ShapeGeometry` stays fast and allocation-free.
 */
export function morphHeadOutline(absYawRad: number): Pt[] {
  const clamped = Math.max(0, Math.min(Math.PI, Math.abs(absYawRad)));
  const deg2 = Math.round(((clamped * 180) / Math.PI) / 2) * 2;
  const cached = headMorphCache.get(deg2);
  if (cached) return cached;

  const deg = Math.max(0, Math.min(180, deg2));
  let a: Pt[], b: Pt[], t: number;
  if (deg <= 45) {
    a = HEAD_KEY_FRONT;
    b = HEAD_KEY_TQ;
    t = deg / 45;
  } else if (deg <= 90) {
    a = HEAD_KEY_TQ;
    b = HEAD_KEY_SIDE;
    t = (deg - 45) / 45;
  } else if (deg <= 135) {
    a = HEAD_KEY_SIDE;
    b = HEAD_KEY_BTQ;
    t = (deg - 90) / 45;
  } else {
    a = HEAD_KEY_BTQ;
    b = HEAD_KEY_FRONT;
    t = (deg - 135) / 45;
  }
  const s = t * t * (3 - 2 * t);
  const blended: Pt[] = a.map(([ax, ay], i) => {
    const [bx, by] = b[i]!;
    return [+(ax + (bx - ax) * s).toFixed(5), +(ay + (by - ay) * s).toFixed(5)];
  });
  headMorphCache.set(deg2, blended);
  return blended;
}

/** Where the face sits on the side of the head. */
export const SIDE_FACE = {
  eye: [0.2, 0.46] as Pt,
  ear: [-0.1, 0.4] as Pt,
  /** The front corner of the mouth; anchored right at the lip-parting edge of HEAD_OUTLINES.side (x ≈ 0.375). */
  mouthFront: [0.373, 0.21] as Pt,
};

/** Centre of a side-view mouth of this width, so its front corner stays on the face. */
export const sideMouthX = (w: number): number => SIDE_FACE.mouthFront[0] - w / 2;

/**
 * Geometry-driven ear placement derived from each view's exact head silhouette at ear height (y = 0.41).
 * Guarantees the ear always protrudes cleanly past the head's ink outline in front and three-quarter views
 * and sits cleanly on the skull in side view, while respecting long over-ear hair (`earHidden`).
 */
export function earPlacement(
  mode: "front" | ProfileMode,
  earHidden = false,
  customHeadPts?: Pt[],
): { x: number; y: number; z: number } {
  if (mode === "side") {
    return { x: SIDE_FACE.ear[0], y: SIDE_FACE.ear[1], z: earHidden ? 0.006 : 0.034 };
  }
  const y = 0.41;
  const pts = customHeadPts ?? (mode === "front" ? FRONT_HEAD_OUTLINE : HEAD_OUTLINES[mode]);
  const edge = edgesAt(pts, y);
  const leftEdge = edge ? edge[0] : -0.41;
  if (mode === "three-quarter" || mode === "back-three-quarter") {
    // Anchor right on the near-side temple/jaw edge so the outer helix protrudes clearly past the ink border
    // and the concha sits cleanly in front of the skull (tucked behind hair when `earHidden` is true).
    return { x: leftEdge - 0.008, y, z: earHidden ? -0.014 : 0.018 };
  }
  // Front view: symmetric ears anchored just inside the outer edge so the full sculpted ear protrudes on both sides.
  return { x: leftEdge + 0.004, y, z: -0.014 };
}

/** Side-view torso: flat back to the left, chest to the right. */
export function sideTorso(torsoW: number, variant: "athletic" | "feminine" | "stocky"): Pt[] {
  const k = torsoW / 0.88;
  const [chest, waist, belly, seat] = variant === "feminine" ? [0.31, 0.17, 0.2, 0.31] : variant === "stocky" ? [0.33, 0.35, 0.37, 0.3] : [0.3, 0.23, 0.25, 0.27];
  const pts: Pt[] = [
    [-0.03, 0.53], [0.12, 0.48], [0.22, 0.36], [chest, 0.17], [(chest + waist) / 2 + 0.01, 0], [waist, -0.17], [belly, -0.34], [belly, -0.47], [belly - 0.06, -0.53],
    [0, -0.545], [-seat + 0.06, -0.53], [-seat, -0.45], [-seat + 0.02, -0.34], [-waist * 0.9 - 0.02, -0.15], [-0.27, 0.08], [-0.29, 0.25], [-0.24, 0.41], [-0.14, 0.5],
  ];
  return outline(pts.map(([x, y]) => [x * k, y]));
}

/** How clothes drawn for the front wrap onto a turned torso of this outline. */
export type TorsoFit = { mode: ProfileMode; pts: Pt[]; frontW: number };

/** Moves a point of a front-view garment to where it lies on the turned torso: the front middle slides toward the leading edge. */
export function fitToTorso(fit: TorsoFit, x: number, y: number): Pt {
  const half = fit.frontW / 2;
  const edges = edgesAt(fit.pts, Math.max(-0.5, Math.min(0.5, y))) ?? [-half, half];
  const u = Math.max(-1, Math.min(1, x / half));
  const front = fit.mode === "side" ? 0.5 : fit.mode === "back-three-quarter" ? -0.22 : 0.24;
  const f = u <= 0 ? -1 + (u + 1) * (1 + front) : front + u * (1 - front);
  const mid = (edges[0] + edges[1]) / 2;
  return [mid + (f * (edges[1] - edges[0])) / 2 + (Math.abs(x) > half ? (x - u * half) * 0.4 : 0), y];
}

/** Hair seen from the side, as up to four pieces: `back` hangs behind the head, `cap` covers the skull, `fringe` falls over the forehead. */
export type SideHair = { back?: Pt[]; cap: Pt[]; fringe?: Pt[]; bun?: { x: number; y: number; w: number; h: number; band?: string } };

const cap = (lift = 0, opts: { nape?: number; overEar?: boolean; bulge?: number } = {}): Pt[] => {
  const { nape = 0.3, overEar = false, bulge = 0 } = opts;
  return [
    [0.32, 0.66], [0.385, 0.72], [0.365, 0.86 + lift], [0.2, 0.94 + lift], [-0.12, 0.95 + lift], [-0.36 - bulge, 0.85 + lift * 0.5], [-0.46 - bulge, 0.6], [-0.45 - bulge, 0.4], [-0.39 - bulge, nape],
    [-0.27, nape + 0.01],
    ...(overEar ? ([[-0.04, nape + 0.06], [0.03, 0.34], [0.05, 0.52]] as Pt[]) : ([[-0.23, 0.42], [-0.19, 0.54], [-0.06, 0.58], [-0.03, 0.47], [0.02, 0.47]] as Pt[])),
    [0.08, 0.62],
  ];
};
const hang = (bottom: number, wide = 0): Pt[] => [
  [-0.06, 0.74], [-0.36, 0.78], [-0.49, 0.5], [-0.53 - wide, 0.1], [-0.55 - wide, bottom * 0.5], [-0.48 - wide, bottom], [-0.3, bottom - 0.04], [-0.14, bottom + 0.06], [-0.08, bottom * 0.4 + 0.1], [0.0, 0.2], [0.04, 0.5],
];
const SWEPT: Pt[] = [[0.02, 0.9], [0.24, 0.9], [0.4, 0.78], [0.415, 0.62], [0.34, 0.655], [0.22, 0.69], [0.06, 0.74], [-0.08, 0.82]];
const CURTAIN: Pt[] = [[0.1, 0.9], [0.3, 0.88], [0.4, 0.74], [0.3, 0.7], [0.16, 0.64], [0.07, 0.5], [0.0, 0.62], [-0.04, 0.8]];
const tail = (x: number, y: number, len: number): Pt[] => [[x + 0.08, y + 0.06], [x - 0.1, y + 0.1], [x - 0.26, y - 0.06], [x - 0.28, y - len * 0.6], [x - 0.18, y - len], [x - 0.08, y - len * 0.6], [x - 0.04, y - 0.1]];
const braid = (len: number): Pt[] => [[-0.24, 0.34], [-0.42, 0.34], [-0.48, 0.1], [-0.46, 0.2 - len * 0.6], [-0.38, 0.2 - len], [-0.3, 0.2 - len * 0.6], [-0.26, 0.1]];
const bumps = (n: number, rx: number, ry: number): Pt[] =>
  Array.from({ length: n * 2 }, (_, i): Pt => {
    const a = 0.4 + (i / (n * 2 - 1)) * 3.25; // over the top, from the forehead to the nape
    const r = i % 2 ? 1.07 : 0.97;
    return [-0.04 + Math.cos(a) * rx * r, 0.52 + Math.sin(a) * ry * r];
  });

/** Styles long enough over the ears to hide them from the side. */
const OVER_EAR = new Set(["long", "long-layered", "wavy", "bob", "half-up"]);
export const hidesEar = (style: string): boolean => OVER_EAR.has(style);

/** The side view of a hair style; `len` is its length setting. Under a hat, nothing rises above the crown. */
export function sideHair(style: string, len = 1, underHat = false): SideHair | undefined {
  const bun = (x: number, y: number, w: number, h: number, band?: string) => (underHat ? {} : { bun: { x, y, w, h, ...(band ? { band } : {}) } });
  const lift = (n: number) => (underHat ? 0 : n);
  switch (style) {
    case "bald": return undefined;
    case "long": return { back: hang(-0.3 * len), cap: cap(0, { overEar: true }), fringe: SWEPT };
    case "long-layered": return { back: hang(-0.44 * len, 0.03), cap: cap(0.01, { overEar: true }), fringe: CURTAIN };
    case "wavy": return { back: hang(-0.2 * len, 0.07), cap: cap(0.02, { overEar: true, bulge: 0.03 }), fringe: SWEPT };
    case "half-up": return { back: hang(-0.26 * len), cap: cap(), fringe: SWEPT, ...bun(-0.26, 0.93, 0.28, 0.2, "#EF4444") };
    case "bob": return { cap: cap(0.01, { nape: 0.0, overEar: true, bulge: 0.04 }), fringe: SWEPT };
    case "pixie": return { cap: cap(0.02, { nape: 0.2 }), fringe: SWEPT };
    case "side-braid":
    case "braid":
    case "pigtails": return { back: braid(style === "pigtails" ? 0.55 * len : 0.75 * len), cap: cap(), fringe: SWEPT };
    case "ponytail": return { back: tail(-0.36, 0.66, 0.62 * len), cap: cap(), fringe: SWEPT };
    case "bun": return { cap: cap(), fringe: SWEPT, ...bun(-0.32, 0.88, 0.34, 0.3, "#E6B84C") };
    case "topknot": return { cap: cap(), ...bun(-0.12, 1.0, 0.22, 0.24 * len, "#E6B84C") };
    case "curly": return { cap: [...bumps(7, 0.46, underHat ? 0.36 : 0.46), [-0.22, 0.2], [-0.19, 0.5], [-0.06, 0.57], [0.02, 0.5], [0.1, 0.66], [0.3, 0.66]] };
    case "afro": return { cap: [...bumps(8, underHat ? 0.48 : 0.58, underHat ? 0.36 : 0.6), [-0.24, 0.1], [-0.2, 0.46], [-0.06, 0.57], [0.02, 0.5], [0.1, 0.66], [0.3, 0.66]] };
    case "spiky": return underHat ? { cap: cap() } : { cap: [[0.31, 0.665], [0.46, 0.84], [0.3, 0.86], [0.34, 1.03], [0.14, 0.94], [0.08, 1.1], [-0.08, 0.95], [-0.22, 1.05], [-0.28, 0.88], [-0.48, 0.9], [-0.44, 0.7], [-0.56, 0.6], [-0.45, 0.48], [-0.46, 0.28], [-0.36, 0.14], [-0.23, 0.15], [-0.2, 0.34], [-0.185, 0.5], [-0.07, 0.55], [-0.015, 0.43], [0.045, 0.45], [0.08, 0.62]] };
    case "pompadour": return { cap: cap(), fringe: underHat ? undefined : [[-0.2, 0.86], [0, 1.02], [0.26, 1.08], [0.47, 0.98], [0.45, 0.8], [0.34, 0.72], [0.2, 0.76]] };
    case "side-part": return { cap: cap(lift(0.03)), fringe: underHat ? undefined : [[0.0, 0.86], [0.2, 0.98], [0.41, 0.88], [0.4, 0.72], [0.24, 0.72]] };
    case "side-swept": return { cap: cap(lift(0.03)), fringe: SWEPT };
    case "curtains": return { cap: cap(lift(0.03)), fringe: CURTAIN };
    case "buzz": return { cap: cap(-0.04, { nape: 0.34 }) };
    case "tonsure": return { cap: [[0.31, 0.6], [0.36, 0.7], [0.2, 0.72], [-0.1, 0.7], [-0.39, 0.74], [-0.475, 0.5], [-0.45, 0.28], [-0.36, 0.14], [-0.23, 0.15], [-0.2, 0.34], [-0.185, 0.5], [-0.07, 0.55], [-0.015, 0.45], [0.08, 0.56]] };
    case "slick": return { cap: cap(-0.01) };
    default: return { cap: cap(lift(0.03)) };
  }
}

/** Beards and mustaches seen from the side. */
export const SIDE_FACIAL_HAIR: Record<"mustache" | "drooping" | "goatee" | "beard" | "full" | "long" | "stubble", Pt[]> = {
  mustache: [[0.19, 0.245], [0.28, 0.285], [0.4, 0.3], [0.44, 0.27], [0.4, 0.25], [0.28, 0.25]],
  drooping: [[0.42, 0.285], [0.34, 0.28], [0.24, 0.2], [0.18, 0.08], [0.23, 0.06], [0.29, 0.16], [0.38, 0.24], [0.43, 0.255]],
  goatee: [[0.22, 0.14], [0.3, 0.16], [0.4, 0.16], [0.42, 0.06], [0.37, -0.1], [0.28, -0.1], [0.22, 0.02]],
  beard: [[-0.04, 0.46], [0.03, 0.46], [0.08, 0.3], [0.18, 0.255], [0.34, 0.265], [0.425, 0.24], [0.425, 0.1], [0.38, -0.06], [0.2, -0.1], [0.0, -0.06], [-0.09, 0.08], [-0.06, 0.3]],
  full: [[-0.04, 0.46], [0.03, 0.46], [0.08, 0.3], [0.18, 0.255], [0.34, 0.265], [0.435, 0.24], [0.455, 0.06], [0.4, -0.16], [0.2, -0.2], [0.0, -0.1], [-0.1, 0.08], [-0.06, 0.3]],
  long: [[0.2, 0.12], [0.4, 0.14], [0.43, 0], [0.4, -0.22], [0.33, -0.36], [0.24, -0.2], [0.18, 0]],
  stubble: [[-0.08, 0.22], [0.1, 0.2], [0.22, 0.13], [0.33, 0.13], [0.35, 0.06], [0.28, 0.0], [0.06, 0.02], [-0.08, 0.07]],
};

export const SIDE_HATS: Record<"hood" | "capDome" | "capBill" | "neckGuard", Pt[]> = {
  /** Hoods, headscarves and hijabs: around the head, open at the face. */
  hood: [[0.3, 0.84], [0.1, 0.98], [-0.2, 0.96], [-0.46, 0.76], [-0.55, 0.4], [-0.5, 0.06], [-0.42, -0.16], [0.0, -0.18], [0.2, -0.1], [0.1, 0.04], [0.02, 0.2], [0.0, 0.42], [0.06, 0.62], [0.2, 0.72]],
  capDome: [[0.4, 0.72], [0.36, 0.92], [0.1, 1.04], [-0.2, 1.0], [-0.42, 0.84], [-0.47, 0.66], [-0.2, 0.68], [0.1, 0.7]],
  capBill: [[0.22, 0.76], [0.44, 0.79], [0.72, 0.72], [0.74, 0.67], [0.5, 0.69], [0.24, 0.69]],
  neckGuard: [[0.0, 0.72], [-0.4, 0.76], [-0.5, 0.5], [-0.66, 0.24], [-0.36, 0.2], [-0.2, 0.36], [-0.14, 0.58]],
};

/** A cape hanging down the back (torso units, for a torso of width 0.88). */
export const SIDE_CAPE: Pt[] = [[0.06, 0.53], [-0.16, 0.56], [-0.34, 0.4], [-0.42, 0.1], [-0.5, -0.4], [-0.64, -0.94], [-0.48, -1.0], [-0.34, -0.95], [-0.18, -1.0], [-0.06, -0.9], [0.0, -0.2], [0.04, 0.3]];

export type SideLipContours = {
  upper: Pt[];
  lower: Pt[];
  crease: Pt[];
  highlight: Pt;
};

/**
 * Asymmetric side-profile lip contours (mouth-local space, facing +X right).
 * `-hw` sits at the inner mouth corner; `+hw` protrudes slightly at the leading profile edge (`SIDE_FACE.mouthFront`).
 */
export function sideLipContours(w: number, curve: number): SideLipContours {
  const hw = w * 0.5;
  const cornerY = -curve * 0.45;
  return {
    upper: [
      [-hw, cornerY],
      [hw * 0.25, cornerY * 0.35 + 0.022],
      [hw * 0.82, 0.036],
      [hw * 1.08, 0.012],
      [hw, 0],
      [0, cornerY * 0.35],
    ],
    lower: [
      [-hw * 0.86, cornerY * 0.85],
      [0, cornerY * 0.35],
      [hw, 0],
      [hw * 1.04, -0.018],
      [hw * 0.62, -0.042],
      [0, cornerY * 0.25 - 0.03],
    ],
    crease: [
      [-hw, cornerY + 0.005],
      [0, cornerY * 0.35 + 0.005],
      [hw, 0.004],
      [hw, -0.004],
      [0, cornerY * 0.35 - 0.005],
      [-hw, cornerY - 0.005],
    ],
    highlight: [hw * 0.52, -0.02],
  };
}
