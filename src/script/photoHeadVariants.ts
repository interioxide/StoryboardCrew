/** Extra real photos one person can have beside the main (neutral) one. `left`/`right`: where the face points in the image. */
export const PHOTO_HEAD_VARIANTS = ["happy", "serious", "shocked", "left", "right"] as const;
export type PhotoHeadVariant = (typeof PHOTO_HEAD_VARIANTS)[number];

/** `<id>_<variant>` is a variant only when `<id>` is listed too, so `jane_doe_young` or a lone `john_left` stays its own person. */
export function parsePhotoVariantId(id: string, listedIds: ReadonlySet<string>): { person: string; variant: PhotoHeadVariant } | null {
  const cut = id.lastIndexOf("_");
  if (cut <= 0) return null;
  const person = id.slice(0, cut);
  const variant = PHOTO_HEAD_VARIANTS.find(v => v === id.slice(cut + 1));
  return variant && listedIds.has(person) ? { person, variant } : null;
}
