import * as THREE from "three";
import { ShapeBuilder, fbm3, folds, hash3, loftWing, meshFromDistance, sculptSphere, sdBone, sdEllipsoid, smin, smooth, type V3 } from "../lib/scienceShapes";
import { cached } from "./scienceMaterials";

/** Jellyfish bell. `squeeze` 0 (open) to 1 (closed): the rim pulls in first while the dome grows taller. */
export function bellGeometry(squeeze: number, inner = false): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 22; i++) {
    const u = i / 22, a = u * Math.PI * 0.56;
    const r = Math.sin(a) * 0.6 * (1 - squeeze * 0.34 * u ** 1.6) * (inner ? 0.86 : 1);
    const y = Math.cos(a) * (0.44 + squeeze * 0.12) * (inner ? 0.8 : 1);
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  // Scalloped rim: small flaps all round the edge.
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = (i % 23) / 22;
    const lap = Math.abs(Math.sin(Math.atan2(z, x) * 8));
    p.setY(i, p.getY(i) - lap * 0.05 * smooth(0.8, 1, u));
  }
  g.computeVertexNormals();
  return g;
}

/** Trailing tentacles and frilly mouth arms, all unbroken strands that lag behind the bell. */
export function jellyTrailGeometry(tSec: number, squeeze: number, seed: number): { fine: THREE.BufferGeometry; arms: THREE.BufferGeometry } {
  const fine = new ShapeBuilder(), arms = new ShapeBuilder();
  const rim = 0.57 * (1 - squeeze * 0.34);
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2, len = 1.1 + hash3(k, 1, 3) * 0.9;
    fine.tube(Array.from({ length: 12 }, (_, i) => {
      const u = i / 11, sway = Math.sin(tSec * 1.9 - u * 4.2 + k * 0.6 + seed) * 0.13 * u, r = rim * (1 - u * 0.25) + sway;
      return [Math.cos(a) * r + Math.sin(tSec * 0.7 + u * 2 + seed) * 0.1 * u, -0.1 - u * len, Math.sin(a) * r] as V3;
    }), u => 0.009 - u * 0.006, "#FFFFFF", 5, 26);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const pts = Array.from({ length: 26 }, (_, i) => {
      const u = i / 25, r = 0.1 + 0.05 * Math.sin(tSec * 1.6 - u * 4 + k);
      return [Math.cos(a) * r + Math.sin(tSec * 1.3 - u * 3.5 + k) * 0.07 * u, 0.12 - u * 1.15, Math.sin(a) * r + Math.cos(tSec * 1.2 - u * 3 + k) * 0.06 * u] as V3;
    });
    for (const turn of [0, 1.6]) arms.ribbon(pts.map((p, i) => [p[0] + Math.sin(i * 1.9 + k) * 0.02, p[1], p[2] + Math.cos(i * 2.3 + k) * 0.02] as V3), u => 0.15 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) * (0.8 + 0.25 * Math.sin(u * 60 + k)), [Math.cos(a + turn), 0, Math.sin(a + turn)], "#FFFFFF");
  }
  return { fine: fine.build(), arms: arms.build() };
}

/** Octopus arm that curls and unrolls in a wave from root to tip. */
export function octopusArmsGeometry(tSec: number, seed: number): { arms: THREE.BufferGeometry; suckers: THREE.BufferGeometry } {
  const arms = new ShapeBuilder(), suckers = new ShapeBuilder();
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    let r = 0.12, y = -0.12, slope = -0.75, turn = 0;
    const pts: V3[] = [];
    const under: V3[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      pts.push([cs * r - sn * turn, y, sn * r + cs * turn]);
      under.push([Math.sin(slope) * cs, -Math.cos(slope), Math.sin(slope) * sn]);
      slope += 0.045 + 0.27 * u * u + Math.sin(tSec * 1.4 - u * 5 + k * 1.3 + seed) * 0.1;
      turn += Math.sin(tSec * 0.9 - u * 4 + k * 2.1 + seed) * 0.022;
      const step = 0.094 - u * 0.03;
      r += Math.cos(slope) * step;
      y += Math.sin(slope) * step;
    }
    const thick = (u: number) => 0.105 * (1 - u) ** 0.8 + 0.01;
    arms.tube(pts, thick, "#FFFFFF", 12, 48);
    for (let i = 2; i < 17; i++) for (const s of [-1, 1]) {
      const t = thick(i / 18), p = pts[i]!, n = under[i]!;
      const c: V3 = [p[0] + n[0] * t * 0.86 - sn * s * t * 0.42, p[1] + n[1] * t * 0.86, p[2] + n[2] * t * 0.86 + cs * s * t * 0.42];
      suckers.tube([c, [c[0] + n[0] * t * 0.16, c[1] + n[1] * t * 0.16, c[2] + n[2] * t * 0.16]], t * 0.3, "#FFFFFF", 7, 4);
    }
  }
  return { arms: arms.build(), suckers: suckers.build() };
}

