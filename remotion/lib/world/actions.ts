/** Names a living world's script may use. Pure, so the schema, the checks and the drawing share one list. */
export const THING_KINDS = ["log", "beam", "stones", "wall-box", "footing", "pier", "deck", "girder", "cart", "truck", "person", "bench", "crane", "house", "boat"] as const;
export type ThingKind = (typeof THING_KINDS)[number];

export const ARRIVALS = ["drop", "crane-in", "stack", "pour"] as const;
export const FAILURES = ["bend", "crack", "collapse", "wash-away"] as const;
export const WORLD_ACTIONS = [
  ...ARRIVALS, "dig", "scour", "fill", "water", "pump-out", ...FAILURES,
  "slice", "close-slice", "arrow", "gauge", "daylight", "rain", "lift", "wave", "shake", "cross", "work", "react", "remove",
] as const;
export type WorldAction = (typeof WORLD_ACTIONS)[number];

export const JOBS = ["dig", "hammer", "point", "look-up", "wipe"] as const;
export type Job = (typeof JOBS)[number];
/** Jobs done at a spot. */
export const JOBS_AT: ReadonlySet<Job> = new Set<Job>(["dig", "hammer", "point"]);

/** What a person can feel about something that happens; each has a movement of its own. */
export const FEELINGS = ["shocked", "scared", "surprised", "worried", "sad", "angry", "curious", "thinking", "happy", "excited"] as const;
export type Feeling = (typeof FEELINGS)[number];

/** Actions done to a named thing. */
export const ON_A_THING: ReadonlySet<WorldAction> = new Set<WorldAction>([...ARRIVALS, "pump-out", ...FAILURES, "cross", "work", "react", "remove"]);
/** Actions done at a spot. */
export const AT_A_SPOT: ReadonlySet<WorldAction> = new Set<WorldAction>(["dig", "scour", "fill", "arrow", "gauge", "lift", "wave"]);

export const WORLD_VIEWS = ["act", "result", "slice", "reveal", "detail"] as const;
export type WorldView = (typeof WORLD_VIEWS)[number];

/** Places a camera stop may look at besides a thing's id: at a river, and in a described place next to its own landforms and waters. */
export const WORLD_LOOKS = ["river", "bed", "site"] as const;
/** `wave` is the crest of the wave under way, or where the last one ended. */
export const LAND_LOOKS = ["site", "wave"] as const;

export const isArrival = (a: WorldAction): boolean => (ARRIVALS as readonly string[]).includes(a);
/** How far through a drop or a failure the thing hits: when its dust, splash and sound belong. */
export const HIT_AT = 0.7;
