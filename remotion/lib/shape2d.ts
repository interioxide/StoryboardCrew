import * as THREE from "three";
import type { CharacterCustomAccentSpec } from "../../src/script/scriptJson.js";

const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, Number.isFinite(v) ? v : 0));

/**
 * Deterministic, zero-dependency parser for a safe subset of SVG path commands:
 * M x y, L x y, Q cx cy x y, C c1x c1y c2x c2y x y, Z.
 * Coordinates are clamped to [-clampMax, clampMax]. Returns null if malformed.
 */
export function parsePath2D(d: string, clampMax = 12): THREE.Shape | null {
  const tokens = d.trim().match(/[MLQCZmlqcz]|[-+]?(?:\d+\.?\d*|\.\d+)/g);
  if (!tokens || tokens.length < 3) return null;

  const shape = new THREE.Shape();
  let i = 0;
  let cmd = "";
  let commands = 0;
  let started = false;
  let curX = 0;
  let curY = 0;

  const nextNum = (): number | null => {
    if (i >= tokens.length) return null;
    const n = Number(tokens[i++]);
    return Number.isFinite(n) ? clamp(n, clampMax) : null;
  };

  while (i < tokens.length && commands < 64) {
    const t = tokens[i]!;
    if (/^[MLQCZmlqcz]$/.test(t)) {
      cmd = t;
      i++;
    } else if (!cmd) {
      return null;
    }
    commands++;
    const rel = cmd === cmd.toLowerCase();
    const u = cmd.toUpperCase();

    if (u === "Z") {
      shape.closePath();
      cmd = "";
      continue;
    }
    if (u === "M" || u === "L") {
      const rx = nextNum();
      const ry = nextNum();
      if (rx === null || ry === null) return null;
      const x = rel ? clamp(curX + rx, clampMax) : rx;
      const y = rel ? clamp(curY + ry, clampMax) : ry;
      if (u === "M" && !started) {
        shape.moveTo(x, y);
        started = true;
      } else if (u === "M") {
        shape.moveTo(x, y);
      } else {
        if (!started) { shape.moveTo(x, y); started = true; }
        else shape.lineTo(x, y);
      }
      curX = x;
      curY = y;
      if (u === "M") cmd = rel ? "l" : "L";
    } else if (u === "Q") {
      const rcx = nextNum(), rcy = nextNum(), rx = nextNum(), ry = nextNum();
      if (rcx === null || rcy === null || rx === null || ry === null) return null;
      const cx = rel ? clamp(curX + rcx, clampMax) : rcx;
      const cy = rel ? clamp(curY + rcy, clampMax) : rcy;
      const x = rel ? clamp(curX + rx, clampMax) : rx;
      const y = rel ? clamp(curY + ry, clampMax) : ry;
      if (!started) { shape.moveTo(cx, cy); started = true; }
      shape.quadraticCurveTo(cx, cy, x, y);
      curX = x;
      curY = y;
    } else if (u === "C") {
      const r1x = nextNum(), r1y = nextNum(), r2x = nextNum(), r2y = nextNum(), rx = nextNum(), ry = nextNum();
      if (r1x === null || r1y === null || r2x === null || r2y === null || rx === null || ry === null) return null;
      const c1x = rel ? clamp(curX + r1x, clampMax) : r1x;
      const c1y = rel ? clamp(curY + r1y, clampMax) : r1y;
      const c2x = rel ? clamp(curX + r2x, clampMax) : r2x;
      const c2y = rel ? clamp(curY + r2y, clampMax) : r2y;
      const x = rel ? clamp(curX + rx, clampMax) : rx;
      const y = rel ? clamp(curY + ry, clampMax) : ry;
      if (!started) { shape.moveTo(c1x, c1y); started = true; }
      shape.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
      curX = x;
      curY = y;
    }
  }

  return started ? shape : null;
}

