/** Meshes of the cutaway toilet, all cut from the rings in `lib/toilet/shape.ts`. Metres. */
import * as THREE from "three";
import { BODY, bowlAt, DUCT, OUTLET, RIM_Y, RINGS, S_FLOOR, TANK, WALL, type P2, type Ring } from "../../lib/toilet/shape";

const ARC = 40;

const grid = (rows: number, cols: number, place: (r: number, c: number) => readonly [number, number, number], run?: (r: number, c: number) => readonly [number, number]) => {
  const at: number[] = [], ways: number[] = [], faces: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { at.push(...place(r, c)); ways.push(...(run?.(r, c) ?? [r / (rows - 1), c / (cols - 1)])); }
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) { const i = r * cols + c; faces.push(i, i + cols, i + 1, i + 1, i + cols, i + cols + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("aRun", new THREE.Float32BufferAttribute(ways, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
};

const round = (r: Ring, k: number, out = 0): readonly [number, number, number] => {
  const a = k * Math.PI, c = Math.cos(a), half = 0.5 + out / Math.max(1e-6, Math.hypot(r.f[0] - r.b[0], r.f[1] - r.b[1]));
  return [(r.b[0] + r.f[0]) / 2 - c * (r.f[0] - r.b[0]) * half, (r.b[1] + r.f[1]) / 2 - c * (r.f[1] - r.b[1]) * half, -Math.sin(a) * (r.deep + out)];
};
/** The far half of the passage between two rings. */
export const passage = (from: number, to: number) => { const rings = RINGS.slice(from, to); return grid(rings.length, ARC, (r, c) => round(rings[r]!, c / (ARC - 1))); };
export const FLOOR_RING = RINGS.findIndex(r => r.s >= S_FLOOR);

/** The cut face of whatever fills the passage. */
export const passageFace = (z: number) => grid(RINGS.length, 9, (r, c) => { const q = RINGS[r]!, k = c / 8; return [q.b[0] + (q.f[0] - q.b[0]) * k, q.b[1] + (q.f[1] - q.b[1]) * k, z]; }, (r, c) => [RINGS[r]!.s, c / 8]);

/** A wall as thick as the clay along an edge, on the side away from the water. */
export function band(points: readonly P2[], thick: number, z = 0): THREE.BufferGeometry {
  return grid(points.length, 2, (r, c) => {
    const [p, q, o] = [points[Math.max(0, r - 1)]!, points[Math.min(points.length - 1, r + 1)]!, points[r]!], l = Math.max(1e-9, Math.hypot(q[0] - p[0], q[1] - p[1]));
    return [o[0] + ((q[1] - p[1]) / l) * thick * c, o[1] - ((q[0] - p[0]) / l) * thick * c, z];
  });
}
const distinct = (points: P2[]) => points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1]![0], p[1] - points[i - 1]![1]) > 1e-5);
export const backEdge = (from: number, to: number) => distinct(RINGS.slice(from, to).map(r => r.b));
export const frontEdge = (from: number, to: number) => distinct(RINGS.slice(from, to).map(r => r.f));

/** The outside of the body: one half, `side` -1 behind the cut and 1 before it. */
export const body = (side: 1 | -1, inset = 0) => grid(BODY.length, 48, (r, c) => {
  const q = BODY[r]!, a = (c / 47) * Math.PI, n = 2.5;
  const [x, z] = [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / n), Math.sin(a) ** (2 / n)];
  // The tank's seat at the back is squarer than the bowl at the front.
  return [q.mid + x * ((x > 0 ? q.front - q.mid : q.mid - q.back) - inset), q.y, side * z * (q.half - inset)];
});
export const bodyEdges = { back: BODY.map((q): P2 => [q.back, q.y]), front: BODY.map((q): P2 => [q.front, q.y]) };

/** A flat ring round the bowl's mouth: the rim's top or the seat. */
export function mouthRing(side: 1 | -1, y: number, inner: number, outer: number): THREE.BufferGeometry {
  const m = bowlAt(RIM_Y), mid = (m.back + m.front) / 2, a = (m.front - m.back) / 2;
  return grid(2, 64, (r, c) => { const t = (c / 63) * Math.PI, o = r ? outer : inner; return [mid + Math.cos(t) * (a + o), y, side * Math.sin(t) * (m.deep + o)]; });
}
export function mouthWall(side: 1 | -1, y0: number, y1: number, out: number): THREE.BufferGeometry {
  const m = bowlAt(RIM_Y), mid = (m.back + m.front) / 2, a = (m.front - m.back) / 2;
  return grid(2, 64, (r, c) => { const t = (c / 63) * Math.PI; return [mid + Math.cos(t) * (a + out), r ? y1 : y0, side * Math.sin(t) * (m.deep + out)]; });
}

/** The glaze below the rim, for the water that runs down it. */
export const rinseSkin = () => { const rows = RINGS.slice(1, OUTLET - 30); return grid(rows.length, ARC, (r, c) => round(rows[r]!, c / (ARC - 1), -0.0015), (r, c) => [c / (ARC - 1), r / (rows.length - 1)]); };

/** Half a disc of unit size; the view stretches it to the walls. */
export const halfDisc = () => grid(14, 48, (r, c) => { const t = (c / 47) * Math.PI, k = r / 13; return [Math.cos(t) * k, 0, -Math.sin(t) * k]; }, (r, c) => { const t = (c / 47) * Math.PI, k = r / 13; return [Math.cos(t) * k, Math.sin(t) * k]; });

export const plate = (x0: number, x1: number, y0: number, y1: number, z = 0) => grid(2, 2, (r, c) => [c ? x1 : x0, r ? y0 : y1, z]);

/** The ground cut open, in two pieces either side of the drain. */
export function ground(z: number, left: number, right: number, bottom: number): THREE.BufferGeometry[] {
  const b = backEdge(FLOOR_RING, RINGS.length).filter(p => p[0] < right), f = frontEdge(FLOOR_RING, RINGS.length).filter(p => p[0] < right);
  const shape = (points: P2[]) => new THREE.ShapeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p)))).translate(0, 0, z);
  return [
    shape([[f[0]![0], 0], ...f, [right, f.at(-1)![1]], [right, 0]]),
    shape([[left, 0], [b[0]![0], 0], ...b, [right, b.at(-1)![1]], [right, bottom], [left, bottom]]),
  ];
}

/** A stream falling from a lip to the water, thinning as it speeds up. */
export function stream(from: readonly [number, number, number], to: readonly [number, number, number], thick: number, push: number): THREE.BufferGeometry {
  return grid(40, 14, (r, c) => {
    const k = r / 39, a = (c / 13) * Math.PI * 2, R = thick * (1 - 0.45 * k) * (1 + 0.12 * Math.sin(k * 21));
    const across = 1 - (1 - k) ** 1.0, x = from[0] + (to[0] - from[0]) * Math.sqrt(across) * (1 - push) + (to[0] - from[0]) * across * push;
    return [x + Math.cos(a) * R, from[1] + (to[1] - from[1]) * k * (0.35 + 0.65 * k), from[2] + (to[2] - from[2]) * k + Math.sin(a) * R];
  });
}
export { DUCT, TANK, WALL };
