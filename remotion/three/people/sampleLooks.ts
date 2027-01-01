/** The two people of the sample scene. */
import { usualHeight } from "../../lib/people/figure";
import type { PersonLook } from "./PersonFigure";

export const SAMPLE_LOOKS: Record<"woman" | "man", PersonLook> = {
  woman: {
    figure: { gender: "female", age: "young", build: "slim", heritage: "southeast-asian", face: "heart", height: usualHeight("female", "young", "average"), features: { "eyes/eye-scale": 0.8, "mouth/mouth-lowerlip-volume": -0.1, "mouth/mouth-upperlip-volume": -0.25, "chin/chin-width": -0.35, "eyebrows/eyebrows-trans": -0.3, "nose/nose-scale-horiz": -0.2, "cheek/cheek-bones": 0.35, "neck/neck-scale-horiz": -0.6, "chin/chin-bones": -0.5, "head/head-fat": -0.35, "nose/nose-width3": -0.3 } },
    skin: "#B78A68", lips: "#A3584C", iris: "#4A2A16", hair: { kind: "bun", colour: "#1B120E", grey: 0 }, brows: 0.55, lashes: 0.9, beard: "none", lines: 0,
    wear: { upperClothing: { style: "filipiniana", color: "#E4D8BC", secondaryColor: "#D9C79E", trimColor: "#B08A4A" }, lowerClothing: { style: "skirt", color: "#6E2833" }, footwear: { style: "shoes", color: "#5A2430" } },
  },
  man: {
    figure: { gender: "male", age: "middle", build: "average", heritage: "southeast-asian", face: "square", height: usualHeight("male", "middle", "average"), features: { "eyes/eye-scale": 0.35, "nose/nose-scale-horiz": 0.35, "chin/chin-width": 0.35, "cheek/cheek-bones": 0.3 } },
    skin: "#946A4C", lips: "#84483A", iris: "#3A2113", hair: { kind: "short", colour: "#17110E", grey: 0.08 }, brows: 0.95, lashes: 0.5, beard: "mustache", lines: 0.4,
    wear: { upperClothing: { style: "baro", color: "#CFC3A8" }, lowerClothing: { style: "trousers", color: "#46505E" }, footwear: { style: "shoes", color: "#4A2F1E" }, headwear: { style: "salakot", color: "#C2A066" } },
  },
};
