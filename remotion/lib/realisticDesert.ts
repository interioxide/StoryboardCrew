/** Desert plants and rocks for the realistic look: ribbed, spiny saguaros and weathered boulders sunk into the ground. Pure, in metres. */
import * as THREE from "three";
import { buildParts } from "./realisticFurniture.ts";
import { type Builder, type House, type Mat, random, shade, v } from "./realisticHouse.ts";
import { bend, sheet, tube } from "./realisticShapes.ts";

/** Metres the skin pattern gives each rib, so the shader finds the crests. */
const RIB = 0.08;
const SKIN = "#6F7A5C";

/** One ribbed stem with a domed tip and a row of spines down each crest. */
function stem(b: Builder, path: THREE.Vector3[], thick: number, ribs: number, foot: number): void {
  const m: Mat = ["cactus", SKIN];
  const total = path.reduce((n, p, j) => (j ? n + p.distanceTo(path[j - 1]!) : 0), 0);
  const phase = b.rand() * 9;
  const body = (along: number) => {
    const [up, left] = [along * total, (1 - along) * total];
    const dome = left < thick * 1.3 ? Math.sqrt(Math.max(0, 1 - (1 - left / (thick * 1.3)) ** 2)) : 1;
    return thick * dome * (foot + (1 - foot) * Math.min(1, up / (thick * 3))) * (1 + 0.05 * Math.sin(up * 2.6 + phase));
  };
  // Crests fall on whole ribs; the folds between them are sharp.
  tube(b, m, path, (round, along) => body(along) * (0.8 + 0.2 * Math.abs(Math.cos(round * ribs * Math.PI)) ** 0.8), { cols: ribs * 6, wide: ribs * RIB, tone: 1 });

  const f = b.on(["spine", "#A3946F"]);
  let side = new THREE.Vector3(1, 0, 0);
  let gone = 0;
  for (let j = 1; j < path.length; j++) {
    const step = path[j]!.distanceTo(path[j - 1]!);
    const way = path[j]!.clone().sub(path[j - 1]!).normalize();
    side = side.clone().addScaledVector(way, -side.dot(way)).normalize();
    const over = new THREE.Vector3().crossVectors(way, side);
    for (; gone < step; gone += 0.075) {
      const at = path[j - 1]!.clone().addScaledVector(way, gone);
      const along = path.slice(0, j).reduce((n, p, i) => (i ? n + p.distanceTo(path[i - 1]!) : 0), gone) / total;
      for (let i = 0; i < ribs; i++) {
        const t = (i / ribs) * Math.PI * 2;
        const out = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(over, Math.sin(t));
        const round = new THREE.Vector3().crossVectors(way, out);
        const root = at.clone().addScaledVector(out, body(along) * 0.985);
        for (let k = 0; k < 3; k++) {
          const dir = out.clone().addScaledVector(round, (b.rand() - 0.5) * 2).addScaledVector(way, (b.rand() - 0.5) * 1.6).normalize();
          const flat = new THREE.Vector3().crossVectors(dir, out).normalize().multiplyScalar(0.0016);
          const tip = root.clone().addScaledVector(dir, 0.028 + 0.03 * b.rand());
          f.quad([root.clone().sub(flat), root.clone().add(flat), tip], [[0, 0], [1, 0], [0, 1]], 0.75 + 0.4 * b.rand());
        }
      }
    }
    gone -= step;
  }
}

/** Four plants of different age and shape, about 2.5 tall. */
export const buildCactus = (kind: number): House => buildParts(`cactus|${kind % 4}`, 40 + (kind % 4), b => {
  const tall = [2.65, 2.35, 2.5, 1.5][kind % 4]!;
  const lean = (b.rand() - 0.5) * 0.12;
  stem(b, bend([[0, -0.12, 0], [lean * 0.2, tall * 0.35, 0], [lean * 0.7, tall * 0.7, 0.01], [lean, tall, 0]], 46), 0.2, 17, 0.8);
  const arms = ([
    [[-1, 0.95, 0.42, 0.95, 0.2], [1, 1.3, 0.38, 0.72, -0.3]],
    [[1, 0.85, 0.4, 0.8, 0.5]],
    [[-1, 1.15, 0.38, 0.75, -0.4], [1, 0.8, 0.44, 1.15, 0.15], [-1, 1.65, 0.33, 0.34, 1.4]],
    [],
  ] as const)[kind % 4]!;
  for (const [s, from, reach, rise, turn] of arms) {
    const [cx, cz] = [Math.cos(turn) * s, Math.sin(turn)];
    const at = (r: number, y: number) => [cx * r + lean * 0.5, y, cz * r] as const;
    stem(b, bend([at(0.08, from), at(reach * 0.6, from + 0.02), at(reach * 0.96, from + 0.16), at(reach * 1.04, from + 0.42), at(reach, from + 0.3 + rise * 0.7), at(reach * 1.02, from + 0.3 + rise)], 32), 0.125, 12, 0.72);
  }
});

/** A boulder worn from split stone, with smaller pieces at its foot. Its base lies under y = 0, so it never floats. */
export const buildRock = (color: string, size: number, seed: number): House => buildParts(`rock|${color}|${size}|${seed}`, seed, b => {
  const stone = (x: number, z: number, wide: number, kind: number) => {
    const r = random(seed * 31 + kind);
    const cuts = Array.from({ length: 15 }, () => {
      const [y, a] = [r() * 2 - 1, r() * Math.PI * 2];
      const k = Math.sqrt(1 - y * y);
      return { n: v([Math.cos(a) * k, y, Math.sin(a) * k]), d: 0.72 + 0.3 * r() };
    });
    const [deep, high, turn] = [0.7 + 0.25 * r(), 0.62 + 0.22 * r(), r() * 6];
    const [cols, rows] = kind ? [26, 16] : [64, 40];
    const bed = Array.from({ length: 12 }, () => 0.95 + 0.09 * r());
    sheet(b, ["rock", kind ? shade(color, 0.86 + 0.24 * r()) : color], cols, rows, (i, j) => {
      const [t, p] = [(i % cols / cols) * Math.PI * 2, Math.PI * (1 - j / rows)];
      const dir = v([Math.sin(p) * Math.cos(t), Math.cos(p), -Math.sin(p) * Math.sin(t)]);
      let sum = 0;
      for (const c of cuts) sum += Math.max(0, dir.dot(c.n) / c.d) ** 18;
      const out = Math.max(sum, 1e-6) ** (-1 / 18);
      const q = dir.multiplyScalar(Math.min(1.12, out) * wide);
      // Harder and softer beds of stone wear back by different amounts.
      const layer = (q.y / wide + 1.2) * 4.5;
      const k = layer - Math.floor(layer);
      const worn = bed[Math.floor(layer) % 12]! * (1 - k ** 6) + bed[(Math.floor(layer) + 1) % 12]! * k ** 6;
      const [px, pz] = [q.x * worn, q.z * worn * deep];
      return v([x + px * Math.cos(turn) - pz * Math.sin(turn), q.y * high + wide * high * 0.42, z + px * Math.sin(turn) + pz * Math.cos(turn)]);
    }, (i, j) => [(i / cols) * wide * 6, (j / rows) * wide * 3], 1);
  };
  stone(0, 0, size, 0);
  for (let i = 1; i < 7; i++) {
    const [a, far] = [b.rand() * Math.PI * 2, size * (0.95 + 0.7 * b.rand())];
    stone(Math.cos(a) * far, Math.sin(a) * far * 0.8, size * (0.08 + 0.2 * b.rand() ** 2), i);
  }
});
