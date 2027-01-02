/** Stators, windings, magnet and cage rotors, field lines and the three-phase rules that turn them. Pure. */
import { circle } from "./gearOutline.ts";
import { registerPart, type Shape, type Vec } from "./registry.ts";

const TAU = Math.PI * 2;
export const PHASES = ["a", "b", "c"] as const;

/** How far a driving (or braking) rotor's poles trail (or lead) the field, in electrical radians. Illustrative. */
export const LOAD_ANGLE = Math.PI / 4;

/** The three phase currents, as shares of the peak, that put the field at `angle` (electrical radians). */
export const phaseCurrents = (angle: number): [number, number, number] =>
  [0, 1, 2].map(k => Math.cos(angle - (k * TAU) / 3)) as [number, number, number];

/** The direction of the field three phase currents make: each phase's coils push along their own axis. */
export function fieldAngle(currents: readonly number[]): number {
  const sum = currents.reduce<[number, number]>(([x, y], i, k) => [x + i * Math.cos((k * TAU) / 3), y + i * Math.sin((k * TAU) / 3)], [0, 0]);
  return Math.atan2(sum[1], sum[0]);
}

/**
 * The field's electrical angle for a rotor turned `rotor` radians: ahead of the poles when it drives them, behind when
 * they drive it, so the pull, and with it the torque, reverses.
 */
export const electricalAngle = (rotor: number, poles: number, braking: boolean) => (rotor * poles) / 2 + (braking ? -LOAD_ANGLE : LOAD_ANGLE);

/** Which phase a slot holds and which way its conductor runs: A+, C−, B+, A−, C+, B−, evenly round the stator. */
export function slotPhase(slot: number, slots: number, poles: number): { phase: 0 | 1 | 2; sign: 1 | -1 } {
  const each = slots / (poles * 3);
  const band = Math.floor(slot / each) % 6;
  return { phase: ([0, 2, 1, 0, 2, 1] as const)[band]!, sign: band % 2 ? -1 : 1 };
}

const polar = (r: number, a: number, z = 0): Vec => [r * Math.cos(a), r * Math.sin(a), z];

/** A straight round conductor between two points. */
function rod(a: Vec, b: Vec, radius: number): Shape {
  const d: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(...d);
  return {
    type: "cylinder", at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], axis: [d[0] / long, d[1] / long, d[2] / long],
    radius, half: long / 2,
  };
}

/** A flat outline drawn out along z. */
const slab = (at: Vec, outline: [number, number][], half: number, radius: number, hole?: [number, number][], inner?: number): Shape => ({
  type: "extrude", at, axis: [0, 0, 1], radius, ...(inner ? { inner } : {}), half, outline, ...(hole ? { hole } : {}), turn: 0, twist: 0,
});

/** The middle of the stator's slot `k`. */
const slotAngle = (k: number, slots: number) => ((k + 0.5) / slots) * TAU;

registerPart("stator-core", {
  summary: "A ring of stacked steel sheets with `slots` cut into its bore to hold the windings.",
  sizes: ["diameter", "bore", "length", "slotDepth"],
  values: { slots: "count" },
  axis: "z",
  material: "laminated-steel",
  anchor: ({ size }) => polar(size.diameter! * 0.46, Math.PI * 0.65, size.length! / 2),
  points: ({ size }) => ({ axis: [0, 0, 0], foot: [0, -size.diameter! / 2, 0], front: [0, 0, size.length! / 2], back: [0, 0, -size.length! / 2] }),
  shapes: ({ size, values }) => {
    const slots = Math.round(values.slots!);
    const [inner, deep] = [size.bore! / 2, size.bore! / 2 + size.slotDepth!];
    // Teeth and slots share the bore half and half.
    const hole = Array.from({ length: slots }, (_, k): [number, number][] => {
      const mid = slotAngle(k, slots);
      const half = (TAU / slots) * 0.28;
      const at = (r: number, a: number): [number, number] => [r * Math.cos(a), r * Math.sin(a)];
      return [at(inner, mid - TAU / slots / 2), at(inner, mid - half), at(deep, mid - half), at(deep, mid + half), at(inner, mid + half)];
    }).flat();
    return [slab([0, 0, 0], circle(size.diameter! / 2, 96), size.length! / 2, size.diameter! / 2, hole, inner)];
  },
});

