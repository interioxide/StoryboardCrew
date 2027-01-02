/**
 * A gravity dam cut open from the river bed to the sky: its outline, the ways water takes through it, where labels
 * point and what each close-up frames. Metres; x runs downstream from the dam's wet face, y up from the river bed and
 * z toward the viewer, with the cut at 0. Pure.
 */
export type P2 = [x: number, y: number];
export type P3 = [x: number, y: number, z: number];

export const SECTION_ITEMS = [
  "battery", "river", "triangle", "weight", "seepage", "uplift", "grout", "drain", "penstock", "turbine", "lights", "storm", "flood-line", "overtop",
] as const;
export type SectionItem = (typeof SECTION_ITEMS)[number];

export const SECTION_SPOTS = [
  "water", "surface", "deep", "crest", "body", "weight", "uplift", "grout", "drain", "bedrock", "gate", "spill", "penstock", "turbine", "generator", "lights", "river", "flood-line",
] as const;
export type SectionSpot = (typeof SECTION_SPOTS)[number];

export type Through = "powerhouse" | "spillway";

export type DamFigures = {
  base: number; crest: number; sill: number; top: number; depth: number; width: number;
  gate: { height: number; length: number };
  house: { length: number; height: number };
};

export function damSection(f: DamFigures, through: Through) {
  /** The part that never passes water stands a little above the fullest level. */
  const crown = f.top * 1.055;
  const wall: P2[] = [[0, 0], [f.base, 0], [f.crest, f.sill], [f.crest, crown], [0, crown]];
  const spillway: P2[] = [[0, 0], [f.base, 0], [f.crest, f.sill], [0, f.sill]];
  // The cut runs through the machines or through a gate; the other lies behind it.
  const gateLength = Math.min(f.gate.length, f.width * 0.6);
  const front = through === "spillway" ? 0 : (f.width - gateLength) * 0.6;
  const bays = [
    ...(front ? [{ from: 0, to: -front, outline: wall, spill: false }] : []),
    { from: -front, to: -front - gateLength, outline: spillway, spill: true },
    { from: -front - gateLength, to: -f.width, outline: wall, spill: false },
  ];

  const house = { left: f.base + 2, right: f.base + 2 + f.house.length, height: f.house.height, floor: f.house.height * 0.34 };
  const turbine = { x: (house.left + house.right) / 2, y: house.floor * 0.5, radius: f.house.length * 0.19 };
  const generator = { x: turbine.x, y: house.floor + f.house.height * 0.2, radius: f.house.length * 0.25, height: f.house.height * 0.17 };
  const river = { from: through === "spillway" ? f.base : house.right, level: f.sill * 0.075 };
  const intake = f.depth * 0.62;
  const penstock: P2[] = [[-3, intake], [f.base * 0.07, intake * 0.98], [f.base * 0.84, turbine.y + 2.5], [f.base * 0.96, turbine.y], [turbine.x, turbine.y]];
  const tailrace: P2[] = [[turbine.x, turbine.y - 2], [turbine.x + 1, -4], [turbine.x + f.house.length * 0.25, -7], [house.right, -2], [house.right + 14, river.level * 0.45]];

  const curtain = { x: f.base * 0.07, deep: f.sill * 0.5, half: 2.6 };
  const gallery = { x: f.base * 0.2, y: f.sill * 0.11, radius: f.sill * 0.055 };
  const drain: P2[] = [[gallery.x, -f.sill * 0.32], [gallery.x, gallery.y]];
  /** Water working its way under the dam, from the lake's bed to the toe. */
  const seep = [0.07, 0.17, 0.3].map((deep, k): P2[] => [
    [-26 - k * 9, 0], [-12, -f.sill * deep * 0.8], [f.base * 0.25, -f.sill * (deep + 0.03)], [f.base * 0.55, -f.sill * deep], [f.base * 0.86, -f.sill * deep * 0.7],
  ]);

  return { ...f, through, crown, wall, spillway, bays, gateLength, front, house, turbine, generator, river, intake, penstock, tailrace, curtain, gallery, drain, seep };
}
export type DamSectionPlan = ReturnType<typeof damSection>;

