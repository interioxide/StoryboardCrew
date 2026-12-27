/** Closed solids for a part's shapes, in millimetres: closed so that section cuts can fill their faces. */
import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Instance } from "../../lib/model/assemble";
import type { Shape } from "../../lib/model/registry";

/** Sides of a round part by how large it is drawn (stage units): a tiny screw needs far fewer than a shaft. */
const segments = (drawnRadius: number) => (drawnRadius < 0.03 ? 8 : drawnRadius < 0.06 ? 20 : 40);
/** Parts drawn smaller than this get no ink edges: at that size they only clutter, and cost as much as the part. */
export const INK_FROM = 0.03;
const UP = new THREE.Vector3(0, 1, 0);

/** A gear or other drawn-out outline, built along z then laid on its axis. */
function extruded(shape: Extract<Shape, { type: "extrude" }>): THREE.BufferGeometry {
  const points = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));
  const face = new THREE.Shape(points(shape.outline));
  if (shape.hole) face.holes.push(new THREE.Path(points(shape.hole)));
  const g = new THREE.ExtrudeGeometry(face, { depth: shape.half * 2, bevelEnabled: false, steps: shape.twist ? 8 : 1 });
  g.translate(0, 0, -shape.half);
  const at = g.getAttribute("position") as THREE.BufferAttribute;
  const axis = shape.axis.findIndex(a => Math.abs(a) > 0.5);
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i);
    const k = shape.apex ? 1 - z / shape.apex : 1;
    const angle = shape.turn + shape.twist * z;
    const x = (at.getX(i) * Math.cos(angle) - at.getY(i) * Math.sin(angle)) * k;
    const y = (at.getX(i) * Math.sin(angle) + at.getY(i) * Math.cos(angle)) * k;
    // The same turns of the three directions as the gear angles are measured in.
    if (axis === 0) at.setXYZ(i, z, x, y);
    else if (axis === 1) at.setXYZ(i, y, z, x);
    else at.setXYZ(i, x, y, z);
  }
  return toCreasedNormals(g, Math.PI / 6);
}

/** Sections along a blade and points across its chord. */
const SPAN = 6;
const CHORD = 8;

/** A ring of blades and the rim they stand on, built round z then laid on its axis. */
function bladed(shape: Extract<Shape, { type: "blades" }>): THREE.BufferGeometry {
  const { inner, radius, half, count, stagger, camber } = shape;
  const chord = half * 2 * 0.95;
  const thick = chord * 0.05;
  const root = inner * 1.05;
  const at = (i: number, j: number, face: number): [number, number, number] => {
    const r = root + ((radius - root) * i) / SPAN;
    const u = j / CHORD - 0.5;
    // Blades turn more toward the tip, which moves fastest.
    const lean = stagger * (0.7 + (0.5 * i) / SPAN);
    const bend = camber * chord * (1 - 4 * u * u) + face * (thick / 2) * (1 - 3.2 * u * u);
    const tangent = u * chord * Math.sin(lean) + bend * Math.cos(lean);
    const axial = u * chord * Math.cos(lean) - bend * Math.sin(lean);
    const a = tangent / r;
    return [r * Math.cos(a), r * Math.sin(a), axial];
  };
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < SPAN; i++) {
    for (let j = 0; j < CHORD; j++) {
      quad(at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1));
      quad(at(i, j, -1), at(i, j + 1, -1), at(i + 1, j + 1, -1), at(i + 1, j, -1));
    }
    quad(at(i, 0, -1), at(i + 1, 0, -1), at(i + 1, 0, 1), at(i, 0, 1));
    quad(at(i, CHORD, 1), at(i + 1, CHORD, 1), at(i + 1, CHORD, -1), at(i, CHORD, -1));
  }
  for (let j = 0; j < CHORD; j++) {
    quad(at(0, j, 1), at(0, j + 1, 1), at(0, j + 1, -1), at(0, j, -1));
    quad(at(SPAN, j, -1), at(SPAN, j + 1, -1), at(SPAN, j + 1, 1), at(SPAN, j, 1));
  }
  const one = new THREE.BufferGeometry();
  one.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  one.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  one.computeVertexNormals();
  const rim = new THREE.LatheGeometry([[inner, -half], [root * 1.02, -half], [root * 1.02, half], [inner, half], [inner, -half]].map(([x, y]) => new THREE.Vector2(x, y)), 48)
    .rotateX(Math.PI / 2).toNonIndexed();
  const blades = Array.from({ length: count }, (_, k) => one.clone().rotateZ(shape.turn + (k / count) * Math.PI * 2));
  const g = mergeGeometries([rim, ...blades], false)!;
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...shape.axis).normalize()));
  return g;
}

/** Half a turned solid: the curved skin and the two flat faces in the plane it is cut on. */
function revolved(shape: Extract<Shape, { type: "revolve" }>): THREE.BufferGeometry {
  const points = shape.profile.map(([r, y]) => new THREE.Vector2(r, y));
  const skin = toCreasedNormals(new THREE.LatheGeometry([...points, points[0]!], 48, shape.front ? -Math.PI / 2 : Math.PI / 2, Math.PI), Math.PI / 6);
  const faces = [1, -1].map(side => {
    const face: THREE.BufferGeometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(p.x * side, p.y))));
    // The near half's faces look back.
    return shape.front ? face.rotateY(Math.PI) : face;
  });
  return mergeGeometries([skin, ...faces].map(g => (g.index ? g.toNonIndexed() : g)), false)!;
}

function solid(shape: Shape, unitsPerMm: number): THREE.BufferGeometry {
  if (shape.type === "box") return new THREE.BoxGeometry(shape.half[0] * 2, shape.half[1] * 2, shape.half[2] * 2);
  const h = shape.half;
  if (shape.type === "extrude") return extruded(shape);
  if (shape.type === "revolve") return revolved(shape);
  if (shape.type === "blades") return bladed(shape);
  const sides = segments(shape.radius * unitsPerMm);
  let g: THREE.BufferGeometry;
  if (shape.inner === undefined) {
    g = new THREE.CylinderGeometry(shape.end ?? shape.radius, shape.radius, h * 2, shape.slot === "head" ? 6 : sides);
  } else {
    const far = shape.end ?? shape.radius;
    const bore = far - (shape.radius - shape.inner);
    const profile = [[shape.inner, -h], [shape.radius, -h], [far, h], [bore, h], [shape.inner, -h]];
    g = toCreasedNormals(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(12, sides)), Math.PI / 5);
  }
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...shape.axis).normalize()));
  return g;
}

/** One geometry for several copies of a part, each where it sits: one thing to draw however many there are. */
export function partGeometry(instances: Instance[], unitsPerMm: number): THREE.BufferGeometry {
  const list = instances.flatMap(i => i.kind.shapes(i.context).map(shape => {
    const g = solid(shape, unitsPerMm);
    g.translate(i.position[0] + shape.at[0], i.position[1] + shape.at[1], i.position[2] + shape.at[2]);
    // Merging needs every geometry to be of the same form.
    return g.index ? g.toNonIndexed() : g;
  }));
  return mergeGeometries(list, false)!;
}
