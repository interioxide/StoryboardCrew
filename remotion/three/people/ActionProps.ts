/** The things that actions bring with them, held in 3D hands. Each is built once and set again for every frame. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { PropKind, PropUse } from "../../lib/people/actions/core.ts";
import { PHONE, phoneSlant } from "../../lib/people/stance.ts";
import { FISTS } from "../../lib/people/held.ts";
import { BAR, basis, between, eyes, fist, flat, forearm, gripOf, onHead, palmOf, pinch, shieldAt, type Frame } from "../../lib/people/hold.ts";
import { bone, type Pose, type Rig } from "../../lib/people/rig.ts";

export const mat = (color: string, roughness = 0.7, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const WOOD = "#7A5232", DARK_WOOD = "#4E3422", STEEL = "#9BA1A6", IRON = "#4C4E50", BRASS = "#B08D46", PAPER = "#EFE8D8", BLACK = "#1C1D1F", ROPE = "#A98F63";
type V3 = readonly [number, number, number];
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...at); o.rotation.set(...turn); o.castShadow = o.receiveShadow = true; return o; };
export const box = (x: number, y: number, z: number, m: THREE.Material, at?: V3, turn?: V3, round = 0.004) => mesh(new RoundedBoxGeometry(x, y, z, 3, Math.min(round, x / 2.1, y / 2.1, z / 2.1)), m, at, turn);
export const rod = (r0: number, r1: number, l: number, m: THREE.Material, at?: V3, turn?: V3) => mesh(new THREE.CylinderGeometry(r1, r0, l, 20), m, at, turn);
export const ball = (r: number, m: THREE.Material, at?: V3, s: V3 = [1, 1, 1]) => { const o = mesh(new THREE.SphereGeometry(r, 24, 16), m, at); o.scale.set(...s); return o; };
export const lathe = (p: readonly (readonly [number, number])[], m: THREE.Material, at?: V3) => { m.side = THREE.DoubleSide; return mesh(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 32), m, at); };
export const plate = (shape: readonly (readonly [number, number])[], deep: number, m: THREE.Material, bevel = 0.002) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(shape.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -deep / 2); return mesh(g, m); };
export const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); if (o.length) g.add(...o); return g; };
const moved = (o: THREE.Object3D, at: V3) => { const g = group(o); o.position.set(...at); return g; };
const TURNED: V3 = [0, 0, Math.PI / 2], ASIDE: V3 = [Math.PI / 2, 0, 0];
/** A soft page with a slight bend: wide in z, high in y, seen from +x. */
export const sheet = (h: number, w: number, m: THREE.Material, bend = 0.02) => { const g = new THREE.PlaneGeometry(w, h, 12, 6); g.rotateY(Math.PI / 2); const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setX(i, bend * Math.cos((p.getZ(i) / w) * Math.PI)); g.computeVertexNormals(); m.side = THREE.DoubleSide; return mesh(g, m); };
/** Lines of writing, too small to read, as thin strips on the +x side. */
export const writing = (n: number, w: number, step: number, top: number, x = 0.0015, m = mat("#5B5750", 0.9)) => Array.from({ length: n }, (_, i) => { const l = w * (i % 4 === 3 ? 0.6 : 0.94 - 0.1 * ((i * 7) % 3)); return box(0.0006, step * 0.2, l, m, [x, top - i * step, (w - l) / 2], undefined, 0.0002); });

/** Behind a shield: a bar for the fist. Its front is +y and up is +x. */
export const bar = (wide: number, c: string, up = 0) => moved(group(rod(0.0135, 0.0135, wide, mat(c, 0.75), [0, -BAR, 0], TURNED), ...[1, -1].map(s => box(0.022, BAR, 0.028, mat(c, 0.75), [s * wide / 2, -BAR / 2, 0], undefined, 0.005))), [up, 0, 0]);

