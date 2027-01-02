/** The rest of the library. Same rules as recipes.ts: stand on y = 0, centred on x and z. */
import * as THREE from "three";
import type { Surface } from "./drawing.ts";
import type { ObjectOptions, ObjectPart, Recipe } from "./recipes.ts";
import { place, rod, roundedBox, seeded, slab, tone, turned } from "./shapes.ts";

const WOOD_DARK = "#5E3B24";
const IRON = "#3A3632";
const BRASS = "#C9A24A";

function kit() {
  const parts: ObjectPart[] = [];
  return { parts, add: (geo: THREE.BufferGeometry, surface: Surface, color: string) => void parts.push({ geo, surface, color }) };
}
const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => place(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), x, y, z);
const ring = (r: number, t: number, y: number) => place(new THREE.TorusGeometry(r, t, 8, 28), 0, y, 0, Math.PI / 2);

const bed: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const { parts, add } = kit();
  const frame = h * 0.34;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(place(roundedBox(d * 0.08, sx < 0 ? h : h * 0.62, d * 0.08, 0.025), sx * (w / 2 - d * 0.04), (sx < 0 ? h : h * 0.62) / 2, sz * (d / 2 - d * 0.04)), "wood", tone(color, 0.8));
    add(place(roundedBox(d * 0.05, sx < 0 ? h * 0.5 : h * 0.24, d * 0.86, 0.02), sx * (w / 2 - d * 0.04), sx < 0 ? h * 0.66 : h * 0.42, 0), "wood", color);
  }
  for (const sz of [-1, 1]) add(place(roundedBox(w - d * 0.1, h * 0.14, d * 0.05), 0, frame, sz * (d / 2 - d * 0.04)), "wood", color);
  add(place(roundedBox(w - d * 0.12, h * 0.2, d * 0.88, 0.07), 0, frame + h * 0.13, 0), "cloth", "#EDE4D2");
  add(place(roundedBox(w * 0.62, h * 0.1, d * 0.92, 0.05), w * 0.15, frame + h * 0.21, 0), "cloth", secondaryColor ?? "#8E3B3B");
  add(place(roundedBox(w * 0.18, h * 0.14, d * 0.62, 0.065), -w * 0.32, frame + h * 0.29, 0), "cloth", "#FAF5E8");
  return parts;
};

const shelf: Recipe = ({ size: [w, h, d], color, seed }) => {
  const { parts, add } = kit();
  const rand = seeded(seed);
  const t = 0.05;
  for (const sx of [-1, 1]) add(place(roundedBox(t, h, d, 0.015), sx * (w / 2 - t / 2), h / 2, 0), "wood", tone(color, 0.82));
  add(place(roundedBox(w - t, h - t, 0.02), 0, h / 2, -d / 2 + 0.01), "wood", tone(color, 0.55));
  const jars = ["#B9653C", "#6F8F7A", "#8A6F9E", "#C9A24A", "#A8553A"];
  for (let level = 0; level < 4; level++) {
    const y = t / 2 + ((h - t) * level) / 3;
    add(place(roundedBox(w - t, t, d, 0.012), 0, y, 0), "wood", color);
    if (level === 3) continue;
    const room = (h - t) / 3 - t;
    for (let x = -w / 2 + t + 0.1; x < w / 2 - t - 0.08; x += 0.2 + rand() * 0.06) {
      const jh = room * (0.45 + rand() * 0.35);
      const r = 0.06 + rand() * 0.025;
      add(place(turned([[0, 0], [r, 0], [r * 1.15, jh * 0.5], [r * 0.6, jh * 0.85], [r * 0.7, jh], [0, jh]], 14), x, y + t / 2, 0), "clay", jars[Math.floor(rand() * jars.length)]!);
    }
  }
  return parts;
};

const lamp: Recipe = ({ size: [w, h], color, secondaryColor }) => {
  const { parts, add } = kit();
  const r = w / 2;
  add(turned([[0, 0], [r * 0.62, 0], [r * 0.56, h * 0.05], [r * 0.14, h * 0.09], [r * 0.1, h * 0.3], [r * 0.3, h * 0.38], [r * 0.1, h * 0.46], [r * 0.07, h * 0.72], [0, h * 0.72]], 20), "metal", color);
  add(turned([[r, h * 0.66], [r * 0.55, h]], 24), "glow", secondaryColor ?? "#F2D9A0");
  add(ring(r, w * 0.022, h * 0.66), "cloth", "#8A6A3A");
  add(ring(r * 0.55, w * 0.02, h), "cloth", "#8A6A3A");
  return parts;
};

