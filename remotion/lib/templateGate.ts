import { INFOGRAPHIC_TEMPLATES, NEW_INFOGRAPHIC_TEMPLATES } from "./infographicTimeline.ts";

/** Templates that draw over a `full` + `cinematic` video (besides the hook's and the closing cards). */
const CINEMATIC_TEMPLATES = new Set(["data-chart", "size_comparison", "full_cutaway", ...NEW_INFOGRAPHIC_TEMPLATES]);

export type GateInput = {
  template: string;
  role: string;
  captionsOnly: boolean;
  cinematic: boolean;
  hideInfographics?: boolean;
};

/**
 * Whether a scene's template draws. Closing cards always do; infographic templates draw unless `hideInfographics`
 * is true; otherwise captions-only draws none, non-cinematic draws all, cinematic draws the hook's and a
 * short allow-list.
 */
export function templateDraws(g: GateInput): boolean {
  if (g.role === "outro" || g.role === "shoutout") return true;
  if (INFOGRAPHIC_TEMPLATES.has(g.template)) return !g.hideInfographics;
  if (g.captionsOnly) return false;
  if (!g.cinematic) return true;
  return g.role === "hook" || CINEMATIC_TEMPLATES.has(g.template) || g.template.startsWith("host_plus_");
}

/**
 * An infographic in a captions-only video still shows its source credit (full overlays draw it with the other
 * overlays). The credit is only set when source credits are on for the video (`SourceCredit: show`).
 */
export const showsInfographicCredit = (g: GateInput, sourceCredit?: string) =>
  Boolean(sourceCredit) && g.captionsOnly && !g.hideInfographics && INFOGRAPHIC_TEMPLATES.has(g.template);
