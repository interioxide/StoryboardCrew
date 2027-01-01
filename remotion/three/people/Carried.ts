/** What a script puts in someone's hands: gifts, and things that are thrown. */
import * as THREE from "three";
import type { CharacterSpec } from "../../../src/script/scriptJson.js";
import type { Gift } from "../../lib/people/fromScript";
import { palmOf } from "../../lib/people/hold";
import type { Pose, Rig } from "../../lib/people/rig";
import { throwArc, throwObjects } from "../../lib/throwing";
import { ball, box, group, lathe, mat, mesh, rod } from "./ActionProps";

type Thrown = Exclude<NonNullable<CharacterSpec["throwObject"]>["kind"], "none">;
const GOLD = "#D9A93C", gold = () => mat(GOLD, 0.28, 0.9);
/** All stand on y 0 at their middle and are as wide as `GIFTS` says. */
const GIFT: Record<Gift["kind"], (c?: string) => THREE.Object3D> = {
  gold: c => group(box(0.13, 0.09, 0.2, mat(c ?? "#7A2A26", 0.5), [0, 0, 0], undefined, 0.004), ...[-0.085, 0, 0.085].map(z => box(0.134, 0.094, 0.014, gold(), [0, 0, z], undefined, 0.002)), box(0.012, 0.09, 0.2, mat(c ?? "#7A2A26", 0.5), [-0.08, 0.085, 0], [0, 0, 0.35], 0.004), box(0.01, 0.03, 0.026, gold(), [0.068, 0.012, 0], undefined, 0.003), ...Array.from({ length: 22 }, (_, i) => rod(0.0135, 0.0135, 0.003, gold(), [-0.045 + 0.09 * ((i * 0.618) % 1), 0.049 + 0.006 * (i % 3), -0.075 + 0.15 * ((i * 0.38197) % 1)], [0.5 * sinOf(i), 0, 0.5 * sinOf(i + 9)]))),
  frankincense: c => { const b = () => mat(c ?? "#C9962E", 0.3, 0.85); return group(lathe([[0, -0.07], [0.045, -0.07], [0.02, -0.045], [0.07, -0.02], [0.093, 0.02], [0.082, 0.04], [0.086, 0.044]], b()), lathe([[0.086, 0.044], [0.076, 0.07], [0.042, 0.095], [0.014, 0.106], [0, 0.107]], b()), ball(0.012, gold(), [0, 0.115, 0]), ...Array.from({ length: 8 }, (_, i) => ball(0.007, mat("#2E2110"), [0.068 * Math.cos(i * 0.785), 0.071, 0.068 * Math.sin(i * 0.785)], [0.6, 1.4, 0.6])), mesh(new THREE.TorusGeometry(0.089, 0.004, 8, 40), gold(), [0, 0.036, 0], [Math.PI / 2, 0, 0])); },
  myrrh: c => group(lathe([[0, -0.08], [0.045, -0.08], [0.075, -0.045], [0.088, 0.0], [0.064, 0.045], [0.03, 0.07], [0.027, 0.095], [0.04, 0.106], [0.034, 0.108]], mat(c ?? "#3F7F77", 0.32)), mesh(new THREE.TorusGeometry(0.0865, 0.005, 8, 40), gold(), [0, -0.006, 0], [Math.PI / 2, 0, 0]), mesh(new THREE.TorusGeometry(0.031, 0.004, 8, 30), gold(), [0, 0.074, 0], [Math.PI / 2, 0, 0]), ball(0.024, gold(), [0, 0.114, 0], [1, 0.8, 1])),
  "gift-box": c => { const p = () => mat(c ?? "#B8433A", 0.55), r = () => mat("#F2C14E", 0.4); return group(box(0.2, 0.13, 0.255, p(), [0, 0, 0]), box(0.21, 0.035, 0.265, p(), [0, 0.066, 0]), box(0.213, 0.168, 0.028, r(), [0, 0.001, 0], undefined, 0.001), box(0.028, 0.168, 0.268, r(), [0, 0.001, 0], undefined, 0.001), ...[-1, 1].map(s => { const t = mesh(new THREE.TorusGeometry(0.026, 0.007, 10, 28), r(), [0, 0.104, 0.028 * s], [0, Math.PI / 2, 0]); t.scale.set(1.2, 0.8, 1.6); return t; }), ball(0.011, r(), [0, 0.094, 0])); },
};
function sinOf(i: number) { return Math.sin(i * 12.9898); }
const stone = () => { const g = new THREE.IcosahedronGeometry(0.036, 2), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.13 * Math.sin(x * 90 + 1) * Math.cos(z * 70) + 0.08 * Math.sin(y * 120); p.setXYZ(i, x * k * 1.15, y * k * 0.85, z * k); } g.computeVertexNormals(); return g; };
const THROWN: Record<Thrown, (c?: string) => THREE.Object3D> = {
  stone: c => mesh(stone(), mat(c ?? "#8A847A", 0.95)),
  pouch: c => group(ball(0.04, mat(c ?? "#7A5232", 0.9), [0, -0.008, 0], [1, 0.9, 1]), lathe([[0.012, 0.024], [0.01, 0.034], [0.022, 0.05]], mat(c ?? "#7A5232", 0.9)), mesh(new THREE.TorusGeometry(0.012, 0.003, 8, 20), mat("#D8C08A", 0.9), [0, 0.032, 0], [Math.PI / 2, 0, 0])),
  ball: c => group(ball(0.04, mat(c ?? "#C8452E", 0.6)), mesh(new THREE.TorusGeometry(0.0402, 0.0012, 6, 40), mat("#F2EBDD", 0.8))),
  coin: c => group(rod(0.017, 0.017, 0.003, mat(c ?? GOLD, 0.25, 0.9)), mesh(new THREE.TorusGeometry(0.0165, 0.0012, 8, 30), mat(c ?? GOLD, 0.25, 0.9), [0, 0.0014, 0], [Math.PI / 2, 0, 0])),
  bottle: c => lathe([[0, -0.1], [0.03, -0.1], [0.032, -0.09], [0.032, 0.02], [0.013, 0.06], [0.012, 0.1], [0.015, 0.102], [0.015, 0.108], [0, 0.108]], mat(c ?? "#2F6B45", 0.12)),
};