const pot: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = Math.min(w, d) * 0.44;
  add(turned([[0, 0], [r * 0.6, 0], [r * 0.92, h * 0.16], [r, h * 0.45], [r * 0.86, h * 0.7], [r * 0.9, h * 0.76], [r * 0.8, h * 0.76]], 28), "metal", color);
  add(turned([[r * 0.88, h * 0.76], [r * 0.5, h * 0.88], [0, h * 0.91]], 28), "metal", tone(color, 1.12));
  add(ball(h * 0.06, 0, h * 0.94, 0), "wood", WOOD_DARK);
  add(ring(r * 0.9, h * 0.022, h * 0.75), "metal", tone(color, 0.8));
  for (const sx of [-1, 1]) add(rod([[sx * r * 0.9, h * 0.68, 0], [sx * r * 1.16, h * 0.62, 0], [sx * r * 0.96, h * 0.5, 0]], h * 0.03), "metal", IRON);
  return parts;
};

const book: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const cover = h * 0.16;
  add(place(roundedBox(w, cover, d, 0.008), 0, cover / 2, 0), "cloth", color);
  add(place(roundedBox(w * 0.93, h - cover * 2, d * 0.92, 0.006), w * 0.025, h / 2, 0), "plaster", "#EFE3C4");
  add(place(roundedBox(w, cover, d, 0.008), 0, h - cover / 2, 0), "cloth", color);
  add(place(roundedBox(w * 0.08, h, d * 1.01, h * 0.3), -w / 2 + w * 0.03, h / 2, 0), "cloth", tone(color, 0.8));
  for (const x of [-0.12, 0.12]) add(place(roundedBox(w * 0.04, 0.006, d * 0.8, 0.002), x * w, h, 0), "metal", BRASS);
  return parts;
};

const rug: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const { parts, add } = kit();
  const trim = secondaryColor ?? "#E3C78A";
  add(place(roundedBox(w, h * 0.7, d, h * 0.3), 0, h * 0.35, 0), "cloth", color);
  add(place(roundedBox(w * 0.82, h * 0.2, d * 0.78, h * 0.08), 0, h * 0.75, 0), "weave", trim);
  add(place(roundedBox(w * 0.72, h * 0.2, d * 0.64, h * 0.08), 0, h * 0.82, 0), "cloth", tone(color, 0.82));
  add(place(roundedBox(Math.min(w, d) * 0.3, h * 0.14, Math.min(w, d) * 0.3, h * 0.05), 0, h * 0.93, 0, 0, Math.PI / 4), "weave", trim);
  for (const sx of [-1, 1]) {
    for (let z = -d / 2 + 0.03; z < d / 2; z += 0.06) add(place(roundedBox(0.09, h * 0.25, 0.018, 0.003), sx * (w / 2 + 0.035), h * 0.13, z), "cloth", trim);
  }
  return parts;
};

const wall: Recipe = ({ size: [w, h, d], color, seed }) => {
  const { parts, add } = kit();
  const rand = seeded(seed);
  add(place(roundedBox(w, h * 0.92, d * 0.82, 0.03, 0.25), 0, h * 0.46, 0), "stone", color);
  const n = Math.max(2, Math.round(w / 0.5));
  for (let i = 0; i < n; i++) add(place(roundedBox(w / n - 0.012, h * (0.085 + rand() * 0.015), d, 0.025), -w / 2 + (w / n) * (i + 0.5), h * 0.955, 0), "stone", tone(color, 0.82 + rand() * 0.15));
  return parts;
};

const door: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const jamb = w * 0.12;
  for (const sx of [-1, 1]) add(place(roundedBox(jamb, h - jamb, d, 0.02), sx * (w / 2 - jamb / 2), (h - jamb) / 2, 0), "stone", "#A79C8B");
  add(place(roundedBox(w, jamb, d, 0.02), 0, h - jamb / 2, 0), "stone", "#9A8F7E");
  const [iw, ih] = [w - jamb * 2, h - jamb];
  for (let i = 0; i < 4; i++) add(place(roundedBox(iw / 4 - 0.008, ih, d * 0.4, 0.01), -iw / 2 + (iw / 4) * (i + 0.5), ih / 2, 0), "wood", tone(color, [1, 0.9, 1.08, 0.95][i]!));
  for (const y of [ih * 0.18, ih * 0.8]) {
    add(place(roundedBox(iw * 0.82, ih * 0.05, 0.02, 0.006), -iw * 0.08, y, d * 0.22), "metal", IRON);
    for (const x of [-0.35, -0.05, 0.25]) add(ball(0.018, iw * x, y, d * 0.24), "metal", "#5A544C");
  }
  add(place(new THREE.TorusGeometry(w * 0.06, w * 0.014, 8, 20), iw * 0.28, ih * 0.48, d * 0.24), "metal", BRASS);
  return parts;
};

