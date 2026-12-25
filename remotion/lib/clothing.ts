import type { CharacterAppearanceSpec } from "../../src/script/scriptJson.js";
import type { RibbonWidth } from "./hoseLimb.js";

export type GarmentFinish = "fabric" | "leather" | "metal" | "silk";

export type GarmentMaterialPreset = {
  roughness: number;
  metalness: number;
};

/** Per-garment PBR surface finish presets for 2D articulated character clothing. */
export const GARMENT_FINISHES: Record<GarmentFinish, GarmentMaterialPreset> = {
  fabric: { roughness: 0.9, metalness: 0.0 },
  leather: { roughness: 0.55, metalness: 0.04 },
  metal: { roughness: 0.28, metalness: 0.78 },
  silk: { roughness: 0.42, metalness: 0.06 },
};

export function garmentMaterialProps(finish?: GarmentFinish): GarmentMaterialPreset {
  if (!finish) return { roughness: 0.78, metalness: 0.02 };
  return GARMENT_FINISHES[finish];
}

export type ClothingView = "front" | "three-quarter" | "side" | "back-three-quarter" | "back";

/** True when the character's back is facing the viewer (`back` or `back-three-quarter`). */
export function isRearClothingView(view: ClothingView | undefined): boolean {
  return view === "back" || view === "back-three-quarter";
}

export type SleeveStyle = NonNullable<NonNullable<CharacterAppearanceSpec["upperClothing"]>["sleeves"]>;

export type SleeveRenderConfig = {
  widths: RibbonWidth;
  proximalColor: string;
  split?: {
    splitAt: number;
    distalColor: string;
    bandColor: string;
    bandHeight: number;
  };
  cuffColor?: string;
  blendShoulder: boolean;
};

/** Resolves ribbon widths, proximal/distal split, cuff, and shoulder blending for all 5 schema sleeve styles. */
export function sleeveRenderConfig(
  sleeves: SleeveStyle | undefined,
  sleeveColor: string,
  skin: string,
  cuffShade: string,
): SleeveRenderConfig {
  if (sleeves === "sleeveless") {
    return { widths: [0.155, 0.128, 0.1], proximalColor: skin, blendShoulder: false };
  }
  if (sleeves === "short") {
    return {
      widths: [0.168, 0.138, 0.102],
      proximalColor: sleeveColor,
      split: { splitAt: 0.44, distalColor: skin, bandColor: cuffShade, bandHeight: 0.032 },
      blendShoulder: true,
    };
  }
  if (sleeves === "rolled") {
    return {
      widths: [0.168, 0.14, 0.104],
      proximalColor: sleeveColor,
      split: { splitAt: 0.62, distalColor: skin, bandColor: cuffShade, bandHeight: 0.05 },
      blendShoulder: true,
    };
  }
  if (sleeves === "wide") {
    return {
      widths: [0.168, 0.21, 0.265],
      proximalColor: sleeveColor,
      cuffColor: cuffShade,
      blendShoulder: true,
    };
  }
  return {
    widths: [0.165, 0.135, 0.105],
    proximalColor: sleeveColor,
    cuffColor: sleeveColor === skin ? undefined : cuffShade,
    blendShoulder: sleeveColor !== skin,
  };
}

/** Resolves turned lower-garment width scale and dynamic stride flare for skirts, hakama, robes, and sarongs. */
export function lowerGarmentScale(
  view: ClothingView,
  bodySX: number,
  strideSwing: number,
): { widthScale: number; strideFlare: number } {
  const baseScale =
    view === "side" ? 0.64 : view === "three-quarter" || view === "back-three-quarter" ? Math.max(0.76, bodySX) : 1;
  const strideFlare = Math.min(0.24, Math.abs(strideSwing) * 0.45);
  return { widthScale: baseScale, strideFlare };
}

