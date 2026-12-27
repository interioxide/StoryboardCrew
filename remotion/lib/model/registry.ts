/**
 * The catalogue of what a model can be made of. A field kit adds its own part kinds and connections here; the
 * assembly, checks and renderer never name a kind. Pure: lengths are millimetres, x right, y up, z to the camera.
 */
import { CURVE_LIMIT_BYTES, curveBytes, type Curve } from "./time.ts";

export type Vec = [number, number, number];
export type Axis = "x" | "y" | "z";

/** Sizes in millimetres and values in their base units, by name. */
export type Numbers = Record<string, number>;

export type PartContext = {
  size: Numbers;
  values: Numbers;
  options: Record<string, string>;
  axis: Axis;
  /** For a part stretched between two points. */
  ends?: [Vec, Vec];
  /** Set by meshing: the angle the part starts at, its twist in radians per millimetre, and where its cone ends. */
  turn?: number;
  twist?: number;
  apex?: number;
};

/** A solid the part is drawn from and collides as, centred at `at` in the part's own frame. */
export type Shape =
  | { type: "box"; at: Vec; half: Vec; slot?: string }
  /** A rod, or a tube when `inner` is given. */
  | { type: "cylinder"; at: Vec; axis: Vec; radius: number; inner?: number; half: number; slot?: string; /** A different radius at the far end. */ end?: number }
  /** `count` curved blades from `inner` out to `radius`, leaning `stagger` radians. Checks treat it as a tube. */
  | { type: "blades"; at: Vec; axis: Vec; radius: number; inner: number; half: number; slot?: string; count: number; stagger: number; camber: number; turn: number }
  /** A closed outline of [out, up] points turned half way round the upright axis, with flat faces where it is cut. */
  | {
      type: "revolve"; at: Vec; axis: Vec; radius: number; inner?: number; half: number; slot?: string;
      profile: [number, number][]; front: boolean; extent: Vec;
    }
  /**
   * A flat outline (in the plane across `axis`) drawn out `half` each way, started at `turn`, twisted `twist` radians per
   * millimetre and, with `apex`, shrinking to a point that far along the axis. Checks treat it as a cylinder of `radius`.
   */
  | {
      type: "extrude"; at: Vec; axis: Vec; radius: number; inner?: number; half: number; slot?: string;
      outline: [number, number][]; hole?: [number, number][]; turn: number; twist: number; apex?: number;
      /** Half extents, for a long or lopsided outline whose \`radius\` would overstate its size. */
      extent?: Vec;
    };

/** How two meshing parts sit: `to`'s centre from `from`'s, where each touches, and +1 when both rims run the same way. */
export type Mate = { offset: Vec; contact: [number, number]; sense: number; apex?: [number, number] };

export type PartKind = {
  /** What it is, for the catalogue. */
  summary: string;
  /** Size names; every size is a length. */
  sizes: readonly string[];
  /** Quantities that are not lengths, by the unit kind each must be written in. */
  values?: Record<string, string>;
  options?: Record<string, readonly string[]>;
  /** The axis the part lies along unless `options.axis` says otherwise. */
  axis?: Axis;
  /** Stretched between `ends` rather than placed. */
  spans?: boolean;
  /** Not a solid: never drawn or collided, only shown by what moves along it. */
  ghost?: boolean;
  /** Section drawings leave it whole. */
  whole?: boolean;
  material: string;
  /** The style-bible engineering colour the part is painted, in place of its material's own. */
  tint?: (options: Record<string, string>) => "pole_north" | "pole_south" | "dimension_line" | "wire_live" | "wire_neutral" | "wire_earth" | "insulation_brown" | "insulation_white" | "insulation_green" | undefined;
  /** Where a label points, when the part's middle is empty; it turns with the part. */
  anchor?: (c: PartContext) => Vec;
  /** Where `along` points fall on this part, `u` from 0 to 1; its own straight length when left out. */
  along?: (c: PartContext, u: number) => Vec;
  /** Parts of this kind are wound through one another, and are not tested against each other. */
  /** Lights up with the power it takes. */
  glows?: boolean;
  /** Drawn as a symbol, not to the scale of the rest. */
  symbolic?: boolean;
  /** Far too small to see: drawn at its own magnification, which is stated in place of the scene's scale. */
  microscopic?: boolean;
  nests?: boolean;
  /** Drawn, but not a solid: nothing collides with it. */
  air?: boolean;
  points: (c: PartContext) => Record<string, Vec>;
  shapes: (c: PartContext) => Shape[];
  /** Named settings a model state may switch. */
  settings?: readonly string[];
};

