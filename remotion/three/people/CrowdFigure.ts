/**
 * Many simple people drawn as one object. Each kind of person is a real 3D person with fewer points; for every frame that
 * person takes the pose of each member in turn, and the bones, the cloth and the things in the hands are copied from it.
 * So a crowd moves, dresses and grips exactly as main people do.
 */
import * as THREE from "three";
import { cheering, memberAt, type Crowd, type Kind, type Member } from "../../lib/people/crowd.ts";
import { poseRig, type Rig } from "../../lib/people/rig.ts";
import { longSkirt, playing, walksFor } from "../../lib/people/fromScript.ts";
import { ownFor } from "../../lib/people/held.ts";
import type { People3d } from "../../lib/people/settings.ts";
import { averaged, simplify } from "../../lib/people/simple.ts";
import { STAND } from "../../lib/people/stance.ts";
import type { Walk } from "../../lib/people/steps.ts";
import { NOISE, NOISE_3D, SAFE, STEADY } from "../realistic/glsl.ts";
import { ActionProps } from "./ActionProps.ts";
import { HeldThings, ownThing } from "./Held.ts";
import { type CrowdBody, hex, painted, type Part, poseBody, SLOT, SORT, unit } from "./CrowdBody.ts";
import { BUMP } from "./skin.ts";

type Made = {
  body: CrowdBody; props: ActionProps; things: HeldThings;
  /** What moves as one piece in the hands, each with a bone of its own after the body's. */
  rigid: THREE.Mesh[]; parts: Part[]; points: number; tris: number;
};