/** Resolves trouser-to-footwear layering: boots tuck cuffs behind the boot shaft; shoes/sneakers sit under the hem. */
export function footwearHemLayer(fwStyle: string | undefined): {
  tucked: boolean;
  shoeZDelta: number;
  legDrop: number;
} {
  if (fwStyle === "boots" || fwStyle === "combat-boots" || fwStyle === "greaves") {
    return { tucked: true, shoeZDelta: 0.022, legDrop: 0 };
  }
  if (fwStyle === "barefoot" || fwStyle === "sandals" || fwStyle === "waraji") {
    return { tucked: false, shoeZDelta: 0.014, legDrop: 0 };
  }
  // Keep shoeZDelta > HoseLimb cuff (0.004) + |OUTLINE_Z| (0.004) so shoe fill/outline never Z-fight the leg cuff
  return { tucked: false, shoeZDelta: 0.012, legDrop: 0.01 };
}

/** Belt buckle width per profile view (edge-on in side view, omitted in back and back-three-quarter views). */
export function beltBuckleWidth(view: ClothingView): number {
  if (view === "back" || view === "back-three-quarter") return 0;
  if (view === "side") return 0.045;
  if (view === "three-quarter") return 0.1;
  return 0.12;
}

/** Maps upperClothing style to its default PBR surface finish. */
export function upperGarmentFinish(style: string): GarmentFinish {
  if (style === "cuirass" || style === "chinese-general-armor" || style === "samurai-do" || style === "spacesuit" || style === "exo-suit") return "metal";
  if (style === "kimono" || style === "hanfu" || style === "filipiniana" || style === "baro" || style === "dress") return "silk";
  return "fabric";
}

/** Headwear styles that fully enclose hair in cloth (hide hair completely). */
export const FULL_HAIR_ENCLOSURE_HEADWEAR = new Set(["hood", "headscarf", "hijab"]);

/** Headwear styles that sit open on the brow/temples without compressing the crown. */
export const OPEN_CROWN_HEADWEAR = new Set(["none", "headband", "laurel-wreath", "cyber-visor", "tiara"]);

/** Helmet styles that cover the crown while still allowing hair (especially long/flowing hair, braids, ponytails, side locks) to show beneath the rim. */
export const HELMET_HEADWEAR = new Set([
  "helmet",
  "chinese-general-helmet",
  "visor-helmet",
  "kabuto",
  "morion",
  "roman-galea",
  "viking-helmet",
  "hard-hat",
  "colonial-helmet",
]);

/** Headwear styles that provide dedicated side-profile art in `sideHat` (ProfileParts.tsx) so cheek/neck guards never cover the face in side view. */
export const SIDE_VIEW_HEADWEAR_STYLES = new Set([
  "cap",
  "hood",
  "headscarf",
  "hijab",
  "visor-helmet",
  "cyber-visor",
  "kabuto",
  "turban",
  "putong",
  "headband",
  "helmet",
  "chinese-general-helmet",
]);

/**
 * Resolves how a character's hair renders alongside headwear.
 * Full cloth enclosures (hood/headscarf/hijab) hide hair; helmets and hats keep hair visible
 * with `underHat: true` so above-crown volume is tucked cleanly under the rim while flowing
 * hair, side locks, braids, and ponytails remain visible.
 */
export function resolveHairUnderHeadwear(
  hairStyle: string | undefined,
  headwearStyle: string | undefined,
): { renderHair: boolean; underHat: boolean; underHelmet: boolean } {
  if (!hairStyle || hairStyle === "bald") {
    return { renderHair: false, underHat: false, underHelmet: false };
  }
  if (!headwearStyle || headwearStyle === "none") {
    return { renderHair: true, underHat: false, underHelmet: false };
  }
  if (FULL_HAIR_ENCLOSURE_HEADWEAR.has(headwearStyle)) {
    return { renderHair: false, underHat: true, underHelmet: false };
  }
  const underHelmet = HELMET_HEADWEAR.has(headwearStyle);
  const underHat = underHelmet || !OPEN_CROWN_HEADWEAR.has(headwearStyle);
  return { renderHair: true, underHat, underHelmet };
}