export class Carried {
  readonly root = new THREE.Group();
  private made = new Map<string, THREE.Object3D>();
  constructor(private silhouette = false) { this.root.name = "carried"; }
  private get(key: string, make: () => THREE.Object3D) {
    let o = this.made.get(key);
    if (!o) { o = make(); if (this.silhouette) o.traverse(m => { if (m instanceof THREE.Mesh) (m.material as THREE.MeshStandardMaterial).color.set("#101114"); }); this.made.set(key, o); this.root.add(o); }
    o.visible = true; return o;
  }
  /** `reach` is how far a throw goes, in metres of this body. */
  set(gift: Gift | undefined, thrown: { spec: CharacterSpec["throwObject"]; e: number; reach: number; left: boolean } | undefined, rig: Rig, pose: Pose) {
    for (const o of this.made.values()) o.visible = false;
    if (gift) { const o = this.get(`gift ${gift.kind} ${gift.color}`, () => GIFT[gift.kind](gift.color)); o.position.set(...gift.at); o.rotation.set(0, -gift.turn, 0); }
    if (thrown && thrown.spec?.kind !== "none") {
      const kind = thrown.spec?.kind ?? "stone", hand = palmOf(rig, pose, thrown.left ? 1 : 0), side = thrown.left ? -1 : 1;
      throwObjects(thrown.e).forEach((p, i) => {
        const o = this.get(`throw ${kind} ${thrown.spec?.color} ${i}`, () => THROWN[kind](thrown.spec?.color));
        if (p.kind === "held") { o.position.copy(hand.middle).addScaledVector(hand.palm, 0.012); o.rotation.set(0, 0, 0); return; }
        // From where the hand opens, always the same place, so that no frame depends on another.
        const from: [number, number] = [rig.arm * 1.05, rig.hip + 0.76], u = p.kind === "flying" ? p.u : 1, [x, y] = throwArc(from, [from[0] + thrown.reach, 0.035], u, 0.28);
        o.position.set(x, y, 0.12 * side * (1 - u)); o.rotation.set(0, 0, -u * Math.PI * 4);
      });
    }
  }
  dispose() { this.root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