/** Where a label may point, at the water's present level. */
export function sectionSpot(s: DamSectionPlan, spot: SectionSpot, level: number): P3 {
  const gateZ = -s.front - s.gateLength / 2;
  const spots: Record<SectionSpot, P3> = {
    water: [-s.base * 0.3, level * 0.6, 0],
    surface: [-s.base * 0.16, level * 0.93, 0],
    deep: [-s.base * 0.16, level * 0.08, 0],
    crest: [s.crest / 2, s.crown, 0],
    body: [s.base * 0.42, s.sill * 0.42, 0],
    weight: [s.base * 0.3, s.sill * 0.45, 0],
    uplift: [s.base * 0.46, s.sill * 0.05, 0],
    grout: [s.curtain.x, -s.curtain.deep * 0.72, 0],
    drain: [s.gallery.x + s.gallery.radius * 0.7, s.gallery.y + s.gallery.radius * 0.5, 0],
    bedrock: [s.base * 0.75, -s.sill * 0.36, 0],
    gate: [3, s.sill + s.gate.height * 0.8, s.through === "spillway" ? 0 : gateZ],
    spill: [s.crest + (s.base - s.crest) * 0.4, s.sill * 0.62, 0],
    penstock: [s.base * 0.455, (s.intake * 0.98 + s.turbine.y + 2.5) / 2, 0],
    turbine: [s.turbine.x, s.turbine.y, s.turbine.radius],
    generator: [s.generator.x, s.generator.y, s.generator.radius],
    lights: [s.house.right + 36, s.sill * 0.5, -112],
    river: [s.river.from + 30, s.river.level * 0.6, 0],
    "flood-line": [-s.base * 0.2, s.top, 0],
  };
  return spots[spot];
}

/** The slice of the section a view frames: the whole works, or one part with enough round it to know where it is. */
export function sectionShot(s: DamSectionPlan, part?: string): { min: P3; max: P3 } {
  const span = (x0: number, x1: number, y0: number, y1: number): { min: P3; max: P3 } => ({ min: [x0, y0, -2], max: [x1, y1, 0] });
  switch (part) {
    case "reservoir": return span(-s.base * 0.95, s.base * 0.55, 0, s.crown);
    case "dam": return span(-s.base * 0.42, s.base * 1.06, 0, s.crown);
    case "gate": return span(-s.base * 0.3, s.base * 1.12, 0, s.crown * 1.05);
    case "rock": return span(-s.base * 0.2, s.base * 1.02, -s.curtain.deep, s.sill * 0.5);
    case "powerhouse": return span(s.base * 0.52, s.house.right + 100, -10, s.house.height * 1.5);
    default: return span(-s.base * 0.8, s.base * 1.98, 0, s.crown);
  }
}

/** What labels keep off when they can: the concrete, and whatever the view is about. */
export function sectionClear(s: DamSectionPlan, part?: string): { min: P3; max: P3 } {
  return {
    min: [0, part === "rock" ? -s.sill * 0.3 : part === "powerhouse" ? -9 : 0, 0],
    // A lifted gate stands well above the wall, and the power line above its hall.
    max: part === "powerhouse" ? [s.house.right + 56, s.sill * 0.9, 0]
      : [s.through === "powerhouse" && part !== "dam" && part !== "rock" ? s.house.right : s.base, s.crown * (s.through === "spillway" ? 1.13 : 1), 0],
  };
}

/** The line each measured size is drawn along; null for a size the section does not show. */
export function sectionDimension(s: DamSectionPlan, of: "base" | "crest" | "depth"): [P3, P3] {
  switch (of) {
    case "base": return [[0, -7, 0], [s.base, -7, 0]];
    case "crest": return [[0, s.crown + 6, 0], [s.crest, s.crown + 6, 0]];
    case "depth": return [[-s.base * 0.54, 0, 0], [-s.base * 0.54, s.depth, 0]];
  }
}

/** Straight runs between the points given, with corners kept: points close together for a smooth curve to follow. */
export function straight(points: P2[], step = 4): P2[] {
  const out = points.slice(1).flatMap((to, i) => {
    const from = points[i]!;
    const n = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    return Array.from({ length: n }, (_, k): P2 => [from[0] + (to[0] - from[0]) * (k / n), from[1] + (to[1] - from[1]) * (k / n)]);
  });
  return [...out, points.at(-1)!];
}

/** The valley side behind the works: level at the river, then rising. */
export function hillAt(s: DamSectionPlan, x: number, z: number): number {
  const back = Math.max(0, -z - s.width * 0.72);
  const rise = 175 * (1 - Math.exp(-back / 260));
  const roll = Math.sin(x * 0.011 + 1.3) * 16 + Math.sin(x * 0.027 + z * 0.013) * 7 + Math.sin(z * 0.031 + x * 0.006) * 5;
  // The valley narrows at the dam, so that the wall's far end is keyed into its side.
  const ease = (n: number) => { const k = Math.min(1, Math.max(0, n)); return k * k * (3 - 2 * k); };
  const along = ease((x + s.base * 0.9) / (s.base * 0.85)) * (1 - ease((x - s.base * 0.1) / (s.base * 1.1)));
  const shoulder = (s.crown + 14 + roll * 0.4) * along * ease((-z - s.width * 0.86) / (s.width * 0.3));
  return Math.max(-1 + rise + roll * Math.min(1, back / 120), shoulder);
}