registerPart("winding", {
  summary: "One phase of the stator's coils: `drawn` wires in each of its slots (the real count is `turns`), joined round the ends.",
  sizes: ["bore", "slotDepth", "length", "wire"],
  values: { slots: "count", poles: "count", turns: "count", drawn: "count" },
  options: { phase: PHASES },
  axis: "z",
  material: "enamelled-copper",
  // Coils cross one another round the ends.
  nests: true,
  points: () => ({ axis: [0, 0, 0] }),
  anchor: ({ size, options }) => polar(size.bore! / 2 + size.slotDepth! / 2, Math.PI * (0.8 + PHASES.indexOf((options.phase ?? "a") as (typeof PHASES)[number]) / 12), size.length! / 2),
  shapes: ({ size, values, options }) => {
    const [slots, poles, drawn] = [values.slots!, values.poles!, values.drawn!].map(Math.round) as [number, number, number];
    const want = PHASES.indexOf((options.phase ?? "a") as (typeof PHASES)[number]);
    const radius = size.wire! / 2;
    const reach = size.length! / 2 + radius * 4;
    const pitch = Math.round(slots / poles);
    const at = (n: number) => size.bore! / 2 + radius + ((n + 0.5) / drawn) * (size.slotDepth! - radius * 2);
    const out: Shape[] = [];
    for (let k = 0; k < slots; k++) {
      const slot = slotPhase(k, slots, poles);
      if (slot.phase !== want) continue;
      for (let n = 0; n < drawn; n++) {
        const r = at(n);
        const a = slotAngle(k, slots);
        out.push(rod(polar(r, a, -reach), polar(r, a, reach), radius));
        if (slot.sign < 0) continue;
        // The wire goes over to the slot one pole along, round both ends.
        for (const end of [-reach, reach]) {
          const step = (pitch / slots) * TAU / 4;
          for (let s = 0; s < 4; s++) out.push(rod(polar(r, a + s * step, end), polar(r, a + (s + 1) * step, end), radius));
        }
      }
    }
    return out;
  },
});

registerPart("rotor-core", {
  summary: "A stack of round steel sheets on a shaft.",
  sizes: ["diameter", "length", "shaft"],
  axis: "z",
  material: "laminated-steel",
  points: ({ size }) => ({ axis: [0, 0, 0], front: [0, 0, size.length! / 2] }),
  shapes: ({ size }) => [slab([0, 0, 0], circle(size.diameter! / 2, 72), size.length! / 2, size.diameter! / 2, circle(size.shaft! / 2, 32), size.shaft! / 2)],
});

registerPart("rotor-magnets", {
  summary: "The magnets of one polarity (`options.pole`) set in a V inside a rotor, at every other one of its `poles`.",
  sizes: ["diameter", "length", "width", "thickness"],
  values: { poles: "count" },
  options: { pole: ["north", "south"] },
  axis: "z",
  material: "magnet",
  tint: options => (options.pole === "south" ? "pole_south" : "pole_north"),
  // The magnet nearest the top, for its polarity.
  anchor: ({ size, values, options }) => {
    const step = TAU / values.poles!;
    const top = Math.round(Math.PI / 2 / step);
    const pole = top % 2 === (options.pole === "south" ? 1 : 0) ? top : top + 1;
    return polar(size.diameter! * 0.4, pole * step + (step / 2) * 0.45, size.length! / 2);
  },
  points: () => ({ axis: [0, 0, 0] }),
  shapes: ({ size, values, options }) => {
    const poles = Math.round(values.poles!);
    const first = options.pole === "south" ? 1 : 0;
    const out: Shape[] = [];
    for (let p = first; p < poles; p += 2) {
      const mid = (p / poles) * TAU;
      for (const side of [-1, 1]) {
        const centre = polar(size.diameter! * 0.4, mid + side * (Math.PI / poles) * 0.45);
        // The two bars of the V lean in toward the middle of the pole.
        const lean = mid + Math.PI / 2 + side * 0.45;
        const [w, t] = [size.width! / 2, size.thickness! / 2];
        const corner = (u: number, v: number): [number, number] => [u * w * Math.cos(lean) - v * t * Math.sin(lean), u * w * Math.sin(lean) + v * t * Math.cos(lean)];
        out.push(slab(centre, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], size.length! / 2, Math.hypot(w, t)));
      }
    }
    return out;
  },
});

