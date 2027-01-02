export type RoomTrimStrip = {
  size: [number, number, number];
  pos: [number, number, number];
  kind: "wood" | "plaster" | "stone";
};

/**
 * Generates proportional architectural room trim (crown molding, wainscot chair rail,
 * and vertical corner pilasters) for a standard 26m x 9.6m x 18.5m procedural room enclosure.
 * Returns an empty array when `enabled` is false.
 */
export function buildRoomTrimSpecs(opts: {
  enabled: boolean;
  era?: string;
}): RoomTrimStrip[] {
  if (!opts.enabled) return [];
  const kind: RoomTrimStrip["kind"] =
    opts.era === "ancient" || opts.era === "medieval" ? "stone" : "wood";

  return [
    // Upper crown molding along back, left, and right walls
    { size: [26, 0.28, 0.58], pos: [0, 9.25, 0.08], kind },
    { size: [0.58, 0.28, 18.5], pos: [-12.9, 9.25, 9], kind },
    { size: [0.58, 0.28, 18.5], pos: [12.9, 9.25, 9], kind },
    // Mid-wall wainscot chair rail (y = 1.15m)
    { size: [25.6, 0.1, 0.56], pos: [0, 1.15, 0.06], kind },
    { size: [0.56, 0.1, 18.2], pos: [-12.92, 1.15, 9], kind },
    { size: [0.56, 0.1, 18.2], pos: [12.92, 1.15, 9], kind },
    // Vertical back-corner pilasters framing wall transitions
    { size: [0.42, 9.4, 0.42], pos: [-12.68, 4.7, 0.22], kind },
    { size: [0.42, 9.4, 0.42], pos: [12.68, 4.7, 0.22], kind },
  ];
}
