/** Code-drawn surface patterns, tinted with the object's own colour. One tile covers TILE_METRES. */
import * as THREE from "three";
import type { Surface } from "../lib/objects/drawing";
import { seeded, tone } from "../lib/objects/shapes";

const SIZE = 256;
const cache = new Map<string, THREE.CanvasTexture>();

function paint(ctx: CanvasRenderingContext2D, surface: Surface, color: string): void {
  const rand = seeded(surface.length * 977);
  const fill = (c: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = c;
    // Drawn again one tile over in each direction, so patterns wrap without a seam.
    for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) ctx.fillRect(x + dx, y + dy, w, h);
  };
  const speckle = (n: number, spread: number, big = 3) => {
    for (let i = 0; i < n; i++) fill(tone(color, 1 + (rand() - 0.55) * spread), rand() * SIZE, rand() * SIZE, 1 + rand() * big, 1 + rand() * big);
  };
  fill(color, 0, 0, SIZE, SIZE);
  if (surface === "wood") {
    for (let i = 0; i < 46; i++) {
      const y = rand() * SIZE;
      const [phase, amp] = [rand() * 6.3, 1 + rand() * 4];
      ctx.strokeStyle = tone(color, rand() < 0.7 ? 0.62 + rand() * 0.2 : 1.18);
      ctx.lineWidth = 0.8 + rand() * 2.2;
      for (const dy of [-SIZE, 0, SIZE]) {
        ctx.beginPath();
        for (let x = 0; x <= SIZE; x += 8) ctx.lineTo(x, y + dy + Math.sin((x / SIZE) * Math.PI * 2 + phase) * amp);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 2; i++) {
      const [x, y] = [rand() * SIZE, rand() * SIZE];
      for (let r = 9; r > 1; r -= 3) {
        ctx.strokeStyle = tone(color, 0.55);
        ctx.beginPath();
        ctx.ellipse(x, y, r * 2.2, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (surface === "stone") {
    fill(tone(color, 0.62), 0, 0, SIZE, SIZE);
    const rows = 5;
    const rh = SIZE / rows;
    for (let row = 0; row < rows; row++) {
      let x = rand() * 40;
      const end = x + SIZE;
      while (x < end - 4) {
        const w = Math.min(end - x, 48 + rand() * 52);
        const c = tone(color, 0.86 + rand() * 0.28);
        fill(c, x + 2, row * rh + 2, w - 4, rh - 4);
        fill(tone(c, 1.16), x + 2, row * rh + 2, w - 4, 3);
        fill(tone(c, 0.82), x + 2, (row + 1) * rh - 6, w - 4, 4);
        x += w;
      }
    }
    speckle(500, 0.35);
  } else if (surface === "weave") {
    const n = 16;
    const s = SIZE / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const over = (i + j) % 2 === 0;
        const c = tone(color, (over ? 1.08 : 0.82) + (rand() - 0.5) * 0.14);
        fill(c, i * s + (over ? 1 : 3), j * s + (over ? 3 : 1), s - (over ? 2 : 6), s - (over ? 6 : 2));
      }
    }
    speckle(350, 0.4, 2);
  } else if (surface === "clay") {
    for (let i = 0; i < 14; i++) fill(tone(color, 0.93 + rand() * 0.14), 0, rand() * SIZE, SIZE, 2 + rand() * 10);
    speckle(900, 0.4);
  } else if (surface === "tile") {
    const n = 8;
    const s = SIZE / n;
    for (let i = 0; i < n; i++) {
      fill(tone(color, 0.9 + rand() * 0.2), i * s, 0, s, SIZE);
      fill(tone(color, 0.66), i * s, 0, 3, SIZE);
      fill(tone(color, 1.14), i * s + 5, 0, 4, SIZE);
    }
    speckle(600, 0.3);
  } else if (surface === "metal") {
    for (let i = 0; i < 160; i++) fill(tone(color, 0.85 + rand() * 0.4), rand() * SIZE, rand() * SIZE, 20 + rand() * 90, 1);
  } else if (surface === "cloth") {
    for (let i = 0; i < SIZE; i += 6) {
      fill(tone(color, 0.93), i, 0, 2, SIZE);
      fill(tone(color, 1.06), 0, i, SIZE, 2);
    }
  } else if (surface === "plaster") {
    speckle(700, 0.16, 7);
  }
}

export function surfaceTexture(surface: Surface, color: string): THREE.CanvasTexture {
  const key = `${surface}:${color}`;
  let tex = cache.get(key);
  if (!tex) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    paint(canvas.getContext("2d")!, surface, color);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    cache.set(key, tex);
  }
  return tex;
}
