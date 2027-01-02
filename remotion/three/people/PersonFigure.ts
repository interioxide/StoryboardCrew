/** One 3D person as Three.js objects: made once, then set for each frame from numbers alone. */
import * as THREE from "three";
import { bone, poseRig, rigOf, type Pose, type Rig } from "../../lib/people/rig.ts";
import { faceWith, movedFace, type Face } from "../../lib/people/face.ts";
import { shapeBody, type Body, type Figure } from "../../lib/people/figure.ts";
import { shapeOf, type Skin } from "../../lib/people/fit.ts";
import { bag, bagTris, halved, hang, hangTris, type Drape, type Hanging, type Sleeve } from "../../lib/people/drape.ts";
import { faceHair, insideMouth, locksOf, mouthOf, scalp, skullOf, type Beard, type BrowShape, type FaceHair, type HairKind } from "../../lib/people/hair.ts";
import type { PeopleModel } from "../../lib/people/model.ts";
import { STAND, type Stance } from "../../lib/people/stance.ts";
import { dress, type Wear } from "../../lib/people/wardrobe/dress.ts";
import { eyewear, type Eyewear } from "../../lib/people/wardrobe/eyewear.ts";
import { INK } from "../../lib/ink3d.ts";
import { clothMaterial, hairMaterial } from "./cloth.ts";
import type { Sweat, Tears } from "../../lib/people/effects.ts";
import { eyeMaterial, skinMaterial, type Ink } from "./skin.ts";
import { makeSkeleton, setSkeleton, skinned } from "./skeleton.ts";

export type PersonLook = {
  figure: Figure;
  skin: string; lips: string; iris: string;
  hair: { kind: HairKind; colour: string; grey: number; length?: number | undefined };
  brows: number; browShape?: BrowShape | undefined;
  /** How dark the lashes are: 0 to 1. */
  lashes: number;
  beard: Beard; beardColour?: string | undefined;
  /** Age lines: 0 none to 1 deep. */
  lines: number;
  eyewear?: Eyewear | undefined; ink?: readonly Ink[] | undefined;
  /** One flat dark shape, for people whose looks are unknown. */
  silhouette?: boolean | undefined;
  wear: Wear;
};
export type Moment = {
  stance: Stance; face: Face;
  /** 0 open to 1 shut. */
  blink: number;
  /** Eyes from straight ahead: to the left and up, in radians. */
  gaze: readonly [number, number];
  /** Metres that hems and earrings swing, forward and to the right. */
  sway: readonly [number, number];
  /** Blood in the face, and a shadow on the brow. */
  tears?: Tears | undefined; sweat?: Sweat | undefined;
  mood?: { blush: number; flush: number; shade: number; shadeColour: string } | undefined;
};

type Hung = { loose: boolean; ring: { points: Float32Array; boneIndex: Uint8Array; boneWeight: Float32Array; out: Float32Array; n: number }; drape: Drape; geometry: THREE.BufferGeometry };

export type Cloth = Pick<Hung, "ring" | "drape"> | { sleeve: Sleeve };
/** A hanging cloth in a pose. */
export function hangOf(rig: Rig, sole: number, h: Pick<Hung, "ring" | "drape">, pose: Pose, sway: readonly [number, number]): Hanging {
  const ring: THREE.Vector3[] = [], out: THREE.Vector3[] = [];
  for (let i = 0; i < h.ring.n; i++) {
    const at = skinned(rig, pose, h.ring.points, h.ring.boneIndex, h.ring.boneWeight, i), b = h.ring.boneIndex[i * 4]!;
    ring.push(at); out.push(new THREE.Vector3().fromArray(h.ring.out, i * 3).applyQuaternion(pose.turn[b]!));
  }
  return hang(ring, out, pose, h.drape, sway, -sole + 0.004);
}

