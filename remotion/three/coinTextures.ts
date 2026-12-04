import * as THREE from "three";

export type CoinMotif = "sol-invictus" | "chi-rho" | "generic";

export interface CoinTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const coinCache = new Map<string, CoinTextureSet>();

/** Deterministic pseudo-random in [0, 1) for hammered gold grain. */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Parse #RRGGBB into [r, g, b]. */
function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [218, 165, 52];
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a >= 1 ? `rgb(${cr},${cg},${cb})` : `rgba(${cr},${cg},${cb},${a})`;
}

/** Draw text curved along a circular arc centered at (cx, cy). */
function drawCurvedLegend(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  fontSize: number,
  hiColor: string,
  midColor: string,
  shColor: string,
) {
  const chars = text.toUpperCase().split("");
  if (chars.length === 0) return;
  const step = chars.length > 1 ? (endAngle - startAngle) / (chars.length - 1) : 0;

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    if (ch === " ") continue;
    const angle = startAngle + i * step;

    const drawChar = (c: CanvasRenderingContext2D, ox: number, oy: number, fill: string) => {
      c.save();
      c.translate(cx + ox, cy + oy);
      c.rotate(angle + Math.PI / 2);
      c.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = fill;
      c.fillText(ch, 0, -radius);
      c.restore();
    };

    // Diffuse: shadow -> highlight -> gold body
    drawChar(ctx, 2.2, 2.4, shColor);
    drawChar(ctx, -1.3, -1.5, hiColor);
    drawChar(ctx, 0, 0, midColor);

    // Bump: raised letter
    drawChar(bumpCtx, 0, 0, "rgb(230,230,230)");
  }
}

