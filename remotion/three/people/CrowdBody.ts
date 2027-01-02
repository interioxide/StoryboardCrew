/**
 * A person of a crowd, made ready: a real 3D person with fewer points, and what it takes to pose them. All of it is plain data, so it
 * is made once before a render and read by every tab.
 */
import * as THREE from "three";
import type { Kind } from "../../lib/people/crowd.ts";
import { bag, type Hanging } from "../../lib/people/drape.ts";
import { blendFaces, EXPRESSIONS } from "../../lib/people/face.ts";
import type { PeopleModel } from "../../lib/people/model.ts";
import { nameOf } from "../../lib/people/pack.ts";
import { bone, poseRig, type Pose, type Rig } from "../../lib/people/rig.ts";
import type { People3d } from "../../lib/people/settings.ts";
import { averaged, simplify } from "../../lib/people/simple.ts";
import { STAND, type Stance } from "../../lib/people/stance.ts";
import type { Fabric } from "../../lib/people/wardrobe/pieces.ts";
import type { SceneEra } from "../../../src/script/scriptJson.js";
import { lookOf } from "./lookOf.ts";
import { hangOf, PersonFigure, type Cloth } from "./PersonFigure.ts";

/** Whose colour a point has: its own, or one that belongs to each member. */
export const SLOT = { own: 0, skin: 1, hair: 2, upper: 3, lower: 4, outer: 5 } as const;
/** How a surface is drawn. */
export const SORT = { skin: 0, cloth: 1, hair: 2, plates: 3, hard: 4, glow: 5 } as const;
/** Part of one person: points with what they follow. */
export type Part = {
  points: Float32Array; normals: Float32Array; tris: Uint32Array;
  /** Where the face of someone who cheers moves them, if they do. */
  cheer?: { points: Float32Array; normals: Float32Array } | undefined;
  bones: Uint16Array; weights: Float32Array;
  slot: Uint8Array; tint: Float32Array; surface: Uint8Array;
  /** Cloth that is laid anew for every frame, and how its points come from the real one's. */
  live?: { cloth: number; into: Int32Array; count: number } | undefined;
};
export type CrowdBody = { rig: Rig; sole: number; skin: string; hair: string; grey: number; cloths: Cloth[]; parts: Part[] };

/** What a body depends on: the file it is kept in is named after it. Two blocks whose people hold other things share their bodies. */
export const bodyName = (k: Kind, settings: People3d, age: SceneEra | undefined, fine: number): string => nameOf(JSON.stringify([k.key, k.spec, k.face, k.cheer, k.quiver, settings.heritage, settings.expression_strength, age, fine]));

/** Sets a body's bones and hanging cloth for a moment, as the real person's. */
export function poseBody(b: CrowdBody, stance: Stance, sway: readonly [number, number]): { pose: Pose; cloths: Hanging[] } {
  const pose = poseRig(b.rig, stance); return { pose, cloths: b.cloths.map(c => ("sleeve" in c ? bag(pose, c.sleeve, sway) : hangOf(b.rig, b.sole, c, pose, sway))) };
}

export const hex = (c: string) => new THREE.Color(c);
/** A paint colour is told by its one part that is not zero: the garment it belongs to, and how much lighter or darker. */
export function painted(c: THREE.Color): { slot: number; tint: THREE.Color } {
  const on = [c.r > 1e-4, c.g > 1e-4, c.b > 1e-4]; if (on.filter(Boolean).length !== 1) return { slot: SLOT.own, tint: c };
  const k = Math.max(c.r, c.g, c.b); return { slot: on[0] ? SLOT.upper : on[1] ? SLOT.lower : SLOT.outer, tint: new THREE.Color(k, k, k) };
}
const ROUGH: Record<Fabric["kind"], readonly [number, number, number]> = {
  cotton: [0.92, 0, SORT.cloth], pina: [0.65, 0, SORT.cloth], silk: [0.68, 0, SORT.cloth], leather: [0.5, 0, SORT.hard], cane: [0.62, 0, SORT.hard], metal: [0.3, 1, SORT.hard], horn: [0.3, 0, SORT.hard], wool: [0.95, 0, SORT.cloth], denim: [0.9, 0, SORT.cloth], felt: [0.97, 0, SORT.cloth], fur: [1, 0, SORT.hair], straw: [0.74, 0, SORT.hard], plastic: [0.36, 0, SORT.hard], wood: [0.6, 0, SORT.hard], plant: [0.62, 0, SORT.hard],
};