const windowFrame: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const { parts, add } = kit();
  const t = w * 0.08;
  add(place(roundedBox(w - t, h - t, d * 0.2), 0, h / 2, -d * 0.2), "glow", secondaryColor ?? "#BFE0EE");
  for (const sx of [-1, 1]) add(place(roundedBox(t, h, d, 0.015), sx * (w / 2 - t / 2), h / 2, 0), "wood", color);
  for (const y of [t / 2, h - t / 2]) add(place(roundedBox(w, t, d, 0.015), 0, y, 0), "wood", color);
  add(place(roundedBox(w * 1.14, t * 0.7, d * 1.2, 0.015), 0, t * 0.35, d * 0.05), "stone", "#A79C8B");
  add(place(roundedBox(t * 0.5, h - t, d * 0.45), 0, h / 2, 0), "wood", tone(color, 0.9));
  add(place(roundedBox(w - t, t * 0.5, d * 0.45), 0, h * 0.56, 0), "wood", tone(color, 0.9));
  return parts;
};

const stairs: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const n = Math.max(3, Math.round(h / 0.2));
  for (let i = 0; i < n; i++) {
    const tall = (h / n) * (i + 1);
    const z = d / 2 - (d / n) * (i + 0.5);
    add(place(roundedBox(w, tall - 0.03, d / n, 0.015), 0, (tall - 0.03) / 2, z), "stone", tone(color, 0.9));
    add(place(roundedBox(w * 1.04, 0.05, d / n + 0.04, 0.018), 0, tall - 0.025, z + 0.015), "stone", tone(color, 1.1));
  }
  return parts;
};

const column: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = Math.min(w, d) * 0.34;
  add(place(roundedBox(w, h * 0.05, d, 0.015), 0, h * 0.025, 0), "stone", tone(color, 0.85));
  add(turned([[0, h * 0.05], [r * 1.3, h * 0.05], [r * 1.34, h * 0.075], [r * 1.08, h * 0.1], [r, h * 0.12], [r * 1.02, h * 0.4], [r * 0.84, h * 0.87], [r * 1.06, h * 0.88], [r * 1.3, h * 0.93], [0, h * 0.93]], 24), "stone", color);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(rod([[Math.cos(a) * r, h * 0.13, Math.sin(a) * r], [Math.cos(a) * r * 1.01, h * 0.4, Math.sin(a) * r * 1.01], [Math.cos(a) * r * 0.84, h * 0.86, Math.sin(a) * r * 0.84]], r * 0.09, 10, 6), "stone", tone(color, 1.12));
  }
  add(place(roundedBox(w, h * 0.07, d, 0.015), 0, h * 0.965, 0), "stone", tone(color, 1.05));
  return parts;
};

const lanternPost: Recipe = ({ size: [w, h], color }) => {
  const { parts, add } = kit();
  const r = w / 2;
  add(turned([[0, 0], [r * 0.5, 0], [r * 0.4, h * 0.04], [r * 0.18, h * 0.07], [r * 0.13, h * 0.76], [r * 0.3, h * 0.78], [0, h * 0.78]], 16), "metal", color);
  add(turned([[0, h * 0.78], [r * 0.5, h * 0.78], [r * 0.64, h * 0.9], [0, h * 0.9]], 6), "glow", "#FFC45A");
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 - (i / 6) * Math.PI * 2;
    add(rod([[Math.cos(a) * r * 0.52, h * 0.78, Math.sin(a) * r * 0.52], [Math.cos(a) * r * 0.66, h * 0.9, Math.sin(a) * r * 0.66]], w * 0.028, 4, 6), "metal", color);
  }
  add(turned([[0, h * 0.89], [r * 0.82, h * 0.9], [r * 0.2, h * 0.96], [r * 0.14, h * 0.98], [0, h]], 6), "metal", color);
  return parts;
};

