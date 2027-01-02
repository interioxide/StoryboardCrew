/** The two outfits of the sample scene: Philippine everyday dress of the 1890s. Pure. */
import * as THREE from "three";
import { roomFor, type Drape } from "../drape.ts";
import { normalsOf } from "../figure.ts";
import { at, grow, heldBy, rimmed, slice, sliceBelow, strip, type At, type Garment, type Loop, type Shape, type Skin } from "../fit.ts";
import { mouthOf, skullOf } from "../hair.ts";
import { bone } from "../rig.ts";
import type { Fabric, Outfit, Piece } from "./pieces.ts";
import { armAt, band, FRONT, frontAt, held, joined, marksOf, on, round, smooth, tieAt, turned, UP, V, withRoom, wristAxis } from "./tools.ts";

/** Slippers with a closed toe on a thin sole. */
export function slippers(s: Shape, leather: Fabric, sole: number): { pieces: Piece[]; cover: Garment } {
  const toe = Math.max(...[0, 1].map(i => s.rig.tail[bone(`toe1-1.${i ? "L" : "R"}`)]!.x)), m = marksOf(s);
  const upper = grow(s, { inside: p => (p.y > m.ankle + 0.02 || p.arm > 0.1 ? -1 : Math.min(m.ankle * 0.98 + 0.02 - p.y - 0.62 * smooth(toe - 0.02, toe - 0.17, p.x) * (m.ankle - 0.02), p.x - (toe - 0.2))), ease: () => 0.0045, smooth: 14, gap: 0.002 });
  const soles = (["R", "L"] as const).map((side, i) => {
    const pts: THREE.Vector2[] = [];
    for (let k = 0; k < s.count; k++) { const p = at(s, k); if (p.side === i && p.y < 0.035 && p.arm < 0.1) pts.push(new THREE.Vector2(p.x, p.z)); }
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector2()).multiplyScalar(1 / pts.length), n = 40;
    // The outline of the foot, seen from below.
    const outline = Array.from({ length: n }, (_, a) => { const t = (a / n) * 2 * Math.PI, d = new THREE.Vector2(Math.cos(t), -Math.sin(t)); return c.clone().addScaledVector(d, Math.max(...pts.map(p => p.clone().sub(c)).filter(p => Math.abs(p.cross(d)) < 0.022).map(p => p.dot(d))) + 0.005); });
    const points: number[] = [], tris: number[] = [];
    for (const [grown, y] of [[-0.012, -sole], [0, -sole], [0.0015, -sole * 0.5], [0, 0.002], [-0.01, 0.003]] as const) for (const p of outline) { const o = p.clone().sub(c); o.setLength(o.length() + grown); points.push(c.x + o.x, y, c.y + o.y); }
    for (let r = 0; r < 4; r++) for (let k = 0; k < n; k++) { const [a, b] = [r * n + k, r * n + ((k + 1) % n)]; tris.push(a, b, a + n, b, b + n, a + n); }
    for (const r of [0, 4]) for (let k = 1; k < n - 1; k++) tris.push(...(r ? [r * n, r * n + k, r * n + k + 1] : [0, k + 1, k]));
    const p = new Float32Array(points), t = new Uint32Array(tris), skin = heldBy(p, normalsOf(p, t, points.length / 3), t, bone(`foot.${side}`));
    for (let k = 0; k < points.length / 3; k++) { const w = smooth(toe - 0.1, toe - 0.06, p[k * 3]!); skin.boneIndex.set([bone(`foot.${side}`), bone(`toe1-1.${side}`)], k * 4); skin.boneWeight.set([1 - w, w], k * 4); }
    return skin;
  });
  return { cover: upper, pieces: [{ form: "fitted", name: "slippers", fabric: leather, skin: rimmed(upper, 0.002, 0.006) }, { form: "solid", name: "soles", fabric: { colour: "#3A2417", kind: "leather" }, skin: joined(soles) }] };
}

