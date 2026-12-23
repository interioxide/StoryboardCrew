import * as THREE from "three";
import { DNA_PAIRS_PER_TURN, ShapeBuilder, dnaPoint, fbm3, sculptSphere, smooth, type V3 } from "../lib/scienceShapes";
import { cached } from "./scienceMaterials";

/** Red blood cell: the measured biconcave profile (Evans & Fung), so the dimple and thick rim are true to life. */
export const redCellGeometry = () => cached("red-cell", () => {
  const R = 0.62, n = 22;
  const half = (r: number) => 2 * R * Math.sqrt(Math.max(0, 1 - r * r)) * (0.0518 + 0.5065 * r * r - 0.2807 * r ** 4);
  const pts: THREE.Vector2[] = [];
  // Spacing tightens at the rim, where the surface turns over.
  for (let i = 0; i <= n; i++) { const r = Math.sin((i / n) * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0005, r * R), -half(r))); }
  for (let i = n - 1; i >= 0; i--) { const r = Math.sin((i / n) * Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0005, r * R), half(r))); }
  return new THREE.LatheGeometry(pts, 48);
});

/** Ruffled white-cell surface: one skin with folds and small ridges. */
export const whiteCellGeometry = () => cached("white-cell", () => sculptSphere(d => {
  const lump = fbm3(d[0] * 2.2 + 5, d[1] * 2.2, d[2] * 2.2, 3) - 0.5;
  const fold = 1 - Math.abs(fbm3(d[0] * 2.7, d[1] * 2.7 + 3, d[2] * 2.7, 3) * 2 - 1);
  const r = 0.72 + lump * 0.16 + fold ** 4 * 0.09;
  return { p: [d[0] * r, d[1] * r, d[2] * r], shade: 0.72 + fold ** 3 * 0.28 };
}, [120, 80]));

/** Lobed nucleus of a neutrophil: three lobes joined by thin strands. */
export const lobedNucleusGeometry = () => cached("lobed-nucleus", () => new ShapeBuilder().tube(
  [[-0.3, 0.02, 0.05], [-0.16, 0.2, 0.02], [0.02, 0.2, -0.04], [0.2, 0.12, 0.02], [0.28, -0.06, 0.06], [0.16, -0.24, 0.04], [0, -0.26, 0]],
  u => 0.055 + 0.125 * Math.abs(Math.sin(u * Math.PI * 3)) ** 1.4, "#FFFFFF", 16, 60).build());

/** Round virus envelope with a slightly bumpy skin. */
export const envelopeGeometry = () => cached("envelope", () => sculptSphere(d => {
  const n = fbm3(d[0] * 8, d[1] * 8, d[2] * 8, 3);
  const r = 0.54 + (n - 0.5) * 0.06;
  return { p: [d[0] * r, d[1] * r, d[2] * r], shade: 0.72 + n * 0.5 };
}, [72, 48]));

/** Evenly spread directions on a sphere. */
export const spreadDirections = (n: number): THREE.Vector3[] => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, q = Math.sqrt(1 - y * y);
  return new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
});

/** Surface spike: a thin stalk under a three-lobed head, pointing +Y from the origin. */
export const spikeGeometry = () => cached("spike", () => {
  const b = new ShapeBuilder().tube([[0, -0.03, 0], [0, 0.08, 0], [0, 0.13, 0]], 0.018, "#A3303A", 8, 6);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    b.tube([[Math.cos(a) * 0.012, 0.12, Math.sin(a) * 0.012], [Math.cos(a) * 0.04, 0.18, Math.sin(a) * 0.04], [Math.cos(a) * 0.042, 0.21, Math.sin(a) * 0.042]], 0.032, "#D8505A", 8, 6);
  }
  return b.build();
});

const DNA_HEIGHT = 2.7, DNA_RADIUS = 0.42;
/** Two full turns, 10.5 base pairs each. */
const DNA_PAIRS = Math.round(DNA_PAIRS_PER_TURN * 2) + 1;
/** A–T and G–C always pair; which strand holds which letter varies along the sequence. */
const BASES = { A: "#E8B23A", T: "#4DAA6A", G: "#D9643A", C: "#7C6BC9" } as const;
const SEQUENCE = "ATGCCGTAAGCTTGCATCGAAT";
const PARTNER = { A: "T", T: "A", G: "C", C: "G" } as const;

export const dnaStrandGeometry = (strand: 0 | 1) => cached(`dna:${strand}`, () => {
  const pts = Array.from({ length: (DNA_PAIRS - 1) * 3 + 1 }, (_, i) => dnaPoint(i / 3, DNA_PAIRS, strand, DNA_RADIUS, DNA_HEIGHT));
  return new ShapeBuilder().tube(pts, 0.06, "#FFFFFF", 12, 200).build();
});