export type Moment = { rig: Rig; pose: Pose; e: number; t: number; /** Height of a table top. */ desk: number; /** Skin, for a baby that is carried. */ skin: string };
/** A shield on someone's arm. The straps of one that is worn go to the forearm and the fist, wherever those are behind it. */
export function wear(o: THREE.Object3D, i: number, m: Omit<Moment, "skin">, strap: boolean, above: number) {
  const f = shieldAt(m.rig, m.pose, i, strap, above); o.position.copy(f.at); o.quaternion.copy(f.turn);
  const s = o.getObjectByName("straps"); if (!s) return;
  const back = f.turn.clone().invert(), here = (v: THREE.Vector3) => v.sub(f.at).applyQuaternion(back), arm = forearm(m.rig, m.pose, i), h = palmOf(m.rig, m.pose, i), [loop, bar, a, b, c] = s.children as [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D];
  loop.position.copy(here(new THREE.Vector3(0, 0.15, 0).applyQuaternion(arm.turn).add(arm.at))); loop.quaternion.copy(back).multiply(arm.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...ASIDE)));
  const near = loop.position.clone(); near.y += 0.045; stretch(c, near, near.clone().setY(0));
  const grip = gripOf(m.rig, m.pose, i, 0.011); bar.position.copy(here(grip.clone())); bar.quaternion.copy(back).multiply(basis(h.palm, h.up));
  // From both ends of the grip to the wood.
  [a, b].forEach((post, k) => { const end = here(grip.clone().addScaledVector(h.up, k ? 0.062 : -0.062)); stretch(post, end, end.clone().setY(0.0)); });
}
export type Thing = { object: THREE.Object3D; put: (o: THREE.Object3D, i: number, m: Moment) => void };
const set = (o: THREE.Object3D, f: Frame) => { o.position.copy(f.at); o.quaternion.copy(f.turn); };
const stretch = (o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.copy(basis(new THREE.Vector3(0.2, 0, 1), d)); o.scale.y = Math.max(1e-3, d.length()); };
export const inFist = (object: THREE.Object3D): Thing => ({ object, put: (o, i, m) => {
  const f = fist(m.rig, m.pose, i, o.userData.round as number | undefined); set(o, f); if (!o.userData.pole) return;
  // A long shaft lies in both hands when the other one is on it too, and is held nearer to its foot than when it stands.
  const up = palmOf(m.rig, m.pose, i).up, d = gripOf(m.rig, m.pose, i ? 0 : 1, o.userData.round as number).sub(f.at).normalize(), way = d.dot(up) > 0.8 ? d : up; o.quaternion.copy(basis(UP, way)); o.position.addScaledVector(way, 0.6);
} });
const inPalm = (object: THREE.Object3D): Thing => ({ object, put: (o, i, m) => set(o, flat(m.rig, m.pose, i)) });
const inFingers = (object: THREE.Object3D): Thing => ({ object, put: (o, i, m) => set(o, pinch(m.rig, m.pose, i)) });
const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(1, 0, 0);
/** Stays level whatever the hand does. */
const level = (object: THREE.Object3D, part: "middle" | "tip" = "middle", up = 0.02): Thing => ({ object, put: (o, i, m) => { const h = palmOf(m.rig, m.pose, i); o.position.copy(h[part]).addScaledVector(h.palm, up); o.quaternion.identity(); } });