export type Dress = { top: string; bottom: string; accent: string; shoes: string; shawl: string; hat: boolean; sleeves?: "full" | "short" | "rolled" | "sleeveless" | undefined };

/** Camisa with bell sleeves, a folded pañuelo over the shoulders, a long saya, slippers, a comb, earrings and a pendant. */
export function mariaClara(s: Shape, d: Dress): Outfit {
  const m = marksOf(s), skull = skullOf(s), mouth = mouthOf(s), long = m.arm * 0.8;
  const pina: Fabric = { colour: d.top, kind: "pina", second: d.accent, sprigs: 0.052, border: 0.02, lace: true };
  const cutSleeve = (p: At) => (p.arm > 0.35 ? long - p.along : 1);
  const camisa = grow(s, {
    inside: p => Math.min(p.y - (m.waist - 0.015), m.neck.y - 0.035 + (m.neck.x - p.x) * 0.45 - p.y, cutSleeve(p)),
    ease: p => 0.0045 + (p.arm > 0.35 ? 0.012 * smooth(0, 0.1, p.along) + 0.075 * smooth(long * 0.3, long, p.along) : 0), smooth: 9,
    folds: p => (p.arm > 0.35 ? 0.008 * smooth(0.1, long, p.along) * Math.sin(Math.atan2(p.y - m.neck.y, p.x) * 9 + p.along * 6) : 0.0018 * Math.sin(Math.atan2(p.z, p.x) * 16) * smooth(m.waist + 0.16, m.waist, p.y)),
  });
  const camisaSkin = rimmed(camisa);
  const pañuelo = grow(s, {
    // Folded to a point behind, meeting low in front.
    inside: p => (p.arm > 0.5 && p.along > 0.09 ? -1 : Math.min((p.arm > 0.35 ? 0.07 - p.along : 1), p.x > m.neck.x - 0.02
      ? Math.min(Math.abs(p.z) - (0.045 - 0.35 * Math.max(0, m.neck.y - 0.02 - p.y)) * smooth(-0.02, 0.05, p.x) - 0.004, p.y - (m.neck.y - 0.19 + 0.42 * Math.abs(p.z)))
      : Math.min(p.y - (m.neck.y - 0.25 + 1.0 * Math.abs(p.z)), m.neck.y + 0.03 - p.y), m.neck.y + 0.035 - p.y)),
    ease: () => 0.0125, smooth: 12, folds: p => 0.0022 * Math.sin(p.y * 150 + Math.abs(p.z) * 95),
  });
  // Under a long skirt there are always drawers to below the knee.
  const drawers = grow(s, { inside: p => (p.arm > 0.35 ? -1 : Math.min(m.waist - 0.03 - p.y, p.y - m.hip + 0.52)), ease: p => 0.004 + 0.008 * smooth(m.hip - 0.1, m.hip - 0.5, p.y), smooth: 12, folds: () => 0 });
  const waist = slice(camisa, V(m.neck.x * 0.3, m.waist, 0), UP, FRONT, 64, 0.22);
  const ring = round(waist).map(p => ({ ...p, at: p.at.clone().addScaledVector(p.out, 0.004) }));
  const shoes = slippers(s, { colour: d.shoes, kind: "leather" }, 0.012);
  const head = bone("head"), gold: Fabric = { colour: "#C99B3F", kind: "metal" };
  const ear = [1, -1].map(side => { let best = V(); let low = -Infinity; for (let i = 0; i < s.count; i++) { const p = at(s, i); if (p.y > skull.eye.y - 0.075 && p.y < skull.eye.y - 0.02 && Math.abs(p.x - skull.middle.x) < 0.04 && p.z * side - (p.y - skull.eye.y) * 0.6 > low) { low = p.z * side - (p.y - skull.eye.y) * 0.6; best = V(p.x, p.y, p.z); } } return best; });
  const earrings = ear.flatMap(e => [turned([[0, 0.004], [0.0035, 0.0025], [0.004, 0], [0.0035, -0.0025], [0, -0.004]], e.clone().add(V(0.001, -0.003, 0.001 * Math.sign(e.z))), UP, held(head), 12), turned([[0, 0], [0.003, -0.004], [0.0058, -0.012], [0.004, -0.018], [0, -0.021]], e.clone().add(V(0.001, -0.006, 0.002 * Math.sign(e.z))), UP, held(head), 12)]);
  // Comb: an arched plate standing in the hair above the coil.
  const comb = (() => {
    const c = V(-0.3, 0.95, 0).normalize(), base = c.clone().multiplyScalar(skull.radius(c) + 0.016).add(skull.middle), points: number[] = [], tris: number[] = [], n = 28;
    for (const face of [-1, 1]) for (const [r, h] of [[0, -0.01], [1, 0.02], [1.12, 0.034]] as const) for (let i = 0; i <= n; i++) { const a = ((i / n) * 2 - 1) * 1.05, crown = r > 1.1 ? 0.004 * Math.abs(Math.sin(i * 0.9)) : 0; points.push(base.x - 0.012 * (h * 30) - 0.02 * (1 - Math.cos(a)) + face * 0.0012, base.y + h + crown - 0.052 * (1 - Math.cos(a)) * 1.25, base.z + Math.sin(a) * 0.052 * (0.9 + 0.1 * r)); }
    const row = n + 1; for (const f of [0, 1]) for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = f * 3 * row + r * row + i, b = a + row; tris.push(...(f ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b])); }
    for (let i = 0; i < n; i++) { const a = 2 * row + i, b = 5 * row + i; tris.push(a, a + 1, b, a + 1, b + 1, b); }
    const p = new Float32Array(points), t = new Uint32Array(tris); return heldBy(p, normalsOf(p, t, points.length / 3), t, head);
  })();
  // A pin holds the pañuelo where it meets.
  const pin = on(pañuelo, V(0.3, m.neck.y - 0.155, 0));
  const brooch = turned([[0, -0.002], [0.016, -0.002], [0.0175, 0.001], [0.014, 0.004], [0.008, 0.005], [0.0065, 0.008], [0, 0.0095]], pin.at.clone().add(V(0.002, 0, 0)), pin.out, tieAt(pañuelo, pin.i), 24);
  void mouth;
  const pañueloSkin = rimmed(pañuelo, 0.002, 0.01);
  const drop = m.waist - 0.03;
  return {
    sole: 0.012, covers: [camisa, drawers, shoes.cover],
    pieces: [
      { form: "fitted", name: "drawers", fabric: { colour: "#E6DDCB", kind: "cotton" }, skin: rimmed(drawers) },
      { form: "fitted", name: "camisa", fabric: pina, skin: camisaSkin, hem: camisaSkin.hem },
      { form: "fitted", name: "panuelo", fabric: { ...pina, colour: d.shawl, sprigs: 0.03, border: 0.013 }, skin: pañueloSkin, hem: pañueloSkin.hem },
      { form: "hanging", name: "saya", fabric: { colour: d.bottom, kind: "silk", second: d.accent, stripe: 0.105, border: 0.05, lace: true }, ring, drape: withRoom(s, ring, { long: drop, flare: 0.2, pleats: 13, depth: 0.017, ease: 0.02, rows: 30 }, 0.014) },
      { form: "fitted", name: "waistband", fabric: { colour: d.bottom, kind: "silk" }, skin: strip(ring, UP, band(0.034, 0.004)) },
      ...shoes.pieces,
      { form: "solid", name: "comb", fabric: gold, skin: comb },
      { form: "solid", name: "earrings", fabric: gold, skin: joined(earrings) },
      { form: "solid", name: "brooch", fabric: gold, skin: brooch },
    ],
  };
}

