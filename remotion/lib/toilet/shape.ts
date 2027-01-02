/**
 * A flush toilet cut open down its middle, seen from the side with the tank on the left. Metres; x to the front of the
 * toilet, y up from the floor, z toward the viewer, with the cut at 0. The bowl, the bend, the down leg and the drain are
 * one run of rings, so the glaze, the cut wall, the water and the path of the waste always fit each other. Pure.
 */
export type P2 = readonly [number, number];

/** One ring of the passage: its back (or upper) edge, its front (or lower) edge, how deep it goes behind the cut, and how far along it is. */
export type Ring = { b: P2; f: P2; deep: number; s: number };

const BORE = 0.029;
const DRAIN = 0.046;
export const WALL = 0.011;
export const RIM_Y = 0.372;

/** The middle of the bend, from the bowl's outlet over the crest and down into the drain. */
const BEND: P2[] = [
  [0.105, 0.151], [0.058, 0.131], [0.008, 0.129], [-0.04, 0.156], [-0.082, 0.205], [-0.13, 0.236], [-0.18, 0.219], [-0.207, 0.168],
  [-0.212, 0.1], [-0.212, 0.02], [-0.212, -0.08], [-0.212, -0.17], [-0.198, -0.236], [-0.148, -0.27], [-0.06, -0.278], [0.2, -0.287], [0.6, -0.301], [1.2, -0.322],
];
/** The bowl's back and front walls from the rim down. */
const BACK: P2[] = [[-0.022, RIM_Y], [-0.016, 0.335], [0.004, 0.285], [0.036, 0.235], [0.068, 0.2]];
const FRONT: P2[] = [[0.386, RIM_Y], [0.378, 0.335], [0.345, 0.285], [0.285, 0.235], [0.235, 0.2], [0.172, 0.158], [0.142, 0.136]];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const at2 = (a: P2, b: P2, k: number): P2 => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A smooth curve through points, evenly spaced along its length. */
export function curve(points: readonly P2[], count: number): P2[] {
  const fine: P2[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i]!, points[i]!, points[i + 1]!, points[i + 2] ?? points[i + 1]!];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      const c = (n: 0 | 1) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t ** 3);
      fine.push([c(0), c(1)]);
    }
  }
  fine.push(points.at(-1)!);
  const run = [0];
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1]! + far(fine[i]!, fine[i - 1]!));
  const out: P2[] = [];
  for (let i = 0, j = 0; i < count; i++) {
    const want = (run.at(-1)! * i) / (count - 1);
    while (j + 2 < run.length && run[j + 1]! < want) j++;
    out.push(at2(fine[j]!, fine[j + 1]!, Math.min(1, (want - run[j]!) / Math.max(1e-9, run[j + 1]! - run[j]!))));
  }
  return out;
}

/** Where a wall stands at a height, for a wall that only falls. */
const wallAt = (wall: readonly P2[], y: number): number => {
  for (let i = 1; i < wall.length; i++) if (wall[i]![1] <= y) return mix(wall[i - 1]![0], wall[i]![0], (wall[i - 1]![1] - y) / (wall[i - 1]![1] - wall[i]![1]));
  return wall.at(-1)![0];
};

const bendLine = curve(BEND, 320);
const boreAt = (y: number, x: number) => (y > 0 || x > -0.1 && y > -0.1 ? BORE : mix(BORE, DRAIN, Math.min(1, -y / 0.03)));
const bendRings = bendLine.map((p, i): Omit<Ring, "s"> => {
  const [q, r] = [bendLine[Math.max(0, i - 1)]!, bendLine[Math.min(bendLine.length - 1, i + 1)]!];
  const l = far(q, r), t: P2 = [(r[0] - q[0]) / l, (r[1] - q[1]) / l], R = boreAt(p[1], p[0]);
  return { b: [p[0] + t[1] * R, p[1] - t[0] * R], f: [p[0] - t[1] * R, p[1] + t[0] * R], deep: R };
});