/** The real people that bodies are made from, so that several bodies of one person need it only once. */
export class Models {
  private all = new Map<string, { look: ReturnType<typeof lookOf>; person: PersonFigure }>();
  constructor(private model: PeopleModel) {}
  of(k: Kind, settings: People3d, age: SceneEra | undefined, coarse: boolean) {
    const who = JSON.stringify([k.key, k.spec, age, coarse]); let p = this.all.get(who); if (!p) { const look = lookOf(k.spec, k.key, settings.heritage, { age }); this.all.set(who, (p = { look, person: new PersonFigure(this.model, look, coarse) })); } return p;
  }
  dispose() { for (const p of this.all.values()) p.person.dispose(); this.all.clear(); }
}

export function makeBody(models: Models, k: Kind, settings: People3d, age: SceneEra | undefined, fine: number): CrowdBody {
  const { look, person } = models.of(k, settings, age, fine >= 0.85), { rig } = person, root = person.root, cloths = person.cloths, rest = { stance: STAND, blink: 0, gaze: [0, 0] as const, sway: [0, 0] as const };
  const parts: Part[] = [], bones = rig.head.length, strong = settings.expression_strength, faceOf = (e: Kind["face"]) => { const f: Record<string, number> = { ...EXPRESSIONS[e] }; for (const n of Object.keys(f)) f[n]! *= strong; return f; };

  type Shot = { points: Float32Array; normals: Float32Array; seen: boolean };
  const shoot = (e: Kind["face"]) => { person.set({ ...rest, face: blendFaces(faceOf(e), faceOf(e), 1) }); const out = new Map<THREE.Object3D, Shot>(); for (const o of root.children) if (o instanceof THREE.Mesh) { const g = o.geometry as THREE.BufferGeometry; out.set(o, { points: Float32Array.from(g.getAttribute("position").array), normals: Float32Array.from(g.getAttribute("normal").array), seen: o.visible }); } return out; };
  const calm = shoot(k.face), glad = k.cheer === k.face ? undefined : shoot(k.cheer), { middle, eye } = person.skull, neck = middle.y - 0.13, skinAt = new THREE.Color(look.skin), lips = new THREE.Color(look.lips), lipTint = [lips.r / skinAt.r, lips.g / skinAt.g, lips.b / skinAt.b];
  const wrist = [0, 1].map(s => rig.head[bone(s ? "wrist.L" : "wrist.R")]!);
  for (const o of root.children) {
    if (!(o instanceof THREE.Mesh) || /^(lashes|lenses|tongue|eye)$/.test(o.name)) continue;
    const g = o.geometry as THREE.BufferGeometry, a = calm.get(o)!, b = glad?.get(o); if (!a.seen && !b?.seen) continue;
    const body = o instanceof THREE.SkinnedMesh, inside = o.name === "teeth" || o.name === "throat", hair = /^(hair|scalp|brows)$/.test(o.name), fabric = (o.material as THREE.Material).userData.fabric as Fabric | undefined, hem = g.getAttribute("hem"), lip = g.getAttribute("lip"), p = a.points;
    const cell = (i: number): number => {
      const x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!; if (!body) return 0.022 * fine; if (o.name === "brows") return 0.0045 * fine; if (inside) return 0.007 * fine;
      if (o.name === "hair") return 0.0135 * fine; if (o.name === "scalp") return 0.016 * fine;
      if (o.name === "skin") { if (y > neck) return (x > middle.x + 0.03 && y > middle.y - 0.11 && y < eye.y + 0.035 ? 0.0052 : 0.0125) * fine; if (wrist.some(w => Math.abs(z - w.z) < 0.14 && Math.abs(y - w.y) < 0.24 && Math.abs(z) > 0.3 * Math.abs(w.z) + 0.1)) return 0.0085 * fine; return 0.018 * fine; }
      return (/collar|lapel|placket|tie|belt|buckle|lace|button|badge|cuffs|strap|rosary|brow|spike|crest|clasp|frame|glasses/.test(o.name) ? 0.009 : y > neck ? 0.0105 : 0.0155) * fine;
    };
    const s = simplify(p, a.normals, g.index!.array, cell, o.name !== "hair"); if (!s.tris.length) continue;
    const slot = new Uint8Array(s.count), tint = new Float32Array(s.count * 3), surface = new Uint8Array(s.count * 4), index = g.getAttribute("skinIndex"), weight = g.getAttribute("skinWeight"), tone = g.getAttribute("tone");
    const main = fabric && painted(hex(fabric.colour)), other = fabric && painted(hex(fabric.second ?? fabric.colour)), calmAt = g.getAttribute("calm"), [rough, metal, sort] = fabric ? ROUGH[fabric.kind] : hair ? [0.62, 0, SORT.hair] : [0.55, 0, SORT.skin], lipOf = lip && averaged(s, lip.array, 1);
    for (let i = 0; i < s.count; i++) {
      const from = s.from[i]!; let c = [0.92, 0.92, 0.92], at: number = SLOT.own, way = sort;
      if (fabric) {
        const h = hem ? hem.getX(from) : 9, y = h < 8 ? h : calmAt.getY(from), part = fabric.border && h < fabric.border ? 0.85 : fabric.bands ? ((y / fabric.bands[0]) % 1 < fabric.bands[1] ? 1 : 0) : fabric.stripe ? 0.16 : fabric.checks ? 0.3 : 0;
        // Two colours of one garment mix; of two, the larger part wins.
        const m = main!, n = other!, k2 = m.slot === n.slot ? part : part > 0.5 ? 1 : 0, use = k2 === 1 ? n : m; at = use.slot; c = [0, 1, 2].map(j => { const q = ["r", "g", "b"][j] as "r"; return (m.slot === n.slot ? m.tint[q] + (n.tint[q] - m.tint[q]) * k2 : use.tint[q]) * 0.9; }); if (fabric.plates) way = SORT.plates; if (fabric.glow) way = SORT.glow;
      } else if (o.name === "skin") { at = SLOT.skin; const l = Math.min(1, lipOf![i]! * 1.3); c = [0, 1, 2].map(j => 0.97 + (lipTint[j]! - 0.97) * l); }
      else if (hair) { at = SLOT.hair; const v = o.name === "brows" ? 1 : 0.78 + 0.34 * ((((tone?.getX(from) ?? 0) * 7.7) % 1 + 1) % 1); c = [v, v, v]; }
      else { const q = (o.material as THREE.MeshStandardMaterial).color; c = o.name === "teeth" ? [q.r * 0.7, q.g * 0.7, q.b * 0.68] : [q.r, q.g, q.b]; }
      slot[i] = at; tint.set(c, i * 3); surface.set([rough * 255, metal * 255, way * 40, 0], i * 4);
    }
    const four = (x: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, out: Uint16Array | Float32Array) => { for (let i = 0; i < s.count; i++) for (let j = 0; j < 4; j++) out[i * 4 + j] = x.getComponent(s.from[i]!, j); };
    const ix = new Uint16Array(s.count * 4), we = new Float32Array(s.count * 4); if (body) { four(index, ix); four(weight, we); } else for (let i = 0; i < s.count; i++) { ix[i * 4] = bones; we[i * 4] = 1; }
    const shape = (q: Shot) => { const points = averaged(s, q.points, 3), normals = unit(averaged(s, q.normals, 3)); if (inside && !q.seen) for (let i = 0; i < s.count; i++) points.set([middle.x, middle.y, 0], i * 3); return { points, normals }; }, base = shape(a), far = b && (body ? shape(b) : undefined), moved = far && far.points.some((v, i) => Math.abs(v - base.points[i]!) > 2e-4);
    parts.push({ ...base, tris: s.tris, bones: ix, weights: we, slot, tint, surface, ...(moved ? { cheer: far } : {}), ...(body ? {} : { live: { cloth: cloths.findIndex(c => c.geometry === g), into: s.into, count: s.count } }) });
  }
  // Eyes: the white, the ring and the dark of each, as far as they show between the lids.
  for (const e of rig.eyes) {
    const g = new THREE.SphereGeometry(e.radius * 1.005, fine < 0.8 ? 26 : 18, fine < 0.8 ? 18 : 12, 0, Math.PI * 2, 0, 1.15); g.rotateZ(-Math.PI / 2); g.translate(...e.middle.toArray());
    const p = g.getAttribute("position"), n = p.count, iris = new THREE.Color(look.iris), slot = new Uint8Array(n), tint = new Float32Array(n * 3), surface = new Uint8Array(n * 4), ix = new Uint16Array(n * 4).fill(0), we = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const a = Math.acos(Math.min(1, (p.getX(i) - e.middle.x) / (e.radius * 1.005))); tint.set(a < 0.2 ? [0.012, 0.01, 0.01] : a < 0.5 ? [iris.r, iris.g, iris.b] : [0.66, 0.62, 0.58], i * 3); surface.set([70, 0, SORT.hard * 40, 0], i * 4); ix[i * 4] = bone("head"); we[i * 4] = 1; }
    parts.push({ points: Float32Array.from(p.array), normals: Float32Array.from(g.getAttribute("normal").array), tris: Uint32Array.from(g.index!.array), bones: ix, weights: we, slot, tint, surface }); g.dispose();
  }
  if (k.quiver) parts.push(quiver(rig));
  return { rig, sole: person.sole, skin: look.skin, hair: look.hair.colour, grey: look.hair.grey, cloths: cloths.map(({ geometry: _, ...c }) => c), parts };
}
export const unit = (n: Float32Array) => { for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1; n[i]! /= l; n[i + 1]! /= l; n[i + 2]! /= l; } return n; };
/** Arrows on the back. */
function quiver(rig: Rig): Part {
  const b = bone("spine02"), at = rig.head[b]!, all: [THREE.BufferGeometry, string][] = [[new THREE.CylinderGeometry(0.05, 0.04, 0.5, 12), "#5A3A24"]], rim = [[0.012, 0.01], [-0.016, 0.014], [0.006, -0.018], [-0.014, -0.012], [0.022, -0.006]];
  for (const [x, z] of rim) { const s = new THREE.CylinderGeometry(0.004, 0.004, 0.16, 5); s.translate(x!, 0.31, z!); const f = new THREE.BoxGeometry(0.003, 0.07, 0.026); f.translate(x!, 0.36, z!); all.push([s, "#8A6A42"], [f, "#D8D0BE"]); }
  const points: number[] = [], normals: number[] = [], tris: number[] = [], tint: number[] = [];
  for (const [g, c] of all) { g.rotateX(0.5); g.translate(at.x - 0.17, at.y + 0.08, 0.03); const from = points.length / 3, q = hex(c); points.push(...g.getAttribute("position").array); normals.push(...g.getAttribute("normal").array); tris.push(...Array.from(g.index!.array, i => i + from)); for (let i = 0; i < g.getAttribute("position").count; i++) tint.push(q.r, q.g, q.b); g.dispose(); }
  const n = points.length / 3, ix = new Uint16Array(n * 4), we = new Float32Array(n * 4), surface = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { ix[i * 4] = b; we[i * 4] = 1; surface.set([170, 0, SORT.hard * 40, 0], i * 4); }
  return { points: new Float32Array(points), normals: new Float32Array(normals), tris: new Uint32Array(tris), bones: ix, weights: we, slot: new Uint8Array(n), tint: new Float32Array(tint), surface };
}

