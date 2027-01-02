import { expect, test } from "vitest";
import { BLADES, grassBlades, type Blade } from "../../remotion/lib/grassBlades.js";

const at = (x: number, z: number) => { const m = new Map<number, Blade>(); grassBlades([x, z], b => m.set(b.i, b)); return m; };

test("grass stays where it grows while the view moves, and nothing pops in or out", () => {
  for (const [dx, dz] of [[0.1, 0], [0, -0.1], [0.07, 0.07]] as const) {
    const a = at(3, -2), b = at(3 + dx, -2 + dz);
    let moved = 0, popped = 0;
    for (const i of new Set([...a.keys(), ...b.keys()])) {
      const p = a.get(i), q = b.get(i);
      if (p && q && Math.hypot(p.x - q.x, p.z - q.z) > 1e-9 && Math.max(p.show, q.show) > 0.02) moved++;
      if (Math.abs((p?.show ?? 0) - (q?.show ?? 0)) > 0.15) popped++;
    }
    expect({ moved, popped }).toEqual({ moved: 0, popped: 0 });
  }
});

test("there is grass all round the view wherever it goes, thickest in the middle", () => {
  for (const [x, z] of [[0, 0], [37, -52]] as const) {
    const all = [...at(x, z).values()], per = (from: number, to: number) => all.filter(b => b.far >= from && b.far < to).length / (Math.PI * (to ** 2 - from ** 2));
    expect(all.length).toBeLessThanOrEqual(BLADES);
    expect(per(0, 3)).toBeGreaterThan(180);
    expect(per(5, 8)).toBeGreaterThan(70);
    expect(per(10, 13)).toBeGreaterThan(40);
  }
});
