/** The places a living world can happen in. No imports: the schema, the commands and the tests share this list. */
export type PlaceInfo = { /** Stories it suits, in plain words. */ fits: string; /** Offered to the owner by /make-video. */ ready: boolean };
export const PLACES = {
  river: { fits: "a river with two banks and soil and rock below: crossings, bridges, floods, digging and building beside or in the water", ready: true },
  land: { fits: "any outdoor land and water: coasts and the sea floor, lakes, valleys, mountains, plains, with waves, shaking and ground that lifts or breaks", ready: true },
} as const satisfies Record<string, PlaceInfo>;
export type PlaceKind = keyof typeof PLACES;
export const PLACE_KINDS = Object.keys(PLACES) as [PlaceKind, ...PlaceKind[]];

/** How a video's camera moves: one unbroken shot, the same with a few cuts, or a new place for each part. */
export const CAMERA_STYLES = ["one-take", "one-take-cuts", "scenes"] as const;
export type CameraStyle = (typeof CAMERA_STYLES)[number];

export const readyPlaces = (places: Record<string, PlaceInfo> = PLACES): [string, PlaceInfo][] => Object.entries(places).filter(([, p]) => p.ready);
