/**
 * Closed solids for the single-cylinder engine, in real millimetres, from the sheet's dimensions.
 * Engine frame: y up the bore, x across it (intake at -x), z along the crankshaft, crank centre at the origin.
 * Shapes the sheet does not give (fins, ports, arm lengths, sprockets) are drawing dimensions, never shown as numbers.
 */
import * as THREE from "three";
import { camLobeRadius, type EngineDims, type Valve } from "./kinematics.ts";
import { CRANK_SPROCKET_TEETH } from "./motion.ts";

export interface EngineLayout {
  /** Top face of the cylinder block / chamber roof. */
  deckY: number;
  headTopY: number;
  camY: number;
  camBaseRadius: number;
  /** Rocker pad and valve ends, measured from the rocker's fixed shaft. */
  camArm: number;
  valveArm: number;
  pivotX: number;
  rockerY: number;
  /** Valve seat centre (x, y) and lean from the bore axis, per valve; x is negative for intake. */
  seatX: number;
  seatY: number;
  lean: number;
  stemLength: number;
  springSeat: number;
  springTop: number;
  crankSprocketR: number;
  camSprocketR: number;
  chainZ: number;
}

const CROWN = 18;

export function engineLayout(d: EngineDims): EngineLayout {
  const deckY = d.rodLength + d.stroke / 2 + CROWN + d.stroke / (d.compressionRatio - 1);
  const lean = (18 * Math.PI) / 180;
  const seatX = d.bore / 4;
  const seatY = deckY + 1;
  const tipRise = 64;
  const camBaseRadius = 9;
  const rockerY = seatY + tipRise;
  const tipX = seatX + tipRise * Math.tan(lean);
  const pivotX = 18;
  const stemLength = tipRise / Math.cos(lean);
  const crankSprocketR = 12;
  return {
    deckY, headTopY: deckY + 38, camY: rockerY - camBaseRadius, camBaseRadius,
    camArm: pivotX, valveArm: tipX - pivotX, pivotX, rockerY, seatX, seatY, lean, stemLength,
    springSeat: 38 / Math.cos(lean), springTop: stemLength - 3.5,
    crankSprocketR, camSprocketR: crankSprocketR * 2, chainZ: -35,
  };
}

const extrude = (shape: THREE.Shape, from: number, to: number, bevel = 0) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, to - from - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 2,
    curveSegments: 32,
  }).translate(0, 0, from + bevel);

const polygon = (points: [number, number][]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** Rounded rectangle shape centered at origin. */
function roundedRect(halfX: number, halfY: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-halfX + r, -halfY);
  s.lineTo(halfX - r, -halfY);
  s.quadraticCurveTo(halfX, -halfY, halfX, -halfY + r);
  s.lineTo(halfX, halfY - r);
  s.quadraticCurveTo(halfX, halfY, halfX - r, halfY);
  s.lineTo(-halfX + r, halfY);
  s.quadraticCurveTo(-halfX, halfY, -halfX, halfY - r);
  s.lineTo(-halfX, -halfY + r);
  s.quadraticCurveTo(-halfX, -halfY, -halfX + r, -halfY);
  return s;
}

const circle = (x: number, y: number, r: number) => {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
};

/** A round bar along z. */
const bar = (x: number, y: number, r: number, from: number, to: number) =>
  new THREE.CylinderGeometry(r, r, to - from, 32).rotateX(Math.PI / 2).translate(x, y, (from + to) / 2);

