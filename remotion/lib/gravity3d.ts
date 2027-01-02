/**
 * Rest and contact for set pieces: nothing hovers or sinks. Pure, and shared by the renderer and validation.
 * It only moves clear mistakes: anything already touching a support, held, hung, animated, scripted to appear
 * or come apart, or marked `placement: "free"` stays where it was authored.
 */
import type { SetPiecePartSpec, SetPieceSpec } from "../../src/script/scriptJson.js";
import { SLOT_X } from "./actor3d.ts";
import { computeTabletopSetPieceLifts, partLocalMinY } from "./setPieceGround.ts";

export type GravityScene = {
  placement?: "logical" | "free";
  water?: unknown;
  enclosure?: { type?: string };
  /** Other things that can hold a piece up (props, dressing, characters): where they stand and how far they reach. */
  holders?: { x: number; z: number; reach: number }[];
};

export type Rest = {
  /** How far to move the piece up (negative: down). */
  dy: number;
  /** How far it was first raised out of a tabletop or the floor. */
  raised: number;
  /** Height of the surface it rests on, for its contact shadow; null when nothing should be drawn under it. */
  supportY: number | null;
  /** Set when a stacked piece's middle is not over what holds it. */
  unstableOn?: string;
};

type Spot = { x: number; z: number };
type SceneLike = Omit<GravityScene, "holders"> & { props?: Spot[]; dressing?: { pos: [number, number, number] }[] };
type CharacterLike = { x?: number; z?: number; position?: keyof typeof SLOT_X };

/** What gravity needs to know about a scene. How tall props are is not known, so anything over one is left alone. */
export function gravityScene(scene: SceneLike, characters: CharacterLike[] = []): GravityScene {
  return {
    placement: scene.placement,
    water: scene.water,
    enclosure: scene.enclosure,
    holders: [
      ...(scene.props ?? []).map(p => ({ x: p.x, z: p.z, reach: 1 })),
      ...(scene.dressing ?? []).map(d => ({ x: d.pos[0], z: d.pos[2], reach: 0.4 })),
      ...characters.map(c => ({ x: c.x ?? SLOT_X[c.position ?? "center"] ?? 0, z: c.z ?? 2.2, reach: 0.6 })),
    ],
  };
}

/** Smaller gaps and sinks than this are left alone. */
export const GAP = 0.04;
const TOUCH = 0.03;

/** Names of things that hang, fly or are meant to be off the ground. */
const AIRBORNE = /lamp|lantern|chandelier|pendant|sign|banner|flag|seal|clock|painting|poster|frame|window|curtain|shelf|mirror|wreath|garland|bunting|star|cloud|bird|moon|sun|smoke|spark|glow|halo|beam|ray|ribbon|rope|chain|hang|fly|float|orb|portal|balloon|kite|roof|awning|canopy|ceiling|arch|bridge|screen|monitor|display|billboard|marquee|title|card|board|map/i;
/** Shapes that are mounted or floating displays by nature. */
const AIRBORNE_SHAPES = new Set(["screen", "painting", "talisman"]);
/** Names of things that are meant to reach below the ground. */
const SUNKEN = /pit|hole|grave|trench|moat|well|crater|pond|river|root|foundation|buried|sink/i;
/** Places where things do not fall. */
const WEIGHTLESS = new Set(["fluid", "vessel", "space", "underwater", "car-interior", "aircraft-interior", "cockpit", "train-interior", "bus-interior"]);
/** Indoors, anything this high that touches nothing is taken to hang on a wall or ceiling. */
const HUNG_ABOVE = 1.1;

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; part: SetPiecePartSpec };