/** Draw realistic classical Roman embossed relief bust of Sol Invictus with 7-ray radiate crown. */
function drawSolInvictusRelief(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hi: string,
  mid: string,
  warm: string,
  sh: string,
  deep: string,
) {
  // Helper: draw a closed path in embossed relief (diffuse shadow + body + highlight, plus bump height)
  const fillRelief = (
    drawPath: (c: CanvasRenderingContext2D) => void,
    bumpVal: number,
    bodyFill: string = mid,
    shadowOffset = 3.2,
  ) => {
    // Deep recess shadow (bottom-right)
    ctx.save();
    ctx.translate(shadowOffset, shadowOffset * 1.1);
    drawPath(ctx);
    ctx.fillStyle = deep;
    ctx.fill();
    ctx.restore();

    // Specular rim highlight (top-left)
    ctx.save();
    ctx.translate(-shadowOffset * 0.55, -shadowOffset * 0.6);
    drawPath(ctx);
    ctx.fillStyle = hi;
    ctx.fill();
    ctx.restore();

    // Main sculpted gold body
    ctx.save();
    drawPath(ctx);
    ctx.fillStyle = bodyFill;
    ctx.fill();
    ctx.restore();

    // Bump map height
    bumpCtx.save();
    drawPath(bumpCtx);
    bumpCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    bumpCtx.fill();
    bumpCtx.restore();
  };

  // 1. Seven-ray radiate solar crown fanning out from behind the head
  const headCenterX = cx - 8;
  const headCenterY = cy - 18;
  const rayAngles = [-2.52, -2.18, -1.84, -1.50, -1.16, -0.82, -0.48];
  const rayLengths = [126, 142, 152, 158, 150, 140, 122];

  for (let i = 0; i < rayAngles.length; i++) {
    const a = rayAngles[i]!;
    const len = rayLengths[i]!;
    const baseR = 52;
    const halfBase = 8.5;
    const tipX = headCenterX + Math.cos(a) * len;
    const tipY = headCenterY + Math.sin(a) * len;
    const perpX = -Math.sin(a);
    const perpY = Math.cos(a);
    const b1x = headCenterX + Math.cos(a) * baseR + perpX * halfBase;
    const b1y = headCenterY + Math.sin(a) * baseR + perpY * halfBase;
    const b2x = headCenterX + Math.cos(a) * baseR - perpX * halfBase;
    const b2y = headCenterY + Math.sin(a) * baseR - perpY * halfBase;
    const midBx = (b1x + b2x) / 2;
    const midBy = (b1y + b2y) / 2;

    fillRelief(
      (c) => {
        c.beginPath();
        c.moveTo(b1x, b1y);
        c.lineTo(tipX, tipY);
        c.lineTo(b2x, b2y);
        c.closePath();
      },
      215,
      warm,
      2.6,
    );

    // Faceted metallic ridge down each ray (upper half brighter, lower half darker)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(midBx, midBy);
    ctx.closePath();
    ctx.fillStyle = hi;
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(b2x, b2y);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(midBx, midBy);
    ctx.closePath();
    ctx.fillStyle = sh;
    ctx.globalAlpha = 0.42;
    ctx.fill();
    ctx.restore();
  }

  // 2. Draped Roman chlamys cloak & broad classical shoulders
  const bustGrad = ctx.createLinearGradient(cx - 90, cy + 40, cx + 90, cy + 150);
  bustGrad.addColorStop(0, hi);
  bustGrad.addColorStop(0.42, warm);
  bustGrad.addColorStop(1, sh);

  fillRelief(
    (c) => {
      c.beginPath();
      c.moveTo(cx - 102, cy + 148);
      c.quadraticCurveTo(cx - 92, cy + 92, cx - 44, cy + 68);
      c.lineTo(cx + 38, cy + 66);
      c.quadraticCurveTo(cx + 90, cy + 88, cx + 98, cy + 148);
      c.quadraticCurveTo(cx, cy + 162, cx - 102, cy + 148);
      c.closePath();
    },
    195,
    bustGrad as unknown as string,
    4.0,
  );

  // Chlamys drapery folds across chest
  const folds: Array<[number, number, number, number, number, number]> = [
    [cx - 72, cy + 145, cx - 28, cy + 102, cx + 38, cy + 88],
    [cx - 48, cy + 150, cx - 6, cy + 114, cx + 56, cy + 104],
    [cx - 14, cy + 152, cx + 26, cy + 126, cx + 74, cy + 122],
  ];
  for (const [x0, y0, qx, qy, x1, y1] of folds) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x0 + 2, y0 + 2.5);
    ctx.quadraticCurveTo(qx + 2, qy + 2.5, x1 + 2, y1 + 2.5);
    ctx.strokeStyle = deep;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x0 - 1, y0 - 1);
    ctx.quadraticCurveTo(qx - 1, qy - 1, x1 - 1, y1 - 1);
    ctx.strokeStyle = hi;
    ctx.lineWidth = 3.2;
    ctx.stroke();
    ctx.restore();

    bumpCtx.save();
    bumpCtx.lineCap = "round";
    bumpCtx.beginPath();
    bumpCtx.moveTo(x0, y0);
    bumpCtx.quadraticCurveTo(qx, qy, x1, y1);
    bumpCtx.strokeStyle = "rgb(235,235,235)";
    bumpCtx.lineWidth = 4;
    bumpCtx.stroke();
    bumpCtx.restore();
  }

  // Fibula clasp brooch on right shoulder
  fillRelief(
    (c) => {
      c.beginPath();
      c.arc(cx + 34, cy + 84, 13, 0, Math.PI * 2);
    },
    245,
    hi,
    2.5,
  );
  fillRelief(
    (c) => {
      c.beginPath();
      c.arc(cx + 34, cy + 84, 6.5, 0, Math.PI * 2);
    },
    255,
    warm,
    1.2,
  );

  // 3. Strong sculpted classical neck
  fillRelief(
    (c) => {
      c.beginPath();
      c.moveTo(cx - 38, cy + 78);
      c.quadraticCurveTo(cx - 42, cy + 44, cx - 34, cy + 18);
      c.lineTo(cx + 22, cy + 20);
      c.quadraticCurveTo(cx + 24, cy + 52, cx + 32, cy + 76);
      c.quadraticCurveTo(cx - 2, cy + 90, cx - 38, cy + 78);
      c.closePath();
    },
    210,
    warm,
    3.2,
  );

  // 4. Classical Greco-Roman right-facing head profile (Sol Invictus)
  const faceGrad = ctx.createRadialGradient(cx - 6, cy - 16, 8, cx + 4, cy - 6, 72);
  faceGrad.addColorStop(0, hi);
  faceGrad.addColorStop(0.55, warm);
  faceGrad.addColorStop(1, sh);

  fillRelief(
    (c) => {
      c.beginPath();
      // Start at crown of forehead
      c.moveTo(cx - 28, cy - 64);
      // Forehead curving forward to brow ridge
      c.quadraticCurveTo(cx + 16, cy - 68, cx + 36, cy - 42);
      // Slight dip at bridge of nose, then straight classical Roman nose
      c.lineTo(cx + 39, cy - 30);
      c.lineTo(cx + 52, cy - 6);
      // Tip & underside of nose
      c.quadraticCurveTo(cx + 54, cy + 2, cx + 41, cy + 3);
      // Philtrum & upper lip
      c.lineTo(cx + 44, cy + 11);
      c.quadraticCurveTo(cx + 40, cy + 15, cx + 36, cy + 15);
      // Lower lip
      c.lineTo(cx + 41, cy + 20);
      c.quadraticCurveTo(cx + 38, cy + 26, cx + 32, cy + 27);
      // Firm classical chin
      c.quadraticCurveTo(cx + 36, cy + 38, cx + 24, cy + 42);
      // Strong jawline sweeping back to ear
      c.quadraticCurveTo(cx - 2, cy + 44, cx - 26, cy + 26);
      // Back of head curving up
      c.quadraticCurveTo(cx - 56, cy + 4, cx - 50, cy - 36);
      c.quadraticCurveTo(cx - 46, cy - 58, cx - 28, cy - 64);
      c.closePath();
    },
    238,
    faceGrad as unknown as string,
    4.2,
  );

  // Subtle cheekbone & jaw modeling
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx + 10, cy - 2, 16, 11, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = hi;
  ctx.globalAlpha = 0.34;
  ctx.fill();
  ctx.restore();

  // Classical brow ridge & eye
  ctx.save();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 12, cy - 27);
  ctx.quadraticCurveTo(cx + 25, cy - 31, cx + 35, cy - 25);
  ctx.stroke();

  // Almond profile eye
  ctx.beginPath();
  ctx.moveTo(cx + 16, cy - 18);
  ctx.quadraticCurveTo(cx + 25, cy - 23, cx + 33, cy - 17);
  ctx.quadraticCurveTo(cx + 25, cy - 13, cx + 16, cy - 18);
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + 26, cy - 18, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = hi;
  ctx.fill();

  // Subtle mouth crease & nostril
  ctx.beginPath();
  ctx.arc(cx + 39, cy - 1, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 28, cy + 16);
  ctx.lineTo(cx + 38, cy + 15);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();

  // 5. Diadem / solar crown band across the hair
  fillRelief(
    (c) => {
      c.beginPath();
      c.moveTo(cx - 46, cy - 30);
      c.quadraticCurveTo(cx - 10, cy - 56, cx + 34, cy - 42);
      c.lineTo(cx + 30, cy - 32);
      c.quadraticCurveTo(cx - 10, cy - 45, cx - 44, cy - 20);
      c.closePath();
    },
    250,
    hi,
    2.2,
  );

  // 6. Sculpted wavy classical Roman hair locks flowing down the nape
  const curls: Array<[number, number, number, number, number]> = [
    [cx - 34, cy - 50, 17, 10, -0.35],
    [cx - 46, cy - 34, 18, 11, -0.6],
    [cx - 50, cy - 14, 19, 11, -0.4],
    [cx - 48, cy + 6, 18, 11, -0.25],
    [cx - 44, cy + 24, 17, 10, -0.15],
    [cx - 36, cy + 40, 16, 9, -0.1],
    [cx - 16, cy - 56, 18, 10, -0.1],
    [cx + 6, cy - 56, 17, 9, 0.25],
    [cx - 28, cy - 22, 15, 9, -0.3],
    [cx - 28, cy - 2, 15, 9, -0.2],
  ];
  for (const [lx, ly, rx, ry, rot] of curls) {
    fillRelief(
      (c) => {
        c.beginPath();
        c.ellipse(lx, ly, rx, ry, rot, 0, Math.PI * 2);
      },
      242,
      warm,
      2.2,
    );
  }
}