const lip = bendRings[0]!.b, heel = bendRings[0]!.f;
const back = curve([...BACK, lip], 160), front = curve([...FRONT, heel], 260);
/** Half the bowl's width at a height: wide at the rim, the bore at the outlet. */
const halfWidth = (y: number) => mix(0.05, 0.168, Math.min(1, Math.max(0, (y - lip[1]) / (RIM_Y - lip[1]))) ** 0.62);
const level = (y: number): Omit<Ring, "s"> => ({ b: [wallAt(back, y), y], f: [wallAt(front, y), y], deep: halfWidth(y) });
const down = Array.from({ length: 70 }, (_, i) => level(mix(RIM_Y, lip[1], i / 69)));
// Below the lip the rings swing round it until they stand across the outlet.
const turning = front.filter(p => p[1] < lip[1]);
const swing = Array.from({ length: 36 }, (_, i): Omit<Ring, "s"> => {
  const k = (i + 1) / 37, f = turning[Math.min(turning.length - 1, Math.floor(k * turning.length))]!;
  return { b: lip, f, deep: mix(0.05, BORE, k) };
});

const middle = (r: Omit<Ring, "s">): P2 => at2(r.b, r.f, 0.5);
const all = [...down, ...swing, ...bendRings];
let gone = 0;
export const RINGS: Ring[] = all.map((r, i) => ({ ...r, s: (gone += i ? far(middle(r), middle(all[i - 1]!)) : 0) }));
export const OUTLET = down.length + swing.length;
export const S_END = RINGS.at(-1)!.s;
const crestRing = RINGS.slice(OUTLET).reduce((a, r) => (middle(r)[1] > middle(a)[1] ? r : a));
/** The crest the water has to pass, and how far along it is. */
export const CREST = { s: crestRing.s, y: Math.min(crestRing.b[1], crestRing.f[1]), x: middle(crestRing)[0] };
/** The lowest the roof of the bend comes: air gets in once the bowl is below it. */
export const DIP_Y = Math.min(...RINGS.slice(OUTLET).filter(r => r.s < CREST.s).map(r => Math.max(r.b[1], r.f[1])));
export const S_OUTLET = RINGS[OUTLET]!.s;
/** Where the passage leaves the toilet and enters the drain under the floor. */
export const S_FLOOR = RINGS.find(r => r.s > CREST.s && middle(r)[1] < 0)!.s;
/** Where the drain has turned level. */
export const S_LEVEL = RINGS.find(r => r.s > S_FLOOR && middle(r)[0] > -0.13)!.s;
/** As far along as the picture ever shows. */
export const S_SEEN = RINGS.find(r => middle(r)[0] > 0.95)!.s;
/** The bowl between its walls at a height. */
export const bowlAt = (y: number) => { const r = level(Math.min(RIM_Y, Math.max(lip[1], y))); return { back: r.b[0], front: r.f[0], deep: r.deep }; };

/** The middle of the passage at a distance along it, and which way it runs. */
export function along(s: number): { at: P2; way: P2 } {
  let i = 1;
  while (i < RINGS.length - 1 && RINGS[i]!.s < s) i++;
  const [a, b] = [RINGS[i - 1]!, RINGS[i]!], [p, q] = [middle(a), middle(b)], l = Math.max(1e-9, far(p, q));
  return { at: at2(p, q, Math.min(1, Math.max(0, (s - a.s) / Math.max(1e-9, b.s - a.s)))), way: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] };
}

/** The outside of the toilet's body: back and front at each height, and half its width. */
export const BODY: { y: number; back: number; front: number; half: number; mid: number }[] = (() => {
  const b = curve([[-0.262, 0], [-0.262, 0.1], [-0.266, 0.2], [-0.285, 0.3], [-0.318, 0.365], [-0.322, 0.4]], 200);
  const f = curve([[0.165, 0], [0.16, 0.04], [0.172, 0.09], [0.222, 0.15], [0.3, 0.215], [0.37, 0.29], [0.408, 0.355], [0.413, 0.4]], 200);
  return Array.from({ length: 48 }, (_, i) => {
    const y = mix(0.4, 0, i / 47), k = y / 0.4;
    const find = (w: P2[]) => w.reduce((n, p) => (Math.abs(p[1] - y) < Math.abs(n[1] - y) ? p : n))[0];
    return { y, back: find(b), front: find(f), half: mix(0.112, 0.19, k ** 1.3), mid: mix((find(b) + find(f)) / 2, 0.19, k) };
  });
})();

export const TANK = { back: -0.342, front: -0.158, floor: 0.408, top: 0.772, half: 0.205, wall: 0.011, full: 0.708, low: 0.452, hole: -0.236, holeR: 0.03 };
/** The way from the tank's hole to the back of the bowl. */
export const DUCT = { top: 0.37, bottom: 0.33, from: TANK.hole - TANK.holeR, to: -0.02 };
