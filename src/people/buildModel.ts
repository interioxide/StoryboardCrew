/**
 * Packs the free MakeHuman body (CC0 data only) into one small file for 3D people. The source files are plain text: a mesh,
 * shape files that move its points, and a skeleton with weights. Nothing here comes from MakeHuman's program code.
 */
import { createHash } from "node:crypto";
import { BONES } from "../../remotion/lib/people/bones.js";
import type { PeopleMeta } from "../../remotion/lib/people/model.js";

export type SourceList = { source: string; commit: string; files: Record<string, string> };
export type ReadSource = (path: string) => Buffer;

export const MESH = "3dobjs/base.obj", RIG = "rigs/default.mhskel", WEIGHTS = "rigs/default_weights.mhw";
const GENDERS = ["female", "male"], AGES = ["child", "young", "old"], ORIGINS = ["african", "asian", "caucasian"];
const BUILDS = ["averagemuscle-minweight", "averagemuscle-averageweight", "averagemuscle-maxweight", "maxmuscle-averageweight", "minmuscle-averageweight"];
const pair = (name: string, ends = ["decr", "incr"]) => ends.map(e => `${name}-${e}`);
const both = (dir: string, names: string[]) => names.flatMap(n => ["l", "r"].map(s => `${dir}/${s}-${n}`));

/** Every shape 3D people use, by its path under targets/. */
export const SHAPES: string[] = [
  ...ORIGINS.flatMap(o => GENDERS.flatMap(g => AGES.map(a => `macrodetails/${o}-${g}-${a}`))),
  ...GENDERS.flatMap(g => AGES.flatMap(a => BUILDS.map(b => `macrodetails/universal-${g}-${a}-${b}`))),
  ...["oval", "round", "square", "rectangular", "triangular", "invertedtriangular", "diamond"].map(s => `head/head-${s}`),
  ...pair("head/head-age"), ...pair("head/head-fat"), ...pair("head/head-scale-horiz"), ...pair("head/head-scale-vert"),
  ...pair("nose/nose-scale-horiz"), ...pair("nose/nose-scale-vert"), ...pair("nose/nose-scale-depth"), ...pair("nose/nose-hump"), ...pair("nose/nose-width1"), ...pair("nose/nose-width2"), ...pair("nose/nose-width3"),
  ...pair("nose/nose-volume"), ...pair("nose/nose-nostrils-width"), ...pair("nose/nose-greek"), ...pair("nose/nose-point", ["down", "up"]), ...pair("nose/nose-curve", ["concave", "convex"]), ...pair("nose/nose-flaring"),
  ...pair("mouth/mouth-scale-horiz"), ...pair("mouth/mouth-scale-vert"), ...pair("mouth/mouth-lowerlip-volume"), ...pair("mouth/mouth-upperlip-volume"), ...pair("mouth/mouth-cupidsbow"), ...pair("mouth/mouth-angles", ["down", "up"]),
  ...pair("chin/chin-width"), ...pair("chin/chin-height"), ...pair("chin/chin-prominent"), ...pair("chin/chin-jaw-drop"), ...pair("chin/chin-bones"), ...pair("chin/chin-cleft"),
  ...pair("neck/neck-scale-horiz"), ...pair("neck/neck-double"), ...pair("forehead/forehead-scale-vert"), ...pair("forehead/forehead-temple"),
  ...pair("eyebrows/eyebrows-trans", ["down", "up"]), ...pair("eyebrows/eyebrows-angle", ["down", "up"]),
  ...both("cheek", [...pair("cheek-bones"), ...pair("cheek-volume"), ...pair("cheek-inner")]),
  ...both("eyes", [...pair("eye-scale"), ...pair("eye-height2"), ...pair("eye-corner1", ["down", "up"]), ...pair("eye-corner2", ["down", "up"]), ...pair("eye-epicanthus", ["in", "out"]), ...pair("eye-eyefold", ["down", "up"]), ...pair("eye-bag"), ...pair("eye-trans", ["in", "out"])]),
  ...both("ears", pair("ear-scale")),
];
/** Facial movements; each has a version for each of the three starting faces. */
export const MOVES = [
  ...["left", "right"].flatMap(s => [`eye-${s}-closure`, `eye-${s}-opened-up`, `eye-${s}-slit`, `eyebrows-${s}-down`, `eyebrows-${s}-extern-up`, `eyebrows-${s}-inner-up`, `eyebrows-${s}-up`, `nose-${s}-dilatation`, `nose-${s}-elevation`]),
  ...["compression", "corner-puller", "depression-retraction", "depression", "elevation", "eversion", "open", "parling", "part-later", "protusion", "pursing", "retraction", "upward-retraction"].map(m => `mouth-${m}`),
  "nose-compression", "nose-depression", "neck-platysma",
];

export const sourceFiles = (): string[] => [
  MESH, RIG, WEIGHTS, ...SHAPES.map(s => `targets/${s}.target`), ...ORIGINS.flatMap(o => MOVES.map(m => `targets/expression/units/${o}/${m}.target`)),
];