const SLEEVE = { full: 0.965, rolled: 0.5, short: 0.33, sleeveless: 0.06 } as const;
/** Loose collarless camisa worn outside plain trousers, slippers, and a salakot of split cane with a metal tip. */
export function camisaChino(s: Shape, d: Dress): Outfit {
  const m = marksOf(s), skull = skullOf(s), wrist = m.arm * SLEEVE[d.sleeves ?? "full"], cotton: Fabric = { colour: d.top, kind: "cotton" };
  const camisa = grow(s, {
    inside: p => Math.min(p.y - (m.waist - 0.02), m.neck.y + 0.004 + (m.neck.x - p.x) * 0.5 - p.y, p.arm > 0.35 ? wrist - p.along : 1),
    ease: p => 0.013 + (p.arm > 0.35 ? 0.005 + 0.01 * smooth(0.1, 0.4, p.along) : 0.01 * smooth(m.neck.y - 0.05, m.neck.y - 0.25, p.y) + 0.022 * smooth(m.neck.y - 0.22, m.waist + 0.05, p.y)), smooth: 20,
    folds: p => (p.arm > 0.35 ? 0.0032 * Math.sin(p.along * 85 + 3 * Math.sin(p.along * 21)) * smooth(0.12, 0.3, p.along) : 0.003 * Math.sin(Math.atan2(p.z, p.x) * 9 + p.y * 5) * smooth(m.neck.y - 0.12, m.waist, p.y)),
  });
  const trousers = grow(s, {
    inside: p => (p.arm > 0.35 ? -1 : Math.min(m.waist + 0.01 - p.y, p.y - m.ankle - 0.028)),
    ease: p => 0.01 + 0.034 * smooth(m.hip - 0.05, m.hip - 0.5, p.y), smooth: 22,
    folds: p => 0.0026 * Math.sin(p.y * 62 + 2.4 * Math.sin(p.y * 17) + p.x * 14) * smooth(m.hip, m.hip - 0.3, p.y) * smooth(m.ankle + 0.03, m.ankle + 0.12, p.y),
  });
  const ringAt = round(slice(camisa, V(m.neck.x * 0.3, m.waist + 0.005, 0), UP, FRONT, 56, 0.23)).map(p => ({ ...p, at: p.at.clone().addScaledVector(p.out, 0.004) }));
  // Collar band, cuffs, front band and buttons.
  const neckAxis = V(0.5, 1, 0).normalize(), collar = sliceBelow(camisa, V(m.neck.x, m.neck.y - 0.003, 0), neckAxis, FRONT, 40, 0.16);
  const cuffs = [0, 1].map(i => { const w = wristAxis(s, i), o = d.sleeves && d.sleeves !== "full" ? armAt(s, i, wrist - 0.022, w.axis) : w.to.clone().addScaledVector(w.axis, 0.028), up = w.axis.clone().negate(); return strip(sliceBelow(camisa, o, up, FRONT, 28, 0.09, w.axis), w.axis, band(0.04, 0.0035)); });
  const down = Array.from({ length: 11 }, (_, i) => frontAt(camisa, m.neck.y - 0.036 - i * 0.029, 0)), placket: Skin[] = [], buttons: Skin[] = [];
  const pts: number[] = [], tri: number[] = [], bi: number[] = [], bw: number[] = [];
  down.forEach((p, i) => { for (const [z, x] of [[-0.016, -0.002], [-0.0155, 0.0028], [0.0155, 0.0028], [0.016, -0.002]] as const) { const q = frontAt(camisa, p.at.y, z); pts.push(q.at.x + x, p.at.y, z); const t = tieAt(camisa, p.i); bi.push(...t.boneIndex); bw.push(...t.boneWeight); } if (i) for (let k = 0; k < 3; k++) { const a = (i - 1) * 4 + k, b = a + 4; tri.push(a, a + 1, b, a + 1, b + 1, b); } });
  const pp = new Float32Array(pts), tt = new Uint32Array(tri); placket.push({ points: pp, tris: tt, normals: normalsOf(pp, tt, pts.length / 3), boneIndex: new Uint8Array(bi), boneWeight: new Float32Array(bw) });
  for (const k of [1, 4, 7, 10]) { const p = down[k]!; buttons.push(turned([[0, 0], [0.0052, 0], [0.0056, 0.0012], [0.004, 0.0024], [0.002, 0.0018], [0, 0.0018]], V(p.at.x + 0.003, p.at.y, 0), V(1, 0.05, 0), tieAt(camisa, p.i), 16)); }
  const shoes = slippers(s, { colour: d.shoes, kind: "leather" }, 0.012);
  // Hat: a shallow dome of cane that sits on the hair, with a rim, a tip and a cord under the chin.
  const head = bone("head"), brow = skull.eye.y + 0.062, tilt = V(-0.1, 1, 0).normalize(), seat = V(skull.middle.x - 0.004, brow, 0), high = m.top - brow + 0.045;
  const dome = Array.from({ length: 19 }, (_, i): [number, number] => { const t = i / 18; return [0.006 + 0.236 * t, high * (1 - t ** 1.55) - 0.03 * t ** 4]; });
  const shell = [...dome, [0.243, dome.at(-1)![1] - 0.004] as [number, number], ...[...dome].reverse().map(([r, h]): [number, number] => [Math.max(0.001, r - 0.002), h - 0.006])];
  const hat = turned([...shell].reverse(), seat, tilt, held(head), 72), hatHem = new Float32Array(hat.points.length / 3);
  const slope = [...shell].reverse().map((p, i, a) => (i ? Math.hypot(p[0] - a[i - 1]![0], p[1] - a[i - 1]![1]) : 0)); let run = 0; slope.forEach((l, r) => { run += l; hatHem.fill(run, r * 72, r * 72 + 72); });
  const rim = turned([[0.239, dome.at(-1)![1] - 0.008], [0.247, dome.at(-1)![1] - 0.006], [0.2475, dome.at(-1)![1] + 0.004], [0.24, dome.at(-1)![1] + 0.007], [0.234, dome.at(-1)![1] + 0.006]], seat, tilt, held(head), 72);
  const tip = turned([[0.034, high - 0.012], [0.03, high - 0.001], [0.014, high + 0.006], [0.007, high + 0.013], [0.0095, high + 0.021], [0.005, high + 0.03], [0, high + 0.044]], seat, tilt, held(head), 24);
  return {
    sole: 0.012, covers: [camisa, trousers, shoes.cover],
    pieces: [
      { form: "fitted", name: "camisa", fabric: cotton, skin: rimmed(camisa) },
      { form: "hanging", name: "shirt tail", fabric: cotton, ring: ringAt, drape: withRoom(s, ringAt, { long: m.waist - m.hip + 0.135, flare: 0.004, pleats: 7, depth: 0.007, ease: 0.028, tuck: 0.42, rows: 14 }, 0.012) },
      { form: "fitted", name: "collar and cuffs", fabric: { colour: d.top, kind: "cotton" }, skin: joined([strip(collar, neckAxis, () => [[-0.009, -0.001], [-0.009, 0.003], [0.002, 0.0038], [0.016, 0.002], [0.019, 0.0005], [0.016, -0.0015], [0, -0.0015]]), ...cuffs, ...placket]) },
      { form: "solid", name: "buttons", fabric: { colour: "#8A6A48", kind: "leather" }, skin: joined(buttons) },
      { form: "fitted", name: "trousers", fabric: { colour: d.bottom, kind: "cotton" }, skin: rimmed(trousers) },
      ...shoes.pieces,
      ...(!d.hat ? [] : [{ form: "solid", name: "salakot", fabric: { colour: d.accent, kind: "cane" }, skin: hat, hem: hatHem },
      { form: "solid", name: "salakot rim", fabric: { colour: "#5B3A20", kind: "leather" }, skin: rim },
      { form: "solid", name: "salakot tip", fabric: { colour: "#B9A27A", kind: "metal" }, skin: tip }] satisfies Piece[]),
    ],
  };
}
