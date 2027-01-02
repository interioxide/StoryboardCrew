import type { CharacterTattooSchema } from "../../src/script/scriptJson.js";
import type { z } from "zod";

export type CharacterTattooSpec = z.infer<typeof CharacterTattooSchema>;
export type TattooPlacement = CharacterTattooSpec["placement"];

/** How much of the arm skin is exposed for tattoos based on `upperClothing.sleeves`. */
export function armTattooCoverage(sleeves?: string): "none" | "forearm" | "full" {
  if (sleeves === "sleeveless") return "full";
  if (sleeves === "short" || sleeves === "rolled") return "forearm";
  return "none";
}

/** Filters `tattoos` for a specific body placement, expanding `"both-arms"` to left & right arms. */
export function tattoosForPlacement(
  tattoos: readonly CharacterTattooSpec[] | undefined,
  placement: Exclude<TattooPlacement, "both-arms">,
): CharacterTattooSpec[] {
  if (!tattoos?.length) return [];
  return tattoos.filter((t) => {
    if (t.placement === placement) return true;
    if (t.placement === "both-arms" && (placement === "left-arm" || placement === "right-arm")) return true;
    return false;
  });
}
