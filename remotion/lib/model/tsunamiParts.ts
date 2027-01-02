/** The seafloor under a tsunami, seen from the side, with depths drawn `tall` times as tall as lengths. */
import { registerPart, type PartContext, type Vec } from "./registry.ts";
import { ROCKS } from "./terrain.ts";
import { bed, type Coast } from "./tsunami.ts";

export const coastOf = (v: Record<string, number>): Coast => ({
  left: v.left!, right: v.right!, deep: v.deep!, shelf: v.shelf!, slopeAt: v.slopeAt!, shelfAt: v.shelfAt!, shoreAt: v.shoreAt!, land: v.land!,
});

/** The ground's outline as drawn: along the floor of the block, then back over the seabed and the land. */
export function seabedOutline({ values }: PartContext): [number, number][] {
  const c = coastOf(values);
  const tall = values.tall!;
  const floor = -c.deep * 1.25 * tall;
  const xs = [...new Set([...Array.from({ length: 61 }, (_, i) => c.left + ((c.right - c.left) * i) / 60), c.slopeAt, c.shelfAt, c.shoreAt])].sort((a, b) => a - b);
  return [[c.left, floor], [c.right, floor], ...[...xs].reverse().map((x): [number, number] => [x, bed(c, x) * tall])];
}

registerPart("seabed", {
  summary: "Seafloor from `left` to `right`: `deep`, then a slope from `slopeAt` to a `shelf` that reaches the beach at `shoreAt` and land `land` high.",
  sizes: ["depth"],
  values: { left: "length", right: "length", deep: "length", shelf: "length", slopeAt: "length", shelfAt: "length", shoreAt: "length", land: "length", tall: "ratio" },
  options: { rock: [...ROCKS] },
  air: true,
  material: "rock",
  anchor: c => [c.values.shoreAt! + (c.values.right! - c.values.shoreAt!) / 2, -c.values.deep! * c.values.tall! / 2, c.size.depth! / 2],
  points: () => ({ middle: [0, 0, 0] }),
  shapes: c => {
    const outline = seabedOutline(c);
    const xs = outline.map(p => p[0]);
    const ys = outline.map(p => p[1]);
    const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const half: Vec = [(Math.max(...xs) - Math.min(...xs)) / 2, (Math.max(...ys) - Math.min(...ys)) / 2, c.size.depth! / 2];
    return [{ type: "extrude", at: [cx, cy, 0], axis: [0, 0, 1], radius: Math.max(half[0], half[1]), half: half[2], outline: outline.map(([x, y]) => [x - cx, y - cy]), turn: 0, twist: 0, extent: half }];
  },
});