const basket: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = Math.min(w, d) / 2;
  const body = h * 0.55;
  add(turned([[0, 0], [r * 0.68, 0], [r * 0.86, body * 0.45], [r * 0.95, body], [r * 0.88, body], [r * 0.7, body * 0.4]], 28), "weave", color);
  for (const [y, rr] of [[h * 0.03, r * 0.7], [body * 0.5, r * 0.88], [body, r * 0.93]] as const) add(ring(rr, h * 0.035, y), "weave", tone(color, 0.78));
  add(rod([[-r * 0.9, body, 0], [-r * 0.65, h * 0.88, 0], [0, h * 0.97, 0], [r * 0.65, h * 0.88, 0], [r * 0.9, body, 0]], h * 0.035, 24, 8), "weave", tone(color, 0.85));
  return parts;
};

const barrel: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = Math.min(w, d) / 2;
  const belly = (k: number) => r * (0.8 + 0.2 * Math.sin(Math.PI * k));
  add(turned([[0, h * 0.02], ...[0, 0.2, 0.35, 0.5, 0.65, 0.8, 1].map(k => [belly(k), h * k] as [number, number]), [r * 0.72, h], [r * 0.72, h * 0.96], [0, h * 0.96]], 28), "wood", color);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    add(rod([0.02, 0.5, 0.98].map(k => [Math.cos(a) * belly(k), h * k, Math.sin(a) * belly(k)] as [number, number, number]), r * 0.018, 12, 5), "plain", tone(color, 0.55));
  }
  for (const k of [0.1, 0.28, 0.72, 0.9]) add(ring(belly(k) + r * 0.012, h * 0.018, h * k), "metal", IRON);
  return parts;
};

const pouch: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const { parts, add } = kit();
  const r = w / 2;
  add(turned([[0, 0], [r * 0.75, 0], [r, h * 0.2], [r * 0.9, h * 0.45], [r * 0.45, h * 0.68], [r * 0.26, h * 0.74], [r * 0.5, h * 0.94], [r * 0.36, h], [0, h * 0.82]], 24).scale(1, 1, d / w), "cloth", color);
  add(ring(r * 0.29, h * 0.035, h * 0.73), "cloth", secondaryColor ?? BRASS);
  for (const sx of [-1, 1]) add(rod([[0, h * 0.73, r * 0.3], [sx * r * 0.3, h * 0.66, r * 0.55], [sx * r * 0.4, h * 0.5, r * 0.82]], h * 0.018, 10, 6), "cloth", secondaryColor ?? BRASS);
  return parts;
};

const coins: Recipe = ({ size: [w, h, d], color, seed }) => {
  const { parts, add } = kit();
  const rand = seeded(seed);
  const r = w * 0.15;
  const thick = h / 8;
  for (const [x, z, n] of [[-0.3, -0.1, 8], [0.05, -0.2, 6], [0.28, 0.05, 4], [-0.08, 0.2, 2]] as const) {
    for (let i = 0; i < n; i++) add(place(turned([[0, 0], [r * 0.93, 0], [r, thick * 0.25], [r, thick * 0.7], [r * 0.93, thick * 0.92], [r * 0.7, thick * 0.92], [0, thick * 0.92]], 24), x * w + (rand() - 0.5) * r * 0.3, i * thick, z * d + (rand() - 0.5) * r * 0.3), "metal", tone(color, 0.9 + rand() * 0.25));
  }
  return parts;
};

const bread: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  add(turned([[0, 0], [w * 0.47, 0], [w * 0.5, h * 0.3], [w * 0.4, h * 0.75], [w * 0.22, h * 0.95], [0, h]], 28).scale(1, 1, d / w), "clay", color);
  for (const x of [-0.18, 0, 0.18]) {
    const top = h * (x === 0 ? 0.995 : 0.93);
    add(rod([[x * w - w * 0.03, top - h * 0.12, d * 0.28], [x * w, top, 0], [x * w + w * 0.03, top - h * 0.12, -d * 0.28]], h * 0.045, 14, 6), "clay", tone(color, 1.3));
  }
  return parts;
};

const hammer: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const head = h * 0.2;
  add(turned([[0, head * 0.9], [w * 0.09, head * 0.9], [w * 0.08, h * 0.6], [w * 0.12, h * 0.95], [w * 0.09, h], [0, h]], 14), "wood", color);
  add(place(roundedBox(w * 0.72, head, d, 0.025), 0, head / 2, 0), "metal", IRON);
  for (const sx of [-1, 1]) add(place(roundedBox(w * 0.16, head * 1.12, d * 1.1, 0.015), sx * w * 0.4, head * 0.5 + head * 0.06, 0), "metal", tone(IRON, 1.15));
  return parts;
};

