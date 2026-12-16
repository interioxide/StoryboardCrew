import { z } from "zod";

const str = z.string().trim().min(1);
const text = z.object({ text: str });
const pair = z.object({ left: str, right: str });

export const TEMPLATE_PROPS: Record<string, z.ZodType> = {
  "title-card": z.object({ title: str }),
  "character-bullets": z.object({ bullets: z.array(str).min(2).max(4) }),
  "comparison-split": pair,
  "stat-pop": z.object({ value: str, label: str }),
  "call-to-action": text,
  timeline: z.object({ events: z.array(z.object({ date: str, label: str })).min(2).max(5) }),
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
    count: z.number().int().min(1).max(25).optional(),
    total: z.number().int().min(1).max(25).optional(),
    suffix: z.string().optional(),
  }),
  myth_vs_fact: z.object({ myth: str, fact: str }),
  "data-chart": z.object({
    title: str,
    chartType: z.enum(["bar", "line", "pie", "donut"]),
    unit: z.string().optional(),
    labels: z.array(str).min(2).max(6),
    series: z.array(z.object({
      name: str,
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
      values: z.array(z.number().finite()).min(2).max(6),
    })).min(1).max(3),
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
