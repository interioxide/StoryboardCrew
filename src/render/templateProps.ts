import { readFileSync } from "node:fs";
import { z } from "zod";

const str = z.string().trim().min(1);
const text = z.object({ text: str });
const word = z.number().int().min(0);
const hex6 = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const pair = z.object({ left: str, right: str, leftAtWord: word.optional(), rightAtWord: word.optional() });

/** Allowed infographic icon names (config/infographic-icons.json; mirrored by remotion/infographics/icons.tsx). */
export const INFOGRAPHIC_ICONS: ReadonlySet<string> = new Set(
  Object.keys((JSON.parse(readFileSync(new URL("../../config/infographic-icons.json", import.meta.url), "utf8")) as { icons: Record<string, string> }).icons),
);
const icon = z.string().refine(v => INFOGRAPHIC_ICONS.has(v), { message: "unknown icon; use a name from config/infographic-icons.json" });

export const TEMPLATE_PROPS: Record<string, z.ZodType> = {
  "title-card": z.object({ title: str }),
  "character-bullets": z.object({ bullets: z.array(str).min(2).max(4) }),
  "comparison-split": pair,
  "stat-pop": z.object({ value: str, label: str, atWord: word.optional() }),
  "call-to-action": z.object({ text: str, calm: z.boolean().optional() }),
  timeline: z.object({ events: z.array(z.object({ date: str, label: str, atWord: word.optional() })).min(2).max(5) }),
  "map-pin": z.object({ place: str }),
  "did-you-know": text,
  "then-vs-now": pair,
  host_plus_map: z.object({ place: str, routeLabel: z.string().optional() }),
  host_plus_split: pair,
  host_plus_timeline: z.object({ events: z.array(z.object({ date: str, label: str })).min(2).max(5) }),
  full_cutaway: z
    .object({
      label: str,
      src: z.string().optional(),
      license: z.string().optional(),
      source_url: z.string().url().optional(),
    })
    .refine(v => !v.src || (Boolean(v.license?.trim()) && Boolean(v.source_url)), {
      message: "public-domain image cutout requires both license and source_url metadata",
    }),
  size_comparison: z.object({
    label: str,
    value: z.number(),
    count: z.number().int().min(1).max(100).optional(),
    total: z.number().int().min(1).max(100).optional(),
    suffix: z.string().optional(),
    icon: icon.optional(),
    atWord: word.optional(),
  }).refine(v => (v.count ?? 8) <= (v.total ?? 10), { message: "count must not exceed total" }),
  myth_vs_fact: z.object({ myth: str, fact: str, leftAtWord: word.optional(), rightAtWord: word.optional() }),
  "data-chart": z.object({
    title: str,
    chartType: z.enum(["bar", "stacked-bar", "line", "area", "pie", "donut"]),
    unit: z.string().optional(),
    labels: z.array(str).min(2).max(6),
    series: z.array(z.object({
      name: str,
      color: hex6.optional(),
      values: z.array(z.number().finite()).min(2).max(6),
      atWord: word.optional(),
    })).min(1).max(3),
    labelAtWords: z.array(word).max(6).optional(),
    highlight: z.object({ index: z.number().int().min(0), note: z.string().trim().min(1).max(24), atWord: word.optional() }).optional(),
  }).refine(v => !v.highlight || v.highlight.index < v.labels.length, { message: "highlight.index must point at one of the labels", path: ["highlight", "index"] }),
  pictogram: z.object({
    label: str,
    total: z.number().int().min(2).max(100),
    count: z.number().int().min(0),
    icon: icon.optional(),
    highlightCount: z.number().int().min(1).optional(),
    highlightIcon: icon.optional(),
    highlightLabel: z.string().trim().min(1).max(32).optional(),
    countLabel: z.string().trim().min(1).max(32).optional(),
    valueText: z.string().trim().min(1).max(16).optional(),
    atWord: word.optional(),
    highlightAtWord: word.optional(),
  }).refine(v => v.count + (v.highlightCount ?? 0) <= v.total, { message: "count + highlightCount must not exceed total" }),
  gauge: z.object({
    label: str,
    value: z.number().finite(),
    max: z.number().positive().optional(),
    style: z.enum(["ring", "semicircle"]).optional(),
    unit: z.string().max(6).optional(),
    prefix: z.string().max(3).optional(),
    decimals: z.number().int().min(0).max(2).optional(),
    bands: z.array(z.object({ to: z.number(), color: hex6.optional() })).max(4).optional(),
    atWord: word.optional(),
  }).refine(v => v.value >= 0 && v.value <= (v.max ?? 100), { message: "value must be between 0 and max" }),
  "ranking-race": z.object({
    title: str,
    steps: z.array(str).min(2).max(6),
    items: z.array(z.object({
      name: z.string().trim().min(1).max(20),
      color: hex6.optional(),
      icon: icon.optional(),
      values: z.array(z.number().finite().min(0)).min(2).max(6),
    })).min(3).max(8),
    unit: z.string().optional(),
    stepAtWords: z.array(word).max(6).optional(),
  }).refine(v => v.items.every(i => i.values.length === v.steps.length), { message: "every item needs one value per step" }),
  "process-flow": z.object({
    title: str.optional(),
    steps: z.array(z.object({ label: z.string().trim().min(1).max(28), icon: icon.optional(), atWord: word.optional() })).min(2).max(6),
  }),
  "whiteboard-sketch": z.object({
    title: str.optional(),
    items: z.array(str).min(1).max(5),
  }),
  shoutout: z
    .object({
      image: str.optional(),
      images: z.array(str).min(1).optional(),
      title: str.optional(),
    })
    .refine(v => Boolean(v.image) || Boolean(v.images && v.images.length > 0), {
      message: "shoutout requires image or non-empty images[]",
    }),
};

/** Messages like "templateProps.bullets: Too small: …". Unknown templates return [] (reported elsewhere). */
export function checkTemplateProps(template: string, props: unknown): string[] {
  const schema = TEMPLATE_PROPS[template];
  if (!schema) return [];
  const r = schema.safeParse(props);
  if (r.success) return [];
  return r.error.issues.map(i => `templateProps${i.path.length ? "." + i.path.join(".") : ""}: ${i.message}`);
}