registerPart("cage", {
  summary: "A squirrel cage: `bars` round a rotor, joined by a ring at each end.",
  sizes: ["diameter", "length", "bar"],
  values: { bars: "count" },
  axis: "z",
  material: "aluminium",
  points: () => ({ axis: [0, 0, 0] }),
  shapes: ({ size, values }) => {
    const [r, half, bar] = [size.diameter! / 2 - size.bar!, size.length! / 2, size.bar! / 2];
    const bars = Array.from({ length: Math.round(values.bars!) }, (_, k): Shape => {
      const a = (k / Math.round(values.bars!)) * TAU;
      return rod(polar(r, a, -half), polar(r, a, half), bar);
    });
    const rings = [-half - bar, half + bar].map((z): Shape => ({ type: "cylinder", at: [0, 0, z], axis: [0, 0, 1], radius: r + bar, inner: r - bar * 2, half: bar }));
    return [...bars, ...rings];
  },
});

/**
 * Field lines in the plane across the shaft, from each north pole to the south poles beside it, traced through the field
 * of one source per pole. Lines of one field cannot cross.
 */
export function fieldLines(poles: number, radius: number, perPole = 5): [number, number][][] {
  const sources = Array.from({ length: poles }, (_, p) => ({ at: polar(radius, (p / poles) * TAU), q: p % 2 ? -1 : 1 }));
  const field = (x: number, y: number): [number, number] => sources.reduce<[number, number]>(([u, v], s) => {
    const [dx, dy] = [x - s.at[0], y - s.at[1]];
    const k = s.q / Math.max(1e-6, dx * dx + dy * dy);
    return [u + k * dx, v + k * dy];
  }, [0, 0]);
  const step = radius / 60;
  const lines: [number, number][][] = [];
  for (let p = 0; p < poles; p += 2) {
    const mid = (p / poles) * TAU;
    for (let n = 0; n < perPole; n++) {
      // Start round the outward side of the north pole, where the air gap is.
      const a = mid + ((n / (perPole - 1)) - 0.5) * Math.PI * 0.7;
      let [x, y] = [sources[p]!.at[0] + Math.cos(a) * step * 4, sources[p]!.at[1] + Math.sin(a) * step * 4];
      const line: [number, number][] = [[x, y]];
      for (let k = 0; k < 600; k++) {
        const [u, v] = field(x, y);
        const long = Math.hypot(u, v) || 1;
        const [mx, my] = [x + (u / long) * step / 2, y + (v / long) * step / 2];
        const [u2, v2] = field(mx, my);
        const l2 = Math.hypot(u2, v2) || 1;
        [x, y] = [x + (u2 / l2) * step, y + (v2 / l2) * step];
        line.push([x, y]);
        // A line is kept only when it gets to a south pole without wandering off round the machine.
        if (Math.hypot(x, y) > radius * 1.6) break;
        if (sources.some(s => s.q < 0 && Math.hypot(x - s.at[0], y - s.at[1]) < step * 4)) {
          lines.push(line);
          break;
        }
      }
    }
  }
  return lines;
}

registerPart("field-lines", {
  summary: "The lines of a rotor's magnetic field, from north to south, drawn in front of it. Illustrative.",
  sizes: ["diameter", "length"],
  values: { poles: "count" },
  axis: "z",
  material: "aluminium",
  tint: () => "dimension_line",
  // On the outer edge of a line, between the first two poles.
  anchor: ({ size, values }) => polar(size.diameter! * 0.47, Math.PI / values.poles!, size.length! / 2),
  air: true,
  points: () => ({ axis: [0, 0, 0] }),
  shapes: ({ size, values }) => {
    const z = size.length! / 2;
    const thick = size.diameter! / 110;
    return fieldLines(Math.round(values.poles!), size.diameter! * 0.4).flatMap(line => {
      const points = line.filter((_, i) => i % 6 === 0 || i === line.length - 1).map(([x, y]): Vec => [x, y, z]);
      const rods = points.slice(1).map((p, i) => rod(points[i]!, p, thick));
      // An arrow head half way shows which way the line runs: wider behind, to a point ahead.
      const m = Math.floor(rods.length / 2);
      const head = rods[m]! as Extract<Shape, { type: "cylinder" }>;
      return [...rods, { ...head, radius: thick * 3.5, end: 0.001, half: thick * 4 } as Shape];
    });
  },
});