/** World boxes of a piece's parts, repeats and mirrors included. */
function boxes(piece: SetPieceSpec): Box[] {
  const sc = Math.max(0.001, piece.scale ?? 1);
  const turn = piece.rotY ?? 0;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [bx, by, bz] = piece.pos;
  const out: Box[] = [];
  for (const part of piece.parts) {
    const [w, h, d] = part.size;
    const low = partLocalMinY({ ...part, repeat: undefined });
    const high = low >= part.pos[1] - 1e-6 ? part.pos[1] + h : 2 * part.pos[1] - low;
    const yaw = turn + (part.rotY ?? 0);
    const [hx, hz] = [(Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) / 2, (Math.abs(Math.sin(yaw)) * w + Math.abs(Math.cos(yaw)) * d) / 2];
    const [sx, sy, sz] = part.repeat?.step ?? [0, 0, 0];
    for (const side of part.mirrorX ? [1, -1] : [1]) {
      for (let i = 0; i < (part.repeat?.count ?? 1); i++) {
        const lx = side * (part.pos[0] + i * sx) * sc;
        const lz = (part.pos[2] + i * sz) * sc;
        const x = bx + lx * c + lz * s;
        const z = bz - lx * s + lz * c;
        out.push({
          x0: x - hx * sc, x1: x + hx * sc,
          y0: by + (low + i * sy) * sc, y1: by + (high + i * sy) * sc,
          z0: z - hz * sc, z1: z + hz * sc,
          part,
        });
      }
    }
  }
  return out;
}

const overlapXZ = (a: Box, b: Box, pad = 0) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.z0 < b.z1 + pad && a.z1 > b.z0 - pad;
const touching = (a: Box[], b: Box[]) => a.some(p => b.some(q => overlapXZ(p, q, TOUCH) && p.y0 <= q.y1 + TOUCH && p.y1 >= q.y0 - TOUCH));

/** Top of a part at (x): a gable roof slopes from its ridge to its eaves, everything else is flat. */
export function surfaceY(box: Box, x: number): number {
  if (box.part.shape !== "gable-roof") return box.y1;
  const half = (box.x1 - box.x0) / 2;
  const k = Math.min(1, Math.abs(x - (box.x0 + half)) / Math.max(0.001, half));
  return box.y1 - (box.y1 - box.y0) * k;
}

const scripted = (p: SetPieceSpec) =>
  Boolean(p.attachTo || (p.anim && p.anim.kind !== "none") || p.explode || p.revealAtPct !== undefined || p.hideAtPct !== undefined || p.rotX || p.rotZ) ||
  p.parts.some(pt => pt.animate || pt.oscillate);

