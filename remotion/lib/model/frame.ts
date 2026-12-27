/**
 * Flat frames and trusses by the direct stiffness method: straight members between joints, supports and point
 * loads. Pure, and small enough to solve again for every position of a moving load. Lengths in metres, forces in
 * newtons; x right, y up. It explains how load travels; it is not a design check.
 */
export type Member = {
  id: string;
  from: [number, number];
  to: [number, number];
  /** Pinned at both ends: carries only a pull or a push. */
  pinned: boolean;
  /** Axial and bending stiffness, E·A and E·I. */
  ea: number;
  ei: number;
};
export type Support = { at: [number, number]; kind: "pin" | "roller" | "fixed" };
/** A downward weight standing on a member, `along` from 0 at its start to 1 at its end. */
export type Load = { member: string; along: number; force: number };

export type FrameResult = {
  /** Axial force per member: above zero is pulled, below zero pushed. */
  axial: Record<string, number>;
  /** Force each support pushes back with, in the order given. */
  reactions: [number, number][];
  /** Points along each member as it bends: position and movement. */
  shape: Record<string, { at: [number, number]; move: [number, number] }[]>;
  unstable: boolean;
};

const TOL = 1e-6;
const STATIONS = 8;

type Element = { member: Member; a: number; b: number; from: number; to: number };

/** Gaussian elimination with pivoting; null when the matrix is singular, which means the structure can move. */
function solve(k: number[][], f: number[]): number[] | null {
  const n = f.length;
  const scale = Math.max(1, ...k.map((row, i) => Math.abs(row[i]!)));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(k[r]![c]!) > Math.abs(k[p]![c]!)) p = r;
    if (Math.abs(k[p]![c]!) < scale * 1e-11) return null;
    [k[c], k[p]] = [k[p]!, k[c]!];
    [f[c], f[p]] = [f[p]!, f[c]!];
    for (let r = c + 1; r < n; r++) {
      const m = k[r]![c]! / k[c]![c]!;
      if (!m) continue;
      for (let j = c; j < n; j++) k[r]![j]! -= m * k[c]![j]!;
      f[r]! -= m * f[c]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = f[r]!;
    for (let j = r + 1; j < n; j++) sum -= k[r]![j]! * x[j]!;
    x[r] = sum / k[r]![r]!;
  }
  return x;
}

