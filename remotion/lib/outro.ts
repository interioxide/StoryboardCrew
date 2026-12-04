import type { OutroStyle, RenderPlan } from "../../src/render/types.js";

type OutroInputs = Pick<RenderPlan, "outro" | "channelLogo" | "hideOutroLogo">;

/** The outro style to draw: the channel's choice, or "pill" when it can't be drawn (logo style without a logo, host style without a host). */
export function resolveOutroStyle(plan: OutroInputs): OutroStyle {
  const style = plan.outro?.style ?? "pill";
  if (style === "logo" && (!plan.channelLogo || plan.hideOutroLogo)) return "pill";
  if (style === "host" && !plan.outro?.host) return "pill";
  return style;
}

/** The channel's follow-button word, in its own language. */
export function followLabel(plan: Pick<RenderPlan, "outro">): string {
  return plan.outro?.followLabel ?? "Follow";
}
