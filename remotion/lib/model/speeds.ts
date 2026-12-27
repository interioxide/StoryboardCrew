/**
 * How fast every part turns. Each connection states a straight-line relation between speeds; they are followed out from
 * the drives and fixed parts, and whatever is left coupled (a planetary set, a differential) is solved together.
 */
export type Term = [id: string, coefficient: number];
export type Relation = {
  /** The coefficient-weighted speeds add up to zero. */
  terms: Term[];
  /** The two parts the connection joins, and its name, for messages. */
  from: string;
  to: string;
  name: string;
  /** A tooth, pulley or clutch relation: it needs every speed in it decided. */
  geared: boolean;
};
export type Speeds = { rpm: Record<string, number>; path: Record<string, string>; errors: string[] };

const TOL = 1e-6;
const round = (v: number) => (Math.abs(v) < TOL ? 0 : Number(v.toPrecision(12)));

export function solveSpeeds(ids: string[], relations: Relation[], known: Record<string, { rpm: number; path: string }>): Speeds {
  const rpm: Record<string, number> = {};
  const path: Record<string, string> = {};
  const using = new Map<string, Relation[]>();
  for (const r of relations) for (const [id] of r.terms) using.set(id, [...(using.get(id) ?? []), r]);
  const queue: string[] = [];
  const set = (id: string, v: number, how: string) => {
    rpm[id] = round(v);
    path[id] = how;
    queue.push(id);
  };
  for (const [id, k] of Object.entries(known)) set(id, k.rpm, k.path);

  while (queue.length) {
    const id = queue.shift()!;
    for (const r of using.get(id) ?? []) {
      const unknown = r.terms.filter(([t]) => rpm[t] === undefined);
      if (unknown.length > 1) continue;
      const rest = r.terms.reduce((sum, [t, c]) => sum + (rpm[t] === undefined ? 0 : c * rpm[t]!), 0);
      const other = id === r.from ? r.to : r.from;
      const how = `${path[id]} → ${r.name} ${id} to ${other}`;
      if (unknown.length === 1) {
        const [target, c] = unknown[0]!;
        if (c) set(target, -rest / c, how);
      } else if (Math.abs(rest) > TOL * Math.max(1, ...r.terms.map(([t]) => Math.abs(rpm[t]!)))) {
        const c = r.terms.find(([t]) => t === other)?.[1] ?? 1;
        return { rpm, path, errors: [`${other} is given two speeds: ${rpm[other]} rpm by ${path[other]}, and ${round(rpm[other]! - rest / c)} rpm by ${how}`] };
      }
    }
  }

  // What is left is coupled: solve those relations together by elimination.
  const open = ids.filter(id => rpm[id] === undefined && using.has(id));
  const column = new Map(open.map((id, i) => [id, i]));
  const rows = relations.filter(r => r.terms.some(([id]) => column.has(id))).map(r => {
    const row = new Array<number>(open.length + 1).fill(0);
    for (const [id, c] of r.terms) {
      if (column.has(id)) row[column.get(id)!]! += c;
      else row[open.length]! -= c * rpm[id]!;
    }
    return { row, r };
  });
  const pivotRow: (number | undefined)[] = [];
  let used = 0;
  for (let col = 0; col < open.length && used < rows.length; col++) {
    let best = used;
    for (let i = used + 1; i < rows.length; i++) if (Math.abs(rows[i]!.row[col]!) > Math.abs(rows[best]!.row[col]!)) best = i;
    if (Math.abs(rows[best]!.row[col]!) < TOL) continue;
    [rows[used], rows[best]] = [rows[best]!, rows[used]!];
    const lead = rows[used]!.row;
    const k = lead[col]!;
    for (let c = 0; c <= open.length; c++) lead[c]! /= k;
    for (let i = 0; i < rows.length; i++) {
      const factor = rows[i]!.row[col]!;
      if (i === used || !factor) continue;
      for (let c = 0; c <= open.length; c++) rows[i]!.row[c]! -= factor * lead[c]!;
    }
    pivotRow[col] = used++;
  }
  const clash = rows.slice(used).find(x => Math.abs(x.row[open.length]!) > TOL);
  if (clash) {
    return { rpm, path, errors: [`the gear train is given two speeds that cannot both be true, at ${clash.r.name} ${clash.r.from} to ${clash.r.to}`] };
  }
  const decided = (col: number) => {
    const i = pivotRow[col];
    return i !== undefined && rows[i]!.row.every((v, c) => c === col || c === open.length || Math.abs(v) < TOL);
  };

  // A part nothing decides stands still, unless it shares a train with something that is moving.
  const train = (start: string) => {
    const seen = new Set([start]);
    for (const id of seen) for (const r of using.get(id) ?? []) if (r.geared) for (const [t] of r.terms) seen.add(t);
    return seen;
  };
  const errors: string[] = [];
  open.forEach((id, col) => {
    if (decided(col)) {
      rpm[id] = round(rows[pivotRow[col]!]!.row[open.length]!);
      path[id] = "the gear train";
    }
  });
  for (const id of open) {
    if (rpm[id] !== undefined) continue;
    const moving = [...train(id)].some(t => known[t]?.rpm);
    if (moving && !errors.length) errors.push(`nothing decides how fast ${id} turns; hold it (\`fixed\`) or drive it`);
    rpm[id] = 0;
    path[id] = "not driven";
  }
  return { rpm, path, errors };
}