/** Where each set piece of a scene comes to rest, in the order given. */
export function restSetPieces(pieces: readonly SetPieceSpec[], scene: GravityScene = {}): Rest[] {
  const still = scene.placement === "free" || Boolean(scene.water) || WEIGHTLESS.has(scene.enclosure?.type ?? "");
  const indoors = scene.enclosure?.type === "room" || scene.enclosure?.type === "prison";
  const free = pieces.map(p => still || p.placement === "free" || scripted(p));
  // Pieces sunk into a tabletop are raised first, then everything else settles around them.
  const lifts = computeTabletopSetPieceLifts(pieces);
  const moved = pieces.map((p, i) => (free[i] || !lifts[i] ? p : { ...p, pos: [p.pos[0], p.pos[1] + lifts[i]!, p.pos[2]] as [number, number, number] }));
  const shapes = moved.map(boxes);
  const dy = pieces.map((p, i) => (free[i] ? 0 : lifts[i] ?? 0));
  const bottom = (i: number) => Math.min(...shapes[i]!.map(b => b.y0));
  const top = (i: number) => Math.max(...shapes[i]!.map(b => b.y1));
  const shift = (i: number, by: number) => {
    dy[i] = dy[i]! + by;
    shapes[i] = shapes[i]!.map(b => ({ ...b, y0: b.y0 + by, y1: b.y1 + by }));
  };

  const raised = [...dy];
  // Raise what sinks through the floor.
  pieces.forEach((p, i) => {
    if (!free[i] && !SUNKEN.test(p.name) && bottom(i) < -GAP && top(i) > 0.08) {
      raised[i] = raised[i]! - bottom(i);
      shift(i, -bottom(i));
    }
  });

  const held = (i: number) =>
    (scene.holders ?? []).some(h => shapes[i]!.some(b => h.x > b.x0 - h.reach && h.x < b.x1 + h.reach && h.z > b.z0 - h.reach && h.z < b.z1 + h.reach));
  const supported = new Set<number>();
  pieces.forEach((p, i) => {
    if (free[i] || bottom(i) <= GAP || AIRBORNE.test(p.name) || p.parts.every(pt => AIRBORNE_SHAPES.has(pt.shape)) || (indoors && bottom(i) > HUNG_ABOVE) || held(i)) supported.add(i);
  });

  /** Spread support to everything touching something supported. */
  const spread = () => {
    for (let grew = true; grew; ) {
      grew = false;
      shapes.forEach((shape, i) => {
        if (!supported.has(i) && [...supported].some(j => touching(shape, shapes[j]!))) {
          supported.add(i);
          grew = true;
        }
      });
    }
  };

  for (spread(); supported.size < pieces.length; spread()) {
    // Take the lowest floating piece with everything touching it, and let the lot fall together.
    const floating = pieces.map((_, i) => i).filter(i => !supported.has(i)).sort((a, b) => bottom(a) - bottom(b));
    const cluster = [floating[0]!];
    for (let k = 0; k < cluster.length; k++) {
      for (const i of floating) if (!cluster.includes(i) && touching(shapes[cluster[k]!]!, shapes[i]!)) cluster.push(i);
    }
    let fall = Infinity;
    for (const i of cluster) {
      for (const b of shapes[i]!) {
        let under = 0;
        for (const j of supported) {
          for (const q of shapes[j]!) {
            if (!overlapXZ(b, q)) continue;
            const y = surfaceY(q, (Math.max(b.x0, q.x0) + Math.min(b.x1, q.x1)) / 2);
            if (y <= b.y0 + TOUCH) under = Math.max(under, y);
          }
        }
        fall = Math.min(fall, b.y0 - under);
      }
    }
    for (const i of cluster) {
      shift(i, -fall);
      supported.add(i);
    }
  }

  return pieces.map((p, i) => {
    const lowest = bottom(i);
    const foot = shapes[i]!.filter(b => b.y0 <= lowest + TOUCH);
    const [cx, cz] = [(Math.min(...foot.map(b => b.x0)) + Math.max(...foot.map(b => b.x1))) / 2, (Math.min(...foot.map(b => b.z0)) + Math.max(...foot.map(b => b.z1))) / 2];
    // What it stands on: the floor, or the highest piece surface level with its base.
    let supportY: number | null = lowest <= GAP ? 0 : null;
    let on: number | undefined;
    let centred = false;
    pieces.forEach((_, j) => {
      if (j === i || lowest <= GAP) return;
      for (const q of shapes[j]!) {
        if (!foot.some(b => overlapXZ(b, q))) continue;
        const y = surfaceY(q, cx);
        if (Math.abs(lowest - y) > GAP) continue;
        supportY = Math.max(supportY ?? y, y);
        on = j;
        if (cx >= q.x0 && cx <= q.x1 && cz >= q.z0 && cz <= q.z1) centred = true;
      }
    });
    const rest: Rest = { dy: Math.abs(dy[i]!) > 1e-4 ? dy[i]! : 0, raised: raised[i]!, supportY: supportY === null && p.pos[1] + dy[i]! <= 1.6 && !free[i] ? 0 : supportY };
    if (on !== undefined && !centred && !free[i]) rest.unstableOn = pieces[on]!.name;
    return rest;
  });
}

/** The pieces where they come to rest. */
export function applyRest(pieces: readonly SetPieceSpec[], rests: Rest[]): SetPieceSpec[] {
  return pieces.map((p, i) => (rests[i]?.dy ? { ...p, pos: [p.pos[0], p.pos[1] + rests[i]!.dy, p.pos[2]] as [number, number, number] } : p));
}
