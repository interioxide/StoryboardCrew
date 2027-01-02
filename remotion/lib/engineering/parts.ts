/** Names shared by the fact sheet, the validator and the renderer. Pure: no Node or React imports. */
export const ENGINE_PARTS = [
  "cylinder-block", "crankcase", "cylinder-head", "head-cover", "crankshaft", "connecting-rod", "piston", "piston-pin", "piston-rings",
  "camshaft", "intake-rocker", "exhaust-rocker", "timing-drive", "intake-valve", "exhaust-valve", "valve-springs", "spark-plug", "intake-port", "exhaust-port",
] as const;

/** A car engine's parts: the single cylinder's (less its rockers) and what only it has. */
export const CAR_ENGINE_PARTS = [
  "cylinder-block", "cylinder-head", "crankshaft", "connecting-rod", "piston", "piston-pin", "piston-rings",
  "camshaft", "tappets", "intake-valve", "exhaust-valve", "valve-springs", "spark-plug", "fuel-injector",
  "water-jacket", "flywheel", "oil-pan",
] as const;

/** Housings joined to another: cutting or fading the first does the same to the second, so nothing hides what was opened. */
const JOINED: Record<string, string> = { "cylinder-block": "crankcase", "cylinder-head": "head-cover" };

/** The named parts, with the housings that open along with them. */
export const withJoined = (parts: readonly string[]): string[] =>
  [...new Set(parts.flatMap(p => (JOINED[p] ? [p, JOINED[p]] : [p])))];

export type CarEnginePart = (typeof CAR_ENGINE_PARTS)[number];

export type EnginePart = (typeof ENGINE_PARTS)[number];

export const ENGINEERING_MATERIALS = ["forged-steel", "cast-iron", "aluminium", "copper", "brass", "rubber", "laminated-steel", "enamelled-copper", "magnet", "concrete", "reinforcing-steel", "brick", "timber", "glass", "soil", "water", "mineral-wool", "plaster", "clay", "rock"] as const;

export type EngineeringMaterial = (typeof ENGINEERING_MATERIALS)[number];
