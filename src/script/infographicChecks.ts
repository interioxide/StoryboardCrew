import type { StyleBible } from "../config/styleBibleTypes.js";
import { infographicWordRefs } from "../../remotion/lib/infographicTimeline.js";
import { fitGrid } from "../../remotion/infographics/layout.js";
import { SceneSchema } from "./scriptJson.js";
import { parseTaggedNarration } from "./tags.js";

/** Approximate pictogram icon size in a 9:16 frame (content body after the title band and label rows). */
export function pictogramIconPx(total: number): number {
  const { cell } = fitGrid(total, 760, 520);
  return cell * 0.8;
}

/** Non-blocking infographic warnings: out-of-range element `atWord`s, tiny pictogram icons. */
export function infographicWarnings(j: unknown, styleBible?: StyleBible): string[] {
  const raw = j && typeof j === "object" ? (j as { scenes?: unknown }).scenes : undefined;
  if (!Array.isArray(raw)) return [];
  const scenes = raw.flatMap(r => {
    const p = SceneSchema.safeParse(r);
    return p.success ? [p.data] : [];
  });
  const out: string[] = [];
  const minIcon = styleBible?.infographics.min_icon_px ?? 26;
  for (const s of scenes) {
    const words = parseTaggedNarration(s.narration).words.length;
    for (const ref of infographicWordRefs(s.template, s.templateProps)) {
      if (ref.atWord >= words) out.push(`scene ${s.id}: infographic ${ref.element} atWord ${ref.atWord} is past the scene's ${words} spoken words`);
    }
    if ((s.template === "pictogram" || s.template === "size_comparison") && typeof s.templateProps.total === "number") {
      const px = pictogramIconPx(s.templateProps.total);
      if (px < minIcon) out.push(`scene ${s.id}: ${s.templateProps.total} pictogram icons fit at ~${Math.round(px)}px (< ${minIcon}px); use a smaller total or valueText`);
    }
    if (s.template === "data-chart" && s.templateProps.highlight && typeof s.templateProps.highlight === "object") {
      const note = (s.templateProps.highlight as { note?: unknown }).note;
      if (typeof note === "string" && note.length > 26) {
        out.push(`scene ${s.id}: data-chart highlight.note is ${note.length} chars (keep ≤ 26 for readable callout pills)`);
      }
    }
  }
  return out;
}
