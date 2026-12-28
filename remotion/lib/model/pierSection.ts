/**
 * A bridge pier being built in a river, cut open from the bedrock to the sky: where each piece of the work stands,
 * where labels point and what each close-up frames. Metres; x runs along the bridge from the pier's middle, y up from
 * the river bed and z toward the viewer, with the cut at 0. Pure.
 */
import type { P2, P3 } from "./damSection.ts";

/** What the narration can bring in, each from its word. */
export const PIER_ITEMS = [
  "flow", "shallow", "scour", "barge", "casing", "drill", "cage", "tremie", "sheets", "seal", "uplift", "pump", "push", "brace", "cap", "pier", "deck", "traffic", "load",
] as const;
export type PierItem = (typeof PIER_ITEMS)[number];

export const PIER_SPOTS = [
  "river", "surface", "shallow", "bed", "soil", "bedrock", "barge", "crane", "casing", "drill", "cage", "tremie", "pile", "pile-tip", "sheets", "seal", "dry", "brace", "cap", "pier", "deck",
] as const;
export type PierSpot = (typeof PIER_SPOTS)[number];

/** The sheet values a model's `pier` block names, one for each size below. */
export const PIER_FIGURES = [
  "depth", "soil", "pileDiameter", "pileLength", "pileSpacing", "pileRow", "damWidth", "damEmbed", "damAbove", "seal", "capWidth", "capHeight", "pierWidth", "pierHeight", "span", "girder",
] as const;
export type PierFigure = (typeof PIER_FIGURES)[number];

export type PierFigures = {
  /** Water over the bed, and loose ground over the rock. */
  depth: number; soil: number;
  pile: { diameter: number; length: number; spacing: number; row: number };
  dam: { width: number; embed: number; above: number };
  seal: number;
  cap: { width: number; height: number };
  pier: { width: number; height: number };
  span: number; girder: number;
};

/** Sizes from a sheet's values, given in millimetres (the pile count as it is). */
export function pierFigures(value: (figure: PierFigure) => number): PierFigures {
  const m = (figure: PierFigure) => value(figure) / 1000;
  return {
    depth: m("depth"), soil: m("soil"),
    pile: { diameter: m("pileDiameter"), length: m("pileLength"), spacing: m("pileSpacing"), row: Math.max(1, Math.round(value("pileRow"))) },
    dam: { width: m("damWidth"), embed: m("damEmbed"), above: m("damAbove") },
    seal: m("seal"), cap: { width: m("capWidth"), height: m("capHeight") }, pier: { width: m("pierWidth"), height: m("pierHeight") },
    span: m("span"), girder: m("girder"),
  };
}

/** What cannot be built as given. */
export function pierErrors(f: PierFigures): string[] {
  const row = (f.pile.row - 1) * f.pile.spacing + f.pile.diameter;
  return [
    ...(f.pile.row > 1 && f.pile.spacing <= f.pile.diameter ? ["the piles are closer together than they are wide"] : []),
    ...(row > f.cap.width ? ["the pile cap is narrower than its row of piles"] : []),
    ...(f.cap.width >= f.dam.width ? ["the pile cap does not fit inside the steel wall"] : []),
    ...(f.pier.width > f.cap.width ? ["the pier is wider than its cap"] : []),
    ...(f.dam.embed >= f.pile.length ? ["the steel wall goes deeper than the piles"] : []),
  ];
}

export function pierSection(f: PierFigures) {
  const piles = Array.from({ length: f.pile.row }, (_, k) => (k - (f.pile.row - 1) / 2) * f.pile.spacing);
  const wall = f.dam.width / 2;
  const capBase = f.seal;
  const capTop = capBase + f.cap.height;
  const pierTop = capTop + f.pier.height;
  return {
    ...f,
    piles, wall, capBase, capTop, pierTop,
    /** The pile the close-ups follow: nearest the middle, on the left. */
    lead: piles[Math.floor((f.pile.row - 1) / 2)]!,
    tip: -f.pile.length,
    sheetTop: f.depth + f.dam.above,
    sheetFoot: -f.dam.embed,
    deckTop: pierTop + f.girder,
  };
}
export type PierSectionPlan = ReturnType<typeof pierSection>;

