import * as THREE from "three";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import "@fontsource/caveat/700.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/montserrat/800.css";
import type { DocRevealSpec } from "../../src/script/scriptJson.js";
import { docLayout, type DocLayout } from "./docReveal";
import { DOC_CORNER, RECEIPT_TEETH } from "./docLook";

export { DOC_CORNER, RECEIPT_TEETH };

/** Fonts the document textures draw with (OFL, bundled via @fontsource, logged in assets/LICENSES.csv). */
export const DOC_FONTS = {
  period: "'IM Fell English'",
  hand: "'Caveat'",
  type: "'Courier Prime'",
  print: "'Montserrat'",
} as const;

const FONT_SPECS = [
  `64px ${DOC_FONTS.period}`,
  `italic 64px ${DOC_FONTS.period}`,
  `700 64px ${DOC_FONTS.hand}`,
  `64px ${DOC_FONTS.type}`,
  `700 64px ${DOC_FONTS.type}`,
  `500 64px ${DOC_FONTS.print}`,
  `700 64px ${DOC_FONTS.print}`,
  `800 64px ${DOC_FONTS.print}`,
];

/** True once every document font is ready to draw (checked synchronously). */
export function docFontsAvailable(): boolean {
  if (typeof document === "undefined" || !document.fonts) return true;
  return FONT_SPECS.every(f => document.fonts.check(f));
}

let fontsReady: Promise<void> | null = null;
/** Resolves once every document font can be drawn on a canvas. */
export function loadDocFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  fontsReady ??= Promise.all(FONT_SPECS.map(f => document.fonts.load(f))).then(() => undefined, () => undefined);
  return fontsReady;
}

export type DocLook = {
  /** Parchment + period type (false) or modern paper (true). */
  modern: boolean;
  /** Modern paper set in clean print (Montserrat) instead of the typewriter (present-day documents and screens). */
  print?: boolean;
  paper: string;
  ink: string;
  stamp: string;
  /** Drop-cap box colour (period documents). */
  accent: string;
};

/** Canvas width of every document texture (height follows the paper aspect). */
export const DOC_TEX_W = 1024;