export class PersonFigure {
  readonly root = new THREE.Group();
  readonly body: Body; readonly rig: Rig;
  /** Metres that the soles lift the feet. */
  readonly sole: number;
  readonly skull: { middle: THREE.Vector3; eye: THREE.Vector3; mouth: THREE.Vector3 };
  /** How far hair and hats reach from the middle of the head: up, out, and the lowest that a hat comes over the brow. */
  readonly crown = { top: 0.12, wide: 0.085, low: 9 };
  private skinUniforms: { uFlush: { value: number }; uBlush: { value: number }; uShade: { value: THREE.Vector4 }; uCry: { value: number }; uCheek: { value: THREE.Vector4[] }; uTear: { value: THREE.Vector2 }; uSweat: { value: number } } | undefined; private flush = 0;
  private skeleton: THREE.Skeleton;
  private hung: Hung[] = [];
  private sway: THREE.Vector3 | undefined;
  private bags: { geometry: THREE.BufferGeometry; sleeve: Sleeve }[] = [];
  private eyes: THREE.Mesh[];
  private inMouth: THREE.Object3D[] = [];
  private brows: { hair: FaceHair; geometry: THREE.BufferGeometry };
  private faceParts: THREE.BufferGeometry[] = [];
  private moved: Float32Array;
  private normals: Float32Array;
  private faceTris: Uint32Array; private facePoints: Uint32Array;
  private faceKey = "none yet";