function makeRegularPolygon(sides: number, rx: number, ry: number, startAngle = Math.PI / 2): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = startAngle + (i * Math.PI * 2) / sides;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/** Builds a centered THREE.Shape for any of the 24 CharacterCustomAccent shape kinds. */
export function buildPrimitive2DShape(
  kind: CharacterCustomAccentSpec["shape"],
  w: number,
  h: number,
  points?: Array<[number, number]>,
  path?: string,
): THREE.Shape | null {
  const hw = w / 2;
  const hh = h / 2;

  if (kind === "path" && path) return parsePath2D(path, 1.6);
  if (kind === "polygon" && points && points.length >= 3) {
    const s = new THREE.Shape();
    points.forEach(([px, py], idx) => {
      if (idx === 0) s.moveTo(px, py);
      else s.lineTo(px, py);
    });
    s.closePath();
    return s;
  }

  const s = new THREE.Shape();
  switch (kind) {
    case "circle":
    case "oval":
      s.absellipse(0, 0, hw, hh, 0, Math.PI * 2, false, 0);
      return s;
    case "ring": {
      s.absellipse(0, 0, hw, hh, 0, Math.PI * 2, false, 0);
      const hole = new THREE.Path();
      hole.absellipse(0, 0, hw * 0.62, hh * 0.62, 0, Math.PI * 2, true, 0);
      s.holes.push(hole);
      return s;
    }
    case "triangle":
      s.moveTo(-hw, -hh);
      s.lineTo(0, hh);
      s.lineTo(hw, -hh);
      s.closePath();
      return s;
    case "trapezoid":
      s.moveTo(-hw, -hh);
      s.lineTo(-hw * 0.62, hh);
      s.lineTo(hw * 0.62, hh);
      s.lineTo(hw, -hh);
      s.closePath();
      return s;
    case "diamond":
      s.moveTo(0, hh);
      s.lineTo(hw, 0);
      s.lineTo(0, -hh);
      s.lineTo(-hw, 0);
      s.closePath();
      return s;
    case "pentagon":
      return makeRegularPolygon(5, hw, hh);
    case "hexagon":
      return makeRegularPolygon(6, hw, hh);
    case "octagon":
      return makeRegularPolygon(8, hw, hh, Math.PI / 8);
    case "star": {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 1 : 0.44;
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const x = Math.cos(a) * hw * r;
        const y = Math.sin(a) * hh * r;
        if (i === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      }
      s.closePath();
      return s;
    }
    case "crescent":
      s.moveTo(-hw, hh * 0.85);
      s.quadraticCurveTo(-hw * 0.55, -hh, 0, -hh);
      s.quadraticCurveTo(hw * 0.55, -hh, hw, hh * 0.85);
      s.quadraticCurveTo(hw * 0.35, -hh * 0.28, 0, -hh * 0.28);
      s.quadraticCurveTo(-hw * 0.35, -hh * 0.28, -hw, hh * 0.85);
      s.closePath();
      return s;
    case "arc":
      s.moveTo(-hw, -hh * 0.2);
      s.quadraticCurveTo(0, hh * 1.15, hw, -hh * 0.2);
      s.quadraticCurveTo(0, hh * 0.45, -hw, -hh * 0.2);
      s.closePath();
      return s;
    case "teardrop":
      s.moveTo(0, hh);
      s.quadraticCurveTo(hw * 1.15, -hh * 0.15, 0, -hh);
      s.quadraticCurveTo(-hw * 1.15, -hh * 0.15, 0, hh);
      s.closePath();
      return s;
    case "shield":
      s.moveTo(-hw, hh);
      s.quadraticCurveTo(0, hh * 1.12, hw, hh);
      s.quadraticCurveTo(hw * 0.92, -hh * 0.18, 0, -hh);
      s.quadraticCurveTo(-hw * 0.92, -hh * 0.18, -hw, hh);
      s.closePath();
      return s;
    case "leaf":
      s.moveTo(0, hh);
      s.quadraticCurveTo(hw * 1.1, hh * 0.2, 0, -hh);
      s.quadraticCurveTo(-hw * 1.1, hh * 0.2, 0, hh);
      s.closePath();
      return s;
    case "flame":
      s.moveTo(0, hh);
      s.quadraticCurveTo(hw * 0.9, hh * 0.2, hw * 0.68, -hh * 0.45);
      s.quadraticCurveTo(hw * 0.35, -hh, 0, -hh);
      s.quadraticCurveTo(-hw * 0.35, -hh, -hw * 0.68, -hh * 0.45);
      s.quadraticCurveTo(-hw * 0.9, hh * 0.2, 0, hh);
      s.closePath();
      return s;
    case "wave":
      s.moveTo(-hw, 0);
      s.quadraticCurveTo(-hw * 0.5, hh, 0, 0);
      s.quadraticCurveTo(hw * 0.5, -hh, hw, 0);
      s.lineTo(hw, -hh * 0.45);
      s.quadraticCurveTo(hw * 0.5, -hh * 1.35, 0, -hh * 0.45);
      s.quadraticCurveTo(-hw * 0.5, hh * 0.55, -hw, -hh * 0.45);
      s.closePath();
      return s;
    case "zigzag": {
      const steps = 6;
      s.moveTo(-hw, -hh);
      for (let i = 0; i <= steps; i++) {
        const x = -hw + (i * w) / steps;
        const y = i % 2 === 0 ? -hh * 0.2 : hh;
        s.lineTo(x, y);
      }
      s.lineTo(hw, -hh);
      s.closePath();
      return s;
    }
    case "arrow":
      s.moveTo(0, hh);
      s.lineTo(hw, 0);
      s.lineTo(hw * 0.4, 0);
      s.lineTo(hw * 0.4, -hh);
      s.lineTo(-hw * 0.4, -hh);
      s.lineTo(-hw * 0.4, 0);
      s.lineTo(-hw, 0);
      s.closePath();
      return s;
    case "cross": {
      const armW = hw * 0.34;
      const armH = hh * 0.34;
      s.moveTo(-armW, hh);
      s.lineTo(armW, hh);
      s.lineTo(armW, armH);
      s.lineTo(hw, armH);
      s.lineTo(hw, -armH);
      s.lineTo(armW, -armH);
      s.lineTo(armW, -hh);
      s.lineTo(-armW, -hh);
      s.lineTo(-armW, -armH);
      s.lineTo(-hw, -armH);
      s.lineTo(-hw, armH);
      s.lineTo(-armW, armH);
      s.closePath();
      return s;
    }
    case "rect":
    case "strip":
    default:
      s.moveTo(-hw, -hh);
      s.lineTo(hw, -hh);
      s.lineTo(hw, hh);
      s.lineTo(-hw, hh);
      s.closePath();
      return s;
  }
}