/** A solid of revolution about y from a closed (radius, height) outline. */
function turned(outline: [number, number][], segments = 48): THREE.BufferGeometry {
  return new THREE.LatheGeometry([...outline, outline[0]!].map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

const gear = (teeth: number, r: number) =>
  polygon(Array.from({ length: teeth * 4 }, (_, i) => {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const rr = r + (i % 4 < 2 ? 1.5 : -1.1);
    return [rr * Math.cos(a), rr * Math.sin(a)] as [number, number];
  }));

function ring(outer: number, inner: number, from: number, to: number, y = 0, bevel = 0) {
  const s = new THREE.Shape();
  s.absarc(0, y, outer, 0, Math.PI * 2, false);
  s.holes.push(circle(0, y, inner));
  return extrude(s, from, to, bevel);
}

/** Cylinder block: a rounded-corner cast barrel with the bore, cam chain slot, and rounded air-cooling fins. */
function block(d: EngineDims, l: EngineLayout): THREE.BufferGeometry[] {
  const bottom = 44;
  const plan = (half: number) => {
    const s = roundedRect(half, half, 7);
    s.holes.push(circle(0, 0, d.bore / 2));
    s.holes.push(new THREE.Path([[-22, 31], [22, 31], [22, 39], [-22, 39]].map(([x, z]) => new THREE.Vector2(x, z))));
    return s;
  };
  // Drawn in the xz plane, then stood up along y (shape y becomes -z).
  const stand = (half: number, from: number, to: number) => extrude(plan(half), from, to).rotateX(-Math.PI / 2);
  const solids = [stand(43, bottom, l.deckY)];
  let idx = 0;
  for (let y = bottom + 8; y < l.deckY - 6; y += 11) {
    const reach = 51 + Math.min(4, idx * 0.6);
    const fin = roundedRect(reach, reach, 9);
    const hole = roundedRect(43, 43, 7);
    fin.holes.push(new THREE.Path(hole.getPoints(16).reverse()));
    solids.push(extrude(fin, y, y + 3.2).rotateX(-Math.PI / 2));
    idx++;
  }
  return solids;
}

/** The port channel outline of one side, in the head's own height (0 = deck). Exhaust mirrors intake. */
function portOutline(d: EngineDims, l: EngineLayout, valve: Valve): { lower: [number, number][]; upper: [number, number][] } {
  const dia = valve === "intake" ? d.intakeValveDiameter : d.exhaustValveDiameter;
  const far = l.seatX + dia / 2;
  const near = Math.max(0.6, l.seatX - dia / 2);
  const side = valve === "intake" ? -1 : 1;
  const at = ([x, y]: [number, number]): [number, number] => [side * x, y];
  return {
    lower: ([[far, 0], [far + 0.5, 5], [31, 11], [43, 14]] as [number, number][]).map(at),
    upper: ([[near, 0], [near + 1.5, 8], [14, 20], [28, 26], [43, 27]] as [number, number][]).map(at),
  };
}

function head(d: EngineDims, l: EngineLayout): THREE.BufferGeometry[] {
  const at = (pts: [number, number][]) => pts.map(([x, y]): [number, number] => [x, y + l.deckY]);
  const intake = portOutline(d, l, "intake");
  const exhaust = portOutline(d, l, "exhaust");
  const top = 38;
  const main = polygon(at([
    ...[...intake.upper].reverse(), ...exhaust.upper, [43, top], [-43, top],
  ]));
  const lowerLeft = polygon(at([[-43, 0], ...intake.lower]));
  const lowerRight = polygon(at([[43, 0], ...[...exhaust.lower].reverse()]));
  const back = polygon(at([[-43, 0], [43, 0], [43, top], [-43, top]]));
  return [extrude(main, -22, 30), extrude(lowerLeft, -22, 30), extrude(lowerRight, -22, 30), extrude(back, -30, -24)];
}

function port(d: EngineDims, l: EngineLayout, valve: Valve): THREE.BufferGeometry[] {
  const p = portOutline(d, l, valve);
  const pts = [...p.lower, ...[...p.upper].reverse()].map(([x, y]): [number, number] => [x, y + l.deckY]);
  return [extrude(polygon(pts), -24, -22)];
}

/** Both crank webs with beveled forged counterweights, the crank pin, and stepped main journals. */
function crankshaft(d: EngineDims): THREE.BufferGeometry[] {
  const r = d.stroke / 2;
  // Drawn with the crank pin at +y: sculpted teardrop arm to the pin and balanced half-round counterweight opposite.
  const web = new THREE.Shape();
  web.moveTo(-12.5, r);
  web.absarc(0, r, 12.5, Math.PI, 0, true);
  web.quadraticCurveTo(16, r * 0.45, 22, 4);
  web.quadraticCurveTo(34, 2, 34, -2);
  web.absarc(0, 0, 34, -0.06, Math.PI + 0.06, true);
  web.quadraticCurveTo(-34, 2, -22, 4);
  web.quadraticCurveTo(-16, r * 0.45, -12.5, r);
  web.closePath();
  return [
    extrude(web, -17, -9, 1.1), extrude(web.clone(), 9, 17, 1.1),
    bar(0, r, 9.5, -12, 12),
    bar(0, 0, 14, -20, -16), bar(0, 0, 11, -40, -19),
    bar(0, 0, 14, 16, 20), bar(0, 0, 11, 19, 34),
  ];
}

/** Forged I-beam connecting rod: beveled big-end & small-end eyes, recessed center web, and outer I-beam flanges. */
function rod(d: EngineDims): THREE.BufferGeometry[] {
  const L = d.rodLength;
  const web = polygon([[-6.2, 14], [6.2, 14], [4.2, L - 8.5], [-4.2, L - 8.5]]);
  const leftFlange = polygon([[-7.6, 14], [-4.8, 14], [-3.2, L - 8.5], [-5.2, L - 8.5]]);
  const rightFlange = polygon([[4.8, 14], [7.6, 14], [5.2, L - 8.5], [3.2, L - 8.5]]);
  return [
    ring(16.2, 9.5, -7, 7, 0, 0.8),
    ring(10.5, 6.5, -6, 6, L, 0.7),
    extrude(web, -2.0, 2.0),
    extrude(leftFlange, -4.6, 4.6, 0.4),
    extrude(rightFlange, -4.6, 4.6, 0.4),
  ];
}

function piston(d: EngineDims): THREE.BufferGeometry[] {
  const R = d.bore / 2 - 0.15;
  const groove = (top: number, height: number): [number, number][] =>
    [[R, top], [R - 2.6, top], [R - 2.6, top - height], [R, top - height]];
  // Subtle chamfered crown + machined ring lands + sculpted skirt profile
  return [turned([
    [0, CROWN - 1.2], [R * 0.58, CROWN - 1.2], [R * 0.74, CROWN], [R - 1.0, CROWN], [R, CROWN - 0.9],
    ...groove(15, 1.5), ...groove(11.5, 1.5), ...groove(8, 2.4),
    [R, -13], [R - 0.8, -14], [R - 3.2, -14], [R - 3.6, 4], [0, 4],
  ].reverse() as [number, number][])];
}

function pistonRings(d: EngineDims): THREE.BufferGeometry[] {
  const R = d.bore / 2;
  return [[15, 1.5], [11.5, 1.5], [8, 2.4]].map(([top, h]) =>
    turned([[R - 2.4, top! - h!], [R, top! - h!], [R, top!], [R - 2.4, top!]]));
}

/** A lobe cut from the lift curve; the camshaft turns clockwise with the crank, its followers on top. */
function lobe(d: EngineDims, l: EngineLayout, valve: Valve, from: number, to: number) {
  const points = Array.from({ length: 180 }, (_, i): [number, number] => {
    const phi = i * 2;
    const radius = camLobeRadius(d, valve, -phi, l.camBaseRadius, -90, l.camArm / l.valveArm);
    return [radius * Math.cos((phi * Math.PI) / 180), radius * Math.sin((phi * Math.PI) / 180)];
  });
  return extrude(polygon(points), from, to);
}

const camshaft = (d: EngineDims, l: EngineLayout) =>
  [lobe(d, l, "intake", -6.5, -0.5), lobe(d, l, "exhaust", 0.5, 6.5), bar(0, 0, 6, -38, 14)];

/** A beveled forged rocker arm about its shaft at the origin: pad toward the cam, tappet tip toward the valve stem. */
function rocker(l: EngineLayout, valve: Valve): THREE.BufferGeometry[] {
  const toCam = valve === "intake" ? 1 : -1;
  const [from, to] = valve === "intake" ? [-6.5, -0.5] : [0.5, 6.5];
  const arm = new THREE.Shape();
  arm.moveTo(0, -3.5);
  arm.quadraticCurveTo(toCam * (l.camArm * 0.5), -2, toCam * (l.camArm - 3), -0.5);
  arm.lineTo(toCam * (l.camArm + 3), -0.5);
  arm.quadraticCurveTo(toCam * (l.camArm + 4), 2.5, toCam * (l.camArm + 2.5), 4.5);
  arm.quadraticCurveTo(toCam * (l.camArm * 0.45), 7.5, toCam * 3.5, 8.2);
  arm.lineTo(-toCam * 3.5, 8.2);
  arm.quadraticCurveTo(-toCam * (l.valveArm * 0.5), 7.4, -toCam * (l.valveArm + 2.5), 5.2);
  arm.lineTo(-toCam * (l.valveArm + 2.5), 0);
  arm.lineTo(-toCam * (l.valveArm - 2.5), 0);
  arm.quadraticCurveTo(-toCam * (l.valveArm * 0.45), -1.8, 0, -3.5);
  arm.closePath();
  return [extrude(arm, from!, to!, 0.55), bar(0, 3, 3.2, -11, 11)];
}

/** A poppet valve with smooth tulip-curve head fillet, 45° seat margin, stem, and stepped spring retainer. */
function valveSolids(d: EngineDims, l: EngineLayout, valve: Valve): THREE.BufferGeometry[] {
  const R = (valve === "intake" ? d.intakeValveDiameter : d.exhaustValveDiameter) / 2;
  const tulip: [number, number][] = [
    [0, -0.3], [R - 1.2, -0.3], [R - 0.5, 0], [R, 1.1], [R - 1.4, 2.3],
    [R * 0.66, 3.3], [R * 0.45, 4.6], [3.3, 6.4], [2.7, 8.2], [2.7, l.stemLength], [0, l.stemLength],
  ];
  return [
    turned(tulip, 48),
    turned([
      [2.7, l.springTop - 0.5], [8.2, l.springTop - 0.5], [8.2, l.springTop + 1.5],
      [5.4, l.springTop + 2.4], [2.7, l.springTop + 2.4],
    ], 36),
  ];
}

export const SPRING_COILS = 5;
const SPRING_STEPS = SPRING_COILS * 24;
const WIRE_SIDES = 8;

/** A closed coil of installed length `height`; each vertex records its share `t` of the way up. */
export function springGeometry(radius: number, wire: number, height: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const t: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SPRING_STEPS; i++) {
    const u = i / SPRING_STEPS;
    const a = u * SPRING_COILS * Math.PI * 2;
    for (let j = 0; j < WIRE_SIDES; j++) {
      const b = (j / WIRE_SIDES) * Math.PI * 2;
      const r = radius + wire * Math.cos(b);
      pos.push(r * Math.cos(a), u * height + wire * Math.sin(b), r * Math.sin(a));
      t.push(u);
    }
  }
  for (let i = 0; i < SPRING_STEPS; i++) {
    for (let j = 0; j < WIRE_SIDES; j++) {
      const a = i * WIRE_SIDES + j;
      const b = i * WIRE_SIDES + ((j + 1) % WIRE_SIDES);
      index.push(a, b, a + WIRE_SIDES, b, b + WIRE_SIDES, a + WIRE_SIDES);
    }
  }
  for (let j = 1; j < WIRE_SIDES - 1; j++) {
    index.push(0, j + 1, j);
    const end = SPRING_STEPS * WIRE_SIDES;
    index.push(end, end + j, end + j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("t", new THREE.Float32BufferAttribute(t, 1));
  g.computeVertexNormals();
  return g;
}

/** Spark plug along +y from its electrode at the origin, with crush collar, hex nut, and ribbed porcelain insulator. */
const sparkPlug = () => [
  turned([[0, 0], [1.1, 0], [1.1, 3.8], [0, 3.8]], 16),
  turned([
    [0, 3.8], [5.2, 3.8], [5.6, 4.6], [5.2, 6], [5.6, 7.5], [5.2, 9],
    [5.6, 10.5], [5.2, 12], [5.6, 13.5], [5.5, 18.5], [7.2, 18.5], [7.2, 20], [0, 20],
  ], 32),
  turned([[0, 20], [8.2, 20], [8.2, 27], [0, 27]], 6),
  turned([
    [0, 27], [5.0, 27], [5.0, 29.5], [4.3, 31], [5.0, 32.5], [4.3, 34],
    [5.0, 35.5], [4.3, 37], [5.0, 38.5], [4.0, 40.5], [3.6, 44], [2.2, 44], [2.2, 46.5], [0, 46.5],
  ], 28),
];

/** Sprockets as separate solids so each turns about its own centre: crank first, then cam. */
function sprockets(l: EngineLayout): THREE.BufferGeometry[] {
  // Lightening holes, so the large cam sprocket reads as a sprocket and does not hide the cam in front of it.
  const cam = gear(CRANK_SPROCKET_TEETH * 2, l.camSprocketR);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    cam.holes.push(circle(15 * Math.cos(a), 15 * Math.sin(a), 6));
  }
  return [
    extrude(gear(CRANK_SPROCKET_TEETH, l.crankSprocketR), l.chainZ - 2, l.chainZ + 2),
    extrude(cam, l.chainZ - 2, l.chainZ + 2),
  ];
}

/** Points along the chain's centre line, from the two sprockets' outer tangents. */
export function chainPath(l: EngineLayout): { points: [number, number][]; length: number } {
  const [r1, r2, h] = [l.crankSprocketR, l.camSprocketR, l.camY];
  const tilt = Math.asin((r2 - r1) / h);
  const arc = (cy: number, r: number, from: number, to: number) =>
    Array.from({ length: 33 }, (_, i): [number, number] => {
      const a = from + ((to - from) * i) / 32;
      return [r * Math.cos(a), cy + r * Math.sin(a)];
    });
  const points = [...arc(h, r2, -tilt, Math.PI + tilt), ...arc(0, r1, Math.PI + tilt, Math.PI * 2 - tilt)];
  let length = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!;
    length += Math.hypot(nx - x, ny - y);
  });
  return { points, length };
}