  constructor(private model: PeopleModel, look: PersonLook, coarse = false) {
    const { meta } = model;
    this.body = shapeBody(model, look.figure);
    this.rig = rigOf(model, this.body);
    this.skeleton = makeSkeleton(this.rig);
    this.moved = new Float32Array(this.body.points);
    this.normals = new Float32Array(meta.parts.lashes!.to * 3); this.normals.set(this.body.normals.subarray(0, this.normals.length));
    this.root.scale.setScalar(this.body.scale);
    for (const b of this.skeleton.bones) this.root.add(b);

    const s = shapeOf(model, this.body, this.rig), skull = skullOf(s), mouth = mouthOf(s);
    this.skull = { middle: skull.middle, eye: skull.eye, mouth };
    const outfit = dress(s, look.wear);
    this.sole = outfit.sole;

    const beardColour = look.beardColour ?? look.hair.colour;
    // Skin, without what clothes hide.
    const [t0, t1] = meta.parts.body!.tris, shown: number[] = [], count = s.count;
    const hidden = (i: number) => outfit.covers.some(c => c.covers[i]! > 0.014);
    for (let t = t0 * 3; t < t1 * 3; t += 3) { const v = [model.tris[t]!, model.tris[t + 1]!, model.tris[t + 2]!]; if (!v.every(hidden)) shown.push(...v); }
    const rest = this.body.points.subarray(0, count * 3);
    const within = insideMouth(model), age = look.lines, lip = new Float32Array(count); for (let i = 0; i < count; i++) lip[i] = model.lips[i]! / 255;
    const skin = this.geometry(this.moved.subarray(0, count * 3), this.normals.subarray(0, count * 3), new Uint32Array(shown), model.boneIndex.subarray(0, count * 4), model.boneWeight.subarray(0, count * 4));
    skin.setAttribute("calm", new THREE.BufferAttribute(new Float32Array(rest), 3)); skin.setAttribute("lip", new THREE.BufferAttribute(lip, 1)); skin.setAttribute("inner", new THREE.BufferAttribute(new Float32Array(within), 1));
    // For tattoos: metres along an arm, the way round it, and which arm.
    const limb = new Float32Array(count * 4); for (let i = 0; i < count; i++) limb.set([s.along[i]!, s.round[i * 3]!, s.round[i * 3 + 2]! * (s.side[i] ? -1 : 1), s.arm[i]! * (s.side[i] ? -1 : 1)], i * 4);
    skin.setAttribute("limb", new THREE.BufferAttribute(limb, 4));
    this.faceParts.push(skin);
    this.add("skin", skin, skinMaterial({ tone: look.skin, lips: look.lips, age, stubble: look.beard === "stubble" ? 1 : look.beard === "beard" || look.beard === "full-beard" || look.beard === "long-beard" ? 0.9 : 0, stubbleColour: beardColour, ink: look.ink, neck: this.rig.head[bone("neck01")]!, arm: this.rig.arm, head: skull.middle, mouth, eyes: this.rig.eyes.map(e => e.middle), knuckles: (["R", "L"] as const).map(x => this.rig.head[bone(`finger3-1.${x}`)]!), flush: 0 }));
    // Teeth, tongue and lashes keep the numbering of the body's points.
    for (const [part, material] of [["teeth", new THREE.MeshStandardMaterial({ color: "#B9AE9B", roughness: 0.42 })], ["tongue", new THREE.MeshStandardMaterial({ color: "#A8504C", roughness: 0.4 })], ["lashes", lashMaterial(look.hair.colour, look.skin, look.lashes)]] as const) {
      const { from, to, tris } = meta.parts[part]!, all = Uint32Array.from(model.tris.subarray(tris[0] * 3, tris[1] * 3), v => v - from);
      // Lower lashes are too fine to see; drawn as strips they look like stitches.
      const index = part === "lashes" ? all.filter((_, k) => { const p = from + all[k - (k % 3)]!; return this.body.points[p * 3 + 1]! > skull.eye.y; }) : all;
      const g = this.geometry(this.moved.subarray(from * 3, to * 3), this.normals.subarray(from * 3, to * 3), index, model.boneIndex.subarray(from * 4, to * 4), model.boneWeight.subarray(from * 4, to * 4));
      material.customProgramCacheKey = () => `person-${part}`;
      if (part !== "lashes") shadedInside(material, mouth);
      g.setAttribute("calm", new THREE.BufferAttribute(new Float32Array(this.body.points.subarray(from * 3, to * 3)), 3));
      this.faceParts.push(g); this.add(part, g, material, false);
      // The sun would light the lower teeth and leave the upper ones in the shadow of the lip.
      if (part !== "lashes") { const m = this.root.children.at(-1)!; m.receiveShadow = false; this.inMouth.push(m); }
    }
    // Darkness behind the teeth.
    const dark = new THREE.SphereGeometry(1, 20, 14).scale(0.03, 0.026, 0.027).translate(mouth.x - 0.068, mouth.y - 0.004, 0);
    this.add("throat", this.solid(new Float32Array(dark.getAttribute("position").array), new Float32Array(dark.getAttribute("normal").array), new Uint32Array(dark.index!.array), bone("head")), behind(new THREE.MeshBasicMaterial({ color: "#160605" })), false);
    this.inMouth.push(this.root.children.at(-1)!);
    // The points that a face can move, and the triangles round them.
    const can = new Uint8Array(meta.parts.lashes!.to), tris: number[] = [];
    for (const [name, sh] of Object.entries(meta.shapes)) if (name.startsWith("moves/")) for (let i = sh.from; i < sh.from + sh.count; i++) if (model.movedPoint[i]! < can.length) can[model.movedPoint[i]!] = 1;
    for (let t = 0; t < model.tris.length; t += 3) if (can[model.tris[t]!] || can[model.tris[t + 1]!] || can[model.tris[t + 2]!]) tris.push(model.tris[t]!, model.tris[t + 1]!, model.tris[t + 2]!);
    this.faceTris = new Uint32Array(tris); this.facePoints = Uint32Array.from(can.keys()).filter(i => can[i]);
    this.normals.set(wholeNormals(this.moved, model.tris, this.normals.length / 3));

    this.eyes = this.rig.eyes.map(e => {
      const g = new THREE.SphereGeometry(e.radius, 40, 28); g.rotateZ(-Math.PI / 2);
      const m = new THREE.Mesh(g, eyeMaterial(look.iris, age)); m.receiveShadow = true; m.name = "eye"; this.root.add(m); return m;
    });

    // Hair: a cap that keeps skin from showing through, then locks.
    const head = bone("head"), cap = scalp(s, skull, look.hair.kind), hairMat = hairMaterial(look.hair.colour, look.hair.grey);
    const capG = this.solid(cap.points, cap.normals, cap.tris, head); locksOn(capG, new Float32Array((cap.points.length / 3) * 2).map((_, i) => (i % 2 ? 0.2 : cap.points[(i / 2) * 3 + 2]! * 14)), new Float32Array(cap.points.length / 3).fill(2.2));
    if (look.hair.kind !== "bald" && outfit.hair !== "hidden") this.add("scalp", capG, hairMat, false);
    const locks = locksOf({ kind: look.hair.kind, length: look.hair.length, covered: outfit.hair !== "free" }, skull, s);
    if (locks.points.length && outfit.hair !== "hidden") {
      const lg = this.solid(locks.points, locks.normals, locks.tris, head), chest = bone("spine01"), [li, lw] = [lg.getAttribute("skinIndex"), lg.getAttribute("skinWeight")] as [THREE.BufferAttribute, THREE.BufferAttribute];
      locks.chest?.forEach((c, i) => { li.setY(i, chest); lw.setXY(i, 1 - c, c); });
      locksOn(lg, locks.lock, locks.tone, locks.loose); this.sway = hairMat.userData.sway as THREE.Vector3; this.add("hair", lg, hairMat);
    }
    const fh = faceHair(s, skull, { thick: look.brows, shape: look.browShape }, look.beard), fg = this.solid(new Float32Array(fh.points), fh.normals, fh.tris, head); locksOn(fg, fh.lock, fh.tone);
    this.brows = { hair: fh, geometry: fg }; this.add("brows", fg, hairMaterial(`#${new THREE.Color(look.hair.colour).lerp(new THREE.Color(look.skin), 0.16).getHexString()}`, look.hair.grey), false);

    if (look.eyewear && look.eyewear !== "none") {
      const g = eyewear(s, skull, look.eyewear), n = g.frame.points.length / 3, frame = this.geometry(g.frame.points, g.frame.normals, g.frame.tris, g.frame.boneIndex, g.frame.boneWeight);
      frame.setAttribute("calm", new THREE.BufferAttribute(new Float32Array(g.frame.points), 3)); frame.setAttribute("hem", new THREE.BufferAttribute(new Float32Array(n).fill(9), 1)); this.add("glasses", frame, clothMaterial(g.fabric));
      const lens = new THREE.MeshPhysicalMaterial({ color: g.glass.colour, transparent: true, opacity: g.glass.opacity, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: g.glass.opacity > 0.9, emissive: g.glass.colour, emissiveIntensity: g.glass.glow });
      this.add("lenses", this.geometry(g.lens.points, g.lens.normals, g.lens.tris, g.lens.boneIndex, g.lens.boneWeight), lens, g.glass.opacity > 0.5);
    }
    for (let p of outfit.pieces) {
      // The comb stands in a coil.
      if (p.name === "comb" && look.hair.kind !== "bun") continue;
      const material = clothMaterial(p.fabric);
      if (p.form === "sleeve") {
        const c = p.sleeve.round + 1, total = c * (p.sleeve.rows + 1), g = new THREE.BufferGeometry(), calm = new Float32Array(total * 3), hem = new Float32Array(total), girth = p.sleeve.wide * 6.28 + p.sleeve.drop * 2;
        for (let r = 0; r <= p.sleeve.rows; r++) for (let i = 0; i < c; i++) { const k = r * c + i, y = (r / p.sleeve.rows) * (p.sleeve.to - p.sleeve.from); calm.set([(i / p.sleeve.round) * girth, 1.2 - y, 0.03 * Math.sin(i)], k * 3); hem[k] = p.sleeve.to - p.sleeve.from - y; }
        this.cloth(p.name, g, calm, hem, bagTris(p.sleeve), material); this.bags.push({ geometry: g, sleeve: p.sleeve });
        continue;
      }
      if (p.form !== "hanging") {
        const g = this.geometry(p.skin.points, p.skin.normals, p.skin.tris, p.skin.boneIndex, p.skin.boneWeight), n = p.skin.points.length / 3;
        g.setAttribute("calm", new THREE.BufferAttribute(p.form === "fitted" && p.calm ? p.calm : new Float32Array(p.skin.points), 3)); g.setAttribute("hem", new THREE.BufferAttribute(p.hem ?? new Float32Array(n).fill(9), 1));
        if (p.fabric.kind === "cane" || p.fabric.kind === "straw") { const c = g.getAttribute("calm") as THREE.BufferAttribute; for (let i = 0; i < n; i++) c.setX(i, c.getX(i) - skull.middle.x); }
        this.add(p.name, g, material);
        continue;
      }
      if (coarse) p = { ...p, ...halved(p.ring, p.drape) };
      const n = p.ring.length, c = n + 1, total = c * (p.drape.rows + 1), g = new THREE.BufferGeometry(), calm = new Float32Array(total * 3), hem = new Float32Array(total);
      let run = 0; const metres = Array.from({ length: c }, (_, i) => { const l = run; run += p.ring[(i + (n >> 1)) % n]!.at.distanceTo(p.ring[(i + 1 + (n >> 1)) % n]!.at); return l; });
      for (let r = 0; r <= p.drape.rows; r++) for (let i = 0; i < c; i++) { const k = r * c + i, y = (r / p.drape.rows) * p.drape.long; calm.set([metres[i]!, this.rig.hip + 0.2 - y, 0.03 * Math.sin(i)], k * 3); hem[k] = p.drape.long - y; }
      this.cloth(p.name, g, calm, hem, hangTris(n, p.drape.rows, p.parts), material);
      this.hung.push({ loose: !!p.parts, geometry: g, drape: p.drape, ring: { n, points: Float32Array.from(p.ring.flatMap(q => q.at.toArray())), out: Float32Array.from(p.ring.flatMap(q => q.out.toArray())), boneIndex: Uint8Array.from(p.ring.flatMap(q => q.boneIndex)), boneWeight: Float32Array.from(p.ring.flatMap(q => q.boneWeight)) } });
    }
    this.rig.skirt = this.skirtOf();
    this.measureCrown();
    { const m = (this.root.getObjectByName("skin") as THREE.Mesh).material as THREE.Material; this.skinUniforms = m.userData.uniforms; this.flush = m.userData.flush ?? 0; }
    if (look.silhouette) {
      const flat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide, toneMapped: false });
      this.root.traverse(o => { if (o instanceof THREE.Mesh) { (o.material as THREE.Material).dispose(); o.material = flat; if (o.name === "lenses" || o.name === "lashes") o.visible = false; } });
    }
  }

  private geometry(points: Float32Array, normals: Float32Array, tris: Uint32Array, index: Uint8Array, weight: Float32Array): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(points, 3)); g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint16Array(index), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(new Float32Array(weight), 4));
    g.setIndex(new THREE.BufferAttribute(tris, 1));
    return g;
  }
  /** Cloth whose points are worked out for every frame. */
  private cloth(name: string, g: THREE.BufferGeometry, calm: Float32Array, hem: Float32Array, tris: Uint32Array, material: THREE.Material) {
    for (const a of ["position", "normal"]) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(calm.length), 3));
    g.setAttribute("calm", new THREE.BufferAttribute(calm, 3)); g.setAttribute("hem", new THREE.BufferAttribute(hem, 1)); g.setIndex(new THREE.BufferAttribute(tris, 1));
    const mesh = new THREE.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = name; this.root.add(mesh);
  }
  private solid(points: Float32Array, normals: Float32Array, tris: Uint32Array, b: number) {
    const n = points.length / 3, i = new Uint8Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = b; w[k * 4] = 1; }
    return this.geometry(points, normals, tris, i, w);
  }
  private add(name: string, g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
    const mesh = new THREE.SkinnedMesh(g, m); mesh.name = name; mesh.bind(this.skeleton, new THREE.Matrix4()); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
    this.root.add(mesh);
  }

  private measureCrown() {
    const head = bone("head"), { middle, eye } = this.skull, v = new THREE.Vector3();
    for (const o of this.root.children) {
      if (!(o instanceof THREE.SkinnedMesh) || /^(skin|teeth|tongue|lashes|throat|brows|glasses|lenses)$/.test(o.name)) continue;
      const g = o.geometry as THREE.BufferGeometry, p = g.getAttribute("position"), b = g.getAttribute("skinIndex"), w = g.getAttribute("skinWeight"), worn = !/^(hair|scalp|comb)$/.test(o.name);
      for (let i = 0; i < p.count; i++) {
        let k = 0; for (let j = 0; j < 4; j++) if (b.getComponent(i, j) === head) k += w.getComponent(i, j);
        v.fromBufferAttribute(p, i); if (k < 0.5 || v.y < eye.y - 0.01) continue;
        this.crown.top = Math.max(this.crown.top, v.y - middle.y); this.crown.wide = Math.max(this.crown.wide, Math.hypot(v.x - middle.x, v.z));
        if (worn && v.x > middle.x) this.crown.low = Math.min(this.crown.low, v.y);
      }
    }
  }
  /** The point of the face furthest forward at a height and a distance to the side, by its number. */
  skinAt(y: number, z: number): number {
    const p = this.body.points; let best = 0, least = Infinity;
    for (const i of this.facePoints) { if (i >= this.model.meta.parts.body!.to || p[i * 3]! < this.skull.middle.x + 0.02) continue; const d = Math.hypot(p[i * 3 + 1]! - y, p[i * 3 + 2]! - z) - 0.12 * (p[i * 3]! - this.skull.middle.x); if (d < least) { least = d; best = i; } }
    return best;
  }
  skinPoint(i: number) { return new THREE.Vector3().fromArray(this.moved, i * 3); }
  skinNormal(i: number) { return new THREE.Vector3().fromArray(this.normals, i * 3); }

  /** How wide the hanging clothes are when standing still. */
  private skirtOf(): NonNullable<Rig["skirt"]> | undefined {
    if (!this.hung.length) return undefined;
    const pose = poseRig(this.rig, STAND), rows = new Map<number, { up: number; front: number; back: number; side: number }>();
    for (const h of this.hung) {
      // A cape, an apron or the end of a sash does not go round the legs.
      if (h.loose) continue;
      const p = this.hangs(h, pose, [0, 0]).points, c = h.ring.n + 1;
      for (let i = 0; i < p.length; i += 3) { const y = Math.round((p[Math.floor(i / 3 / c) * c * 3 + 1]! - this.rig.hip) / 0.03); if (y > 6) continue; const row = rows.get(y) ?? { up: y * 0.03, front: 0, back: 0, side: 0 }; row.front = Math.max(row.front, p[i]!); row.back = Math.max(row.back, -p[i]!); row.side = Math.max(row.side, Math.abs(p[i + 2]!)); rows.set(y, row); }
    }
    return rows.size ? [...rows.values()].sort((a, b) => b.up - a.up) : undefined;
  }
  private hangs(h: Hung, pose: Pose, sway: readonly [number, number]) { return hangOf(this.rig, this.sole, h, pose, sway); }
  /** The cloth that is laid anew for every frame, and what it is laid from. */
  get cloths(): (Cloth & { geometry: THREE.BufferGeometry })[] { return [...this.hung.map(({ geometry, ring, drape }) => ({ geometry, ring, drape })), ...this.bags]; }

  /** Sets the whole person. Nothing is kept from the frame before. */
  set(now: Moment): Pose {
    const pose = poseRig(this.rig, now.stance);
    setSkeleton(this.skeleton, pose);
    this.setFace(faceWith(now.face, now.blink));
    const head = bone("head"), up = Math.max(-0.35, Math.min(0.3, now.gaze[1])), left = Math.max(-0.5, Math.min(0.5, now.gaze[0]));
    this.eyes.forEach((e, i) => {
      e.position.copy(this.rig.eyes[i]!.middle).sub(this.rig.head[head]!).applyQuaternion(pose.turn[head]!).add(pose.at[head]!);
      e.quaternion.copy(pose.turn[head]!).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, left, up, "YZX")));
    });
    if (this.skinUniforms) { const m = now.mood, u = this.skinUniforms, c = new THREE.Color(m?.shadeColour ?? "#000000"); u.uFlush.value = this.flush + (m?.flush ?? 0); u.uBlush.value = m?.blush ?? 0; u.uShade.value.set(c.r, c.g, c.b, m?.shade ?? 0);
      const t = now.tears; u.uCry.value = t?.red ?? 0; u.uSweat.value = now.sweat?.beads ?? 0; (t?.cheeks ?? now.sweat?.temples)?.forEach((k, i) => { u.uCheek.value[i]!.set(k.film, k.drops[0]![0], k.drops[0]![1], k.drops[1]![0]); u.uTear.value.setComponent(i, k.drops[1]![1]); });
      for (const e of this.eyes) ((e.material as THREE.Material).userData.uniforms as { uCry: { value: number } }).uCry.value = t?.red ?? 0; }
    this.sway?.set(now.sway[0], 0, now.sway[1]);
    const lay = (g: THREE.BufferGeometry, made: Hanging) => { for (const [a, v] of [["position", made.points], ["normal", made.normals]] as const) { const b = g.getAttribute(a) as THREE.BufferAttribute; b.set(v); b.needsUpdate = true; } };
    for (const h of this.hung) lay(h.geometry, this.hangs(h, pose, now.sway));
    for (const b of this.bags) lay(b.geometry, bag(pose, b.sleeve, now.sway));
    return pose;
  }

  private setFace(face: Face) {
    const key = Object.entries(face).filter(([, v]) => Math.abs(v) > 1e-3).map(([k, v]) => `${k}${v.toFixed(4)}`).sort().join();
    if (key === this.faceKey) return;
    this.faceKey = key;
    // Closed lips meet; nothing behind them may show between.
    const open = (face["mouth-open"] ?? 0) + (face["mouth-part-later"] ?? 0) + (face["mouth-upward-retraction"] ?? 0) + (face["mouth-retraction"] ?? 0);
    for (const o of this.inMouth) o.visible = open > 0.06;
    movedFace(this.model, this.body, face, this.moved);
    const { moved: q, normals: n, faceTris: t } = this;
    // The tongue lies behind the lower teeth and goes down with them.
    const { teeth, tongue } = this.model.meta.parts, low = (teeth!.from + teeth!.to) >> 1, by = [0, 0, 0];
    for (let i = low; i < teeth!.to; i++) for (let c = 0; c < 3; c++) by[c]! += (q[i * 3 + c]! - this.body.points[i * 3 + c]!) / (teeth!.to - low);
    for (let i = tongue!.from; i < tongue!.to; i++) for (let c = 0; c < 3; c++) q[i * 3 + c] = this.body.points[i * 3 + c]! + by[c]! * 0.95 + (c === 1 ? Math.max(-0.006, by[1]! * 0.9) : c === 0 ? Math.max(-0.009, by[1]! * 1.4) : 0);
    for (const i of this.facePoints) n.fill(0, i * 3, i * 3 + 3);
    const mine = this.isFace ??= (() => { const m = new Uint8Array(n.length / 3); for (const i of this.facePoints) m[i] = 1; return m; })();
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [t[k]! * 3, t[k + 1]! * 3, t[k + 2]! * 3], ux = q[b]! - q[a]!, uy = q[b + 1]! - q[a + 1]!, uz = q[b + 2]! - q[a + 2]!, vx = q[c]! - q[a]!, vy = q[c + 1]! - q[a + 1]!, vz = q[c + 2]! - q[a + 2]!;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const i of [a, b, c]) if (mine[i / 3]) { n[i]! += x; n[i + 1]! += y; n[i + 2]! += z; }
    }
    for (const i of this.facePoints) { const l = Math.hypot(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!) || 1; n[i * 3]! /= l; n[i * 3 + 1]! /= l; n[i * 3 + 2]! /= l; }
    for (const g of this.faceParts) for (const a of ["position", "normal"]) (g.getAttribute(a) as THREE.BufferAttribute).needsUpdate = true;
    const { hair, geometry } = this.brows, p = geometry.getAttribute("position") as THREE.BufferAttribute, out = p.array as Float32Array;
    for (let k = 0; k < hair.points.length / 3; k++) for (let c = 0; c < 3; c++) { let by = 0; for (let j = 0; j < 4; j++) { const i = hair.from[k * 4 + j]! * 3 + c; by += hair.share[k * 4 + j]! * (q[i]! - this.body.points[i]!); } out[k * 3 + c] = hair.points[k * 3 + c]! + by; }
    p.needsUpdate = true;
  }
  private isFace: Uint8Array | undefined;

  dispose() { this.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.skeleton.dispose(); }
}