const patternTexCache = new Map<string, THREE.CanvasTexture>();

/** Tiny cached procedural 2D CanvasTexture for woven textiles, plaid, scales, chevron, dots, and gradients. */
export function getPatternTexture(
  color: string,
  fill2: string,
  pattern: NonNullable<CharacterCustomAccentSpec["pattern"]>,
): THREE.CanvasTexture | null {
  if (pattern === "none" || typeof document === "undefined") return null;
  const key = `${color}:${fill2}:${pattern}`;
  const hit = patternTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = fill2;
  ctx.strokeStyle = fill2;

  if (pattern === "stripes-h") {
    for (let y = 0; y < size; y += 32) ctx.fillRect(0, y, size, 14);
  } else if (pattern === "stripes-v") {
    for (let x = 0; x < size; x += 32) ctx.fillRect(x, 0, 14, size);
  } else if (pattern === "plaid") {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < size; i += 32) {
      ctx.fillRect(0, i, size, 12);
      ctx.fillRect(i, 0, 12, size);
    }
    ctx.globalAlpha = 1;
  } else if (pattern === "dots") {
    for (let y = 16; y < size; y += 32) {
      for (let x = 16; x < size; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === "chevron") {
    ctx.lineWidth = 10;
    for (let y = 16; y < size + 32; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size / 2, y - 16);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  } else if (pattern === "scales") {
    ctx.lineWidth = 5;
    for (let row = 0; row < 5; row++) {
      const y = row * 28;
      const shift = (row % 2) * 16;
      for (let x = -16; x < size + 32; x += 32) {
        ctx.beginPath();
        ctx.arc(x + shift, y, 15, 0, Math.PI);
        ctx.stroke();
      }
    }
  } else if (pattern === "gradient-v") {
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, color);
    g.addColorStop(1, fill2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  patternTexCache.set(key, tex);
  return tex;
}