export function solveFrame(members: Member[], supports: Support[], loads: Load[] = []): FrameResult {
  const nodes: [number, number][] = [];
  const nodeAt = (p: [number, number]) => {
    const found = nodes.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-3);
    return found >= 0 ? found : nodes.push(p) - 1;
  };
  const force: Record<number, number> = {};
  const push = (node: number, down: number) => { force[node] = (force[node] ?? 0) + down; };

  // A rigid member is split where a load stands on it; a pinned one hands the load to its ends.
  const elements: Element[] = [];
  for (const member of members) {
    const at = (u: number): [number, number] =>
      [member.from[0] + (member.to[0] - member.from[0]) * u, member.from[1] + (member.to[1] - member.from[1]) * u];
    const here = loads.filter(l => l.member === member.id);
    const cuts = member.pinned ? [0, 1]
      : [0, ...here.map(l => l.along).filter(u => u > TOL && u < 1 - TOL), 1].sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      if (cuts[i]! - cuts[i - 1]! < TOL) continue;
      elements.push({ member, a: nodeAt(at(cuts[i - 1]!)), b: nodeAt(at(cuts[i]!)), from: cuts[i - 1]!, to: cuts[i]! });
    }
    for (const l of here) {
      if (member.pinned) {
        push(nodeAt(member.from), l.force * (1 - l.along));
        push(nodeAt(member.to), l.force * l.along);
      } else push(nodeAt(at(Math.min(1, Math.max(0, l.along)))), l.force);
    }
  }
  const held = supports.map(s => ({ ...s, node: nodeAt(s.at) }));

  const size = nodes.length * 3;
  const K = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const local = elements.map(e => {
    const [ax, ay] = nodes[e.a]!;
    const [bx, by] = nodes[e.b]!;
    const L = Math.hypot(bx - ax, by - ay);
    const [c, s] = [(bx - ax) / L, (by - ay) / L];
    const axial = e.member.ea / L;
    const bend = e.member.pinned ? 0 : e.member.ei / L ** 3;
    const k = [
      [axial, 0, 0, -axial, 0, 0],
      [0, 12 * bend, 6 * bend * L, 0, -12 * bend, 6 * bend * L],
      [0, 6 * bend * L, 4 * bend * L * L, 0, -6 * bend * L, 2 * bend * L * L],
      [-axial, 0, 0, axial, 0, 0],
      [0, -12 * bend, -6 * bend * L, 0, 12 * bend, -6 * bend * L],
      [0, 6 * bend * L, 2 * bend * L * L, 0, -6 * bend * L, 4 * bend * L * L],
    ];
    const T = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
    for (const o of [0, 3]) {
      T[o]![o] = c; T[o]![o + 1] = s; T[o + 1]![o] = -s; T[o + 1]![o + 1] = c; T[o + 2]![o + 2] = 1;
    }
    const dofs = [e.a * 3, e.a * 3 + 1, e.a * 3 + 2, e.b * 3, e.b * 3 + 1, e.b * 3 + 2];
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++) {
        let v = 0;
        for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) v += T[p]![i]! * k[p]![q]! * T[q]![j]!;
        K[dofs[i]!]![dofs[j]!]! += v;
      }
    }
    return { L, c, s, T, dofs };
  });

  const fixedDofs = new Set(held.flatMap(s => {
    const d = [s.node * 3 + 1];
    if (s.kind !== "roller") d.push(s.node * 3);
    if (s.kind === "fixed") d.push(s.node * 3 + 2);
    return d;
  }));
  // A joint where only pinned members meet has no turning to solve for.
  nodes.forEach((_, n) => {
    if (!elements.some(e => (e.a === n || e.b === n) && !e.member.pinned)) fixedDofs.add(n * 3 + 2);
  });
  const free = Array.from({ length: size }, (_, i) => i).filter(i => !fixedDofs.has(i));
  const f = new Array<number>(size).fill(0);
  for (const [n, down] of Object.entries(force)) f[Number(n) * 3 + 1]! -= down;
  const solved = solve(free.map(i => free.map(j => K[i]![j]!)), free.map(i => f[i]!));
  const u = new Array<number>(size).fill(0);
  solved?.forEach((v, i) => { u[free[i]!] = v; });

  const reactions = held.map(s => [0, 1].map(d => (fixedDofs.has(s.node * 3 + d) && solved
    ? K[s.node * 3 + d]!.reduce((sum, v, j) => sum + v * u[j]!, 0) - f[s.node * 3 + d]! : 0)) as [number, number]);

  const axial: Record<string, number> = {};
  const shape: FrameResult["shape"] = {};
  elements.forEach((e, n) => {
    const { L, c, s, T, dofs } = local[n]!;
    const d = T.map(row => row.reduce((sum, v, j) => sum + v * u[dofs[j]!]!, 0));
    const N = solved ? (e.member.ea / L) * (d[3]! - d[0]!) : 0;
    axial[e.member.id] = Math.abs(N) > Math.abs(axial[e.member.id] ?? 0) ? N : axial[e.member.id] ?? N;
    const points = shape[e.member.id] ??= [];
    for (let i = points.length ? 1 : 0; i <= STATIONS; i++) {
      const x = i / STATIONS;
      const along = d[0]! * (1 - x) + d[3]! * x;
      // A pinned member stays straight; a rigid one follows its end turns.
      const across = e.member.pinned
        ? d[1]! * (1 - x) + d[4]! * x
        : d[1]! * (1 - 3 * x * x + 2 * x ** 3) + d[2]! * L * (x - 2 * x * x + x ** 3) + d[4]! * (3 * x * x - 2 * x ** 3) + d[5]! * L * (x ** 3 - x * x);
      const [ax, ay] = nodes[e.a]!;
      points.push({ at: [ax + c * L * x, ay + s * L * x], move: [c * along - s * across, s * along + c * across] });
    }
  });
  return { axial, reactions, shape, unstable: !solved };
}
