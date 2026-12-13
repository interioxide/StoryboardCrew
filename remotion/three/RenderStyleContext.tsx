import React, { createContext, useContext } from "react";

export type ShadingMode = "pbr" | "toon";
export type InkOutlineMode = "off" | "subtle" | "toon";

export type RenderStyleConfig = {
  shadingMode: ShadingMode;
  inkOutlines: InkOutlineMode;
  contactShadows: boolean;
};

export const DEFAULT_RENDER_STYLE: RenderStyleConfig = {
  shadingMode: "pbr",
  inkOutlines: "subtle",
  contactShadows: true,
};

const RenderStyleContext = createContext<RenderStyleConfig>(DEFAULT_RENDER_STYLE);

export const RenderStyleProvider: React.FC<{ value: RenderStyleConfig; children: React.ReactNode }> = ({ value, children }) => (
  <RenderStyleContext.Provider value={value}>{children}</RenderStyleContext.Provider>
);

export function useRenderStyle(): RenderStyleConfig {
  return useContext(RenderStyleContext);
}
