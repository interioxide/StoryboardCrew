/**
 * Pure layout & Z-layering math for real-life photo-head cutouts inside the 2D character head group.
 * Browser-pure (no React or Node imports) so both renderer and unit tests share one source of truth.
 */

/** Explicit front-to-back head-local Z order so reaction symbols always composite on top. */
export const PHOTO_HEAD_Z = 0.008;
export const PHOTO_HEAD_HEADWEAR_Z = 0.036;
export const FACE_FX_TOP_Z = 0.06;

/**
 * Locked to the canonical original 2D head silhouette (`HEAD_SPAN_Y` = `[-0.02, 0.86]`,
 * `HEAD_HALF_W` = `0.41` in `remotion/lib/actor3d.ts`, verified by `tests/remotion/photoHead.test.ts`).
 * Declared directly here so `remotion/lib/photoHead.ts` works cleanly in both Node (`nodenext`) and Remotion webpack.
 */
export const PHOTO_HEAD_BASE_HEIGHT = 0.88;
/** Maximum width without distorting aspect ratio (matches original 2D head width `HEAD_HALF_W * 2`). */
export const PHOTO_HEAD_MAX_WIDTH = 0.82;
/** Neck-top Y position in head-local coordinates where the chin/jaw anchor seats (overlaps slightly below `HEAD_SPAN_Y[0]` so the top edge of the neck never shows). */
export const PHOTO_HEAD_NECK_Y = -0.08;

/** Matches `OUTLINE_PAD` in `remotion/three/CharacterAppearanceLayers.tsx` so the photo-head border matches the 2D head border. */
export const PHOTO_HEAD_OUTLINE_PAD = 0.025;
export const PHOTO_HEAD_INK = "#1D1D1F";

/** Slimmer, shorter 2D neck dimensions when `appearance.photoHead` is active so neck corners never peek past tapered or tilted real chins. */
export const PHOTO_HEAD_NECK_W = 0.15;
export const PHOTO_HEAD_NECK_W_FEMININE = 0.135;
export const PHOTO_HEAD_NECK_H = 0.16;
export const PHOTO_HEAD_NECK_POS_Y = 0.52;

export type PhotoHeadLayoutInput = {
  /** Natural PNG pixel width. */
  width: number;
  /** Natural PNG pixel height. */
  height: number;
  /** Normalized bottom-up chin/neck anchor ratio (0 = bottom edge, 0.5 = mid-height). */
  anchorY: number;
  /** Optional scale multiplier (default 1). */
  scale?: number;
  /** Optional horizontal offset in head-local rig units (default 0). */
  offsetX?: number;
  /** Optional vertical offset in head-local rig units (default 0). */
  offsetY?: number;
  /** Optional horizontal mirror override (default false). */
  flipX?: boolean;
  /** Character facing flip (1 or -1). */
  facingFlip?: number;
};

export type PhotoHeadLayout = {
  planeW: number;
  planeH: number;
  posX: number;
  posY: number;
  posZ: number;
  scaleX: number;
};

/** Computes the exact plane size, chin-anchored center position, Z depth, and facing flip for `PhotoHead2D`. */
export function computePhotoHeadLayout(input: PhotoHeadLayoutInput): PhotoHeadLayout {
  const safeW = Math.max(1, input.width);
  const safeH = Math.max(1, input.height);
  const aspect = safeW / safeH;
  const mul = input.scale ?? 1;
  let planeH = PHOTO_HEAD_BASE_HEIGHT * mul;
  let planeW = planeH * aspect;
  // Prevent wide hairstyles/ears from blowing out past the original 2D head width.
  const maxW = PHOTO_HEAD_MAX_WIDTH * mul;
  if (planeW > maxW) {
    const shrink = maxW / planeW;
    planeW = maxW;
    planeH *= shrink;
  }
  const anchorY = Math.max(0, Math.min(0.5, input.anchorY));
  // Bottom edge sits at (PHOTO_HEAD_NECK_Y - anchorY * planeH), so center sits half a plane higher.
  const posY = PHOTO_HEAD_NECK_Y + planeH * (0.5 - anchorY) + (input.offsetY ?? 0);
  const posX = input.offsetX ?? 0;
  const flipSign = (input.facingFlip ?? 1) < 0 ? -1 : 1;
  const scaleX = input.flipX ? -flipSign : flipSign;
  return {
    planeW,
    planeH,
    posX,
    posY,
    posZ: PHOTO_HEAD_Z,
    scaleX,
  };
}