/** Turtle shell: teardrop outline, low dome, flared edge, with the 13 large plates cut in. */
export const carapaceGeometry = () => cached("carapace", () => {
  const plates: Array<[number, number]> = [];
  for (const x of [0.62, 0.32, 0, -0.32, -0.6]) plates.push([x, 0]);
  for (const s of [-1, 1]) for (const x of [0.46, 0.14, -0.18, -0.47]) plates.push([x, s * 0.42]);
  return sculptSphere(d => {
    const [x, y, z] = d;
    const width = 0.6 * (1 - 0.3 * smooth(0.1, -1, x));
    const near = plates.map(([a, b]) => Math.hypot((x - a) * 1.05, z - b)).sort((a, b) => a - b);
    const flat = Math.hypot(x, z);
    const edge = smooth(0.8, 0.86, flat);
    const seam = edge > 0.5 ? Math.exp(-((Math.sin(Math.atan2(z, x) * 13) / 0.16) ** 2)) : Math.exp(-(((near[1]! - near[0]!) / 0.035) ** 2));
    const ring = Math.exp(-(((flat - 0.83) / 0.02) ** 2));
    const cut = y > -0.05 ? Math.max(seam, ring) : 0;
    const n = fbm3(x * 9, y * 9, z * 9, 4), rays = fbm3(Math.atan2(z, x) * 5, near[0]! * 3, 2, 3);
    const c = new THREE.Color("#5B4A2A").lerp(new THREE.Color("#A98B4B"), smooth(0.35, 0.7, n * 0.5 + rays * 0.5)).lerp(new THREE.Color("#D8CE9C"), Math.max(cut * 0.5, y < -0.12 ? 1 : 0));
    return { p: [x * 0.82, y > 0 ? y * 0.3 * (1 - cut * 0.04) : y * 0.13, z * width], color: `#${c.getHexString()}`, shade: 1 - cut * 0.15 };
  }, [180, 90]);
});

/** Flipper swept back like a wing; the tip bends and lags behind the root as it beats. */
export const flipperGeometry = (side: 1 | -1, tSec: number, seed: number) => loftWing(u => {
  const beat = Math.sin(tSec * 2 + seed - u * 0.9);
  return {
    center: [0.12 * Math.sin(u * Math.PI * 0.8) - u * u * 0.62 + Math.cos(tSec * 2 + seed) * 0.06 * u, beat * 0.42 * u ** 1.3 + 0.03, side * u * 0.95 * (1 - Math.abs(beat) * 0.08)],
    chord: 0.34 * Math.sqrt(Math.max(0, 1 - u ** 3)) * (1 - u * 0.35), thick: 0.085 * (1 - u * 0.75),
  };
}, 22, 14);
export const hindFlipperGeometry = (side: 1 | -1) => cached(`hind:${side}`, () => loftWing(u => ({
  center: [-u * 0.24, -u * 0.03, side * u * 0.3], chord: 0.22 * Math.sqrt(Math.max(0, 1 - u ** 4)), thick: 0.05 * (1 - u * 0.6),
}), 12, 10));

/** Whole manta in one skin: thick middle, long pointed wings, with the beat travelling out to the tips. */
export const mantaGeometry = (tSec: number, seed: number) => loftWing(q => {
  const s = q * 2 - 1, u = Math.abs(s);
  const lift = Math.sin(tSec * 1.7 + seed - u * 1.3) * 0.5 * u ** 1.7 + 0.05 * u;
  return {
    center: [0.02 - u ** 1.6 * 0.42, lift, s * 1.45 * (1 - 0.06 * u)],
    chord: 1.2 * (1 - u ** 1.15) ** 0.82 + 0.015, thick: 0.3 * Math.exp(-((u / 0.26) ** 2)) + 0.055 * (1 - u),
  };
}, 64, 24);