/** How one side of a connection constrains the other's motion. */
export type ConnectionKind = {
  summary: string;
  /** Places `to` on `from`; a linking connection leaves both where they are. */
  places: boolean;
  /**
   * `rigid`: both move as one. `shaft`: both turn at one speed. `free`: they turn independently.
   * `carried`: `to` spins on an arm of `from`, going round with it; its own speed is measured against that arm.
   * A kit's own rules (a gear mesh) give how many turns `to` makes for each of `from`, or null when disengaged.
   */
  turn: "rigid" | "shaft" | "free" | "carried" | ((c: { from: PartContext; to: PartContext; options: Record<string, string> }) => number | null);
  /** For a connection that places by geometry rather than by joining two points; a string says why they cannot mesh. */
  mate?: (from: PartContext, to: PartContext, options: Record<string, string>) => Mate | string;
  /** Where `to`'s centre stands from `from`'s, for parts set beside one another; `amount` is the connection's `offset`. */
  seat?: (from: PartContext, to: PartContext, options: Record<string, string>, amount: number) => Vec;
};

/**
 * A calculation over the whole model, such as solving a circuit, that cannot be walked outward from a drive.
 * The planner runs it once and stores what it returns; return nothing for a model it does not apply to.
 */
export type ModelRule = (c: { parts: { id: string; kind: string; context: PartContext }[]; seconds: number; fps: number }) => Record<string, Curve>;

const rules = new Map<string, ModelRule>();
export function registerModelRule(name: string, rule: ModelRule): void {
  rules.set(name, rule);
}

export function runModelRules(input: Parameters<ModelRule>[0]): Record<string, Curve> {
  const curves: Record<string, Curve> = {};
  for (const [name, rule] of rules) {
    for (const [key, curve] of Object.entries(rule(input))) curves[`${name}.${key}`] = curve;
  }
  if (curveBytes(curves) > CURVE_LIMIT_BYTES) throw new Error("model calculations are too large to store; shorten the scene or simplify the model");
  return curves;
}

const parts = new Map<string, PartKind>();
const connections = new Map<string, ConnectionKind>();

export function registerPart(name: string, kind: PartKind): void {
  parts.set(name, kind);
}

export function registerConnection(name: string, kind: ConnectionKind): void {
  connections.set(name, kind);
}

export const partKind = (name: string) => parts.get(name);
export const connectionKind = (name: string) => connections.get(name);
export const partKinds = () => [...parts.keys()];
export const connectionKinds = () => [...connections.keys()];

export const unit = (axis: Axis): Vec => (axis === "x" ? [1, 0, 0] : axis === "y" ? [0, 1, 0] : [0, 0, 1]);
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const length = (a: Vec) => Math.hypot(a[0], a[1], a[2]);

/** `p` turned `angle` radians about the line through `pivot` along the unit vector `axis`. */
export function turnAbout(p: Vec, [u, v, w]: Vec, pivot: Vec, angle: number): Vec {
  const [x, y, z] = sub(p, pivot);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dot = (u * x + v * y + w * z) * (1 - cos);
  return add(pivot, [x * cos + (v * z - w * y) * sin + u * dot, y * cos + (w * x - u * z) * sin + v * dot, z * cos + (u * y - v * x) * sin + w * dot]);
}