/** A body with everything that members of its kind will hold. */
function make(k: Kind, body: CrowdBody, fine: number): Made {
  const names = k.holds.map(h => h.name), things = new HeldThings(), props = new ActionProps(body.skin, false, kind => { const n = kind === "bow" ? undefined : ownFor(kind, names), h = k.holds.find(x => x.name === n); return h && ownThing(h); });
  const { rig } = body;
  // Everything that they will ever hold is made once.
  const pose = poseRig(rig, STAND); things.set(k.holds.map(item => ({ item, there: 1, calm: true })), { rig, pose, e: 1, t: 0, desk: 1 });
  for (const a of k.does) { const now = playing(still(k, a, rig)); props.set(now.props.uses, now.props.left, { rig, pose, e: 1, t: 0, desk: 1 }, 1, a, false, true); }
  const rigid: THREE.Mesh[] = []; for (const r of [things.root, props.root]) r.traverse(o => { if (o instanceof THREE.Mesh && (o.geometry.getAttribute("position")?.count ?? 0) > 3) rigid.push(o); });
  const parts = [...body.parts], bones = rig.head.length;
  rigid.forEach((o, r) => {
    const g = o.geometry as THREE.BufferGeometry, p = g.getAttribute("position"), all = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), m = o.material as THREE.MeshStandardMaterial, glows = o.material instanceof THREE.MeshBasicMaterial, s = simplify(p.array, g.getAttribute("normal").array, all, () => (all.length > 900 ? 0.008 * fine : 0.0016)); if (!s.tris.length) return;
    const c = painted(m.color), slot = new Uint8Array(s.count).fill(c.slot), tint = new Float32Array(s.count * 3), surface = new Uint8Array(s.count * 4), ix = new Uint16Array(s.count * 4), we = new Float32Array(s.count * 4);
    for (let i = 0; i < s.count; i++) { tint.set([c.tint.r, c.tint.g, c.tint.b], i * 3); surface.set([(m.roughness ?? 0.8) * 255, (m.metalness ?? 0) * 255, (glows ? SORT.glow : SORT.hard) * 40, 0], i * 4); ix[i * 4] = bones + 1 + r; we[i * 4] = 1; }
    parts.push({ points: averaged(s, p.array, 3), normals: unit(averaged(s, g.getAttribute("normal").array, 3)), tris: s.tris, bones: ix, weights: we, slot, tint, surface });
  });
  return { body, props, things, rigid, parts, points: parts.reduce((n, p) => n + p.points.length / 3, 0), tris: parts.reduce((n, p) => n + p.tris.length, 0) };
}
/** An action on its own, to see what it brings. */
function still(k: Kind, action: Member["beats"][number]["does"], rig: Rig): Parameters<typeof playing>[0] {
  const one = (v: number) => new Float32Array([v, v]), track = { x: one(0), z: one(0), yaw: one(0), look: [[7, 2, 0], [7, 2, 0]], fx: [undefined, undefined], action: [action, action], mode: ["stand", "stand"], size: 1 } as unknown as Member["track"];
  const m = { kind: 0, id: "a", beats: [{ at: -1, does: action }], track, size: 1, y: 0 } as unknown as Member, { state, placed } = memberAt(m, k, 0, 30);
  return { spec: k.spec, state, rig, placed, others: [placed], track, walks: [], frame: 0, frames: 1, fps: 30, actorId: "a", camera: [7, 2, 0], strength: 1, holds: k.holds };
}
/** One surface for everything that people are and wear: its colour is on the points, its grain is drawn in code. */
function crowdMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => "person-crowd";
  m.onBeforeCompile = p => {
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 surface; attribute vec3 calm; varying vec3 vRest, vSurface;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = calm; vSurface = vec3(surface.xy, floor(surface.z * 255.0 / 40.0 + 0.5));");
    p.fragmentShader = p.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRest, vSurface; float sBump, sGlow;\n${NOISE}${NOISE_3D}${STEADY}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec3 P = vRest, c = diffuseColor.rgb; float sort = floor(vSurface.z + 0.5), px = length(fwidth(P)) * 0.7; sBump = 0.0; sGlow = 0.0;
          if (sort < 0.5) { c *= 0.95 + 0.1 * f3(P * 34.0); sGlow = 0.16; }
          else if (sort < 1.5) { float crease = f3((P + 0.05 * vn3(P * 9.0)) * vec3(16.0, 8.0, 16.0)); c *= 0.86 + 0.26 * f3(P * 7.0); c *= 0.9 + 0.2 * crease; sBump = 0.0055 * crease; }
          else if (sort < 2.5) { float a = atan(P.z, P.x) * 46.0, s = vn(vec2(a + 3.0 * vn(P.xy * 40.0), P.y * 9.0)), clear = smoothstep(1.6, 0.4, fwidth(a)); c *= mix(0.92, 0.55 + 0.75 * s, clear); sBump = 0.0012 * s * clear; }
          else if (sort < 3.5) { float h = 0.045, row = floor(P.y / h), w = h * 0.75; vec2 q = vec2(atan(P.z, P.x) * 0.15 / w + 0.5 * mod(row, 2.0), P.y / h), g = fract(q); float show = smoothstep(0.5, 0.15, fwidth(q.x)), e = smoothstep(0.0, 0.12, g.x) * smoothstep(1.0, 0.88, g.x) * smoothstep(0.0, 0.14, g.y); c *= mix(0.75, 0.3 + 0.75 * e, show); sBump = 0.002 * e * show; }
          else if (sort > 4.5) sGlow = 1.0;
          if (!gl_FrontFacing) c *= 0.5;
          diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vSurface.x, 0.12, 1.0);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurface.y;")
      .replace("#include <normal_fragment_maps>", BUMP).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * sGlow;")
      .replace("#include <opaque_fragment>", SAFE);
  };
  return m;
}

/** Bones whose places are worked out elsewhere. */
class Given extends THREE.Skeleton {
  constructor(n: number) { const b = new THREE.Bone(), i = new THREE.Matrix4(); super(new Array(n).fill(b), new Array(n).fill(i)); this.computeBoneTexture(); }
  override update() { /* `CrowdFigure.set` has written them. */ }
}
type One = { member: Member; made: Made; kind: Kind; /** First point, first bone. */ point: number; bone: number; walks: Walk[] };