/** Articulated leg pose in hip-local character coordinates (hip pivot at y = 0.92, upper leg length = 0.42). */
export type LowerLegPose = {
  leftHipX: number;
  rightHipX: number;
  leftLegRot: number;
  rightLegRot: number;
  leftKneeRot: number;
  rightKneeRot: number;
  leftLegZ?: number;
  rightLegZ?: number;
};

/** Kinematic transforms so every lower garment tracks articulated leg movement (running, sprinting, charging, marching). */
export type LowerGarmentKinematics = {
  leftLegRot: number;
  rightLegRot: number;
  leftKneePos: [number, number];
  rightKneePos: [number, number];
  leftShinRot: number;
  rightShinRot: number;
  skirtFlare: number;
  skirtTiltRot: number;
  flapSwingRot: number;
};

const HIP_PIVOT_Y = 0.92;
const UPPER_LEG_LEN = 0.42;

/**
 * Computes leg-following transforms for articulated lower garments (`armor-tassets`, `exo-greaves`,
 * `shorts`, `breeches`, `hakama`, `robe-skirt`, `sarong`, `skirt`, `bahag`) from the character's
 * current two-bone leg pose. Matches `HoseLimb` forward kinematics (`x + L * sin(a)`, `y - L * cos(a)`).
 */
export function lowerGarmentKinematics(
  legPose: LowerLegPose | undefined,
  strideSwing = 0,
): LowerGarmentKinematics {
  if (!legPose) {
    const baseFlare = Math.min(0.24, Math.abs(strideSwing) * 0.45);
    return {
      leftLegRot: 0,
      rightLegRot: 0,
      leftKneePos: [-0.2, HIP_PIVOT_Y - UPPER_LEG_LEN],
      rightKneePos: [0.2, HIP_PIVOT_Y - UPPER_LEG_LEN],
      leftShinRot: 0,
      rightShinRot: 0,
      skirtFlare: baseFlare,
      skirtTiltRot: 0,
      flapSwingRot: 0,
    };
  }

  const { leftHipX, rightHipX, leftLegRot, rightLegRot, leftKneeRot, rightKneeRot } = legPose;
  const leftKneePos: [number, number] = [
    leftHipX + UPPER_LEG_LEN * Math.sin(leftLegRot),
    HIP_PIVOT_Y - UPPER_LEG_LEN * Math.cos(leftLegRot),
  ];
  const rightKneePos: [number, number] = [
    rightHipX + UPPER_LEG_LEN * Math.sin(rightLegRot),
    HIP_PIVOT_Y - UPPER_LEG_LEN * Math.cos(rightLegRot),
  ];
  const leftShinRot = leftLegRot + leftKneeRot;
  const rightShinRot = rightLegRot + rightKneeRot;

  // Dynamic skirt/robe flare expands with leg separation so running strides stay covered by the hem
  const thighSpread = Math.abs(Math.sin(leftLegRot) - Math.sin(rightLegRot));
  const footSpread = Math.abs(
    (Math.sin(leftLegRot) + Math.sin(leftShinRot)) - (Math.sin(rightLegRot) + Math.sin(rightShinRot)),
  ) * 0.5;
  const rawFlare = Math.max(Math.abs(strideSwing) * 0.45, thighSpread * 0.65, footSpread * 0.52);
  const skirtFlare = Math.min(0.85, rawFlare);

  // Gentle hip-pivoted lean following the midpoint of both legs
  const avgLegRot = (leftLegRot + rightLegRot) * 0.5;
  const skirtTiltRot = Math.max(-0.35, Math.min(0.35, avgLegRot * 0.55));

  // Hanging flaps (bahag) swing smoothly with the lead/trail leg motion
  const flapSwingRot = Math.max(-0.45, Math.min(0.45, avgLegRot * 0.75 + (leftLegRot - rightLegRot) * 0.12));

  return {
    leftLegRot,
    rightLegRot,
    leftKneePos,
    rightKneePos,
    leftShinRot,
    rightShinRot,
    skirtFlare,
    skirtTiltRot,
    flapSwingRot,
  };
}