/** Deep-sea anglerfish: round body, huge upturned mouth, narrow tail. The mouth is carved out. */
const JAW: V3 = [0.56, -0.02, 0];
export const anglerGeometry = () => cached("angler", () => {
  const g = meshFromDistance(p => {
    let d = sdEllipsoid(p, [0, 0, 0], [0.56, 0.5, 0.4]);
    d = smin(d, sdBone(p, [-0.3, 0, 0], [-0.78, 0.03, 0], 0.27, 0.075), 0.2);
    d = smin(d, sdBone(p, [0.2, -0.3, 0], [0.58, -0.2, 0], 0.2, 0.1), 0.14); // jutting lower jaw
    d = smin(d, sdEllipsoid(p, [0.3, 0.3, 0], [0.2, 0.15, 0.2]), 0.1);
    const skin = (fbm3(p[0] * 7, p[1] * 7, p[2] * 7, 3) - 0.5) * 0.05;
    const mouth = sdEllipsoid(p, JAW, [0.32, 0.17, 0.3]);
    return Math.max(d + skin, -mouth);
  }, [-0.95, -0.66, -0.55], [0.86, 0.62, 0.55], 0.026);
  const p = g.attributes.position as THREE.BufferAttribute, col: number[] = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const q: V3 = [p.getX(i), p.getY(i), p.getZ(i)];
    const inside = sdEllipsoid(q, JAW, [0.32, 0.17, 0.3]) < 0.022;
    const n = fbm3(q[0] * 9, q[1] * 9, q[2] * 9 + 3, 4);
    c.set(inside ? "#5A1F22" : "#5D4A3E").multiplyScalar(0.6 + n * 0.8);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
});
/** Long glassy fangs set round both lips, leaning inward. */
export const fangsGeometry = () => cached("fangs", () => {
  const b = new ShapeBuilder();
  for (const up of [1, -1]) for (let i = 0; i < 7; i++) {
    const a = ((i + (up > 0 ? 0 : 0.5)) / 6.5 - 0.5) * 2.1, len = 0.1 + hash3(i, up, 2) * 0.12;
    const x = JAW[0] - 0.1 + Math.cos(a) * 0.25, z = Math.sin(a) * 0.29, y = JAW[1] + up * (0.145 - 0.04 * Math.abs(Math.sin(a)));
    b.tube([[x, y, z], [x + 0.012, y - up * len * 0.55, z * 0.98], [x - 0.02, y - up * len, z * 0.94]], u => 0.017 * (1 - u) + 0.002, "#FFFFFF", 7, 8);
  }
  return b.build();
});
/** Fishing rod growing from the forehead out over the mouth. */
export const LURE: V3 = [0.98, 0.42, 0];
export const rodGeometry = () => cached("rod", () => new ShapeBuilder().tube([[0.2, 0.42, 0], [0.28, 0.74, 0], [0.58, 0.88, 0], [0.86, 0.72, 0], [0.98, 0.46, 0]], u => 0.026 - u * 0.014, "#FFFFFF", 10, 36).build());
/** Rayed fin as a fan of thin spines joined by skin, from `root` spreading over `angles`. */
export function finGeometry(key: string, root: V3, from: number, to: number, len: number, rays = 8): THREE.BufferGeometry {
  return cached(`fin:${key}`, () => {
    const b = new ShapeBuilder();
    const tip = (i: number): V3 => {
      const a = from + ((to - from) * i) / rays, l = len * (0.82 + 0.18 * Math.sin((i / rays) * Math.PI)) * (i % 2 ? 0.95 : 1);
      return [root[0] + Math.cos(a) * l, root[1] + Math.sin(a) * l, root[2]];
    };
    for (let i = 0; i <= rays; i++) {
      const e = tip(i);
      b.tube([root, [(root[0] + e[0]) / 2, (root[1] + e[1]) / 2, root[2]], e], u => 0.012 * (1 - u * 0.7), "#C9B7A2", 5, 6);
      if (i < rays) {
        const f = tip(i + 1);
        b.ribbon([[root[0], root[1], root[2]], [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2, root[2]]], u => u * Math.hypot(e[0] - f[0], e[1] - f[1]), [(f[0] - e[0]) / Math.hypot(e[0] - f[0], e[1] - f[1]), (f[1] - e[1]) / Math.hypot(e[0] - f[0], e[1] - f[1]), 0], "#8C7564");
      }
    }
    return b.build();
  });
}