const MAKE: Record<PropKind, (skin: string) => Thing> = {
  phone: () => ({ object: group(box(0.009, 0.15, 0.072, mat(BLACK, 0.25, 0.4), [-0.006, 0.02, 0], undefined, 0.004), box(0.0012, 0.138, 0.064, mat("#26384A", 0.12, 0.1, { emissive: "#7FA6C8", emissiveIntensity: 0.35 }), [-0.0008, 0.02, 0], undefined, 0.0005)), put: (o, i, m) => { const h = palmOf(m.rig, m.pose, i), k = h.long / 0.113; o.position.copy(h.wrist).addScaledVector(h.fingers, PHONE.hold[0] * k).addScaledVector(h.palm, PHONE.hold[1] * k); o.quaternion.copy(basis(h.palm, h.fingers.clone().multiplyScalar(Math.cos(o.userData.slant as number)).addScaledVector(h.up, Math.sin(o.userData.slant as number)))); } }),
  binoculars: () => ({ object: group(...[1, -1].flatMap(s => [rod(0.026, 0.021, 0.1, mat(BLACK, 0.55), [0.09, 0, 0.034 * s], TURNED), rod(0.029, 0.029, 0.018, mat(IRON, 0.4, 0.5), [0.145, 0, 0.034 * s], TURNED), rod(0.017, 0.019, 0.02, mat(BLACK, 0.7), [0.03, 0, 0.034 * s], TURNED), rod(0.024, 0.024, 0.002, mat("#2B4B66", 0.05, 0.2), [0.155, 0, 0.034 * s], TURNED)]), box(0.05, 0.014, 0.03, mat(IRON, 0.5, 0.4), [0.085, 0.008, 0])), put: (o, _, m) => { lifted(o, m, [0.109, 0, 0]); o.scale.z = Math.abs(m.rig.eyes[0]!.middle.z) / 0.034; } }),
  spyglass: () => ({ object: group(rod(0.017, 0.017, 0.16, mat(BRASS, 0.3, 0.8), [0.1, 0, 0], TURNED), rod(0.021, 0.021, 0.16, mat(DARK_WOOD, 0.5), [0.25, 0, 0], TURNED), rod(0.026, 0.026, 0.16, mat(BRASS, 0.3, 0.8), [0.4, 0, 0], TURNED), rod(0.029, 0.029, 0.015, mat(BRASS, 0.25, 0.9), [0.48, 0, 0], TURNED)), put: (o, i, m) => { lifted(o, m, [0.204, 0, 0]); const e = m.rig.eyes[0]!.middle; o.position.add(new THREE.Vector3(0, 0, Math.abs(e.z) * (i ? -1 : 1)).applyQuaternion(o.quaternion)); } }),
  camera: () => ({ object: group(box(0.055, 0.085, 0.135, mat(BLACK, 0.6), [0.09, -0.012, 0], undefined, 0.01), box(0.04, 0.03, 0.045, mat(BLACK, 0.6), [0.09, 0.04, 0], undefined, 0.006), rod(0.034, 0.034, 0.06, mat("#2A2B2D", 0.4, 0.3), [0.145, -0.014, 0], TURNED), rod(0.028, 0.028, 0.003, mat("#1E3550", 0.03, 0.3), [0.176, -0.014, 0], TURNED), rod(0.007, 0.007, 0.012, mat(STEEL, 0.3, 0.8), [0.09, 0.035, 0.045])), put: (o, _, m) => lifted(o, m, [0.134, -0.017, 0]) }),
  flask: () => inFist(group(lathe([[0, -0.09], [0.048, -0.09], [0.05, -0.08], [0.017, 0.0], [0.016, 0.055], [0.02, 0.06]], new THREE.MeshPhysicalMaterial({ color: "#DCEBEF", roughness: 0.06, transparent: true, opacity: 0.35, depthWrite: false })), lathe([[0, -0.086], [0.046, -0.086], [0.033, -0.05], [0, -0.05]], mat("#3F8FB0", 0.15)))),
  beaker: () => inFist(group(lathe([[0, -0.06], [0.034, -0.06], [0.036, -0.055], [0.036, 0.05], [0.04, 0.055]], new THREE.MeshPhysicalMaterial({ color: "#DCEBEF", roughness: 0.06, transparent: true, opacity: 0.35, depthWrite: false })), lathe([[0, -0.056], [0.033, -0.056], [0.033, -0.02], [0, -0.02]], mat("#3F8FB0", 0.15)))),
  cup: () => inFist(moved(group(lathe([[0, -0.045], [0.026, -0.045], [0.034, -0.03], [0.039, 0.045], [0.036, 0.045], [0.031, -0.026], [0, -0.034]], mat("#E9E4DA", 0.35)), mesh(new THREE.TorusGeometry(0.03, 0.0055, 10, 28), mat("#E9E4DA", 0.35), [-0.052, 0.002, 0]), lathe([[0, 0.028], [0.036, 0.028]], mat("#3B2417", 0.2))), [0.082, 0, 0])),
  glass: () => inFist(moved(group(lathe([[0.03, -0.095], [0.028, -0.092], [0.005, -0.088], [0.0045, -0.01], [0.03, 0.015], [0.037, 0.05], [0.032, 0.085]], new THREE.MeshPhysicalMaterial({ color: "#EEF4F6", roughness: 0.04, transparent: true, opacity: 0.4, depthWrite: false })), lathe([[0, -0.004], [0.027, 0.016], [0.034, 0.045], [0, 0.045]], mat("#7E1B2B", 0.15))), [0, 0.048, 0])),
  tool: () => inFist(group(rod(0.013, 0.012, 0.22, mat(WOOD, 0.75), [0, 0.02, 0]), rod(0.008, 0.008, 0.05, mat(STEEL, 0.4, 0.8), [0, 0.15, 0]), box(0.022, 0.05, 0.03, mat(STEEL, 0.35, 0.85), [0, 0.19, 0]), box(0.014, 0.03, 0.05, mat(STEEL, 0.35, 0.85), [0, 0.215, 0.012]))),
  hammer: () => inFist(group(rod(0.014, 0.016, 0.42, mat(WOOD, 0.75), [0, 0.13, 0]), box(0.13, 0.055, 0.055, mat(IRON, 0.5, 0.75), [0, 0.33, 0], undefined, 0.008))),
  gavel: () => inFist(group(rod(0.009, 0.011, 0.22, mat(DARK_WOOD, 0.4), [0, 0.07, 0]), rod(0.028, 0.028, 0.09, mat(DARK_WOOD, 0.35), [0, 0.18, 0], TURNED), rod(0.03, 0.03, 0.01, mat(BRASS, 0.3, 0.8), [0, 0.18, 0], TURNED))),
  mic: () => inFist(group(rod(0.011, 0.015, 0.15, mat(BLACK, 0.5, 0.2), [0, 0.01, 0]), rod(0.02, 0.02, 0.012, mat(STEEL, 0.35, 0.8), [0, 0.09, 0]), ball(0.025, mat("#55585B", 0.55, 0.6), [0, 0.115, 0]))),
  megaphone: () => ({ object: group(lathe([[0.022, 0.02], [0.028, 0.09], [0.05, 0.2], [0.1, 0.3], [0.105, 0.3]], mat("#E8E4DA", 0.45)), rod(0.024, 0.024, 0.03, mat("#B53A32", 0.45), [0, 0.03, 0]), mesh(new THREE.TorusGeometry(0.103, 0.006, 10, 40), mat("#B53A32", 0.45), [0, 0.3, 0], ASIDE), box(0.13, 0.028, 0.026, mat("#2A2C2F", 0.6), [0.095, 0.13, 0], undefined, 0.011)), put: (o, _, m) => { const f = onHead(m.rig, m.pose, "mouth"); o.position.copy(f.at); o.quaternion.copy(f.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2))); } }),
  cash: () => inPalm(group(...[-2, -1, 0, 1, 2].map(k => { const b = group(box(0.0012, 0.155, 0.066, mat(k % 2 ? "#9DB08C" : "#B3BF9C", 0.85), [0, 0.03, 0], undefined, 0.0005), box(0.0004, 0.05, 0.036, mat("#6F8463", 0.9), [0.0009, 0.03, 0], undefined, 0.0001)); b.rotation.x = k * 0.14; b.position.x = 0.002 + k * 0.0016; return b; }))),
  ballot: () => inFingers(group(box(0.001, 0.13, 0.09, mat(PAPER, 0.9), [0, -0.05, 0], undefined, 0.0004), ...writing(5, 0.06, 0.018, -0.02, 0.0012))),
  bill: () => ({ object: group(sheet(0.27, 0.19, mat(PAPER, 0.9), 0.012), ...writing(11, 0.14, 0.017, 0.07, 0.013), box(0.0008, 0.018, 0.075, mat("#B23A34", 0.8), [0.0135, 0.105, 0], undefined, 0.0003)), put: (o, _, m) => page(o, m, 0.05) }),
  map: () => ({ object: group(sheet(0.34, 0.46, mat("#D9C79C", 0.92), 0.03), ...([[-0.1, 0.05, 0.09], [0.06, -0.03, 0.12], [0.14, 0.08, 0.05]] as const).map(([z, y, r]) => { const l = ball(r * 0.6, mat("#8E9C6A", 0.95), [0.028 * Math.cos((z / 0.46) * Math.PI) + 0.0005, y, z], [0.006, 0.7, 1]); return l; }), box(0.0008, 0.004, 0.2, mat("#A33A2C", 0.9), [0.031, 0.02, -0.01], [0.5, 0, 0], 0.0003)), put: (o, _, m) => page(o, m, 0.08) }),
  book: () => ({ object: group(...[1, -1].flatMap(s => { const a = group(box(0.004, 0.215, 0.145, mat("#6B2A2A", 0.7), [-0.012, 0, 0.074 * s], undefined, 0.0018), box(0.014, 0.205, 0.138, mat(PAPER, 0.92), [-0.002, 0, 0.071 * s], undefined, 0.002), ...writing(10, 0.1, 0.017, 0.08, 0.0055).map(w => { w.position.z += 0.071 * s; return w; })); a.rotation.y = -0.2 * s; return [a]; })), put: (o, _, m) => page(o, m, 0.05) }),
  pen: () => inFingers(group(rod(0.0042, 0.0042, 0.13, mat("#26303C", 0.35), [0, 0.035, 0]), rod(0.0008, 0.0042, 0.016, mat(STEEL, 0.3, 0.8), [0, -0.038, 0]))),
  paper: () => ({ object: group(box(0.21, 0.003, 0.155, mat(PAPER, 0.9), [0, 0, 0], undefined, 0.001), box(0.225, 0.006, 0.17, mat(DARK_WOOD, 0.6), [0, -0.005, 0], undefined, 0.002), ...Array.from({ length: 6 }, (_, i) => box(0.003, 0.0006, 0.11 - 0.02 * (i % 3), mat("#5B5750", 0.9), [0.07 - i * 0.022, 0.0019, 0], undefined, 0.0002))), put: (o, i, m) => { const h = palmOf(m.rig, m.pose, i); o.position.copy(h.middle).addScaledVector(h.palm, 0.004).addScaledVector(h.fingers, 0.02); o.quaternion.copy(basis(FRONT, h.palm.y > 0.3 ? h.palm : UP)); } }),
  laptop: () => ({ object: group(box(0.23, 0.014, 0.32, mat("#8E9297", 0.4, 0.6), [0, 0.007, 0], undefined, 0.005), box(0.1, 0.002, 0.28, mat("#2A2C2F", 0.7), [0.03, 0.015, 0], undefined, 0.001), (() => { const s = group(box(0.008, 0.21, 0.32, mat("#8E9297", 0.4, 0.6), [0, 0.105, 0], undefined, 0.003), box(0.001, 0.19, 0.3, mat("#1F3448", 0.2, 0, { emissive: "#86AFCF", emissiveIntensity: 0.4 }), [-0.0046, 0.108, 0], undefined, 0.0004)); s.position.set(0.115, 0.012, 0); s.rotation.z = -0.28; return s; })()), put: () => undefined }),
  sign: () => ({ object: group(rod(0.014, 0.014, 1.0, mat(WOOD, 0.85), [0, 0.2, 0]), box(0.012, 0.34, 0.52, mat("#E8E1D0", 0.85), [0.02, 0.72, 0], undefined, 0.004), box(0.002, 0.05, 0.36, mat("#A8322C", 0.85), [0.028, 0.79, 0], undefined, 0.0008), box(0.002, 0.05, 0.28, mat("#2E2C2A", 0.85), [0.028, 0.69, 0], undefined, 0.0008)), put: (o, _, m) => { const b = between(m.rig, m.pose, 0.014); o.position.copy(b.at); o.quaternion.copy(basis(FRONT, b.right.clone().sub(b.left).multiplyScalar(b.right.y > b.left.y ? 1 : -1))); } }),
  // By the crossbar at its top, and further down by the shaft.
  shovel: () => ({ object: group(rod(0.016, 0.016, 1.02, mat(WOOD, 0.8), [0, -0.55, 0]), rod(0.0125, 0.0125, 0.125, mat(WOOD, 0.8), [0, 0, 0], ASIDE), ...[1, -1].map(k => rod(0.008, 0.01, 0.085, mat(IRON, 0.5, 0.7), [0, -0.03, 0.034 * k], [0.78 * k, 0, 0])), (() => { const b = plate([[-0.085, 0], [0.085, 0], [0.09, -0.16], [0.05, -0.25], [0, -0.28], [-0.05, -0.25], [-0.09, -0.16]], 0.005, mat(IRON, 0.5, 0.7)); b.rotation.y = Math.PI / 2; b.position.y = -1.01; return b; })()), put: (o, h, m) => { const b = handsOf(m, h, 0.0145), L = 1.29; o.position.copy(b.near); o.quaternion.copy(basis(FRONT, b.near.clone().sub(b.far))); const tip = new THREE.Vector3(0, -L, 0).applyQuaternion(o.quaternion).add(o.position); if (tip.y < -0.06) { const want = Math.max(-1, (-0.06 - o.position.y) / L), d = b.far.clone().sub(b.near).setY(0).normalize(), c = Math.sqrt(1 - want * want); o.quaternion.copy(basis(FRONT, new THREE.Vector3(-d.x * c, -want, -d.z * c))); } } }),
  fan: () => inFist((() => { const w = mat("#C9A15E", 0.85), g = group(rod(0.007, 0.007, 0.13, mat(WOOD, 0.8), [0, 0.02, 0])); const s = plate(Array.from({ length: 25 }, (_, i) => { const a = -0.35 + ((Math.PI + 0.7) * i) / 24; return [Math.cos(a) * 0.115, 0.17 + Math.sin(a) * 0.115] as const; }), 0.003, w, 0.001); s.rotation.y = Math.PI / 2; g.add(s, ...Array.from({ length: 5 }, (_, i) => box(0.0048, 0.15, 0.0022, mat("#A67E40", 0.9), [0, 0.07 + 0.075 * Math.cos(0.3 * (i - 2)), 0.075 * Math.sin(0.3 * (i - 2))], [0.3 * (i - 2), 0, 0], 0.0008))); return g; })()),
  baby: skin => ({ object: (() => {
    // Wrapped in a blanket: x is up out of the arms, y goes from the head to the feet.
    const cloth = mat("#CFE0E4", 0.92), trim = mat("#7FA9B4", 0.9), face = mat(skin, 0.6), g = group();
    const wrap = lathe([[0, -0.045], [0.045, -0.045], [0.075, 0], [0.085, 0.07], [0.078, 0.16], [0.056, 0.25], [0.028, 0.3], [0, 0.305]], cloth); wrap.scale.x = 0.86;
    const hood = ball(0.072, cloth, [-0.016, -0.085, 0], [0.86, 1.05, 1.08]), head = ball(0.062, face, [0.014, -0.085, 0], [0.94, 1.06, 0.95]);
    g.add(wrap, hood, head, ball(0.0085, face, [0.073, -0.076, 0]), box(0.002, 0.0022, 0.016, mat("#9C5048", 0.6), [0.071, -0.055, 0], undefined, 0.0008));
    for (const s of [1, -1]) g.add(mesh(new THREE.TorusGeometry(0.009, 0.0016, 6, 14, Math.PI), mat("#3A251B", 0.8), [0.069, -0.09, 0.021 * s], [0, Math.PI / 2, 0]), ball(0.013, face, [0.06, -0.068, 0.027 * s]));
    // The edge of the blanket crosses over the chest, and a band holds it.
    const edge = mesh(new THREE.TorusGeometry(0.083, 0.005, 8, 40), trim, [0, 0.075, 0], [Math.PI / 2, 0.42, 0]), band = mesh(new THREE.TorusGeometry(0.076, 0.007, 8, 40), trim, [0, 0.17, 0], ASIDE); edge.scale.set(0.9, 1.06, 1); band.scale.set(0.87, 1.02, 1.6);
    g.add(edge, band); return g;
  })(), put: (o, i, m) => {
    // The head lies in the bend of the elbow and is held up, the face to the one who carries it.
    const f = forearm(m.rig, m.pose, i), e = m.pose.at[bone(`lowerarm01.${i ? "L" : "R"}`)]!, y = f.at.clone().sub(e).normalize(); y.y = 0; y.normalize().add(new THREE.Vector3(0, -0.34, i ? 0.55 : -0.55)).normalize();
    o.position.copy(e).lerp(f.at, 0.4).add(new THREE.Vector3(0.045, 0.1, 0)); o.quaternion.copy(basis(new THREE.Vector3(0.1, 1, i ? 0.25 : -0.25), y));
  } }),
  plate: () => level(group(lathe([[0, 0], [0.06, 0.001], [0.105, 0.014], [0.103, 0.017], [0.058, 0.006], [0, 0.005]], mat("#C9BFA8", 0.5)), ball(0.045, mat("#F3EFE3", 0.95), [0.02, 0.012, 0.01], [1, 0.62, 1]), ball(0.03, mat("#8A4B2A", 0.7), [-0.035, 0.013, 0.025], [1.2, 0.5, 0.8]), ball(0.022, mat("#5C7A35", 0.8), [-0.03, 0.013, -0.035], [1.2, 0.5, 0.8]))),
  mango: () => level(ball(0.036, mat("#E2A32E", 0.45), [0, 0, 0], [1.25, 0.95, 0.85]), "tip", 0.01),
  seedlings: () => ({ object: group(...Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = 0.004 * Math.sqrt(i), b = rod(0.0022, 0.0007, 0.24, mat(i % 3 ? "#5E8E32" : "#78A744", 0.8), [Math.cos(a) * r * 1.8, 0.08, Math.sin(a) * r * 1.8], [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16]); return b; }), ball(0.018, mat("#5A4632", 1), [0, -0.05, 0])), put: (o, i, m) => { o.position.copy(gripOf(m.rig, m.pose, i, 0.017)); o.quaternion.identity(); } }),
  sack: () => ({ object: group(ball(0.17, mat("#B79A6B", 0.97), [0, 0.105, 0], [0.95, 0.66, 1.5]), mesh(new THREE.TorusGeometry(0.085, 0.02, 10, 30), mat("#D7CDB8", 0.95), [0, 0.0, 0], ASIDE), rod(0.03, 0.045, 0.05, mat("#A98C5E", 0.97), [0, 0.11, 0.26], [1.3, 0, 0])), put: (o, _, m) => { const f = onHead(m.rig, m.pose, "crown"); o.position.copy(f.at).add(new THREE.Vector3(0, 0.012, 0)); o.quaternion.copy(basis(FRONT, UP)); } }),
  "bell-rope": () => ({ object: group(rod(0.011, 0.011, 2.6, mat(ROPE, 0.95), [0, 1.1, 0]), ball(0.02, mat("#8C2F2F", 0.9), [0, -0.22, 0], [1, 1.8, 1])), put: (o, _, m) => { const b = between(m.rig, m.pose, 0.011); o.position.copy(b.at); o.quaternion.identity(); } }),
  cuffs: () => ({ object: group(mesh(new THREE.TorusGeometry(0.034, 0.005, 10, 30), mat(STEEL, 0.25, 0.9)), mesh(new THREE.TorusGeometry(0.034, 0.005, 10, 30), mat(STEEL, 0.25, 0.9)), rod(0.005, 0.005, 1, mat(STEEL, 0.25, 0.9))), put: (o, _, m) => {
    const w = [0, 1].map(i => forearm(m.rig, m.pose, i)), at = w.map(f => f.at.clone().add(new THREE.Vector3(0, 0.025, 0).applyQuaternion(f.turn)));
    [0, 1].forEach(i => { const c = o.children[i]!; c.position.copy(at[i]!); c.quaternion.copy(w[i]!.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))); }); stretch(o.children[2]!, at[0]!, at[1]!);
  } }),
  oar: () => ({ object: group(...[0, 1].map(() => group(rod(0.016, 0.016, 1.62, mat(WOOD, 0.75), [0, 0.75, 0]), box(0.02, 0.42, 0.13, mat(WOOD, 0.75), [0, 1.7, 0], undefined, 0.009)))), put: (o, _, m) => [0, 1].forEach(i => { const c = o.children[i]!; c.position.copy(gripOf(m.rig, m.pose, i, 0.016)); c.quaternion.copy(basis(FRONT, palmOf(m.rig, m.pose, i).up.negate())); }) }),
  rope: () => ({ object: group(rod(0.012, 0.012, 1, mat(ROPE, 0.95)), rod(0.012, 0.012, 1, mat(ROPE, 0.95)), rod(0.012, 0.009, 1, mat(ROPE, 0.95))), put: (o, _, m) => { const b = between(m.rig, m.pose, 0.012), d = b.right.clone().sub(b.left), [near, far] = d.x > 0 ? [b.left, b.right] : [b.right, b.left]; stretch(o.children[0]!, near, far); stretch(o.children[1]!, far, new THREE.Vector3(far.x + 1.5, Math.max(0.25, far.y - 0.12), 0)); stretch(o.children[2]!, near, near.clone().add(new THREE.Vector3(-0.08, -0.32, 0.03))); } }),
  pole: () => ({ object: rod(0.016, 0.016, 2.2, mat(STEEL, 0.25, 0.85)), put: (o, i, m) => { o.position.copy(gripOf(m.rig, m.pose, i, 0.016)).setY(1.1); o.quaternion.identity(); } }),
  box: () => ({ object: box(0.32, 0.26, 1, mat("#B58A56", 0.9), [0, 0, 0], undefined, 0.006), put: (o, _, m) => { const b = between(m.rig, m.pose); o.position.copy(b.at).add(new THREE.Vector3(0.05, 0.045, 0)); o.scale.z = Math.max(0.2, Math.abs(b.right.z - b.left.z) - 0.045); o.quaternion.identity(); } }),
  sword: () => inFist(group(rod(0.013, 0.014, 0.13, mat(DARK_WOOD, 0.7), [0, 0, 0]), box(0.03, 0.014, 0.12, mat(BRASS, 0.35, 0.8), [0, 0.075, 0], [0, Math.PI / 2, 0]), ball(0.018, mat(BRASS, 0.35, 0.8), [0, -0.075, 0]), (() => { const b = plate([[-0.019, 0], [0.019, 0], [0.018, 0.56], [0.006, 0.68], [-0.012, 0.6], [-0.018, 0.4]], 0.0035, mat("#C3C8CC", 0.22, 0.9), 0.0015); b.position.y = 0.08; return b; })())),
  gun: () => ({ object: group(rod(0.0105, 0.0095, 0.78, mat(IRON, 0.4, 0.8), [0.52, 0.03, 0], TURNED), box(0.62, 0.04, 0.034, mat(DARK_WOOD, 0.55), [0.36, 0.008, 0], undefined, 0.012), (() => { const s = plate([[-0.345, -0.13], [-0.335, -0.015], [-0.1, 0.026], [0.08, 0.03], [0.08, -0.02], [-0.08, -0.03]], 0.026, mat(DARK_WOOD, 0.55), 0.006); return s; })(), box(0.09, 0.03, 0.022, mat(IRON, 0.4, 0.8), [0.06, 0.03, 0]), mesh(new THREE.TorusGeometry(0.022, 0.0025, 8, 20), mat(IRON, 0.4, 0.8), [0.03, -0.03, 0]), rod(0.004, 0.002, 0.018, mat(IRON, 0.4, 0.8), [0.88, 0.047, 0])), put: (o, h, m) => { const b = handsOf(m, h, 0.02), d = b.far.clone().sub(b.near).normalize(); o.position.copy(b.near).addScaledVector(d, o.userData.own ? 0.05 : 0); const z = new THREE.Vector3().crossVectors(d, UP).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().normalize(), new THREE.Vector3().crossVectors(z, d).normalize(), z)); } }),
  shield: () => ({ object: (() => { const g = group(bar(0.16, DARK_WOOD), lathe([[0, 0.05], [0.12, 0.044], [0.24, 0.022], [0.3, 0], [0.3, -0.01], [0.24, 0.012], [0, 0.04]], mat(WOOD, 0.75)), mesh(new THREE.TorusGeometry(0.3, 0.011, 10, 60), mat(IRON, 0.45, 0.8), [0, -0.003, 0], ASIDE), ball(0.065, mat(IRON, 0.4, 0.85), [0, 0.045, 0], [1, 0.55, 1])); for (let i = 0; i < 10; i++) g.add(ball(0.009, mat(IRON, 0.4, 0.85), [Math.cos(i * 0.628) * 0.27, 0.014, Math.sin(i * 0.628) * 0.27])); return g; })(), put: (o, i, m) => wear(o, i, m, o.userData.strap === true, (o.userData.above as number | undefined) ?? 0) }),
  bow: () => ({ object: (() => {
    const limb = (s: number) => { const c = new THREE.CatmullRomCurve3([[0, 0.05 * s, 0], [0.02, 0.22 * s, 0], [-0.03, 0.45 * s, 0], [-0.12, 0.62 * s, 0]].map(p => new THREE.Vector3(...(p as [number, number, number])))); return mesh(new THREE.TubeGeometry(c, 24, 0.0105, 10), mat(DARK_WOOD, 0.5)); };
    const string = () => rod(0.0016, 0.0016, 1, mat("#D8CDB4", 0.8)), arrow = group(rod(0.0042, 0.0042, 0.74, mat("#A8814F", 0.7), [0, 0.37, 0]), mesh(new THREE.ConeGeometry(0.011, 0.04, 4), mat(IRON, 0.4, 0.8), [0, 0.76, 0]), ...[0, 1, 2].map(k => { const f = box(0.0012, 0.08, 0.022, mat("#D9D2C3", 0.9), [0, 0.06, 0.012], undefined, 0.0004), g = group(f); g.rotation.y = k * 2.094; return g; }));
    return group(group(limb(1), limb(-1), rod(0.015, 0.015, 0.12, mat("#5A3A24", 0.85))), string(), string(), arrow);
  })(), put: (o, i, m) => {
    const grip = gripOf(m.rig, m.pose, i, 0.0155), shelf = grip.clone().addScaledVector(palmOf(m.rig, m.pose, i).up, 0.052).add(new THREE.Vector3(0, 0, i ? -0.017 : 0.017)), other = palmOf(m.rig, m.pose, i ? 0 : 1), [bow, a, b, arrow] = o.children as [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D], drawn = o.userData.drawn as boolean;
    const aim = drawn || !o.userData.aim ? shelf.clone().sub(other.tip).normalize() : FRONT.clone();
    if (!drawn) aim.set(1, 0.06, -0.02).normalize();
    const up = UP.clone().addScaledVector(aim, -aim.y).normalize(); bow.position.copy(grip); bow.quaternion.copy(basis(aim, up));
    const ends = [1, -1].map(s => new THREE.Vector3(-0.12, 0.62 * s, 0).applyQuaternion(bow.quaternion).add(bow.position)), rest = ends[0]!.clone().add(ends[1]!).multiplyScalar(0.5);
    const nock = drawn ? other.tip.clone() : rest.clone().add(shelf).sub(grip).addScaledVector(aim, 0.02 * Math.sin(m.e * 70) * Math.exp(-m.e * 14));
    stretch(a, ends[0]!, nock); stretch(b, nock, ends[1]!);
    // Loosed: it is gone in a third of a second.
    const flown = drawn ? 0 : m.e * 26; arrow.visible = drawn || (o.userData.flies === true && m.e < 0.32);
    arrow.position.copy(nock).addScaledVector(aim, flown); arrow.quaternion.copy(basis(up, aim));
  } }),
  pistol: () => ({ object: group(box(0.17, 0.026, 0.022, mat(IRON, 0.35, 0.8), [0.07, 0.035, 0], undefined, 0.005), rod(0.007, 0.007, 0.05, mat(BLACK, 0.4, 0.6), [0.165, 0.038, 0], TURNED), box(0.036, 0.1, 0.026, mat(DARK_WOOD, 0.55), [-0.004, -0.02, 0], [0, 0, -0.2], 0.008), mesh(new THREE.TorusGeometry(0.016, 0.002, 8, 18), mat(IRON, 0.4, 0.8), [0.04, 0.008, 0])), put: (o, i, m) => { const h = palmOf(m.rig, m.pose, i), z = new THREE.Vector3().crossVectors(h.fingers, h.up).normalize(); o.position.copy(gripOf(m.rig, m.pose, i, 0.0155)).addScaledVector(h.up, 0.018).addScaledVector(h.fingers, 0.004); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(h.fingers, h.up, z)); } }),
  watch: () => ({ object: group(mesh(new THREE.TorusGeometry(0.031, 0.006, 10, 36), mat("#4A3325", 0.7), [0, 0, 0], ASIDE), rod(0.018, 0.018, 0.009, mat(STEEL, 0.25, 0.85), [-0.033, 0, 0], TURNED), rod(0.015, 0.015, 0.001, mat("#F0EDE4", 0.4), [-0.038, 0, 0], TURNED), box(0.0008, 0.011, 0.0014, mat(BLACK), [-0.0388, 0.004, 0], undefined, 0.0003), box(0.0008, 0.0014, 0.008, mat(BLACK), [-0.0388, 0, 0.003], undefined, 0.0003)), put: (o, i, m) => { const f = forearm(m.rig, m.pose, i); set(o, f); o.position.add(new THREE.Vector3(0, 0.035, 0).applyQuaternion(f.turn)); } }),
  steering: () => ({ object: group(mesh(new THREE.TorusGeometry(0.175, 0.012, 14, 60), mat(BLACK, 0.6), [0, 0, 0], [0, Math.PI / 2, 0]), ...[0, 2.1, 4.2].map(a => rod(0.008, 0.008, 0.17, mat(IRON, 0.5, 0.6), [0, 0.085 * Math.cos(a), 0.085 * Math.sin(a)], [a, 0, 0])), rod(0.03, 0.03, 0.03, mat(IRON, 0.5, 0.6), [0, 0, 0], TURNED), rod(0.018, 0.022, 1.1, mat(IRON, 0.5, 0.6), [0.2, -0.5, 0], [0, 0, 0.36])), put: (o, _, m) => { o.children[0]!.parent!.userData.turn = 0.5 * Math.sin(m.t * 0.9); for (let k = 1; k < 4; k++) { const a = [0, 2.1, 4.2][k - 1]! - 0.5 * Math.sin(m.t * 0.9); o.children[k]!.position.set(0, 0.085 * Math.cos(a), 0.085 * Math.sin(a)); o.children[k]!.rotation.set(a, 0, 0); } } }),
};
/** The palms: of the acting hand, and of the one that helps it. */
function handsOf(m: Moment, acting: number, radius: number) { const b = between(m.rig, m.pose, radius); return acting ? { near: b.left, far: b.right } : { near: b.right, far: b.left }; }
/** Something for the eyes: it comes up in the hands, which are round it at `held` from the eyes once it is there. */
function lifted(o: THREE.Object3D, m: Moment, held: V3) {
  const e = eyes(m.rig, m.pose); set(o, e);
  const off = between(m.rig, m.pose, 0.02).at.clone().sub(new THREE.Vector3(...held).applyQuaternion(o.quaternion).add(o.position)), far = Math.max(0, Math.min(1, (off.length() - 0.06) / 0.1));
  o.position.addScaledVector(off, far * far * (3 - 2 * far));
}
/** A page between two hands, facing the reader. */
function page(o: THREE.Object3D, m: Moment, up: number) {
  const b = between(m.rig, m.pose), e = eyes(m.rig, m.pose), side = b.right.clone().sub(b.left).normalize(), to = e.at.clone().sub(b.at); to.addScaledVector(side, -to.dot(side)).normalize();
  const y = new THREE.Vector3().crossVectors(side, to).normalize(); if (y.y < 0) y.negate();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(to, y, new THREE.Vector3().crossVectors(to, y))); o.position.copy(b.at).addScaledVector(y, up);
}