const shovel: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const blade = h * 0.28;
  add(slab([[-w * 0.1, 0], [w * 0.1, 0], [w * 0.42, blade * 0.35], [w * 0.46, blade], [-w * 0.46, blade], [-w * 0.42, blade * 0.35]], d * 0.25, 0.006), "metal", "#8C9096");
  add(place(turned([[0, 0], [w * 0.13, 0], [w * 0.1, h * 0.08], [0, h * 0.08]], 12), 0, blade * 0.96, 0), "metal", IRON);
  add(rod([[0, blade, 0], [0, h * 0.9, 0]], w * 0.08, 4, 10), "wood", color);
  add(rod([[-w * 0.3, h * 0.9, 0], [-w * 0.24, h * 0.99, 0], [w * 0.24, h * 0.99, 0], [w * 0.3, h * 0.9, 0], [-w * 0.3, h * 0.9, 0]], w * 0.055, 32, 8), "wood", tone(color, 0.85));
  return parts;
};

/** Point down, hilt up, so it stands as a planted sword. */
const sword: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const guard = h * 0.74;
  add(slab([[0, 0], [w * 0.14, h * 0.09], [w * 0.16, guard], [-w * 0.16, guard], [-w * 0.14, h * 0.09]], d * 0.35, 0.006), "metal", color);
  add(place(roundedBox(w * 0.045, guard * 0.82, d * 0.42, 0.004), 0, guard * 0.55, 0), "metal", tone(color, 0.72));
  add(place(roundedBox(w, h * 0.035, d, 0.015), 0, guard + h * 0.015, 0), "metal", BRASS);
  add(turned([[0, guard], [w * 0.1, guard], [w * 0.085, h * 0.93], [0, h * 0.93]], 12), "cloth", WOOD_DARK);
  for (let i = 0; i < 4; i++) add(ring(w * 0.1, h * 0.006, guard + h * (0.05 + i * 0.035)), "metal", BRASS);
  add(ball(w * 0.14, 0, h * 0.955, 0), "metal", BRASS);
  return parts;
};

const shield: Recipe = ({ size: [w, h, d], color, secondaryColor }) => {
  const { parts, add } = kit();
  const outline = (k: number): [number, number][] =>
    ([[0, 0], [0.32, 0.18], [0.47, 0.42], [0.5, 0.75], [0.5, 0.97], [0, 1], [-0.5, 0.97], [-0.5, 0.75], [-0.47, 0.42], [-0.32, 0.18]] as const).map(([x, y]) => [x * w * k, h * (0.5 + (y - 0.5) * k)]);
  add(slab(outline(1), d * 0.5, 0.015), "metal", BRASS);
  add(place(slab(outline(0.86), d * 0.3, 0.008), 0, 0, d * 0.22), "wood", color);
  const emblem = secondaryColor ?? "#E8E0CF";
  add(place(roundedBox(w * 0.14, h * 0.66, d * 0.14, 0.008), 0, h * 0.52, d * 0.4), "cloth", emblem);
  add(place(roundedBox(w * 0.66, h * 0.11, d * 0.14, 0.008), 0, h * 0.66, d * 0.41), "cloth", emblem);
  add(ball(w * 0.1, 0, h * 0.66, d * 0.45, 1, 1, 0.6), "metal", BRASS);
  return parts;
};

const drum: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = Math.min(w, d) / 2;
  add(turned([[0, 0], [r * 0.9, 0], [r * 0.96, h * 0.5], [r * 0.9, h * 0.94], [0, h * 0.94]], 28), "wood", color);
  add(turned([[0, h * 0.94], [r * 0.92, h * 0.94], [r * 0.9, h * 0.985], [0, h]], 28), "plaster", "#E9DDBE");
  for (const y of [h * 0.05, h * 0.93]) add(ring(r * 0.93, h * 0.04, y), "metal", BRASS);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const at = (k: number, y: number): [number, number, number] => [Math.cos((k / n) * Math.PI * 2) * r * 0.99, y, Math.sin((k / n) * Math.PI * 2) * r * 0.99];
    add(rod([at(i, h * 0.08), at(i + 0.5, h * 0.9)], h * 0.012, 3, 5), "cloth", "#E3D3A8");
    add(rod([at(i + 0.5, h * 0.9), at(i + 1, h * 0.08)], h * 0.012, 3, 5), "cloth", "#E3D3A8");
  }
  return parts;
};

