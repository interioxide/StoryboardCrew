/** Open-ocean tsunami travel times over the bundled seafloor grid, and the arrival lines a map draws from them. */
import { readFileSync } from "node:fs";
import { waveSpeed } from "../../remotion/lib/model/tsunami.js";

export const GRID_PATH = "assets/geo/etopo2022-third-degree.i16";
/** Rows run south to north, columns from 180 west to east; heights are metres above the sea. */
const W = 1080;
const H = 540;
const CELL = 360 / W;
const EARTH_M = 6_371_000;
/** Shallower than this a coarse grid says little, so waves are carried no slower. */
const SHALLOWEST_M = 20;

export const cellLat = (row: number) => -90 + (row + 0.5) * CELL;
export const cellLon = (col: number) => -180 + (col + 0.5) * CELL;

let loaded: Int16Array | undefined;
export function seafloor(path = GRID_PATH): Int16Array {
  if (!loaded) {
    const bytes = readFileSync(path);
    loaded = new Int16Array(W * H);
    for (let i = 0; i < W * H; i++) loaded[i] = bytes.readInt16LE(i * 2);
  }
  return loaded;
}

/** The nearest water cell, so that a source or port on a coarse coast still starts at sea. */
export function seaCell(lat: number, lon: number, heights = seafloor()): number {
  const row = Math.min(H - 1, Math.max(0, Math.floor((lat + 90) / CELL)));
  const col = ((Math.floor((lon + 180) / CELL) % W) + W) % W;
  for (let r = 0; r < 12; r++) {
    let best = -1;
    let near = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const y = row + dy;
        if (y < 0 || y >= H) continue;
        const i = y * W + ((col + dx + W) % W);
        if (heights[i]! < 0 && Math.hypot(dx, dy) < near) [best, near] = [i, Math.hypot(dx, dy)];
      }
    }
    if (best >= 0) return best;
  }
  throw new Error(`there is no sea near ${lat}, ${lon}`);
}

// Sixteen ways out of a cell, so that wavefronts stay close to round.
const STEPS: [number, number][] = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
  [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2],
];

/** Hours from the source to every sea cell (Infinity on land or cut off). */
export function travelHours(lat: number, lon: number, heights = seafloor()): Float64Array {
  const time = new Float64Array(W * H).fill(Infinity);
  const rad = Math.PI / 180;
  const heap: [number, number][] = [];
  const push = (t: number, i: number) => {
    let k = heap.push([t, i]) - 1;
    for (let up = (k - 1) >> 1; k > 0 && heap[up]![0] > t; k = up, up = (k - 1) >> 1) heap[k] = heap[up]!;
    heap[k] = [t, i];
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
        if (heap[c]![0] >= last[0]) break;
        heap[k] = heap[c]!;
        k = c;
      }
      heap[k] = last;
    }
    return top;
  };
  const start = seaCell(lat, lon, heights);
  time[start] = 0;
  push(0, start);
  const speed = (i: number) => waveSpeed(Math.max(SHALLOWEST_M, -heights[i]!));
  while (heap.length) {
    const [t, i] = pop();
    if (t > time[i]!) continue;
    const row = Math.floor(i / W);
    const col = i % W;
    for (const [dx, dy] of STEPS) {
      const y = row + dy;
      if (y < 0 || y >= H) continue;
      const j = y * W + ((col + dx + W) % W);
      if (heights[j]! >= 0) continue;
      // A long step may not jump across land.
      if ((Math.abs(dx) === 2 && heights[row * W + ((col + dx / 2 + W) % W)]! >= 0) || (Math.abs(dy) === 2 && heights[(row + dy / 2) * W + col]! >= 0)) continue;
      const metres = EARTH_M * rad * CELL * Math.hypot(dx * Math.cos(cellLat(row + dy / 2) * rad), dy);
      const next = t + metres / ((speed(i) + speed(j)) / 2) / 3600;
      if (next < time[j]!) {
        time[j] = next;
        push(next, j);
      }
    }
  }
  return time;
}

export const hoursAt = (time: Float64Array, lat: number, lon: number) => time[seaCell(lat, lon)]!;

export type Line = [number, number][];

/** Where the wave is after `hours`: marching squares over the times, as [lon, lat] lines. */
export function arrivalLines(time: Float64Array, hours: number): Line[] {
  const segments: [string, [number, number], string, [number, number]][] = [];
  for (let row = 0; row < H - 1; row++) {
    for (let col = 0; col < W - 1; col++) {
      const corners = [[col, row], [col + 1, row], [col + 1, row + 1], [col, row + 1]].map(([x, y]) => ({ x: x!, y: y!, t: time[y! * W + x!]! }));
      if (corners.some(c => c.t === Infinity)) continue;
      const cuts: [string, [number, number]][] = [];
      for (let k = 0; k < 4; k++) {
        const a = corners[k]!;
        const b = corners[(k + 1) % 4]!;
        if (a.t < hours === b.t < hours) continue;
        const f = (hours - a.t) / (b.t - a.t);
        const key = [`${a.x},${a.y}`, `${b.x},${b.y}`].sort().join(" ");
        cuts.push([key, [cellLon(a.x + (b.x - a.x) * f), cellLat(a.y + (b.y - a.y) * f)]]);
      }
      for (let k = 0; k + 1 < cuts.length; k += 2) segments.push([cuts[k]![0], cuts[k]![1], cuts[k + 1]![0], cuts[k + 1]![1]]);
    }
  }
  return joined(segments);
}

/** Segments that share a cell edge, run together; short scraps are dropped and every other point is enough. */
function joined(segments: [string, [number, number], string, [number, number]][]): Line[] {
  const at = new Map<string, number[]>();
  segments.forEach((s, i) => [s[0], s[2]].forEach(k => at.set(k, [...(at.get(k) ?? []), i])));
  const used = new Set<number>();
  const lines: Line[] = [];
  const round = (p: [number, number]): [number, number] => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  segments.forEach((s, i) => {
    if (used.has(i)) return;
    used.add(i);
    const line: Line = [s[1], s[3]];
    for (const [end, add] of [[s[2], (p: [number, number]) => line.push(p)], [s[0], (p: [number, number]) => line.unshift(p)]] as const) {
      let key: string = end;
      for (;;) {
        const next = at.get(key)!.find(j => !used.has(j));
        if (next === undefined) break;
        used.add(next);
        const n = segments[next]!;
        const forward = n[0] === key;
        add(forward ? n[3] : n[1]);
        key = forward ? n[2] : n[0];
      }
    }
    if (line.length >= 8) lines.push(line.filter((_, k) => k % 3 === 0 || k === line.length - 1).map(round));
  });
  return lines;
}

/** The lines for a map's arrival times, earliest first. */
export function arrivalRings({ lat, lon, hours }: { lat: number; lon: number; hours: number[] }) {
  const time = travelHours(lat, lon);
  return [...hours].sort((a, b) => a - b).map(h => ({ hours: h, lines: arrivalLines(time, h) }));
}