/** Parts of the mesh that are kept. The genital and clothes helpers are not. */
const PARTS: Record<string, string[]> = {
  body: ["body"], teeth: ["helper-upper-teeth", "helper-lower-teeth"], tongue: ["helper-tongue"],
  lashes: ["helper-l-eyelashes-1", "helper-l-eyelashes-2", "helper-r-eyelashes-1", "helper-r-eyelashes-2"],
};

/** One bone for all the toes of a foot. */
const TOES = /^toe[1-5]-\d\.([LR])$/;

type P3 = [number, number, number];
/** MakeHuman: decimetres, facing +z, its left at +x. Ours: metres, facing +x, the right hand at +z. */
const ours = (x: number, y: number, z: number): P3 => [z / 10, y / 10, -x / 10];

export function checkSource(list: SourceList, read: ReadSource): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  for (const path of sourceFiles()) {
    const sum = list.files[path];
    if (!sum) throw new Error(`${path} is not in the list of allowed files (config/people-model.json)`);
    let data: Buffer;
    try { data = read(path); } catch { throw new Error(`${path} is missing`); }
    if (createHash("sha256").update(data).digest("hex") !== sum) throw new Error(`${path} has changed: its checksum does not match config/people-model.json`);
    assertCc0(path, data);
    out.set(path, data);
  }
  return out;
}

/** Each source file states its own licence near the top. */
export function assertCc0(path: string, data: Buffer): void {
  const head = data.subarray(0, 1500).toString("utf8"), text = path.endsWith(".mhskel") ? data.toString("utf8") : head;
  if (/CC[- ]?BY/i.test(head) || !/\bCC0\b/.test(text)) throw new Error(`${path} is not marked CC0, so it cannot be used`);
}

function readMesh(text: string) {
  const v: P3[] = [], groups = new Map<string, number[][]>();
  let faces: number[][] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("v ")) { const [, x, y, z] = line.trim().split(/\s+/).map(Number); v.push(ours(x!, y!, z!)); }
    else if (line.startsWith("g ")) { const g = line.slice(2).trim(); if (!groups.has(g)) groups.set(g, []); faces = groups.get(g)!; }
    else if (line.startsWith("f ")) faces.push(line.trim().split(/\s+/).slice(1).map(c => Number(c.split("/")[0]) - 1));
  }
  return { v, groups };
}

const readShape = (text: string): Map<number, P3> => {
  const out = new Map<number, P3>();
  for (const line of text.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const [i, x, y, z] = line.trim().split(/\s+/).map(Number);
    if (i !== undefined && z !== undefined && Number.isFinite(z)) out.set(i, ours(x!, y!, z));
  }
  return out;
};