/** A bell hung in a wooden stand, so it has something to stand on. */
const bell: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  for (const sx of [-1, 1]) {
    add(place(roundedBox(w * 0.09, h * 0.94, d * 0.22, 0.02), sx * w * 0.44, h * 0.47, 0), "wood", WOOD_DARK);
    add(place(roundedBox(w * 0.12, h * 0.06, d, 0.02), sx * w * 0.44, h * 0.03, 0), "wood", tone(WOOD_DARK, 0.85));
  }
  add(place(roundedBox(w * 1.02, h * 0.1, d * 0.28, 0.025), 0, h * 0.95, 0), "wood", tone(WOOD_DARK, 1.2));
  const r = w * 0.32;
  add(turned([[r, h * 0.26], [r * 1.06, h * 0.3], [r * 0.78, h * 0.4], [r * 0.6, h * 0.66], [r * 0.45, h * 0.76], [0, h * 0.8]], 28), "metal", color);
  add(ring(r * 0.98, h * 0.018, h * 0.29), "metal", tone(color, 0.75));
  add(rod([[0, h * 0.8, 0], [0, h * 0.9, 0]], w * 0.035, 2, 8), "metal", IRON);
  add(ball(w * 0.07, 0, h * 0.24, 0), "metal", IRON);
  return parts;
};

const candleStand: Recipe = ({ size: [w, h], color }) => {
  const { parts, add } = kit();
  const r = w / 2;
  add(turned([[0, 0], [r * 0.5, 0], [r * 0.44, h * 0.05], [r * 0.1, h * 0.1], [r * 0.08, h * 0.4], [r * 0.18, h * 0.45], [r * 0.08, h * 0.5], [r * 0.08, h * 0.64], [0, h * 0.64]], 18), "metal", color);
  for (const sx of [-1, 1]) add(rod([[0, h * 0.45, 0], [sx * r * 0.55, h * 0.46, 0], [sx * r * 0.82, h * 0.62, 0]], r * 0.06, 14, 8), "metal", color);
  for (const [x, y] of [[-0.82, 0.62], [0, 0.66], [0.82, 0.62]] as const) {
    add(place(turned([[0, 0], [r * 0.14, 0], [r * 0.2, h * 0.025], [0, h * 0.025]], 14), x * r, h * y - h * 0.02, 0), "metal", color);
    add(place(turned([[0, 0], [r * 0.09, 0], [r * 0.09, h * 0.2], [0, h * 0.21]], 12), x * r, h * y, 0), "plaster", "#F3EAD2");
    add(place(turned([[0, 0], [r * 0.07, h * 0.035], [0, h * 0.11]], 10), x * r, h * y + h * 0.22, 0), "glow", "#FFB03A");
  }
  return parts;
};

const scroll: Recipe = ({ size: [w, h, d], color }) => {
  const { parts, add } = kit();
  const r = h / 2;
  add(place(roundedBox(w * 0.72, h * 0.08, d * 0.86, h * 0.02), 0, h * 0.04, 0), "plaster", color);
  for (let i = 0; i < 4; i++) add(place(roundedBox(w * (0.5 - (i % 2) * 0.08), 0.004, d * 0.04, 0.001), -w * 0.02 * (i % 2), h * 0.081, -d * 0.24 + i * d * 0.16), "plain", "#5A4632");
  for (const sx of [-1, 1]) {
    add(place(turned([[0, 0], [r, 0], [r, d * 0.88], [0, d * 0.88]], 20), sx * w * 0.38, r, -d * 0.44, Math.PI / 2), "plaster", tone(color, 0.92));
    add(place(turned([[0, 0], [r * 0.3, 0], [r * 0.3, d], [0, d]], 12), sx * w * 0.38, r, -d / 2, Math.PI / 2), "wood", WOOD_DARK);
  }
  return parts;
};

export const MORE_RECIPES = {
  bed, shelf, lamp, pot, book, rug,
  wall, door, window: windowFrame, stairs, column, "lantern-post": lanternPost,
  basket, barrel, pouch, coins, bread,
  hammer, shovel, sword, shield, drum, bell, "candle-stand": candleStand, scroll,
} satisfies Record<string, (o: ObjectOptions) => ObjectPart[]>;