/** Seconds a thing takes to be there. */
const GROWS = 0.22;
/** A tool on its own, for someone whose work decides where it is: y runs from the grip to the working end of a hammer, and away from that of a shovel. */
export const toolOf = (kind: "shovel" | "hammer"): THREE.Object3D => MAKE[kind]("#B98560").object;

export class ActionProps {
  readonly root = new THREE.Group();
  private made = new Map<string, Thing>();
  constructor(private skin: string, private silhouette = false, /** Someone's own thing in place of what an action brings. */ private own: (kind: PropKind) => THREE.Object3D | undefined = () => undefined) { this.root.name = "props"; }
  /** `left`: the acting hand is the left one. `there` is how much of the action is in effect. */
  set(uses: readonly PropUse[], left: boolean, now: Omit<Moment, "skin">, there = 1, action = "", flies = true, kept = false) {
    const shown = new Set<string>(), count = new Map<string, number>();
    for (const u of uses) {
      const n = count.get(u.kind) ?? 0, key = `${u.kind}${n}`; count.set(u.kind, n + 1);
      if (u.when && !u.when(now.e)) continue;
      let thing = this.made.get(key);
      if (!thing) { thing = MAKE[u.kind](this.skin); thing.object.userData.round = FISTS[u.kind]; const mine = this.own(u.kind); if (mine) thing = { object: mine, put: thing.put }; if (this.silhouette) thing.object.traverse(o => { if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).color.set("#101114"); }); this.made.set(key, thing); this.root.add(thing.object); }
      const o = thing.object, hand = (u.by === "other" ? 1 : 0) ^ (left ? 1 : 0), m = { ...now, skin: this.skin };
      o.userData.slant = phoneSlant(action); o.userData.drawn = action !== "loose_arrow"; o.userData.flies = flies && action === "loose_arrow"; o.scale.setScalar(1);
      if (typeof u.by === "object") { o.position.set(u.by.at[0], u.by.at[1] === -1 ? now.desk : u.by.at[1], u.by.at[2] * (left ? -1 : 1)); o.quaternion.identity(); }
      thing.put(o, hand, m);
      const grown = Math.max(0, kept ? 1 : Math.min(1, now.e / GROWS)) * there; if (grown < 0.02) continue;
      o.scale.multiplyScalar(grown); shown.add(key);
    }
    for (const [k, t] of this.made) t.object.visible = shown.has(k);
  }
  dispose() { this.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
