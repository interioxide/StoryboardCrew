import React, { createContext, useContext } from "react";
import type { Finish3d } from "../lib/finish";
import type { People3d } from "../lib/people/settings";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type ShadingMode = "pbr" | "toon";
export type InkOutlineMode = "off" | "subtle" | "toon";

/** The video's look: "illustrated" is the stylised diorama, "realistic" the look of the full views. */
export type Look = "illustrated" | "realistic";

export type RenderStyleConfig = {
  /** Missing = illustrated. */
  look?: Look;
  /** Settings of the cinematic finish. Missing = the standard finish. */
  finish?: Finish3d;
  /** Settings of 3D people. Missing = people are 2D. */
  people?: People3d;
  shadingMode: ShadingMode;
  inkOutlines: InkOutlineMode;
  contactShadows: boolean;
  worldUvScale?: boolean;
  cameraRelativeRim?: boolean;
  glbHarmonize?: boolean;
  architecturalTrim?: boolean;
  surfaceWear?: number;
  /** Night or a storm: lamps are on. Set for the realistic look only. */
  dark?: boolean;
  /** Under the open sky, where a train stands on its track. */
  outdoors?: boolean;
  /** Height of the water, where there is any. */
  waterY?: number;
  /** Dynamic scene context propagated by Scene3D so nested surfaces auto-resolve era/weather finishes. */
  sceneEra?: Scene3dSpec["era"];
  weatherKind?: Scene3dSpec["weather"];
  enclosureType?: NonNullable<Scene3dSpec["enclosure"]>["type"];
};

export const DEFAULT_RENDER_STYLE: RenderStyleConfig = {
  shadingMode: "pbr",
  inkOutlines: "subtle",
  contactShadows: true,
  worldUvScale: true,
  cameraRelativeRim: true,
  glbHarmonize: true,
  architecturalTrim: true,
  surfaceWear: 0.65,
};

const RenderStyleContext = createContext<RenderStyleConfig>(DEFAULT_RENDER_STYLE);

export const RenderStyleProvider: React.FC<{ value: RenderStyleConfig; children: React.ReactNode }> = ({ value, children }) => (
  <RenderStyleContext.Provider value={value}>{children}</RenderStyleContext.Provider>
);

/** How thick people's outlines are in the realistic look, against the illustrated look. */
export const REALISTIC_INK = 0.45;
export const useInkWeight = (): number => (useContext(RenderStyleContext).look === "realistic" ? REALISTIC_INK : 1);

export function useRenderStyle(): RenderStyleConfig {
  return useContext(RenderStyleContext);
}