function seeded(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Shrinks `px` until `text` fits `maxW` in `font(px)`. */
function fitFont(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, maxW: number): number {
  let size = px;
  ctx.font = font(size);
  while (size > 10 && ctx.measureText(text).width > maxW) {
    size *= 0.94;
    ctx.font = font(size);
  }
  return size;
}

function toTexture(c: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

type FontFn = (px: number) => string;

/** Key lines: handwriting, clean print, typewriter or period italic. */
function lineFont(look: DocLook, hand: boolean): FontFn {
  if (hand) return px => `700 ${px}px ${DOC_FONTS.hand}`;
  if (look.print) return px => `700 ${px}px ${DOC_FONTS.print}`;
  return look.modern ? px => `700 ${px}px ${DOC_FONTS.type}` : px => `italic ${px}px ${DOC_FONTS.period}`;
}

/** Titles and mastheads. */
function titleFontFor(look: DocLook): FontFn {
  if (look.print) return px => `800 ${px}px ${DOC_FONTS.print}`;
  return look.modern ? px => `700 ${px}px ${DOC_FONTS.type}` : px => `${px}px ${DOC_FONTS.period}`;
}

/** Small print and the struck figure. */
function smallFontFor(look: DocLook): FontFn {
  if (look.print) return px => `500 ${px}px ${DOC_FONTS.print}`;
  return look.modern ? px => `${px}px ${DOC_FONTS.type}` : px => `italic ${px}px ${DOC_FONTS.period}`;
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Clips the sheet to its outline: rounded corners for screens and cards, a torn zigzag foot for receipts. */
function clipSheet(ctx: CanvasRenderingContext2D, W: number, H: number, kind: DocRevealSpec["kind"]): void {
  const r = DOC_CORNER[kind];
  if (r) {
    roundRectPath(ctx, 0, 0, W, H, r * W);
    ctx.clip();
  } else if (kind === "receipt") {
    const n = RECEIPT_TEETH.count;
    const d = RECEIPT_TEETH.depth * W;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H - d);
    for (let i = n - 1; i >= 0; i--) {
      ctx.lineTo(((i + 0.5) / n) * W, H);
      ctx.lineTo((i / n) * W, H - d);
    }
    ctx.closePath();
    ctx.clip();
  }
}

/** Aged paper, title, small print, ruled lines and the struck correction (key lines and stamp are separate layers). */
function drawBase(ctx: CanvasRenderingContext2D, W: number, H: number, spec: DocRevealSpec, look: DocLook, layout: DocLayout): void {
  clipSheet(ctx, W, H, spec.kind);
  if (spec.kind === "phone") return drawPhoneBase(ctx, W, H, spec, look, layout);
  if (spec.kind === "id-card") return drawCardBase(ctx, W, H, spec, look, layout);
  if (spec.kind === "receipt") return drawReceiptBase(ctx, W, H, spec, look, layout);
  const rnd = seeded(`${spec.title}|${spec.kind}`);
  // Paper: warm centre, darker worn edge, fibres and a few foxing spots.
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, shade(look.paper, 1.03));
  g.addColorStop(0.7, look.paper);
  g.addColorStop(1, shade(look.paper, look.modern ? 0.9 : 0.74));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = look.modern ? 0.05 : 0.09;
  for (let i = 0; i < 900; i++) {
    ctx.strokeStyle = rnd() > 0.5 ? shade(look.paper, 0.7) : shade(look.paper, 1.12);
    ctx.lineWidth = 1 + rnd() * 1.5;
    const x = rnd() * W, y = rnd() * H, a = rnd() * Math.PI, l = 6 + rnd() * 26;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  if (!look.modern) {
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = shade(look.paper, 0.78);
      ctx.globalAlpha = 0.06 + rnd() * 0.08;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, 8 + rnd() * 40, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Thin inner border on formal documents.
  if (spec.kind === "contract" || spec.kind === "paper" || spec.kind === "scroll") {
    ctx.strokeStyle = shade(look.ink, 1);
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 4;
    ctx.strokeRect(W * 0.045, H * 0.03, W * 0.91, H * 0.94);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = look.ink;
  ctx.textBaseline = "middle";
  // Title, with a boxed drop cap on period documents and a ruled masthead on newspapers.
  const titleY = layout.title.y * H;
  const titleFont = titleFontFor(look);
  if (!look.modern && spec.kind !== "newspaper" && spec.kind !== "telegram") {
    const cap = spec.title[0]!;
    const rest = spec.title.slice(1);
    const px = fitFont(ctx, spec.title, titleFont, layout.title.size * W * 1.05, W * 0.78);
    ctx.font = titleFont(px);
    const capBox = px * 1.25;
    const restW = ctx.measureText(rest).width;
    const totalW = capBox + px * 0.08 + restW;
    const x0 = (W - totalW) / 2;
    ctx.fillStyle = look.accent;
    ctx.fillRect(x0, titleY - capBox / 2, capBox, capBox);
    ctx.strokeStyle = "#C9A227";
    ctx.lineWidth = Math.max(3, px * 0.05);
    ctx.strokeRect(x0 + ctx.lineWidth, titleY - capBox / 2 + ctx.lineWidth, capBox - ctx.lineWidth * 2, capBox - ctx.lineWidth * 2);
    ctx.fillStyle = "#F7E7B4";
    ctx.textAlign = "center";
    ctx.font = titleFont(px * 1.1);
    ctx.fillText(cap, x0 + capBox / 2, titleY + px * 0.04);
    ctx.fillStyle = "#9B1C1C";
    ctx.textAlign = "left";
    ctx.font = titleFont(px);
    ctx.fillText(rest, x0 + capBox + px * 0.08, titleY + px * 0.06);
  } else {
    const px = fitFont(ctx, spec.title.toUpperCase(), titleFont, layout.title.size * W, W * 0.86);
    ctx.font = titleFont(px);
    ctx.textAlign = "center";
    ctx.fillStyle = spec.kind === "newspaper" ? look.ink : "#9B1C1C";
    ctx.fillText(spec.kind === "newspaper" || spec.kind === "telegram" ? spec.title.toUpperCase() : spec.title, W / 2, titleY);
    if (spec.kind === "newspaper") {
      ctx.fillStyle = look.ink;
      ctx.fillRect(W * 0.06, titleY + px * 0.7, W * 0.88, 5);
      ctx.fillRect(W * 0.06, titleY + px * 0.7 + 10, W * 0.88, 2);
    }
  }
  ctx.fillStyle = look.ink;
  ctx.textAlign = "center";
  if (spec.smallPrint && layout.smallPrint) {
    const f = smallFontFor(look);
    const px = fitFont(ctx, spec.smallPrint, f, layout.smallPrint.size * W, W * 0.82);
    ctx.font = f(px);
    ctx.globalAlpha = 0.85;
    ctx.fillText(spec.smallPrint, W / 2, layout.smallPrint.y * H);
    ctx.globalAlpha = 1;
  }
  // Faint ruled lines under the key lines (ledgers and letters).
  if (spec.kind === "ledger" || spec.kind === "letter") {
    ctx.strokeStyle = spec.kind === "ledger" ? "rgba(37,99,235,0.25)" : "rgba(60,40,20,0.18)";
    ctx.lineWidth = 2;
    for (const l of layout.lines) {
      const y = (l.y + l.height * 0.32) * H;
      ctx.beginPath();
      ctx.moveTo(W * 0.08, y);
      ctx.lineTo(W * 0.92, y);
      ctx.stroke();
    }
  }
  // Newspaper body: grey columns of "text" below the lines (texture only).
  if (spec.kind === "newspaper") {
    const lastY = (layout.lines[layout.lines.length - 1]?.y ?? 0.5) + 0.08;
    ctx.fillStyle = shade(look.ink, 1);
    ctx.globalAlpha = 0.22;
    for (let col = 0; col < 3; col++) {
      for (let y = lastY * H; y < H * 0.95; y += 18) {
        const w = (W * 0.86) / 3 - 18;
        ctx.fillRect(W * 0.07 + col * (w + 18), y, w * (0.75 + rnd() * 0.25), 8);
      }
    }
    ctx.globalAlpha = 1;
  }
  drawStrike(ctx, W, H, spec, look, layout);
}

/** Struck-out figure and its red handwritten correction. */
function drawStrike(ctx: CanvasRenderingContext2D, W: number, H: number, spec: DocRevealSpec, look: DocLook, layout: DocLayout): void {
  if (spec.strike && layout.strike) {
    const y = layout.strike.y * H;
    const pxs = layout.strike.size * W;
    const sf = smallFontFor(look);
    ctx.font = sf(pxs);
    const sw = ctx.measureText(spec.strike.text).width;
    const hf = (px: number) => `700 ${px}px ${DOC_FONTS.hand}`;
    ctx.font = hf(pxs * 1.35);
    const rw = spec.strike.replace ? ctx.measureText(spec.strike.replace).width : 0;
    const x0 = (W - (sw + (rw ? rw + pxs : 0))) / 2;
    ctx.textAlign = "left";
    ctx.font = sf(pxs);
    ctx.fillStyle = look.ink;
    ctx.fillText(spec.strike.text, x0, y);
    ctx.strokeStyle = "#B91C1C";
    ctx.lineWidth = Math.max(3, pxs * 0.12);
    ctx.beginPath();
    ctx.moveTo(x0 - 4, y + 2);
    ctx.lineTo(x0 + sw + 4, y - 3);
    ctx.stroke();
    if (spec.strike.replace) {
      ctx.fillStyle = "#B91C1C";
      ctx.font = hf(pxs * 1.35);
      ctx.fillText(spec.strike.replace, x0 + sw + pxs, y);
    }
  }
}

/** Chat app screen: status bar, contact header (title = contact, small print = status), wallpaper, input bar. */
function drawPhoneBase(ctx: CanvasRenderingContext2D, W: number, H: number, spec: DocRevealSpec, look: DocLook, layout: DocLayout): void {
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, W, H);
  // Faint wallpaper dots behind the bubbles.
  ctx.fillStyle = "rgba(47,124,246,0.05)";
  for (let y = H * 0.17; y < H * 0.9; y += W * 0.06) {
    for (let x = W * 0.03 + ((y / (W * 0.06)) % 2) * W * 0.03; x < W; x += W * 0.06) {
      ctx.beginPath();
      ctx.arc(x, y, W * 0.006, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const ui = (w: number, px: number) => `${w} ${px}px ${DOC_FONTS.print}`;
  // Status bar: time, camera notch, signal and battery.
  const sb = H * 0.035;
  ctx.fillStyle = "#111";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = ui(700, W * 0.042);
  ctx.fillText("9:41", W * 0.08, sb);
  roundRectPath(ctx, W * 0.38, sb - W * 0.028, W * 0.24, W * 0.056, W * 0.028);
  ctx.fill();
  for (let i = 0; i < 4; i++) ctx.fillRect(W * (0.72 + i * 0.022), sb + W * 0.016 - W * 0.01 * (i + 1), W * 0.014, W * 0.01 * (i + 1));
  ctx.lineWidth = W * 0.005;
  ctx.strokeStyle = "#111";
  roundRectPath(ctx, W * 0.83, sb - W * 0.016, W * 0.085, W * 0.032, W * 0.008);
  ctx.stroke();
  ctx.fillRect(W * 0.836, sb - W * 0.01, W * 0.06, W * 0.02);
  // Contact header.
  const hTop = H * 0.06, hBot = H * 0.155;
  ctx.fillStyle = "#F4F4F7";
  ctx.fillRect(0, hTop, W, hBot - hTop);
  ctx.fillStyle = "#D5D5DC";
  ctx.fillRect(0, hBot, W, Math.max(2, W * 0.003));
  ctx.strokeStyle = "#2F7CF6";
  ctx.lineWidth = W * 0.012;
  ctx.lineCap = "round";
  const cy = layout.title.y * H;
  ctx.beginPath();
  ctx.moveTo(W * 0.075, cy - W * 0.03);
  ctx.lineTo(W * 0.045, cy);
  ctx.lineTo(W * 0.075, cy + W * 0.03);
  ctx.stroke();
  const av = W * 0.055;
  ctx.fillStyle = look.accent;
  ctx.beginPath();
  ctx.arc(W * 0.17, (hTop + hBot) / 2, av, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.font = ui(700, av * 1.1);
  ctx.fillText(spec.title.trim()[0]!.toUpperCase(), W * 0.17, (hTop + hBot) / 2 + av * 0.04);
  ctx.textAlign = "left";
  ctx.fillStyle = "#111";
  const tf: FontFn = px => ui(800, px);
  const nameY = spec.smallPrint && layout.smallPrint ? cy - H * 0.012 : (hTop + hBot) / 2;
  ctx.font = tf(fitFont(ctx, spec.title, tf, layout.title.size * W, W * 0.7));
  ctx.fillText(spec.title, W * 0.26, nameY);
  if (spec.smallPrint && layout.smallPrint) {
    const sf: FontFn = px => ui(500, px);
    ctx.fillStyle = "#6B6B76";
    ctx.font = sf(fitFont(ctx, spec.smallPrint, sf, layout.smallPrint.size * W, W * 0.7));
    ctx.fillText(spec.smallPrint, W * 0.26, layout.smallPrint.y * H + H * 0.004);
  }
  // Input bar.
  const iy = H * 0.925;
  ctx.fillStyle = "#F4F4F7";
  ctx.fillRect(0, H * 0.89, W, H * 0.11);
  ctx.strokeStyle = "#C9C9D2";
  ctx.lineWidth = W * 0.005;
  roundRectPath(ctx, W * 0.06, iy - W * 0.045, W * 0.72, W * 0.09, W * 0.045);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#9A9AA5";
  ctx.font = ui(500, W * 0.04);
  ctx.fillText("Message", W * 0.1, iy);
  ctx.fillStyle = "#2F7CF6";
  ctx.beginPath();
  ctx.arc(W * 0.87, iy, W * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = W * 0.01;
  ctx.beginPath();
  ctx.moveTo(W * 0.87, iy + W * 0.025);
  ctx.lineTo(W * 0.87, iy - W * 0.025);
  ctx.moveTo(W * 0.85, iy - W * 0.005);
  ctx.lineTo(W * 0.87, iy - W * 0.025);
  ctx.lineTo(W * 0.89, iy - W * 0.005);
  ctx.stroke();
  ctx.lineCap = "butt";
}

/** ID card: pale guilloche ground, coloured header band with the title, photo with a silhouette, chip. */
function drawCardBase(ctx: CanvasRenderingContext2D, W: number, H: number, spec: DocRevealSpec, look: DocLook, layout: DocLayout): void {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#F3F7FB");
  g.addColorStop(1, "#E3ECF5");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Guilloche security waves.
  ctx.strokeStyle = "rgba(30,58,138,0.08)";
  ctx.lineWidth = 2;
  for (let k = 0; k < 14; k++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = H * (0.25 + k * 0.055) + Math.sin(x / (W * 0.06) + k * 0.7) * H * 0.025;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Header band and title.
  const band = H * 0.2;
  ctx.fillStyle = look.accent;
  ctx.fillRect(0, 0, W, band);
  ctx.fillStyle = "#C9A227";
  ctx.fillRect(0, band, W, H * 0.012);
  const tf = titleFontFor({ ...look, print: true });
  const title = spec.title.toUpperCase();
  ctx.font = tf(fitFont(ctx, title, tf, layout.title.size * W, W * 0.86));
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, W / 2, layout.title.y * H);
  // Photo with a head-and-shoulders silhouette.
  const px = W * 0.05, py = H * 0.3, pw = W * 0.27, ph = H * 0.58;
  ctx.fillStyle = "#C7D3E0";
  roundRectPath(ctx, px, py, pw, ph, W * 0.012);
  ctx.fill();
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, W * 0.012);
  ctx.clip();
  ctx.fillStyle = "#8FA0B4";
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + ph * 0.4, pw * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + ph * 1.02, pw * 0.46, ph * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#6B7C90";
  ctx.lineWidth = 3;
  roundRectPath(ctx, px, py, pw, ph, W * 0.012);
  ctx.stroke();
  if (spec.smallPrint && layout.smallPrint) {
    const sf = smallFontFor({ ...look, print: true });
    ctx.font = sf(fitFont(ctx, spec.smallPrint, sf, layout.smallPrint.size * W, W * 0.56));
    ctx.fillStyle = "#4B5563";
    ctx.fillText(spec.smallPrint, W * 0.66, layout.smallPrint.y * H);
  }
  // Gold chip, bottom right.
  ctx.fillStyle = "#D4AF37";
  roundRectPath(ctx, W * 0.84, H * 0.8, W * 0.1, H * 0.13, W * 0.012);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,60,10,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.84, H * 0.865);
  ctx.lineTo(W * 0.94, H * 0.865);
  ctx.moveTo(W * 0.89, H * 0.8);
  ctx.lineTo(W * 0.89, H * 0.93);
  ctx.stroke();
}

/** Thermal till receipt: shop name, date line, dashed rules, item rows, barcode (the foot is torn by clipSheet). */
function drawReceiptBase(ctx: CanvasRenderingContext2D, W: number, H: number, spec: DocRevealSpec, look: DocLook, layout: DocLayout): void {
  const rnd = seeded(`${spec.title}|receipt`);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#FBFBF6");
  g.addColorStop(1, "#F1F0E8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const mono: FontFn = px => `700 ${px}px ${DOC_FONTS.type}`;
  const ink = "#2A2A2E";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const title = spec.title.toUpperCase();
  ctx.font = mono(fitFont(ctx, title, mono, layout.title.size * W, W * 0.86));
  ctx.fillText(title, W / 2, layout.title.y * H);
  if (spec.smallPrint && layout.smallPrint) {
    const sf: FontFn = px => `${px}px ${DOC_FONTS.type}`;
    ctx.font = sf(fitFont(ctx, spec.smallPrint, sf, layout.smallPrint.size * W, W * 0.86));
    ctx.fillText(spec.smallPrint, W / 2, layout.smallPrint.y * H);
  }
  const dashed = (y: number) => {
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 3;
    ctx.setLineDash([W * 0.025, W * 0.018]);
    ctx.beginPath();
    ctx.moveTo(W * 0.06, y);
    ctx.lineTo(W * 0.94, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };
  const first = layout.lines[0];
  const last = layout.lines[layout.lines.length - 1];
  if (first) dashed((first.y - first.height / 2 - 0.008) * H);
  const after = last ? last.y + last.height / 2 + 0.012 : 0.5;
  dashed(after * H);
  // Grey item rows (texture only) between the rules and the barcode.
  const rowsTop = (spec.strike && layout.strike ? layout.strike.y + 0.05 : after + 0.03) * H;
  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.2;
  for (let y = rowsTop; y < H * 0.8; y += W * 0.05) {
    ctx.fillRect(W * 0.08, y, W * (0.3 + rnd() * 0.25), W * 0.018);
    ctx.fillRect(W * 0.76, y, W * 0.16, W * 0.018);
  }
  ctx.globalAlpha = 1;
  // Barcode.
  let x = W * 0.16;
  while (x < W * 0.84) {
    const w = W * (0.004 + rnd() * 0.012);
    ctx.fillRect(x, H * 0.82, w, H * 0.08);
    x += w + W * (0.004 + rnd() * 0.01);
  }
  drawStrike(ctx, W, H, spec, look, layout);
}

/** Where a key line sits on its strip: centre of its ink and its width, as fractions of the sheet width. */
export type LineInk = { cx: number; textFrac: number };

/** Region of the sheet width the key lines use (the ID card keeps its left side for the photo). */
function lineRegion(kind: DocRevealSpec["kind"]): [number, number] {
  return kind === "id-card" ? [0.37, 0.95] : [0.08, 0.92];
}

/** One key line on a transparent strip (wiped on left to right as it is written, or popped in as a bubble). */
function drawLine(ctx: CanvasRenderingContext2D, W: number, H: number, line: DocRevealSpec["lines"][number], hand: boolean, look: DocLook, sizeFrac: number, kind: DocRevealSpec["kind"]): LineInk {
  if (kind === "phone") return drawBubble(ctx, W, H, line.text, !!line.me, sizeFrac);
  const font = lineFont(look, hand);
  const [x0, x1] = lineRegion(kind);
  const px = fitFont(ctx, line.text, font, sizeFrac * W * (hand ? 1.25 : 1), W * (x1 - x0));
  ctx.font = font(px);
  ctx.fillStyle = look.ink;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  const cx = ((x0 + x1) / 2) * W;
  ctx.fillText(line.text, cx, H * 0.55);
  const tw = ctx.measureText(line.text).width;
  return { cx: cx / W, textFrac: tw / W };
}

/** Chat bubble: grey on the left from the other person, blue on the right when the holder sent it. */
function drawBubble(ctx: CanvasRenderingContext2D, W: number, H: number, text: string, me: boolean, sizeFrac: number): LineInk {
  const font: FontFn = px => `600 ${px}px ${DOC_FONTS.print}`;
  const maxBubble = W * 0.8;
  let px = sizeFrac * W;
  ctx.font = font(px);
  const padX = () => px * 0.62;
  while (px > 10 && ctx.measureText(text).width + padX() * 2 > maxBubble) {
    px *= 0.94;
    ctx.font = font(px);
  }
  px = Math.min(px, (H * 0.92) / 1.75);
  ctx.font = font(px);
  const bw = ctx.measureText(text).width + padX() * 2;
  const bh = px * 1.75;
  const margin = W * 0.05;
  const x = me ? W - margin - bw : margin;
  const y = (H - bh) / 2;
  ctx.fillStyle = me ? "#2F7CF6" : "#E6E6EB";
  roundRectPath(ctx, x, y, bw, bh, bh * 0.45);
  ctx.fill();
  // Tail at the bottom corner on the sender's side.
  ctx.beginPath();
  const tx = me ? x + bw - bh * 0.18 : x + bh * 0.18;
  ctx.moveTo(tx, y + bh * 0.55);
  ctx.quadraticCurveTo(me ? x + bw + bh * 0.08 : x - bh * 0.08, y + bh * 1.02, me ? x + bw + bh * 0.22 : x - bh * 0.22, y + bh * 0.98);
  ctx.quadraticCurveTo(me ? x + bw - bh * 0.1 : x + bh * 0.1, y + bh * 0.98, me ? x + bw - bh * 0.4 : x + bh * 0.4, y + bh * 0.86);
  ctx.fill();
  ctx.fillStyle = me ? "#FFFFFF" : "#16161A";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + padX(), y + bh * 0.52);
  return { cx: (x + bw / 2) / W, textFrac: bw / W };
}

/** Rubber stamp: double border, uppercase period/typewriter letters, worn ink. */
function drawStamp(ctx: CanvasRenderingContext2D, W: number, H: number, text: string, color: string, look: DocLook): void {
  const rnd = seeded(`stamp|${text}`);
  const pad = H * 0.08;
  ctx.strokeStyle = color;
  ctx.lineWidth = H * 0.06;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  ctx.lineWidth = H * 0.025;
  ctx.strokeRect(pad * 2.2, pad * 2.2, W - pad * 4.4, H - pad * 4.4);
  const font = titleFontFor(look);
  const px = fitFont(ctx, text.toUpperCase(), font, H * 0.52, W * 0.8);
  ctx.font = font(px);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(look.modern ? text.toUpperCase() : text, W / 2, H * 0.53);
  // Worn ink: knock small holes out of the stamp.
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 160; i++) {
    ctx.globalAlpha = 0.3 + rnd() * 0.6;
    ctx.beginPath();
    ctx.arc(rnd() * W, rnd() * H, 1 + rnd() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

export type DocTextures = {
  base: THREE.CanvasTexture;
  /** Base with every line and the stamp baked in (the held prop and wide shots). */
  full: THREE.CanvasTexture;
  lines: ({ tex: THREE.CanvasTexture } & LineInk)[];
  stamp?: THREE.CanvasTexture;
  layout: DocLayout;
};

const cache = new Map<string, DocTextures>();

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

/** Every texture one document needs (cached per spec and look). Call after loadDocFonts() resolves. */
export function docTextures(spec: DocRevealSpec, look: DocLook, paperAspect: number): DocTextures | null {
  if (typeof document === "undefined") return null;
  const key = JSON.stringify([spec.kind, spec.title, spec.smallPrint, spec.lines.map(l => [l.text, l.hand, l.me]), spec.stamp?.text, spec.stamp?.color, spec.strike, look, spec.style]);
  const hit = cache.get(key);
  if (hit) return hit;
  const W = DOC_TEX_W;
  const H = Math.round(W / paperAspect);
  const layout = docLayout(spec, paperAspect);
  const [bc, bctx] = canvas(W, H);
  drawBase(bctx, W, H, spec, look, layout);
  const [fc, fctx] = canvas(W, H);
  fctx.drawImage(bc, 0, 0);
  const handDefault = spec.style === "quill-macro" && spec.kind !== "phone" && spec.kind !== "id-card" && spec.kind !== "receipt";
  const lines = spec.lines.map((l, i) => {
    const lay = layout.lines[i]!;
    const lh = Math.max(8, Math.round(lay.height * H));
    const [lc, lctx] = canvas(W, lh);
    const ink = drawLine(lctx, W, lh, l, l.hand ?? handDefault, look, lay.size, spec.kind);
    fctx.drawImage(lc, 0, Math.round((lay.y - lay.height / 2) * H));
    return { tex: toTexture(lc), ...ink };
  });
  let stamp: THREE.CanvasTexture | undefined;
  if (spec.stamp && layout.stamp) {
    const sw = 640;
    const sh = Math.max(64, Math.round(sw * ((layout.stamp.h * H) / (layout.stamp.w * W))));
    const [sc, sctx] = canvas(sw, sh);
    drawStamp(sctx, sw, sh, spec.stamp.text, spec.stamp.color ?? look.stamp, look);
    stamp = toTexture(sc);
    fctx.save();
    fctx.translate(layout.stamp.x * W, layout.stamp.y * H);
    fctx.rotate(layout.stamp.rot);
    fctx.globalAlpha = 0.92;
    fctx.drawImage(sc, (-layout.stamp.w * W) / 2, (-layout.stamp.h * H) / 2, layout.stamp.w * W, layout.stamp.h * H);
    fctx.restore();
  }
  const out: DocTextures = { base: toTexture(bc), full: toTexture(fc), lines, ...(stamp ? { stamp } : {}), layout };
  cache.set(key, out);
  return out;
}