/** Where a label may point. */
export function pierSpot(s: PierSectionPlan, spot: PierSpot): P3 {
  const spots: Record<PierSpot, P3> = {
    river: [-s.wall * 1.7, s.depth * 0.5, 0],
    surface: [-s.wall * 1.7, s.depth * 0.95, 0],
    shallow: [0, s.depth * 0.5, 0],
    bed: [-s.wall * 1.5, 0, 0],
    soil: [s.wall * 1.35, -s.soil * 0.5, 0],
    bedrock: [s.wall * 1.35, (s.tip - s.soil) / 2, 0],
    barge: [s.wall * 1.9, s.depth + 1, 0],
    crane: [s.wall * 1.7, s.depth + 9, 0],
    casing: [s.lead - s.pile.diameter / 2, s.depth * 0.7, 0],
    drill: [s.lead, s.tip * 0.6, 0],
    cage: [s.lead, s.tip * 0.35, 0],
    tremie: [s.lead, s.tip * 0.75, 0],
    pile: [s.lead, s.tip * 0.45, 0],
    "pile-tip": [s.lead, s.tip * 0.97, 0],
    sheets: [-s.wall, s.depth * 0.75, 0],
    // Between the last two piles, where the slab itself is in view.
    seal: [s.piles.at(-1)! - (s.pile.row > 1 ? s.pile.spacing / 2 : -s.pile.diameter), s.seal * 0.5, 0],
    dry: [s.wall * 0.6, s.depth * 0.55, 0],
    brace: [s.wall * 0.4, s.depth * 0.85, 0],
    cap: [s.cap.width * 0.35, (s.capBase + s.capTop) / 2, 0],
    pier: [0, (s.capTop + s.pierTop) / 2, 0],
    deck: [s.wall * 1.3, s.pierTop + s.girder * 0.6, 0],
  };
  return spots[spot];
}

export const PIER_SHOTS = ["site", "bed", "pile", "tip", "cofferdam", "cap", "pier", "bridge"] as const;
export type PierShot = (typeof PIER_SHOTS)[number];

/** The slice a view frames: the whole works, or one part with enough round it to know where it is. */
export function pierShot(s: PierSectionPlan, part?: string): { min: P3; max: P3 } {
  const span = (half: number, y0: number, y1: number, x = 0): { min: P3; max: P3 } => ({ min: [x - half, y0, -2], max: [x + half, y1, 0] });
  switch (part) {
    case "bed": return span(s.wall * 1.1, -s.soil, s.depth * 1.15);
    case "pile": return span(s.wall * 0.8, s.tip * 1.05, s.depth, s.lead);
    case "tip": return span(s.pile.diameter * 3.2, s.tip * 1.08, s.tip * 0.72, s.lead);
    case "cofferdam": return span(s.wall * 1.25, s.sheetFoot, s.sheetTop * 1.08);
    case "cap": return span(s.wall * 0.95, -s.pile.diameter * 2, s.capTop + s.pile.diameter * 3);
    case "pier": return span(s.wall * 1.4, 0, s.deckTop * 1.05);
    case "bridge": return span(s.span * 1.12, 0, s.deckTop * 1.3);
    default: return span(s.wall * 2.1, s.tip * 1.05, s.deckTop * 1.1);
  }
}

/** The line each measured size is drawn along. */
export function pierDimension(s: PierSectionPlan, of: "depth" | "length" | "diameter" | "seal"): [P3, P3] {
  const side = -s.wall * 1.18;
  switch (of) {
    case "depth": return [[side, 0, 0], [side, s.depth, 0]];
    case "length": return [[s.lead - s.pile.diameter * 1.4, 0, 0], [s.lead - s.pile.diameter * 1.4, s.tip, 0]];
    case "diameter": return [[s.lead - s.pile.diameter / 2, s.tip - 1, 0], [s.lead + s.pile.diameter / 2, s.tip - 1, 0]];
    case "seal": return [[s.wall * 0.88, 0, 0], [s.wall * 0.88, s.seal, 0]];
  }
}

/** The river bed: a hollow on each side of anything the current has to go round, `scour` 0 to 1. */
export function bedAt(s: PierSectionPlan, x: number, scour: number): number {
  const near = Math.abs(x) - s.pier.width / 2;
  const ripple = Math.sin(x * 0.7) * 0.12 + Math.sin(x * 0.23 + 1) * 0.2;
  return ripple - scour * s.soil * 0.35 * Math.exp(-((Math.max(0, near) / (s.pier.width * 1.2)) ** 2));
}

/** The closed outline of the loose ground, bed on top and rock beneath. */
export function soilOutline(s: PierSectionPlan, half: number, scour: number, step = 0.5): P2[] {
  const xs = Array.from({ length: Math.round((half * 2) / step) + 1 }, (_, i) => -half + i * step);
  return [...xs.map((x): P2 => [x, bedAt(s, x, scour)]), [half, -s.soil], [-half, -s.soil]];
}
