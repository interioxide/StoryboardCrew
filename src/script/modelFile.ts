/**
 * The model file (videos/<channel>/<slug>/model.json): what a model is made of and how its parts connect. Sizes and
 * values are fact-sheet ids, never typed numbers. Scenes refer to a model by name through `scene3d.model`.
 */
import { z } from "zod";
import { PIER_FIGURES, type PierFigure } from "../../remotion/lib/model/pierSection.js";

export const MODEL_FILE = "model.json";

const id = z.string().regex(/^[a-z][a-zA-Z0-9-]*$/, "use letters, numbers and hyphens, starting with a lower-case letter").max(32);

/** A fact-sheet value, or a simple multiple of one. A typed number is kept here so the check can name it. */
export const SizeRefSchema = z.union([z.string().max(40), z.number(), z.object({ ref: z.string().max(40), times: z.number().finite() })]);
export type SizeRef = z.infer<typeof SizeRefSchema>;

const sizes = z.record(z.string().max(32), SizeRefSchema).default({});

/** `part.point`, `part[1].point` for a copy, or `part.item.point` for a layer inside a part. */
const point = z.string().regex(/^[a-z][a-zA-Z0-9-]*(\[\d{1,3}\])?(\.[a-z][a-zA-Z0-9-]*){1,2}$/, "write a point as part.point");

const itemShape = z.strictObject({ id, size: sizes, values: sizes, material: z.string().max(32).optional() });

export const ModelPartSchema = z.strictObject({
  id,
  kind: z.string().max(32),
  size: sizes,
  /** Quantities that are not sizes: teeth, voltage, mass. */
  values: sizes,
  /** Named choices, such as a gear's form. */
  options: z.record(z.string().max(32), z.string().max(32)).default({}),
  material: z.string().max(32).optional(),
  /** Relative heat from 0 to 1, for scenes that show heat. Illustrative: no temperatures. */
  heat: z.number().min(0).max(1).optional(),
  /** A part stretched between two points, such as a wire or a cable. */
  ends: z.tuple([point, point]).optional(),
  /** Copies, addressed `part[0]`: a count, or the sheet value giving it. */
  repeat: z.union([z.number().int().min(2).max(200), z.string().max(40)]).optional(),
  /** Named layers inside one part. */
  items: z.array(itemShape).min(1).max(20).optional(),
  fixed: z.boolean().default(false),
  /** What holds this part up, for a build-up in order. */
  restsOn: z.array(id).max(8).optional(),
  /** Props and scaffolding that may hold a part up before its real supports are in. */
  temporary: z.boolean().optional(),
  /** Meant to stand apart from the rest of the model. */
  separate: z.boolean().default(false),
});