export interface EngineSolids {
  block: THREE.BufferGeometry[];
  head: THREE.BufferGeometry[];
  intakePort: THREE.BufferGeometry[];
  exhaustPort: THREE.BufferGeometry[];
  crankshaft: THREE.BufferGeometry[];
  rod: THREE.BufferGeometry[];
  piston: THREE.BufferGeometry[];
  pin: THREE.BufferGeometry[];
  rings: THREE.BufferGeometry[];
  camshaft: THREE.BufferGeometry[];
  intakeRocker: THREE.BufferGeometry[];
  exhaustRocker: THREE.BufferGeometry[];
  intakeValve: THREE.BufferGeometry[];
  exhaustValve: THREE.BufferGeometry[];
  springs: THREE.BufferGeometry[];
  plug: THREE.BufferGeometry[];
  sprockets: THREE.BufferGeometry[];
}

/** Which named part each set of solids belongs to (see parts.ts). */
export const SOLID_PART: Record<keyof EngineSolids, string> = {
  block: "cylinder-block", head: "cylinder-head", intakePort: "intake-port", exhaustPort: "exhaust-port",
  crankshaft: "crankshaft", rod: "connecting-rod", piston: "piston", pin: "piston-pin", rings: "piston-rings",
  camshaft: "camshaft", intakeRocker: "intake-rocker", exhaustRocker: "exhaust-rocker",
  intakeValve: "intake-valve", exhaustValve: "exhaust-valve", springs: "valve-springs", plug: "spark-plug",
  sprockets: "timing-drive",
};

const cache = new Map<string, EngineSolids>();

/** All solids of one engine, built once per set of dimensions. */
export function engineSolids(d: EngineDims): EngineSolids {
  const key = JSON.stringify(d);
  let out = cache.get(key);
  if (!out) {
    const l = engineLayout(d);
    const spring = springGeometry(6.5, 1.15, l.springTop - l.springSeat);
    out = {
      block: block(d, l), head: head(d, l), intakePort: port(d, l, "intake"), exhaustPort: port(d, l, "exhaust"),
      crankshaft: crankshaft(d), rod: rod(d), piston: piston(d), pin: [bar(0, 0, 6.5, -(d.bore / 2 - 3), d.bore / 2 - 3)],
      rings: pistonRings(d), camshaft: camshaft(d, l), intakeRocker: rocker(l, "intake"), exhaustRocker: rocker(l, "exhaust"),
      intakeValve: valveSolids(d, l, "intake"), exhaustValve: valveSolids(d, l, "exhaust"),
      springs: [spring], plug: sparkPlug(), sprockets: sprockets(l),
    };
    cache.set(key, out);
  }
  return out;
}