/** Weathered reef rock, half sunk in the sand. */
export const reefRockGeometry = () => cached("reef-rock", () => sculptSphere(d => {
  const n = fbm3(d[0] * 2.4 + 2, d[1] * 2.4, d[2] * 2.4, 5), hole = smooth(0.62, 0.72, fbm3(d[0] * 5, d[1] * 5 + 8, d[2] * 5, 3));
  const r = 0.62 + n * 0.62 - hole * 0.08;
  const c = new THREE.Color("#8A7A66").lerp(new THREE.Color("#A2606E"), smooth(0.5, 0.7, fbm3(d[0] * 3 + 9, d[1] * 3, d[2] * 3, 3)) * 0.8);
  return { p: [d[0] * r * 1.25, d[1] * r * 0.6, d[2] * r * 0.95], color: `#${c.getHexString()}`, shade: 0.55 + n * 0.7 - hole * 0.25 };
}, [120, 80]));
/** Antler-like branching coral; `flat` spreads it into a sea fan. */
export const branchCoralGeometry = (key: number, flat = false) => cached(`branch:${key}:${flat}`, () => {
  const b = new ShapeBuilder();
  const grow = (p: V3, a: number, tilt: number, len: number, r: number, depth: number, s: number) => {
    const e: V3 = [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * Math.cos(tilt) * len, p[2] + Math.sin(tilt) * len * (flat ? 0.08 : 1)];
    b.tube([p, [(p[0] + e[0]) / 2 + (hash3(s, 1, key) - 0.5) * len * 0.2, (p[1] + e[1]) / 2, (p[2] + e[2]) / 2], e], u => r * (1 - u * 0.25), depth === 0 ? "#FFF1E6" : "#FFFFFF", flat ? 5 : 8, 5);
    if (!depth) return;
    const kids = flat ? 2 : 2 + Math.floor(hash3(s, 2, key) * 1.6);
    for (let i = 0; i < kids; i++) {
      const spread = (i / (kids - 1) - 0.5) * (flat ? 0.75 : 1.25);
      grow(e, a * 0.85 + spread + (hash3(s, 3 + i, key) - 0.5) * 0.4, flat ? tilt : tilt * 0.6 + (hash3(s, 7 + i, key) - 0.5) * 1.5, len * (flat ? 0.84 : 0.76), r * (flat ? 0.74 : 0.8), depth - 1, s * 3 + i + 1);
    }
  };
  if (flat) for (let i = 0; i < 3; i++) grow([0, 0, 0], (i - 1) * 0.55, 0, 0.17, 0.024, 6, i + 1);
  else for (let i = 0; i < 4; i++) grow([0, 0, 0], (i - 1.5) * 0.5, (hash3(i, 5, key) - 0.5) * 1.2, 0.2, 0.046, 3, i + 1);
  return b.build();
});
/** Brain coral: a dome covered in winding valleys. */
export const brainCoralGeometry = () => cached("brain-coral", () => sculptSphere(d => {
  const v = 1 - Math.exp(-((folds(d[0], d[1], d[2], 24) / 0.35) ** 2));
  const r = 0.33 * (1 - (1 - v) * 0.035);
  return { p: [d[0] * r, d[1] * r * 0.8, d[2] * r], shade: 0.5 + v * 0.5 };
}, [170, 110]));
/** Swaying sea-anemone tentacles. */
export const anemoneGeometry = (tSec: number) => {
  const b = new ShapeBuilder().tube([[0, -0.08, 0], [0, 0.03, 0]], 0.13, "#B9739A", 18, 4);
  for (let k = 0; k < 40; k++) {
    const a = k * 2.4, r = 0.12 * Math.sqrt((k + 0.5) / 40), lean = r * 1.6;
    const sway = Math.sin(tSec * 1.3 + r * 8 + a * 0.3) * 0.06;
    b.tube([[Math.cos(a) * r, 0.03, Math.sin(a) * r], [Math.cos(a) * (r + lean * 0.4) + sway * 0.4, 0.14, Math.sin(a) * (r + lean * 0.4)], [Math.cos(a) * (r + lean) + sway, 0.25 - r * 0.6, Math.sin(a) * (r + lean)]], u => 0.014 + 0.007 * smooth(0.8, 1, u), "#8FD0BE", 6, 8);
  }
  return b.build();
};

