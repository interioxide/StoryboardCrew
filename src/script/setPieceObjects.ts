/** Names and default sizes of the illustrated library objects (drawn by remotion/lib/objects). Sizes are [width, height, depth] in metres. */
export const SET_PIECE_OBJECTS = {
  chair: { group: "household", size: [0.62, 1.2, 0.6], color: "#8A5A36" },
  table: { group: "household", size: [1.6, 0.92, 0.95], color: "#8A5A36" },
  "clay-jar": { group: "goods", size: [0.62, 0.85, 0.62], color: "#B9653C" },
  sack: { group: "goods", size: [0.72, 0.9, 0.62], color: "#B79A6B" },
  crate: { group: "goods", size: [0.82, 0.78, 0.82], color: "#A9784A" },
  "stone-house": { group: "buildings", size: [3.2, 2.9, 2.2], color: "#B7AC9B" },
  "nipa-hut": { group: "buildings", size: [3.8, 4.2, 3.4], color: "#C2A572" },
  "wooden-house": { group: "buildings", size: [5, 4.4, 4.4], color: "#C9CBBE" },
  "concrete-house": { group: "buildings", size: [4.8, 3.5, 3.9], color: "#C9BFA6" },
  "bahay-na-bato": { group: "buildings", size: [5.4, 5.6, 4.4], color: "#B9AB92" },
  "mudbrick-house": { group: "buildings", size: [3.8, 2.8, 3.4], color: "#C29D70" },
  "market-stall": { group: "buildings", size: [2.3, 2.3, 1.3], color: "#B8433A" },
  lantern: { group: "tools", size: [0.4, 0.66, 0.4], color: "#3A332C" },
  bed: { group: "household", size: [2, 0.95, 1.1], color: "#7A5034" },
  shelf: { group: "household", size: [1.2, 1.6, 0.38], color: "#8A5A36" },
  lamp: { group: "household", size: [0.5, 0.95, 0.5], color: "#7D6A45" },
  pot: { group: "household", size: [0.6, 0.5, 0.6], color: "#6E6A66" },
  book: { group: "household", size: [0.42, 0.12, 0.3], color: "#7A2E2E" },
  rug: { group: "household", size: [2, 0.04, 1.3], color: "#8E3B3B" },
  wall: { group: "buildings", size: [2.6, 1.5, 0.36], color: "#A89E8E" },
  door: { group: "buildings", size: [1.25, 2.3, 0.24], color: "#7A4F30" },
  window: { group: "buildings", size: [1, 1.2, 0.14], color: "#7A4F30" },
  stairs: { group: "buildings", size: [1.6, 1, 1.4], color: "#A8A095" },
  column: { group: "buildings", size: [0.62, 2.8, 0.62], color: "#D8D0C0" },
  "lantern-post": { group: "buildings", size: [0.5, 2.6, 0.5], color: "#38342F" },
  basket: { group: "goods", size: [0.7, 0.62, 0.7], color: "#B4854C" },
  barrel: { group: "goods", size: [0.7, 0.95, 0.7], color: "#8E5E36" },
  pouch: { group: "goods", size: [0.36, 0.4, 0.3], color: "#8A5A36" },
  coins: { group: "goods", size: [0.42, 0.16, 0.3], color: "#D9AC3C" },
  bread: { group: "goods", size: [0.46, 0.22, 0.28], color: "#C48A45" },
  hammer: { group: "tools", size: [0.42, 0.62, 0.11], color: "#9A6B42" },
  shovel: { group: "tools", size: [0.32, 1.3, 0.1], color: "#9A6B42" },
  sword: { group: "tools", size: [0.36, 1.15, 0.09], color: "#C3C8CF" },
  shield: { group: "tools", size: [0.72, 0.92, 0.12], color: "#8E2F2F" },
  drum: { group: "tools", size: [0.66, 0.62, 0.66], color: "#8E3F2C" },
  bell: { group: "tools", size: [0.8, 1.1, 0.42], color: "#B8863B" },
  "candle-stand": { group: "tools", size: [0.55, 0.8, 0.3], color: "#B8923E" },
  scroll: { group: "tools", size: [0.62, 0.11, 0.42], color: "#E9DBB4" },
} as const satisfies Record<string, { group: "household" | "buildings" | "goods" | "tools"; size: readonly [number, number, number]; color: string }>;

/** Library houses the realistic look builds in full (remotion/lib/realisticHouse.ts). */
export const HOUSE_STYLES = ["nipa-hut", "wooden-house", "concrete-house", "bahay-na-bato", "mudbrick-house", "stone-house"] as const satisfies readonly (keyof typeof SET_PIECE_OBJECTS)[];

export type SetPieceObjectName = keyof typeof SET_PIECE_OBJECTS;
export const SET_PIECE_OBJECT_NAMES = Object.keys(SET_PIECE_OBJECTS) as [SetPieceObjectName, ...SetPieceObjectName[]];

/** The three library names closest to a mistyped one (by shared letter pairs). */
export function closestObjectNames(name: string): SetPieceObjectName[] {
  const pairs = (s: string) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
  const want = pairs(name.toLowerCase());
  const score = (n: string) => {
    const have = pairs(n);
    const shared = [...want].filter(p => have.has(p)).length;
    return (2 * shared) / Math.max(1, want.size + have.size) + (n[0] === name[0]?.toLowerCase() ? 0.1 : 0);
  };
  return [...SET_PIECE_OBJECT_NAMES].sort((a, b) => score(b) - score(a)).slice(0, 3);
}