/** Draw realistic Roman embossed Chi-Rho (☧) monogram inside a laurel wreath. */
function drawChiRhoRelief(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  hi: string,
  warm: string,
  sh: string,
  deep: string,
) {
  const strokeRelief = (drawPath: (c: CanvasRenderingContext2D) => void, lw: number, bumpVal = 245) => {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.save();
    ctx.translate(3.5, 3.8);
    drawPath(ctx);
    ctx.strokeStyle = deep;
    ctx.lineWidth = lw + 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(-2, -2);
    drawPath(ctx);
    ctx.strokeStyle = hi;
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.restore();

    drawPath(ctx);
    ctx.strokeStyle = warm;
    ctx.lineWidth = lw - 2;
    ctx.stroke();
    ctx.restore();

    bumpCtx.save();
    bumpCtx.lineCap = "round";
    bumpCtx.lineJoin = "round";
    drawPath(bumpCtx);
    bumpCtx.strokeStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    bumpCtx.lineWidth = lw;
    bumpCtx.stroke();
    bumpCtx.restore();
  };

  // Delicate laurel wreath framing the Chi-Rho
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const angle = Math.PI * 0.5 + side * (0.28 + t * 2.15);
      const r = 132;
      const lx = cx + Math.cos(angle) * r;
      const ly = cy + Math.sin(angle) * r;
      const leafRot = angle + side * 0.65;

      const drawLeaf = (c: CanvasRenderingContext2D) => {
        c.beginPath();
        c.ellipse(lx, ly, 15, 6.5, leafRot, 0, Math.PI * 2);
      };
      ctx.save();
      ctx.translate(2, 2.2);
      drawLeaf(ctx);
      ctx.fillStyle = deep;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(-1, -1);
      drawLeaf(ctx);
      ctx.fillStyle = hi;
      ctx.fill();
      ctx.restore();

      drawLeaf(ctx);
      ctx.fillStyle = sh;
      ctx.fill();

      drawLeaf(bumpCtx);
      bumpCtx.fillStyle = "rgb(215,215,215)";
      bumpCtx.fill();
    }
  }

  // Rho (P) vertical stem + upper loop
  strokeRelief((c) => {
    c.beginPath();
    c.moveTo(cx, cy - 110);
    c.lineTo(cx, cy + 105);
  }, 18, 250);

  // Serif caps on Rho
  strokeRelief((c) => {
    c.beginPath();
    c.moveTo(cx - 22, cy + 105);
    c.lineTo(cx + 22, cy + 105);
  }, 11, 245);

  // Rho loop
  strokeRelief((c) => {
    c.beginPath();
    c.moveTo(cx, cy - 108);
    c.bezierCurveTo(cx + 66, cy - 108, cx + 66, cy - 32, cx, cy - 32);
  }, 16, 252);

  // Chi (X) crossing arms
  strokeRelief((c) => {
    c.beginPath();
    c.moveTo(cx - 78, cy - 42);
    c.lineTo(cx + 78, cy + 62);
    c.moveTo(cx + 78, cy - 42);
    c.lineTo(cx - 78, cy + 62);
  }, 17, 250);

  // Alpha (A) and Omega (Ω) flanking symbols
  const drawGlyph = (ch: string, x: number, y: number) => {
    ctx.save();
    ctx.font = '700 40px Georgia, "Times New Roman", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = deep;
    ctx.fillText(ch, x + 2.5, y + 2.8);
    ctx.fillStyle = hi;
    ctx.fillText(ch, x - 1.2, y - 1.4);
    ctx.fillStyle = warm;
    ctx.fillText(ch, x, y);
    ctx.restore();

    bumpCtx.save();
    bumpCtx.font = '700 40px Georgia, "Times New Roman", serif';
    bumpCtx.textAlign = "center";
    bumpCtx.textBaseline = "middle";
    bumpCtx.fillStyle = "rgb(235,235,235)";
    bumpCtx.fillText(ch, x, y);
    bumpCtx.restore();
  };
  drawGlyph("Α", cx - 72, cy + 10);
  drawGlyph("Ω", cx + 72, cy + 10);
}