const alike = (k: Kind) => JSON.stringify({ ...k, does: 0 });
/** The kinds of people of one scene with what they hold: blocks that are dressed and act alike, such as two armies, share them. */
export class CrowdMade {
  private all = new Map<string, Made>(); private does = new Map<string, Set<Kind["does"][number]>>();
  /** `crowds`: every block that these people are for, so that whatever any of them holds is there. */
  constructor(crowds: readonly Crowd[], private body: (k: Kind) => CrowdBody, private fine: number) { for (const k of crowds.flatMap(c => c.kinds)) { const key = alike(k), all = this.does.get(key) ?? new Set(); k.does.forEach(a => all.add(a)); this.does.set(key, all); } }
  of(k: Kind): Made { const key = alike(k); let m = this.all.get(key); if (!m) this.all.set(key, (m = make({ ...k, does: [...this.does.get(key) ?? k.does] }, this.body(k), this.fine))); return m; }
  dispose() { for (const m of this.all.values()) { m.things.dispose(); m.props.dispose(); } this.all.clear(); }
}

export class CrowdFigure {
  readonly mesh: THREE.SkinnedMesh; readonly points: number;
  private all: One[] = []; private skeleton: Given;
  /** `fine`: size of the smallest details, 1 for people far away. */
  constructor(readonly crowd: Crowd, made: CrowdMade, private settings: People3d, private frames: number, private fps: number) {
    const mine = crowd.kinds.map(k => made.of(k));
    let [points, tris, bones] = [0, 0, 0];
    for (const member of crowd.members) { const made = mine[member.kind]!; this.all.push({ member, made, kind: crowd.kinds[member.kind]!, point: points, bone: bones, walks: walksFor(member.track, fps, longSkirt(made.body.rig)) }); points += made.points; tris += made.tris; bones += made.body.rig.head.length + 1 + made.rigid.length; }
    this.points = points;
    const f = (k: number) => new Float32Array(points * k), position = f(3), normal = f(3), calm = f(3), color = f(3), skinIndex = f(4), skinWeight = f(4), surface = new Uint8Array(points * 4), index = new Uint32Array(tris); let at = 0;
    for (const { member, made, point, bone: first } of this.all) {
      const own = [undefined, member.skin ?? made.body.skin, member.hair ?? made.body.hair, member.upper, member.lower, member.outer].map(c => (c ? hex(c) : new THREE.Color(1, 1, 1))); own[SLOT.hair]!.lerp(new THREE.Color(0.3, 0.295, 0.285), made.body.grey * 0.9); let v = point;
      for (const p of made.parts) {
        const n = p.points.length / 3; position.set(p.points, v * 3); normal.set(p.normals, v * 3); calm.set(p.points, v * 3); surface.set(p.surface, v * 4); skinWeight.set(p.weights, v * 4);
        for (let i = 0; i < n; i++) { const c = own[p.slot[i]!]!; color[(v + i) * 3] = c.r * p.tint[i * 3]!; color[(v + i) * 3 + 1] = c.g * p.tint[i * 3 + 1]!; color[(v + i) * 3 + 2] = c.b * p.tint[i * 3 + 2]!; for (let j = 0; j < 4; j++) skinIndex[(v + i) * 4 + j] = p.bones[i * 4 + j]! + first; }
        for (let i = 0; i < p.tris.length; i++) index[at++] = p.tris[i]! + v; v += n;
      }
    }
    const g = new THREE.BufferGeometry(); for (const [name, a, k] of [["position", position, 3], ["normal", normal, 3], ["calm", calm, 3], ["color", color, 3], ["skinIndex", skinIndex, 4], ["skinWeight", skinWeight, 4]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, k)); g.setAttribute("surface", new THREE.BufferAttribute(surface, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1));
    this.skeleton = new Given(bones); this.mesh = new THREE.SkinnedMesh(g, crowdMaterial()); this.mesh.bindMode = "detached"; this.mesh.bind(this.skeleton, new THREE.Matrix4()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.name = "crowd";
  }

  /** Sets everyone for a frame, from nothing but its number. */
  set(frame: number, camera: readonly [number, number, number]): void {
    const { fps } = this, out = this.skeleton.boneMatrices!, g = this.mesh.geometry, position = g.getAttribute("position") as THREE.BufferAttribute, normal = g.getAttribute("normal") as THREE.BufferAttribute, P = position.array as Float32Array, N = normal.array as Float32Array;
    const root = new THREE.Matrix4(), m = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), none = new THREE.Matrix4().makeScale(0, 0, 0); let changed = false;
    for (const { member, made, kind, point, bone: first, walks } of this.all) {
      const { body, props, things, rigid } = made, { rig } = body, { state, placed } = memberAt(member, kind, frame, fps), size = member.size;
      const now = playing({ spec: kind.spec, state, rig, placed, others: [placed], track: member.track, walks, frame, frames: this.frames, fps, actorId: member.id, camera, strength: this.settings.expression_strength, holds: kind.holds, marks: member.marks });
      const { pose, cloths } = poseBody(body, now.stance, now.sway), e = { rig, pose, e: now.props.e, t: frame / fps + member.size, desk: now.desk };
      props.set(now.props.uses, now.props.left, e, now.props.there, now.props.action, now.props.flies, now.props.kept); things.set(now.held, e); props.root.updateMatrixWorld(true); things.root.updateMatrixWorld(true);
      root.compose(v.set(now.root[0], now.root[1] + body.sole * size, now.root[2]), turn.setFromAxisAngle(up, now.yaw - Math.PI / 2), new THREE.Vector3(size, size, size));
      const n = rig.head.length;
      for (let b = 0; b < n; b++) { const h = rig.head[b]!; m.compose(pose.at[b]!, pose.turn[b]!, ONE); m.multiply(SHIFT.makeTranslation(-h.x, -h.y, -h.z)); m.premultiply(root).toArray(out, (first + b) * 16); }
      root.toArray(out, (first + n) * 16);
      rigid.forEach((o, r) => { let seen = true; for (let q: THREE.Object3D | null = o; q; q = q.parent) if (!q.visible) seen = false; (seen ? m.multiplyMatrices(root, o.matrixWorld) : none).toArray(out, (first + n + 1 + r) * 16); });
      // Cloth hangs as it does on the real person; faces change when they begin to cheer.
      const glad = cheering(member, frame / fps); let at = point;
      for (const p of made.parts) {
        const many = p.points.length / 3;
        if (p.live) { const c = cloths[p.live.cloth]!; mean(p.live, c.points, P, at); mean(p.live, c.normals, N, at); changed = true; }
        else if (p.cheer && member.cheers !== undefined) { const a = at * 3; for (let i = 0; i < many * 3; i++) { P[a + i] = p.points[i]! + (p.cheer.points[i]! - p.points[i]!) * glad; N[a + i] = p.normals[i]! + (p.cheer.normals[i]! - p.normals[i]!) * glad; } changed = true; }
        at += many;
      }
    }
    if (changed) position.needsUpdate = normal.needsUpdate = true;
    this.skeleton.boneTexture!.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.skeleton.dispose(); }
}
const ONE = new THREE.Vector3(1, 1, 1), SHIFT = new THREE.Matrix4();
/** The mean place of the real cloth's points for each simple one. */
function mean(l: NonNullable<Part["live"]>, from: ArrayLike<number>, to: Float32Array, at: number) {
  const many = new Uint16Array(l.count); to.fill(0, at * 3, (at + l.count) * 3);
  for (let i = 0; i < l.into.length; i++) { const id = l.into[i]!; if (id < 0) continue; many[id]!++; const q = (at + id) * 3; to[q]! += from[i * 3]!; to[q + 1]! += from[i * 3 + 1]!; to[q + 2]! += from[i * 3 + 2]!; }
  for (let id = 0; id < l.count; id++) { const q = (at + id) * 3, k = many[id] || 1; to[q]! /= k; to[q + 1]! /= k; to[q + 2]! /= k; }
}