/** Giant kelp: unbroken stems with long blades, each held up by a small gas float, all swaying in one current. */
export function kelpGeometry(tSec: number, seed: number, color: string): THREE.BufferGeometry {
  const b = new ShapeBuilder();
  const blade = new THREE.Color(color).offsetHSL(0.02, 0.05, 0.08);
  for (let k = 0; k < 7; k++) {
    const x0 = (hash3(k, 1, 5) - 0.5) * 1.7, z0 = (hash3(k, 2, 5) - 0.5) * 1.1, h = 2.3 + hash3(k, 3, 5) * 1.3;
    const at = (u: number): V3 => {
      const s = Math.sin(tSec * 0.8 - u * 2.4 + x0 * 1.2 + seed) * 0.26 + 0.18;
      return [x0 + s * u ** 1.4, u * h, z0 + Math.cos(tSec * 0.6 - u * 2 + k) * 0.08 * u];
    };
    b.tube(Array.from({ length: 12 }, (_, i) => at(i / 11)), u => 0.026 - u * 0.012, color, 8, 40);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.39;
      b.tube([[x0, 0.1, z0], [x0 + Math.cos(a) * 0.09, 0.04, z0 + Math.sin(a) * 0.09], [x0 + Math.cos(a) * 0.17, -0.02, z0 + Math.sin(a) * 0.17]], 0.014, "#6B5630", 5, 6);
    }
    const n = 13;
    for (let i = 1; i <= n; i++) {
      const u = 0.12 + (i / n) * 0.88, p = at(u), a = i * 2.2 + k, len = 0.55 + hash3(i, k, 7) * 0.3;
      const dx = Math.cos(a) * 0.55 + 0.35, dz = Math.sin(a) * 0.55;
      const root: V3 = [p[0] + dx * 0.07, p[1] + 0.03, p[2] + dz * 0.07];
      b.tube([p, root], v => 0.008 + 0.018 * smooth(0.3, 0.9, v), "#A89A4C", 7, 5);
      const pts = Array.from({ length: 12 }, (_, j) => {
        const v = j / 11, wave = Math.sin(tSec * 1.5 - v * 5 + i + k) * 0.05 * v;
        return [root[0] + dx * len * v + wave, root[1] + len * (0.42 * v - 0.75 * v * v) + Math.sin(v * 14 + i) * 0.012, root[2] + dz * len * v + wave * 0.6] as V3;
      });
      b.ribbon(pts, v => 0.115 * Math.sin(Math.PI * Math.min(1, v * 0.92 + 0.08)) ** 0.7, [-dz * 0.5, 0.8, dx * 0.5], `#${blade.getHexString()}`);
    }
  }
  return b.build();
}

/** Black-smoker chimneys: lumpy, crusted mineral spires with open tops. */
export const ventGeometry = () => cached("vent", () => {
  const b = new ShapeBuilder();
  const spire = (x: number, z: number, h: number, r: number, k: number) =>
    b.tube(Array.from({ length: 7 }, (_, i) => [x + Math.sin(i * 1.3 + k) * 0.06 * (i / 3), -0.05 + (i / 6) * h, z + Math.cos(i * 1.7 + k) * 0.05] as V3), u => r * (1 - u * 0.62) * (0.85 + 0.3 * hash3(Math.floor(u * 14), k, 1)), "#FFFFFF", 26, 56);
  spire(0, 0, 1.9, 0.4, 1); spire(0.42, 0.18, 1.15, 0.27, 2); spire(-0.4, 0.12, 0.8, 0.26, 3); spire(-0.16, -0.36, 1.35, 0.25, 4); spire(0.2, 0.42, 0.45, 0.24, 5);
  const g = b.build(), p = g.attributes.position as THREE.BufferAttribute, col = g.attributes.color as THREE.BufferAttribute, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = fbm3(x * 6, y * 5, z * 6, 5), k = 1 + (n - 0.5) * 0.3;
    p.setXYZ(i, x * k, y, z * k);
    c.set("#3B3733").lerp(new THREE.Color("#A0683A"), smooth(0.55, 0.72, fbm3(x * 4 + 7, y * 4, z * 4, 4)) * 0.75).lerp(new THREE.Color("#CFC7AE"), smooth(0.66, 0.78, n) * 0.6).multiplyScalar(0.55 + n * 0.8);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  g.computeVertexNormals();
  return g;
});
/** Openings of the smoking chimneys, and how strongly each smokes. */
export const VENT_MOUTHS: Array<[V3, number]> = [[[0.05, 1.86, 0], 1], [[0.46, 1.1, 0.2], 0.55], [[-0.13, 1.3, -0.36], 0.5]];
/** Red-tipped tube worms, which crowd around real vents. */
export const tubeWormGeometry = (tSec: number) => {
  const b = new ShapeBuilder();
  for (let k = 0; k < 16; k++) {
    const a = -0.4 + hash3(k, 1, 2) * 2.6, r = 0.62 + hash3(k, 2, 2) * 0.32, h = 0.25 + hash3(k, 3, 2) * 0.3, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const s = Math.sin(tSec * 0.9 + k) * 0.02, lean = (hash3(k, 4, 2) - 0.3) * 0.16;
    b.tube([[x, -0.03, z], [x + lean * 0.5, h * 0.5, z], [x + lean + s, h, z]], 0.026, "#E9E3D3", 8, 8);
    b.tube([[x + lean + s, h, z], [x + lean * 1.2 + s * 1.6, h + 0.09, z]], u => 0.022 + 0.018 * Math.sin(u * 2.6), "#B8261F", 8, 5);
  }
  return b.build();
};