/** Generate cached 512×512 diffuse + bump CanvasTextures for a realistic struck ancient Roman coin. */
export function getCoinTextures(
  motif: CoinMotif,
  baseHex: string,
  legendText?: string,
): CoinTextureSet | null {
  if (typeof document === "undefined") return null;
  const legend = legendText?.trim() || (
    motif === "sol-invictus"
      ? "SOLI INVICTO COMITI"
      : motif === "chi-rho"
        ? "CONSTANTINVS AVG"
        : "ROMA INVICTA"
  );
  const key = `${motif}:${baseHex}:${legend}`;
  const hit = coinCache.get(key);
  if (hit) return hit;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const [br, bg, bb] = hexToRgb(baseHex);

  const hi = rgbStr(br * 1.28 + 38, bg * 1.25 + 32, bb * 1.15 + 24);
  const warm = rgbStr(br * 1.05 + 8, bg * 1.02 + 4, bb * 0.92);
  const mid = rgbStr(br * 0.92, bg * 0.88, bb * 0.78);
  const sh = rgbStr(br * 0.56, bg * 0.48, bb * 0.34);
  const deep = rgbStr(br * 0.28, bg * 0.22, bb * 0.14);

  const diffCanvas = document.createElement("canvas");
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext("2d");
  if (!ctx || !bumpCtx) return null;

  // Base metallic coin field with subtle off-center directional sheen
  const fieldGrad = ctx.createRadialGradient(cx - 68, cy - 78, 18, cx, cy, 256);
  fieldGrad.addColorStop(0, hi);
  fieldGrad.addColorStop(0.38, warm);
  fieldGrad.addColorStop(0.76, mid);
  fieldGrad.addColorStop(1, sh);
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(0, 0, size, size);

  bumpCtx.fillStyle = "rgb(110,110,110)";
  bumpCtx.fillRect(0, 0, size, size);

  // Subtle recessed patina ring inside the beaded border so the portrait pops
  const patinaGrad = ctx.createRadialGradient(cx, cy, 70, cx, cy, 224);
  patinaGrad.addColorStop(0, "rgba(0,0,0,0)");
  patinaGrad.addColorStop(0.75, "rgba(42,26,10,0.22)");
  patinaGrad.addColorStop(1, "rgba(28,16,6,0.44)");
  ctx.fillStyle = patinaGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.fill();

  // Hand-hammered metallic micro-grain & subtle antique wear marks
  for (let i = 0; i < 900; i++) {
    const a = hash2(i, 1.3) * Math.PI * 2;
    const r = Math.sqrt(hash2(i, 2.7)) * 246;
    const gx = cx + Math.cos(a) * r;
    const gy = cy + Math.sin(a) * r;
    const rad = 0.8 + hash2(i, 4.1) * 2.2;
    const bright = hash2(i, 5.9) > 0.5;
    ctx.fillStyle = bright ? "rgba(255,244,200,0.09)" : "rgba(35,20,6,0.11)";
    ctx.beginPath();
    ctx.arc(gx, gy, rad, 0, Math.PI * 2);
    ctx.fill();

    bumpCtx.fillStyle = bright ? "rgba(155,155,155,0.25)" : "rgba(75,75,75,0.25)";
    bumpCtx.beginPath();
    bumpCtx.arc(gx, gy, rad, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  // Outer raised hammered rim
  ctx.save();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 245, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = warm;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hi;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx - 1.5, cy - 1.5, 247, Math.PI * 0.78, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();

  bumpCtx.save();
  bumpCtx.strokeStyle = "rgb(235,235,235)";
  bumpCtx.lineWidth = 14;
  bumpCtx.beginPath();
  bumpCtx.arc(cx, cy, 246, 0, Math.PI * 2);
  bumpCtx.stroke();
  bumpCtx.restore();

  // Authentic Roman beaded pearl border (68 beads around radius 226)
  const beadCount = 68;
  const beadR = 226;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bx = cx + Math.cos(a) * beadR;
    const by = cy + Math.sin(a) * beadR;

    ctx.fillStyle = deep;
    ctx.beginPath();
    ctx.arc(bx + 1.5, by + 1.8, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.arc(bx, by, 5.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.arc(bx - 1.4, by - 1.4, 2.2, 0, Math.PI * 2);
    ctx.fill();

    bumpCtx.fillStyle = "rgb(245,245,245)";
    bumpCtx.beginPath();
    bumpCtx.arc(bx, by, 4.8, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  // Curved Latin legend along upper/side arc
  drawCurvedLegend(
    ctx,
    bumpCtx,
    legend,
    cx,
    cy,
    194,
    -Math.PI * 1.18,
    Math.PI * 0.18,
    27,
    hi,
    warm,
    deep,
  );

  // Exergue line & Roman mintmark at bottom
  ctx.save();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 102, cy + 157);
  ctx.lineTo(cx + 102, cy + 157);
  ctx.stroke();

  ctx.strokeStyle = hi;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 102, cy + 155);
  ctx.lineTo(cx + 102, cy + 155);
  ctx.stroke();

  ctx.font = '700 22px Georgia, "Times New Roman", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = deep;
  ctx.fillText("PTR", cx + 1.5, cy + 181);
  ctx.fillStyle = hi;
  ctx.fillText("PTR", cx - 1, cy + 179);
  ctx.fillStyle = warm;
  ctx.fillText("PTR", cx, cy + 180);
  ctx.restore();

  bumpCtx.save();
  bumpCtx.strokeStyle = "rgb(220,220,220)";
  bumpCtx.lineWidth = 4;
  bumpCtx.beginPath();
  bumpCtx.moveTo(cx - 102, cy + 156);
  bumpCtx.lineTo(cx + 102, cy + 156);
  bumpCtx.stroke();
  bumpCtx.font = '700 22px Georgia, "Times New Roman", serif';
  bumpCtx.textAlign = "center";
  bumpCtx.textBaseline = "middle";
  bumpCtx.fillStyle = "rgb(225,225,225)";
  bumpCtx.fillText("PTR", cx, cy + 180);
  bumpCtx.restore();

  // Central embossed relief
  if (motif === "sol-invictus") {
    drawSolInvictusRelief(ctx, bumpCtx, cx, cy + 4, hi, mid, warm, sh, deep);
  } else if (motif === "chi-rho") {
    drawChiRhoRelief(ctx, bumpCtx, cx, cy - 2, hi, warm, sh, deep);
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  const result = { map, bumpMap };
  coinCache.set(key, result);
  return result;
}