export const ModelSchema = z.strictObject({
  parts: z.array(ModelPartSchema).min(1).max(200),
  /** Sheet values that make the subject what it is; each needs a published source. */
  defining: z.array(z.string().max(40)).max(12).default([]),
  connect: z.array(z.strictObject({
    kind: z.string().max(32),
    from: point,
    to: point,
    /** Where along the face or axis. */
    offset: SizeRefSchema.optional(),
    rise: SizeRefSchema.optional(),
    /** Toward the camera. */
    forward: SizeRefSchema.optional(),
    options: z.record(z.string().max(32), z.string().max(32)).optional(),
  })).max(400).default([]),
  drives: z.array(z.strictObject({ id, part: id, action: z.enum(["turn", "move", "slide"]), value: SizeRefSchema })).max(8).default([]),
  /** Authored movement for what no rule can compute: always declared illustrative, with the page it depicts. */
  motions: z.array(z.strictObject({
    id,
    part: id,
    action: z.enum(["turn", "move", "slide"]),
    basis: z.string().max(20).optional(),
    source: z.string().url().optional(),
    /** The full movement, as a sheet value. */
    value: SizeRefSchema,
    /** How much of it has happened by each point of the scene. */
    keys: z.array(z.strictObject({ at: z.number().min(0).max(1), amount: z.number().min(-1).max(1) })).min(2).max(24),
  })).max(12).default([]),
  /** A building that can be shaken: which figures describe it, and which parts stay with the ground. */
  sway: z.strictObject({
    storeys: z.string().max(40),
    storeyHeight: z.string().max(40),
    /** The building's own slowest rhythm. */
    period: z.string().max(40),
    damping: z.string().max(40),
    floorMass: z.string().max(40),
    ground: z.strictObject({ period: z.string().max(40), movement: z.string().max(40) }),
    /** Parts that move only as the ground does. */
    base: z.array(id).min(1).max(8),
    damper: z.strictObject({ part: id, mass: z.string().max(40) }).optional(),
    isolator: z.strictObject({ part: id, period: z.string().max(40) }).optional(),
  }).optional(),
  /** A dam and its reservoir: which figures describe them and which parts are which. */
  dam: z.strictObject({
    type: z.enum(["gravity", "arch", "embankment"]),
    /** The dam body and the reservoir's water part. */
    body: id,
    water: id,
    gate: id.optional(),
    /** Where the turbines' water comes out. */
    outlet: id.optional(),
    depth: z.string().max(40),
    /** Width of the face the water pushes on. */
    width: z.string().max(40),
    /** Height of the gate sill, or of the crest when there is no gate. */
    sill: z.string().max(40),
    base: z.string().max(40),
    crest: z.string().max(40),
    /** A published weight; without it a gravity dam's weight is worked out from its section. */
    weight: z.string().max(40).optional(),
    /** Reservoir figures; needed for the level to move. */
    flow: z.strictObject({
      area: z.string().max(40),
      top: z.string().max(40),
      inflow: z.string().max(40),
      gates: z.string().max(40),
      turbines: z.string().max(40),
    }).optional(),
  }).optional(),
  /** A bridge pier founded in a river, for the `works` view: every figure the cutaway is drawn from. */
  pier: z.strictObject(Object.fromEntries(PIER_FIGURES.map(k => [k, z.string().max(40)])) as Record<PierFigure, z.ZodString>).optional(),
  /** A tunnel boring machine: which parts move forward with it and which figures its cycle uses. */
  tbm: z.strictObject({
    machine: z.array(id).min(1).max(12),
    head: z.array(id).min(1).max(4),
    jacks: id,
    lining: id,
    ahead: id,
    /** Where soil travels: from the screw's low end. */
    screw: id,
    ringWidth: z.string().max(40),
    diameter: z.string().max(40),
    loosening: z.string().max(40),
  }).optional(),
  /** A river wearing down its land: the hardness of its five reaches and how fast the softest, steepest cuts. */
  river: z.strictObject({ land: id, hardness: z.array(z.string().max(40)).length(5), rate: z.string().max(40) }).optional(),
  /** A fall that moves upstream as the rock under its cap is scooped out. */
  waterfall: z.strictObject({ fall: id, cap: id, rate: z.string().max(40) }).optional(),
  /** A cave in layered rock that dissolves, and the water table above or beside it. */
  karst: z.strictObject({ cave: id, layers: z.array(id).min(1).max(8), table: z.tuple([z.string().max(40), z.string().max(40)]).optional() }).optional(),
  /** A sea over a seabed part, and where its floor lifts. */
  tsunami: z.strictObject({
    seabed: id,
    /** How far from the middle the floor lifts, and how high each wave is in deep water. */
    source: z.string().max(40),
    height: z.string().max(40),
    /** How many times taller than real the wave is drawn. */
    waveTall: z.string().max(40),
  }).optional(),
  /** An erupting volcano: the pipe it erupts from and what its magma is like. */
  volcano: z.strictObject({
    conduit: id,
    /** The layer whose outline the flows run down. */
    surface: id,
    silica: z.string().max(40),
    gas: z.string().max(40),
    /** How high the ash column rises. */
    column: z.string().max(40),
  }).optional(),
  /** An aerial shell in its mortar: which part is which, how high it bursts and how wide the burst opens. */
  fireworks: z.strictObject({
    tube: id,
    casing: id,
    lift: id,
    fuse: id,
    charge: id,
    stars: id,
    height: z.string().max(40),
    width: z.string().max(40),
  }).optional(),
  /** Layered ground: its layers bottom first, and the fault that splits it. */
  terrain: z.strictObject({
    /** Each layer's parts (one each side of a fault), lowest first; \`age\` is how long ago it formed. */
    layers: z.array(z.strictObject({ parts: z.array(id).min(1).max(4), age: z.string().max(40).optional() })).min(1).max(12),
    /** A sourced reason for older rock lying on younger. */
    overturned: z.string().url().optional(),
    fault: z.strictObject({
      kind: z.enum(["normal", "reverse", "strike-slip"]),
      /** Parts that move: the side lying over the fault plane. */
      moving: z.array(id).min(1).max(24),
      at: z.string().max(40),
      dip: z.string().max(40),
      slip: z.string().max(40),
    }).optional(),
    /** Two plates and what they do; "past" is a strike-slip fault. */
    boundary: z.strictObject({
      kind: z.enum(["apart", "collide", "sink"]),
      left: z.array(id).min(1).max(8),
      right: z.array(id).min(1).max(8),
      /** New crust made where the plates part. */
      between: z.array(id).max(4).default([]),
      speed: z.string().max(40),
      /** For a sinking plate: the part whose rock travels, and where and how steeply it goes down. */
      slab: z.strictObject({ part: id, trench: z.string().max(40), dive: z.string().max(40) }).optional(),
    }).optional(),
    /** Where a quake starts and a place that feels it, for waves. */
    waves: z.strictObject({ focus: id, station: id, pSpeed: z.string().max(40), sSpeed: z.string().max(40) }).optional(),
  }).optional(),
  /** Named settings a scene switches on a spoken word, keyed `part.setting`. */
  states: z.array(z.strictObject({ id, set: z.record(z.string().max(64), z.union([z.string().max(32), z.boolean(), z.number()])) })).max(16).default([]),
});

export const ModelFileSchema = z.strictObject({
  version: z.literal(1),
  models: z.record(id, ModelSchema),
});

export type ModelPart = z.infer<typeof ModelPartSchema>;
export type Model = z.infer<typeof ModelSchema>;
export type ModelFile = z.infer<typeof ModelFileSchema>;
