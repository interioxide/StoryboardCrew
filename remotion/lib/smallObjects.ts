import type { SmallObjectShape } from "../../src/script/scriptJson.js";
import type { SurfaceMaterialKind } from "./materials.ts";

export const SMALL_OBJECT_SHAPE_LIST: readonly SmallObjectShape[] = [
  "utensil-spoon", "utensil-fork", "utensil-knife", "utensil-ladle", "utensil-chopsticks",
  "food-banana-bunch", "food-plate-meal",
  "cookware-pot", "tableware-mug", "bottle-labeled", "dropper-vial", "mortar-pestle", "woven-tray",
];

const SMALL_OBJECT_SET: ReadonlySet<string> = new Set(SMALL_OBJECT_SHAPE_LIST);

export function isSmallObjectShape(shape: string): shape is SmallObjectShape {
  return SMALL_OBJECT_SET.has(shape);
}

/** Default PBR surface kind for each small-object/food/utensil shape when no explicit material is specified. */
export function smallObjectDefaultMaterial(shape: SmallObjectShape): SurfaceMaterialKind {
  switch (shape) {
    case "utensil-spoon":
    case "utensil-fork":
    case "utensil-knife":
    case "utensil-ladle":
      return "brushed-metal";
    case "utensil-chopsticks":
      return "wood";
    case "food-banana-bunch":
      return "food-fruit";
    case "food-plate-meal":
    case "tableware-mug":
      return "ceramic-glazed";
    case "cookware-pot":
      return "terracotta";
    case "bottle-labeled":
    case "dropper-vial":
      return "glass";
    case "mortar-pestle":
      return "stone";
    case "woven-tray":
      return "wicker";
  }
}

/** Local vertical bounds of any SmallObjects3D builder (all are bottom-grounded at y = 0..h). */
export function smallObjectBounds(
  _shape: SmallObjectShape,
  size: readonly [number, number, number],
): { minY: number; maxY: number } {
  return { minY: 0, maxY: Math.max(0.01, size[1]) };
}
