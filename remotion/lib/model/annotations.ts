/** Where a model's labels, measuring lines and arrows attach. Pure: from the assembly and the current pose. */
import type { Model } from "../../../src/script/modelFile.js";
import type { Assembly, Instance } from "./assemble.ts";
import type { Pose } from "./pose.ts";
import { add, length, scale, sub, turnAbout, type Vec } from "./registry.ts";
import { instanceBounds } from "./view.ts";

export type ModelDimension = { kind: "linear" | "diameter"; points: Vec[] };

export function modelAnnotations(
  model: Model,
  assembly: Assembly,
  /** Every name a script may use, with the copies it covers. */
  groups: Map<string, Instance[]>,
  travel: number,
  now: (i: Instance) => Pose,
  rest: (i: Instance) => Pose,
  /** Generating: the pull on the rotor runs against its turning. */
  braking = false,
) {
  const box = (i: Instance) => {
    const b = instanceBounds(i);
    return { ...b, centre: scale(add(b.min, b.max), 0.5), half: scale(sub(b.max, b.min), 0.5) };
  };
  const anchorWith = (name: string, pose: (i: Instance) => Pose): Vec => {
    const i = groups.get(name)?.[0];
    if (!i) return [0, 0, 0];
    const { max, centre } = box(i);
    const p = pose(i);
    if (i.kind.anchor) {
      const at = add(i.position, i.kind.anchor(i.context));
      const spun = p.angle ? turnAbout(at, assembly.motion[i.id]!.axis, p.pivot, p.angle) : at;
      return add(p.orbit ? turnAbout(spun, p.orbit.axis, p.orbit.pivot, p.orbit.angle) : spun, p.shift);
    }
    // A still part is pointed at on its near face; a moving one at its middle, which stays findable.
    if (!p.angle && !p.orbit && !length(p.shift)) return [centre[0], centre[1], max[2]];
    const carried = p.orbit ? turnAbout(centre, p.orbit.axis, p.orbit.pivot, p.orbit.angle) : centre;
    return add(carried, p.shift);
  };

  return {
    anchor: (part: string) => anchorWith(part, now),
    restAnchor: (part: string) => anchorWith(part, rest),

    /** A line across the size that uses this sheet value, on the first part that has it. */
    dimension(value: string): ModelDimension | null {
      for (const p of model.parts) {
        const key = Object.entries(p.size).find(([, ref]) => (typeof ref === "object" ? ref.ref : ref) === value)?.[0];
        const i = groups.get(p.id)?.[0];
        if (!key || !i) continue;
        const { min, max, centre, half } = box(i);
        const gap = Math.max(...half) * 0.12;
        const along = (axis: number, through: Vec): ModelDimension => {
          const from: Vec = [...through];
          const to: Vec = [...through];
          from[axis] = centre[axis]! - half[axis]!;
          to[axis] = centre[axis]! + half[axis]!;
          return { kind: key === "diameter" ? "diameter" : "linear", points: [from, to] };
        };
        const axis = ["x", "y", "z"].indexOf(i.context.axis);
        if (key === "diameter") return along(axis === 1 ? 0 : 1, [centre[0], centre[1], max[2]]);
        if (key === "height") return along(1, [min[0] - gap, centre[1], max[2]]);
        if (key === "length") return along(i.kind.sizes.includes("height") ? 0 : axis, [centre[0], min[1] - gap, max[2]]);
        if (key === "width") return along(i.kind.sizes.includes("length") ? 2 : 0, [centre[0], max[1] + gap, max[2]]);
        return along(2, [max[0], centre[1], centre[2]]);
      }
      return null;
    },

    /** Force runs along a sliding part's travel; torque circles a turning part. Anything else has no arrow. */
    arrow(kind: "force" | "torque", part: string): Vec[] | null {
      const i = groups.get(part)?.[0];
      if (!i) return null;
      const m = assembly.motion[i.id]!;
      const { centre, half } = box(i);
      if (kind === "force") {
        const far = length(m.slide);
        if (!far) return null;
        const way = scale(m.slide, 1 / far);
        const head = add(add(centre, scale(m.slide, travel)), [0, 0, half[2] * 1.05]);
        return [sub(head, scale(way, Math.max(...half) * 1.2)), head];
      }
      if (!m.rpm) return null;
      const axis = ["x", "y", "z"].indexOf(i.context.axis);
      const [u, v] = [0, 1, 2].filter(k => k !== axis) as [number, number];
      const radius = Math.max(half[u]!, half[v]!) * 1.35;
      const way = Math.sign(m.rpm) * (axis === 1 ? -1 : 1) * (braking ? -1 : 1);
      return Array.from({ length: 25 }, (_, n): Vec => {
        const a = way * (-0.6 + (n / 24) * 4.6);
        const p: Vec = [...centre];
        p[u] = centre[u]! + radius * Math.cos(a);
        p[v] = centre[v]! + radius * Math.sin(a);
        return p;
      });
    },
  };
}
