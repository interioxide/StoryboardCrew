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
};

/** Messages like "templateProps.bullets: Too small: …". Unknown templates return [] (reported elsewhere). */
export function checkTemplateProps(template: string, props: unknown): string[] {
  const schema = TEMPLATE_PROPS[template];
  if (!schema) return [];
  const r = schema.safeParse(props);
  if (r.success) return [];
  return r.error.issues.map(i => `templateProps${i.path.length ? "." + i.path.join(".") : ""}: ${i.message}`);
}
