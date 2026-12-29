/**
 * Shapes of a small step-through motorcycle at its real size, in millimetres round the engine's crank centre:
 * x forward, y up, z toward the viewer. Proportions follow the Honda Wave 110 (1,227 mm wheelbase, 17-inch wheels).
 */
import * as THREE from "three";

export const WHEELBASE = 1227;
export const WHEEL_R = 280;
/** Height of the floor below the crank centre. */
export const GROUND = -245;
const AXLE_Y = GROUND + WHEEL_R;
export const REAR_AXLE: [number, number] = [-480, AXLE_Y];
export const FRONT_AXLE: [number, number] = [REAR_AXLE[0] + WHEELBASE, AXLE_Y];
/** What the whole motorcycle takes up. */
export const MOTORCYCLE_BOX = { min: [-860, GROUND, -330] as [number, number, number], max: [1027, 800, 330] as [number, number, number] };

type V3 = [number, number, number];

/** A smooth sheet from a function of two shares. */
export function sheet(at: (u: number, v: number) => V3, nu: number, nv: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    pos.push(...at(i / nu, j / nv));
    uv.push(i / nu, j / nv);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j;
    index.push(a, a + nv + 1, a + 1, a + 1, a + nv + 1, a + nv + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** One rib of a body panel: its middle in side view, and half its height and width. */
export type Rib = { at: [number, number]; h: number; w: number };

/** A rounded body drawn smoothly through its ribs, closed at both ends. `square` below 1 makes it boxier. */
export function body(ribs: Rib[], square = 0.75, z = 0): THREE.BufferGeometry {
  const curve = (pick: (r: Rib) => V3) => new THREE.CatmullRomCurve3(ribs.map(r => new THREE.Vector3(...pick(r))), false, "centripetal");
  const spine = curve(r => [r.at[0], r.at[1], 0]);
  const n = ribs.length - 1;
  const mix = (t: number, key: "h" | "w") => {
    const i = Math.min(n - 1, Math.floor(t * n));
    const k = t * n - i;
    const s = k * k * (3 - 2 * k);
    return ribs[i]![key] * (1 - s) + ribs[i + 1]![key] * s;
  };
  const pow = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  return sheet((u, v) => {
    // The first and last twentieth close the ends in a round nose.
    const t = Math.min(1, Math.max(0, (u - 0.05) / 0.9));
    const end = u < 0.05 ? u / 0.05 : u > 0.95 ? (1 - u) / 0.05 : 1;
    const shut = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2));
    const p = spine.getPoint(t);
    const d = spine.getTangent(t);
    const a = v * Math.PI * 2;
    const [up, out] = [mix(t, "h") * pow(Math.sin(a)) * shut, mix(t, "w") * pow(Math.cos(a)) * shut];
    const nose = (u < 0.05 ? -1 : u > 0.95 ? 1 : 0) * (1 - end) * 12;
    return [p.x - d.y * up + d.x * nose, p.y + d.x * up + d.y * nose, z + out];
  }, 72, 40);
}

/** A mudguard: an arched strip round a wheel between two angles. */
export function mudguard([cx, cy]: [number, number], radius: number, fromDeg: number, toDeg: number, half: number): THREE.BufferGeometry {
  return sheet((u, v) => {
    const a = ((fromDeg + (toDeg - fromDeg) * u) * Math.PI) / 180;
    const across = v * 2 - 1;
    const taper = 0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1));
    const r = radius + 22 * Math.cos((across * Math.PI) / 2) - 14 * Math.abs(across) ** 4;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), half * across * taper];
  }, 48, 20);
}

/** One side of the leg shield: from the nose, round the rider's shin, and down past the engine. */
export function legShield(side: -1 | 1, inset = 0): THREE.BufferGeometry {
  const lerp = (stops: [number, number][], u: number) => {
    const i = Math.max(0, stops.findIndex(([at]) => at >= u) - 1);
    const [[a, x], [b, y]] = [stops[i]!, stops[i + 1]!];
    const k = (u - a) / (b - a);
    return x + (y - x) * k * k * (3 - 2 * k);
  };
  return sheet((u, v) => {
    const y = 600 - 610 * u - 40 * Math.sin(v * Math.PI * 0.5) * u;
    const front = 385 + (y + 30) * 0.27;
    const wide = lerp([[0, 88], [0.3, 165], [0.65, 205], [1, 168]], u) - inset;
    const deep = lerp([[0, 95], [0.35, 150], [0.7, 185], [1, 95]], u);
    const a = v * Math.PI * 0.5;
    return [front - inset - deep * (1 - Math.cos(a)), y, side * wide * Math.sin(a) ** 0.85];
  }, 40, 24);
}
