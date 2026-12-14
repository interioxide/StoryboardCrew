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

export type ClothingView = "front" | "three-quarter" | "side" | "back";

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
  const baseScale = view === "side" ? 0.64 : view === "three-quarter" ? Math.max(0.76, bodySX) : 1;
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

/** Belt buckle width per profile view (edge-on in side view, omitted in back view). */
export function beltBuckleWidth(view: ClothingView): number {
  if (view === "back") return 0;
  if (view === "side") return 0.045;
  if (view === "three-quarter") return 0.1;
  return 0.12;
}

/** Maps upperClothing style to its default PBR surface finish. */
export function upperGarmentFinish(style: string): GarmentFinish {
  if (style === "cuirass" || style === "samurai-do" || style === "spacesuit" || style === "exo-suit") return "metal";
  if (style === "kimono" || style === "hanfu" || style === "filipiniana" || style === "baro" || style === "dress") return "silk";
  return "fabric";
}