export const dnaRungGeometry = () => cached("dna-rungs", () => {
  const b = new ShapeBuilder();
  for (let i = 0; i < DNA_PAIRS; i++) {
    const p = dnaPoint(i, DNA_PAIRS, 0, DNA_RADIUS, DNA_HEIGHT), q = dnaPoint(i, DNA_PAIRS, 1, DNA_RADIUS, DNA_HEIGHT);
    const at = (t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    const base = SEQUENCE[i % SEQUENCE.length] as keyof typeof BASES;
    b.tube([at(0.03), at(0.485)], 0.034, BASES[base], 10, 3).tube([at(0.515), at(0.97)], 0.034, BASES[PARTNER[base]], 10, 3);
  }
  return b.build();
});

/** Nerve cell: soma drawn out into branching dendrites on one side and a long axon on the other. */
export const neuronGeometry = () => cached("neuron", () => {
  const b = new ShapeBuilder();
  const branch = (from: V3, dir: V3, len: number, r: number, depth: number, seed: number) => {
    const n = (k: number) => fbm3(seed * 3.1 + k, seed * 1.7, k * 2.3, 2) - 0.5;
    const mid: V3 = [from[0] + dir[0] * len * 0.5 + n(1) * len * 0.4, from[1] + dir[1] * len * 0.5 + n(2) * len * 0.4, from[2] + dir[2] * len * 0.5 + n(3) * len * 0.4];
    const end: V3 = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
    b.tube([from, mid, end], u => r * (1 - 0.55 * u), "#FFFFFF", 8, 10);
    if (depth === 0) return;
    for (const s of [-1, 1]) {
      const a = s * (0.5 + n(4 + s) * 0.5), cs = Math.cos(a), sn = Math.sin(a);
      branch(end, [dir[0] * cs - dir[1] * sn, dir[0] * sn + dir[1] * cs, dir[2] + s * 0.25], len * 0.68, r * 0.48, depth - 1, seed * 2 + s + 3);
    }
  };
  ([[-0.9, 0.55, 0.2], [-1, -0.15, -0.3], [-0.65, -0.85, 0.2], [-0.2, 1, -0.2], [0.15, -1, -0.15], [-0.7, 0.2, 0.7]] as V3[]).forEach((d, i) => {
    const l = Math.hypot(...d), u: V3 = [d[0] / l, d[1] / l, d[2] / l];
    branch([-0.6 + u[0] * 0.16, u[1] * 0.16, u[2] * 0.16], u, 0.42, 0.095, 2, i + 1);
  });
  b.tube(AXON.map(p => p), u => 0.045 + 0.09 * (1 - smooth(0, 0.08, u)), "#FFFFFF", 10, 60);
  const tip = AXON[AXON.length - 1]!;
  ([[0.34, 0.3, 0.1], [0.42, 0.06, -0.2], [0.36, -0.24, 0.12], [0.2, -0.38, -0.1]] as V3[]).forEach(d => {
    const e: V3 = [tip[0] + d[0], tip[1] + d[1], tip[2] + d[2]];
    b.tube([tip, [tip[0] + d[0] * 0.5, tip[1] + d[1] * 0.3, tip[2] + d[2] * 0.5], e], u => 0.026 + 0.05 * smooth(0.82, 0.97, u), "#FFFFFF", 8, 14);
  });
  return b.build();
});
export const somaGeometry = () => cached("soma", () => sculptSphere(d => {
  const r = 0.25 + (fbm3(d[0] * 2, d[1] * 2, d[2] * 2 + 3, 3) - 0.5) * 0.12;
  return { p: [d[0] * r * 1.1, d[1] * r, d[2] * r] };
}, [40, 28]));
/** Axon path from the soma to its end branches. */
export const AXON: V3[] = [[-0.42, 0, 0], [0, 0.05, 0.03], [0.6, -0.04, 0], [1.2, 0.06, -0.04], [1.75, 0, 0]];
export const axonCurve = () => cached("axon-curve", () => new THREE.CatmullRomCurve3(AXON.map(p => new THREE.Vector3(...p)), false, "centripetal"));
/** Myelin sleeves with bare gaps (nodes of Ranvier) between them. */
export const MYELIN = Array.from({ length: 6 }, (_, i) => [0.13 + i * 0.135, 0.13 + i * 0.135 + 0.115] as const);
export const myelinGeometry = () => cached("myelin", () => {
  const b = new ShapeBuilder(), c = axonCurve();
  for (const [a, e] of MYELIN) b.tube([0, 0.33, 0.67, 1].map(t => c.getPointAt(a + (e - a) * t).toArray() as V3), u => 0.105 * (0.75 + 0.25 * Math.sin(u * Math.PI) ** 0.5), "#FFFFFF", 14, 14);
  return b.build();
});

/** Folded membrane sheets (rough ER) wrapped round the nucleus, and the Golgi stack. */
export const membranesGeometry = () => cached("cell-membranes", () => {
  const b = new ShapeBuilder();
  for (let k = 0; k < 4; k++) {
    const r = 0.38 + k * 0.05;
    b.tube(Array.from({ length: 12 }, (_, i) => {
      const a = 1.9 + k * 0.12 + (i / 11) * (2 - k * 0.22);
      return [-0.1 + Math.cos(a) * r, 0.06 + Math.sin(a) * r, 0.05 + Math.sin(i * 1.4 + k) * 0.05] as V3;
    }), 0.018, "#C97BB0", 8, 40);
  }
  for (let k = 0; k < 4; k++)
    b.tube([[0.34 + k * 0.05, 0.02, 0.3], [0.43 + k * 0.055, -0.15, 0.34], [0.33 + k * 0.05, -0.33, 0.3]], u => 0.02 + 0.016 * Math.abs(u * 2 - 1) ** 3, "#D9A441", 8, 18);
  return b.build();
});