/** File: "PPL1", length of the JSON, the JSON, then the blocks, each on a 4-byte boundary. */
export function pack(files: Map<string, Buffer>, list: Pick<SourceList, "source" | "commit">): Buffer {
  const text = (p: string) => files.get(p)!.toString("utf8");
  const { v, groups } = readMesh(text(MESH));
  const rig = JSON.parse(text(RIG)) as { bones: Record<string, { parent: string | null; head: string; tail: string }>; joints: Record<string, number[]> };
  const weights = (JSON.parse(text(WEIGHTS)) as { weights: Record<string, [number, number][]> }).weights;

  // Points: each part in turn, then one made-up point for each joint and eye.
  const index = new Map<number, number>(), kept: number[] = [], tris: number[] = [];
  const parts: PeopleMeta["parts"] = {};
  for (const [part, names] of Object.entries(PARTS)) {
    const from = kept.length, t0 = tris.length / 3;
    for (const g of names) for (const f of groups.get(g) ?? []) {
      const at = f.map(i => { if (!index.has(i)) { index.set(i, kept.length); kept.push(i); } return index.get(i)!; });
      // MakeHuman repeats a corner for a triangle.
      const q = at.filter((p, k) => at.indexOf(p) === k);
      for (let k = 2; k < q.length; k++) tris.push(q[0]!, q[k - 1]!, q[k]!);
    }
    parts[part] = { from, to: kept.length, tris: [t0, tris.length / 3] };
  }
  const made: number[][] = [];
  const point = (of: number[]) => kept.length + made.push(of) - 1;
  const bones = BONES.map(name => {
    let parent = rig.bones[name]!.parent;
    while (parent && !BONES.includes(parent)) parent = rig.bones[parent]!.parent;
    return { name, parent: parent ? BONES.indexOf(parent) : -1, head: point(rig.joints[rig.bones[name]!.head]!), tail: point(rig.joints[rig.bones[name]!.tail]!) };
  });
  const eyes = ["helper-r-eye", "helper-l-eye"].map(g => {
    const all = [...new Set(groups.get(g)!.flat())], front = all.reduce((a, b) => (v[b]![0] > v[a]![0] ? b : a));
    return { middle: point(all), front: point([front]) };
  });
  const points = kept.length + made.length;
  const average = (of: number[], at: (i: number) => P3 | undefined): P3 => {
    const sum: P3 = [0, 0, 0];
    for (const i of of) { const p = at(i); if (p) for (let k = 0; k < 3; k++) sum[k]! += p[k]!; }
    return sum.map(s => s / of.length) as P3;
  };
  const rest = new Float32Array(points * 3);
  kept.forEach((i, n) => rest.set(v[i]!, n * 3));
  made.forEach((of, n) => rest.set(average(of, i => v[i]), (kept.length + n) * 3));

  // Weights: at most four bones a point, adding up to one.
  const share = Array.from({ length: kept.length }, () => new Map<number, number>());
  for (const [name, list_] of Object.entries(weights)) {
    let to: string | null = TOES.exec(name) ? `toe1-1.${TOES.exec(name)![1]}` : name;
    while (to && !BONES.includes(to)) to = rig.bones[to]?.parent ?? null;
    const bone = BONES.indexOf(to ?? "root");
    for (const [i, w] of list_) { const n = index.get(i); if (n !== undefined) share[n]!.set(bone, (share[n]!.get(bone) ?? 0) + w); }
  }
  const boneIndex = new Uint8Array(kept.length * 4), boneWeight = new Float32Array(kept.length * 4);
  const head = BONES.indexOf("head");
  share.forEach((s, n) => {
    const top = [...s].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4), all = top.reduce((t, [, w]) => t + w, 0);
    if (!all) { boneIndex[n * 4] = head; boneWeight[n * 4] = 1; return; }
    top.forEach(([b, w], k) => { boneIndex[n * 4 + k] = b; boneWeight[n * 4 + k] = w / all; });
  });

  // Shapes: only the points they move, in whole steps.
  const movedPoint: number[] = [], movedBy: number[] = [], shapes: PeopleMeta["shapes"] = {};
  const add = (name: string, path: string) => {
    const moved = readShape(text(path)), rows: [number, P3][] = [];
    kept.forEach((i, n) => { const d = moved.get(i); if (d) rows.push([n, d]); });
    made.forEach((of, n) => { const d = average(of, i => moved.get(i)); if (d.some(Boolean)) rows.push([kept.length + n, d]); });
    const most = rows.reduce((m, [, d]) => Math.max(m, ...d.map(Math.abs)), 0), step = most / 32767 || 1;
    const seen = rows.map(([n, d]) => [n, d.map(x => Math.round(x / step))] as const).filter(([, d]) => d.some(x => Math.abs(x * step) > 2e-6));
    shapes[name] = { from: movedPoint.length, count: seen.length, step };
    for (const [n, d] of seen) { movedPoint.push(n); movedBy.push(...d); }
  };
  for (const s of SHAPES) add(s, `targets/${s}.target`);
  for (const o of ORIGINS) for (const m of MOVES) add(`moves/${o}/${m}`, `targets/expression/units/${o}/${m}.target`);

  // The lips are what the lip shapes move most.
  const lips = new Uint8Array(kept.length);
  for (const n of ["mouth/mouth-lowerlip-volume-incr", "mouth/mouth-upperlip-volume-incr"]) {
    const s = shapes[n]!, size = (k: number) => Math.hypot(movedBy[k * 3]!, movedBy[k * 3 + 1]!, movedBy[k * 3 + 2]!);
    let most = 0;
    for (let k = s.from; k < s.from + s.count; k++) most = Math.max(most, size(k));
    for (let k = s.from; k < s.from + s.count; k++) { const p = movedPoint[k]!; if (p < lips.length) lips[p] = Math.max(lips[p]!, Math.round((255 * size(k)) / most)); }
  }

  const blocks = { rest, tris: new Uint16Array(tris), boneIndex, boneWeight, lips, movedPoint: new Uint16Array(movedPoint), movedBy: new Int16Array(movedBy) };
  let offset = 0;
  const where = {} as PeopleMeta["blocks"];
  for (const [k, b] of Object.entries(blocks)) { where[k as keyof typeof where] = [offset, b.length]; offset += Math.ceil(b.byteLength / 4) * 4; }
  const meta: PeopleMeta = { version: 1, source: list.source, commit: list.commit, points, parts, bones, eyes, shapes, blocks: where };
  let json = JSON.stringify(meta);
  json += " ".repeat((4 - (Buffer.byteLength(json) % 4)) % 4);
  const out = Buffer.alloc(8 + Buffer.byteLength(json) + offset);
  out.write("PPL1", 0, "latin1");
  out.writeUInt32LE(Buffer.byteLength(json), 4);
  out.write(json, 8);
  const at = 8 + Buffer.byteLength(json);
  for (const [k, b] of Object.entries(blocks)) Buffer.from(b.buffer, b.byteOffset, b.byteLength).copy(out, at + where[k as keyof typeof where][0]);
  return out;
}