const locksOn = (g: THREE.BufferGeometry, lock: Float32Array, tone: Float32Array, loose: Float32Array = new Float32Array(tone.length)) => { g.setAttribute("loose", new THREE.BufferAttribute(loose, 1)); g.setAttribute("lock", new THREE.BufferAttribute(lock, 2)); g.setAttribute("tone", new THREE.BufferAttribute(tone, 1)); };
function wholeNormals(p: Float32Array, tris: ArrayLike<number>, n: number): Float32Array {
  const out = new Float32Array(n * 3), [a, b, c, u, v] = Array.from({ length: 5 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  for (let t = 0; t < tris.length; t += 3) { const i = [tris[t]!, tris[t + 1]!, tris[t + 2]!]; a.fromArray(p, i[0]! * 3); b.fromArray(p, i[1]! * 3); c.fromArray(p, i[2]! * 3); u.subVectors(b, a).cross(v.subVectors(c, a)); for (const k of i) { out[k * 3]! += u.x; out[k * 3 + 1]! += u.y; out[k * 3 + 2]! += u.z; } }
  for (let i = 0; i < n; i++) { a.fromArray(out, i * 3).normalize().toArray(out, i * 3); }
  return out;
}
/** Drawn as if a centimetre and a half further off, so that thin cheeks still cover it. */
function behind(m: THREE.MeshBasicMaterial) {
  m.customProgramCacheKey = () => "person-throat";
  m.onBeforeCompile = p => { p.vertexShader = p.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 far = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.015, 1.0); gl_Position.z = far.z / far.w * gl_Position.w; }"); };
  return m;
}
/** Less light reaches the back of the mouth and its corners. */
function shadedInside(m: THREE.MeshStandardMaterial, mouth: THREE.Vector3) {
  m.onBeforeCompile = p => {
    p.uniforms.uMouth = { value: mouth };
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 calm; varying vec3 vRest;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = calm;");
    p.fragmentShader = p.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest; uniform vec3 uMouth;").replace("#include <opaque_fragment>", "outgoingLight *= mix(0.04, 1.0, (1.0 - smoothstep(0.012, 0.034, uMouth.x - vRest.x)) * (1.0 - smoothstep(0.008, 0.021, abs(vRest.z))));\n#include <opaque_fragment>");
  };
}
/** Lashes are strips; only thin lines of them are drawn. */
function lashMaterial(colour: string, skin: string, dark: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin).multiplyScalar(0.55).lerp(new THREE.Color(colour).multiplyScalar(0.5), dark), roughness: 0.6, side: THREE.DoubleSide });
  m.onBeforeCompile = p => {
    p.vertexShader = p.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAcross;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAcross = position.z;");
    p.fragmentShader = p.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAcross;").replace("#include <color_fragment>", "#include <color_fragment>\n{ float w = fwidth(vAcross) * 1400.0, a = vAcross * 5200.0; if (w < 1.3 ? sin(a + 1.7 * sin(a * 0.37)) < 0.55 : fract(gl_FragCoord.x * 0.5 + gl_FragCoord.y * 0.25) < 0.6) discard; }");
  };
  return m;
}
