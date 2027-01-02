import * as THREE from "three";
import {
  BADGE_MOTIFS,
  BADGE_SHAPES,
  fitCurvedLegendMetrics,
  SEAL_MOTIFS,
  type BadgeMotif,
  type BadgeShape,
  type SealMotif,
} from "../lib/badgesSeals";

export { BADGE_MOTIFS, BADGE_SHAPES, fitCurvedLegendMetrics, SEAL_MOTIFS, type BadgeMotif, type BadgeShape, type SealMotif };

const INK = "#1D1D1F";

const sealCache = new Map<string, THREE.CanvasTexture>();
const sealBumpCache = new Map<string, THREE.CanvasTexture>();
const badgeCache = new Map<string, THREE.CanvasTexture>();

/** Draw a crisp 5-pointed star centered at (cx, cy). */
function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
  lineW = 2,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

/** Draw text curved along a circular arc (top arc when top=true, bottom arc when top=false) with auto-fit scaling. */
function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  top: boolean,
  color: string,
  baseFontPx: number,
): void {
  const clean = text.trim().toUpperCase();
  if (!clean) return;
  const { fontPx, maxArc, trackingPx } = fitCurvedLegendMetrics(clean, radius, top, baseFontPx);
  ctx.save();
  ctx.font = `900 ${fontPx}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const chars = [...clean];
  // Measure angular width so letters don't collide on long organization names
  const widths = chars.map(ch => Math.max(fontPx * 0.44, ctx.measureText(ch).width + trackingPx));
  const totalW = widths.reduce((a, b) => a + b, 0);
  const rawArc = totalW / radius;
  const scale = rawArc > maxArc ? maxArc / rawArc : 1;
  const arc = rawArc * scale;

  let cur = top ? -Math.PI / 2 - arc / 2 : Math.PI / 2 + arc / 2;
  for (let i = 0; i < chars.length; i++) {
    const step = (widths[i]! * scale) / radius;
    const mid = top ? cur + step / 2 : cur - step / 2;
    ctx.save();
    ctx.translate(cx + Math.cos(mid) * radius, cy + Math.sin(mid) * radius);
    ctx.rotate(top ? mid + Math.PI / 2 : mid - Math.PI / 2);
    ctx.fillText(chars[i]!, 0, 0);
    ctx.restore();
    cur = top ? cur + step : cur - step;
  }
  ctx.restore();
}

/** Draw twin symmetric golden laurel wreath branches framing the inner emblem. */
function drawLaurelWreath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  goldLight: string,
  goldDark: string,
): void {
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.strokeStyle = goldDark;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    if (side === -1) {
      ctx.arc(cx, cy, r, Math.PI * 0.62, Math.PI * 1.28);
    } else {
      ctx.arc(cx, cy, r, -Math.PI * 0.28, Math.PI * 0.38);
    }
    ctx.stroke();

    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const a = side === -1
        ? Math.PI * (0.68 + t * 0.56)
        : Math.PI * (0.32 - t * 0.56);
      const lx = cx + Math.cos(a) * r;
      const ly = cy + Math.sin(a) * r;
      for (const tilt of [-0.45, 0.45]) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(a + (side === -1 ? Math.PI / 2 : -Math.PI / 2) + tilt);
        ctx.beginPath();
        ctx.ellipse(0, -10, 5.5, 11.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = tilt < 0 ? goldLight : goldDark;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

/** Draw a stylized heraldic eagle (Philippine Eagle for "bsp" or spread-wing republic eagle for "eagle"). */
function drawHeraldicEagle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  variant: "bsp" | "eagle",
  goldLight: string,
  goldMid: string,
  accent: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Radiant golden sun-rays behind the eagle for BSP
  if (variant === "bsp") {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18 - 8);
      ctx.lineTo(Math.cos(a) * 112, Math.sin(a) * 112 - 8);
      ctx.strokeStyle = i % 2 === 0 ? "rgba(253, 224, 71, 0.42)" : "rgba(233, 196, 106, 0.24)";
      ctx.lineWidth = i % 2 === 0 ? 7 : 4;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Spread feathered wings (left and right)
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side, 1);

    // Primary upper wing sweep
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.bezierCurveTo(36, -54, 78, -58, 104, -26);
    ctx.lineTo(86, -14);
    ctx.lineTo(96, -2);
    ctx.lineTo(74, 4);
    ctx.lineTo(82, 18);
    ctx.lineTo(54, 18);
    ctx.lineTo(58, 32);
    ctx.quadraticCurveTo(30, 24, 10, 14);
    ctx.closePath();

    const wingGrad = ctx.createLinearGradient(10, -50, 96, 28);
    wingGrad.addColorStop(0, goldLight);
    wingGrad.addColorStop(0.55, goldMid);
    wingGrad.addColorStop(1, "#B8860B");
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Inner feather detail lines
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    for (const [x1, y1, x2, y2] of [
      [26, -12, 82, -22],
      [24, 0, 74, -4],
      [22, 10, 58, 12],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tail feathers fan
  ctx.beginPath();
  ctx.moveTo(-16, 36);
  ctx.lineTo(-28, 76);
  ctx.lineTo(-10, 68);
  ctx.lineTo(0, 82);
  ctx.lineTo(10, 68);
  ctx.lineTo(28, 76);
  ctx.lineTo(16, 36);
  ctx.closePath();
  ctx.fillStyle = goldMid;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Torso / breast shield
  if (variant === "eagle") {
    // Classic heraldic striped shield on chest
    ctx.beginPath();
    ctx.moveTo(-26, -10);
    ctx.lineTo(26, -10);
    ctx.lineTo(24, 24);
    ctx.quadraticCurveTo(0, 48, 0, 48);
    ctx.quadraticCurveTo(0, 48, -24, 24);
    ctx.closePath();
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    // Chief bar in accent color
    ctx.fillStyle = accent;
    ctx.fillRect(-25, -10, 50, 16);
    // Vertical crimson stripes
    ctx.fillStyle = "#B91C1C";
    for (const sx of [-18, -4, 10]) {
      ctx.fillRect(sx, 6, 7, 30);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  } else {
    // Sculpted Philippine Eagle chest plumage
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 34, 0, 0, Math.PI * 2);
    const bodyGrad = ctx.createLinearGradient(-20, -18, 22, 46);
    bodyGrad.addColorStop(0, "#FFFBEB");
    bodyGrad.addColorStop(0.5, goldLight);
    bodyGrad.addColorStop(1, "#B8860B");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }

  // Crested eagle head & hooked beak
  ctx.beginPath();
  ctx.arc(0, -32, 19, 0, Math.PI * 2);
  ctx.fillStyle = goldLight;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Shaggy crown crest feathers (signature Philippine Eagle look)
  for (const [dx, dy, ang] of [
    [-12, -46, -0.5],
    [-4, -52, -0.15],
    [5, -52, 0.18],
    [13, -46, 0.52],
  ] as const) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(0, -10);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fillStyle = goldLight;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Sharp hooked beak facing right
  ctx.beginPath();
  ctx.moveTo(12, -36);
  ctx.quadraticCurveTo(32, -35, 30, -21);
  ctx.quadraticCurveTo(22, -25, 13, -24);
  ctx.closePath();
  ctx.fillStyle = "#F59E0B";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Piercing eye
  ctx.beginPath();
  ctx.arc(6, -34, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();

  // Three golden stars above the eagle (Luzon, Visayas, Mindanao for BSP / republic stars)
  drawStar(ctx, -46, -74, 12, 5.2, "#FEF08A", INK, 2.5);
  drawStar(ctx, 0, -86, 14, 6.0, "#FEF08A", INK, 2.5);
  drawStar(ctx, 46, -74, 12, 5.2, "#FEF08A", INK, 2.5);

  ctx.restore();
}

/** Draw balanced golden scales of justice / treasury. */
function drawScalesEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Pedestal + central pillar
  ctx.fillStyle = goldMid;
  ctx.beginPath();
  ctx.roundRect(-42, 62, 84, 16, 6);
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.fillStyle = goldLight;
  ctx.beginPath();
  ctx.roundRect(-7, -64, 14, 128, 5);
  ctx.fill();
  ctx.stroke();

  // Top balance beam
  ctx.beginPath();
  ctx.roundRect(-78, -56, 156, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Twin hanging pans
  for (const sx of [-66, 66]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sx, -46);
    ctx.lineTo(sx - 24, 12);
    ctx.moveTo(sx, -46);
    ctx.lineTo(sx + 24, 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx, 12, 26, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = goldLight;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  drawStar(ctx, 0, -78, 13, 5.5, "#FEF08A", INK, 2.5);
  ctx.restore();
}

/** Draw classical bank/ministry portico emblem. */
function drawBankEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = "round";

  // Pediment triangle
  ctx.beginPath();
  ctx.moveTo(-78, -26);
  ctx.lineTo(0, -76);
  ctx.lineTo(78, -26);
  ctx.closePath();
  ctx.fillStyle = goldLight;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // 4 fluted columns
  for (const x of [-54, -18, 18, 54]) {
    ctx.fillStyle = goldMid;
    ctx.beginPath();
    ctx.roundRect(x - 10, -24, 20, 74, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Stepped base
  ctx.fillStyle = goldLight;
  ctx.beginPath();
  ctx.roundRect(-78, 50, 156, 14, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-88, 64, 176, 14, 4);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/** Draw international / organizational globe + olive wreath emblem. */
function drawGlobeEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, accent: string): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.arc(0, 0, 70, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.strokeStyle = goldLight;
  ctx.lineWidth = 3.5;
  // Latitudes & longitudes
  for (const rx of [24, 48]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, 70, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const ry of [-34, 0, 34]) {
    const w = Math.sqrt(Math.max(0, 70 * 70 - ry * ry));
    ctx.beginPath();
    ctx.moveTo(-w, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -70);
  ctx.lineTo(0, 70);
  ctx.stroke();
  ctx.restore();
}

/** Subtle concentric guilloché & sunburst engraving lines inside the central seal field. */
function drawGuillocheField(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, strokeCol: string): void {
  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r * 0.16), cy + Math.sin(a) * (r * 0.16));
    ctx.lineTo(cx + Math.cos(a) * (r * 0.94), cy + Math.sin(a) * (r * 0.94));
    ctx.stroke();
  }
  for (const frac of [0.35, 0.62, 0.85]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCrownEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, accent: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy + 8);
  // Velvet cap inside arches
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(0, -10, 56, 38, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Crown base band + 5-point coronet
  ctx.fillStyle = goldMid;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-66, 32);
  ctx.lineTo(-76, -24);
  ctx.lineTo(-38, -2);
  ctx.lineTo(0, -42);
  ctx.lineTo(38, -2);
  ctx.lineTo(76, -24);
  ctx.lineTo(66, 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Lower jeweled circlet
  ctx.fillStyle = goldLight;
  ctx.fillRect(-66, 16, 132, 18);
  ctx.strokeRect(-66, 16, 132, 18);
  for (const gx of [-42, -14, 14, 42]) {
    ctx.beginPath();
    ctx.arc(gx, 25, 5, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.stroke();
  }
  // Top orb & cross
  ctx.fillStyle = goldLight;
  ctx.beginPath();
  ctx.arc(0, -50, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-3.5, -74, 7, 22);
  ctx.fillRect(-11, -67, 22, 7);
  ctx.restore();
}

function drawCrossKeysEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, accent: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy + 2);
  const drawKey = (angle: number, col: string) => {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = col;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    // Key shaft
    ctx.fillRect(-7, -64, 14, 112);
    ctx.strokeRect(-7, -64, 14, 112);
    // Bit / teeth at top
    ctx.fillRect(7, -60, 24, 10);
    ctx.strokeRect(7, -60, 24, 10);
    ctx.fillRect(7, -42, 18, 9);
    ctx.strokeRect(7, -42, 18, 9);
    // Ornate bow ring at bottom
    ctx.beginPath();
    ctx.arc(0, 62, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 62, 10, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawKey(-0.68, "#E2E8F0");
  drawKey(0.68, goldMid);
  // Center cord knot
  ctx.fillStyle = goldLight;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 4, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShieldEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, accent: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.beginPath();
  ctx.moveTo(-64, -66);
  ctx.lineTo(64, -66);
  ctx.lineTo(64, 4);
  ctx.quadraticCurveTo(60, 56, 0, 78);
  ctx.quadraticCurveTo(-60, 56, -64, 4);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = goldMid;
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  // Diagonal heraldic bend + central star
  ctx.save();
  ctx.clip();
  ctx.fillStyle = goldMid;
  ctx.beginPath();
  ctx.moveTo(-80, -34);
  ctx.lineTo(80, 44);
  ctx.lineTo(80, 16);
  ctx.lineTo(-80, -62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawStar(ctx, 0, -4, 28, 12, goldLight, stroke, 3.5);
  ctx.restore();
}

function drawSunRaysEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 3;
  // 8 major + 8 minor tapered rays
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16 - Math.PI / 2;
    const major = i % 2 === 0;
    const len = major ? 96 : 70;
    const halfW = major ? 12 : 7;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(28, -halfW);
    ctx.lineTo(len, 0);
    ctx.lineTo(28, halfW);
    ctx.closePath();
    ctx.fillStyle = major ? goldLight : goldMid;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fillStyle = goldLight;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.strokeStyle = goldMid;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawTorchEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy + 10);
  // Stylized multi-layered flame
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.quadraticCurveTo(42, -52, 26, -16);
  ctx.quadraticCurveTo(10, -4, 0, -4);
  ctx.quadraticCurveTo(-10, -4, -26, -16);
  ctx.quadraticCurveTo(-42, -52, 0, -88);
  ctx.closePath();
  ctx.fillStyle = "#F97316";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -68);
  ctx.quadraticCurveTo(22, -42, 12, -16);
  ctx.lineTo(-12, -16);
  ctx.quadraticCurveTo(-22, -42, 0, -68);
  ctx.closePath();
  ctx.fillStyle = goldLight;
  ctx.fill();
  // Bowl & fluted handle
  ctx.fillStyle = goldMid;
  ctx.beginPath();
  ctx.moveTo(-34, -14);
  ctx.lineTo(34, -14);
  ctx.lineTo(20, 6);
  ctx.lineTo(-20, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(14, 6);
  ctx.lineTo(9, 76);
  ctx.lineTo(-9, 76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawAnchorEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, goldLight: string, goldMid: string, stroke = INK): void {
  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.strokeStyle = stroke;
  ctx.fillStyle = goldMid;
  ctx.lineWidth = 4;
  // Top ring
  ctx.beginPath();
  ctx.arc(0, -68, 15, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = goldLight;
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  // Cross stock
  ctx.fillRect(-48, -48, 96, 14);
  ctx.strokeRect(-48, -48, 96, 14);
  // Central vertical shank
  ctx.fillRect(-8, -52, 16, 114);
  ctx.strokeRect(-8, -52, 16, 114);
  // Curved anchor arms + flukes
  ctx.beginPath();
  ctx.arc(0, 12, 58, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.lineWidth = 14;
  ctx.strokeStyle = goldMid;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 54, 48);
    ctx.lineTo(s * 68, 22);
    ctx.lineTo(s * 38, 34);
    ctx.closePath();
    ctx.fillStyle = goldLight;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Dispatches the central heraldic emblem drawing for both color and bump seal passes. */
function drawSealMotifEmblem(
  ctx: CanvasRenderingContext2D,
  motif: SealMotif,
  cx: number,
  cy: number,
  goldLight: string,
  goldMid: string,
  goldDark: string,
  ringBg: string,
): void {
  if (motif === "bsp") {
    drawLaurelWreath(ctx, cx, cy + 8, 118, goldLight, goldDark);
    drawHeraldicEagle(ctx, cx, cy + 10, "bsp", goldLight, goldMid, ringBg);
  } else if (motif === "eagle") {
    drawLaurelWreath(ctx, cx, cy + 8, 118, goldLight, goldDark);
    drawHeraldicEagle(ctx, cx, cy + 8, "eagle", goldLight, goldMid, ringBg);
  } else if (motif === "scales") {
    drawLaurelWreath(ctx, cx, cy + 6, 118, goldLight, goldDark);
    drawScalesEmblem(ctx, cx, cy + 4, goldLight, goldMid);
  } else if (motif === "bank") {
    drawLaurelWreath(ctx, cx, cy + 6, 118, goldLight, goldDark);
    drawBankEmblem(ctx, cx, cy + 4, goldLight, goldMid);
  } else if (motif === "globe") {
    drawLaurelWreath(ctx, cx, cy + 6, 118, goldLight, goldDark);
    drawGlobeEmblem(ctx, cx, cy, goldLight, ringBg);
  } else if (motif === "crown") {
    drawLaurelWreath(ctx, cx, cy + 10, 118, goldLight, goldDark);
    drawCrownEmblem(ctx, cx, cy + 2, goldLight, goldMid, ringBg);
  } else if (motif === "cross-keys") {
    drawLaurelWreath(ctx, cx, cy + 8, 118, goldLight, goldDark);
    drawCrossKeysEmblem(ctx, cx, cy, goldLight, goldMid, ringBg);
  } else if (motif === "shield") {
    drawLaurelWreath(ctx, cx, cy + 8, 120, goldLight, goldDark);
    drawShieldEmblem(ctx, cx, cy, goldLight, goldMid, ringBg);
  } else if (motif === "sun-rays") {
    drawSunRaysEmblem(ctx, cx, cy, goldLight, goldMid);
  } else if (motif === "torch") {
    drawLaurelWreath(ctx, cx, cy + 8, 118, goldLight, goldDark);
    drawTorchEmblem(ctx, cx, cy, goldLight, goldMid);
  } else if (motif === "anchor") {
    drawLaurelWreath(ctx, cx, cy + 8, 118, goldLight, goldDark);
    drawAnchorEmblem(ctx, cx, cy, goldLight, goldMid);
  } else if (motif === "wax") {
    drawCrownEmblem(ctx, cx, cy + 4, goldLight, goldMid, ringBg);
  } else {
    drawLaurelWreath(ctx, cx, cy + 6, 112, goldLight, goldDark);
    drawStar(ctx, cx, cy, 66, 28, goldLight, INK, 5);
    drawStar(ctx, cx, cy, 38, 16, goldDark, INK, 2.5);
  }
}

/**
 * High-detail 768×768 illustrated government / organization / wax seal texture.
 * Includes metallic gold roped bezel, concentric guilloché field, auto-fitted curved legend ring,
 * laurel accents, and expanded heraldic center motifs.
 */
export function getSealTexture(
  motif: SealMotif = "eagle",
  baseColor = "#E9C46A",
  accentColor = "#1B365D",
  title = "",
  subtitle = "",
): THREE.CanvasTexture {
  const key = `${motif}|${baseColor}|${accentColor}|${title}|${subtitle}`;
  const hit = sealCache.get(key);
  if (hit) return hit;

  const size = 768;
  const logical = 512;
  const cx = logical / 2;
  const cy = logical / 2;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    ctx.scale(size / logical, size / logical);

    if (motif === "wax") {
      // Organic scalloped sealing-wax stamp (deep crimson or baseColor wax)
      const waxMain = baseColor === "#E9C46A" ? "#991B1B" : baseColor;
      const waxLight = "#DC2626";
      const waxDark = "#581111";
      ctx.save();
      ctx.beginPath();
      const lobes = 24;
      for (let i = 0; i <= lobes * 6; i++) {
        const a = (i * Math.PI * 2) / (lobes * 6);
        const r = 232 + Math.sin(a * lobes) * 8 + Math.cos(a * 5) * 4;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const waxGrad = ctx.createRadialGradient(cx - 48, cy - 52, 24, cx, cy, 245);
      waxGrad.addColorStop(0, waxLight);
      waxGrad.addColorStop(0.58, waxMain);
      waxGrad.addColorStop(1, waxDark);
      ctx.fillStyle = waxGrad;
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#3B0A0A";
      ctx.stroke();
      // Recessed stamp dish rim
      ctx.beginPath();
      ctx.arc(cx, cy, 178, 0, Math.PI * 2);
      ctx.strokeStyle = "#FCA5A5";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 172, 0, Math.PI * 2);
      ctx.fillStyle = waxDark;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 164, 0, Math.PI * 2);
      ctx.fillStyle = waxMain;
      ctx.fill();
      const topLabel = title.trim();
      if (topLabel) drawCurvedText(ctx, topLabel, cx, cy, 138, true, "#FECACA", 22);
      if (subtitle.trim()) drawCurvedText(ctx, subtitle.trim(), cx, cy, 138, false, "#FECACA", 20);
      drawCrownEmblem(ctx, cx, cy + 4, "#FCA5A5", "#DC2626", waxDark, "#450A0A");
      ctx.restore();
    } else {
      const goldLight = "#FFF3C4";
      const goldMid = baseColor || "#E9C46A";
      const goldDark = "#B58424";
      const ringBg = accentColor || "#1B365D";

      // 1. Outer metallic gold medallion disc
      const outerGrad = ctx.createLinearGradient(40, 40, logical - 40, logical - 40);
      outerGrad.addColorStop(0, goldLight);
      outerGrad.addColorStop(0.35, goldMid);
      outerGrad.addColorStop(0.75, goldDark);
      outerGrad.addColorStop(1, goldLight);

      ctx.beginPath();
      ctx.arc(cx, cy, 246, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // 2. Beaded metallic rope border around outer rim
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI * 2) / 48;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 231, cy + Math.sin(a) * 231, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? goldLight : goldDark;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 3. Outer inscription ring (navy / official accent color)
      ctx.beginPath();
      ctx.arc(cx, cy, 218, 0, Math.PI * 2);
      ctx.fillStyle = ringBg;
      ctx.fill();
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Inner gold ring separating legend from center heraldic field
      ctx.beginPath();
      ctx.arc(cx, cy, 158, 0, Math.PI * 2);
      ctx.fillStyle = goldMid;
      ctx.fill();
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Center heraldic field (deep royal blue / warm cream radial gradient + guilloché)
      const fieldGrad = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, 150);
      if (motif === "bsp") {
        fieldGrad.addColorStop(0, "#1E4B8A");
        fieldGrad.addColorStop(0.68, "#163566");
        fieldGrad.addColorStop(1, "#0E2244");
      } else {
        fieldGrad.addColorStop(0, "#FFFDF5");
        fieldGrad.addColorStop(0.7, "#F5E7C1");
        fieldGrad.addColorStop(1, "#D8BC7A");
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 148, 0, Math.PI * 2);
      ctx.fillStyle = fieldGrad;
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      drawGuillocheField(ctx, cx, cy, 144, motif === "bsp" ? "rgba(255,243,196,0.12)" : "rgba(181,132,36,0.16)");

      // 4. Auto-fitted curved inscription text + flanking 5-pointed stars
      const topLabel = title.trim() || (motif === "bsp" ? "BANGKO SENTRAL NG PILIPINAS" : "OFFICIAL SEAL");
      const botLabel = subtitle.trim() || (motif === "bsp" ? "1993" : "");
      drawCurvedText(ctx, topLabel, cx, cy, 188, true, "#FEF08A", 26);
      if (botLabel) {
        drawCurvedText(ctx, botLabel, cx, cy, 188, false, "#FEF08A", 24);
      }
      drawStar(ctx, cx - 188, cy + 6, 10, 4.4, "#FEF08A", INK, 2);
      drawStar(ctx, cx + 188, cy + 6, 10, 4.4, "#FEF08A", INK, 2);

      // 5. Center heraldic illustration
      drawSealMotifEmblem(ctx, motif, cx, cy, goldLight, goldMid, goldDark, ringBg);

      // 6. Subtle diagonal metallic glass specular sweep across the seal
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 240, 0, Math.PI * 2);
      ctx.clip();
      const spec = ctx.createLinearGradient(80, 40, 260, 260);
      spec.addColorStop(0, "rgba(255,255,255,0.18)");
      spec.addColorStop(0.5, "rgba(255,255,255,0.04)");
      spec.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = spec;
      ctx.fillRect(0, 0, logical, logical);
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  sealCache.set(key, tex);
  return tex;
}

/**
 * Paired 512×512 grayscale embossed height/bump texture for PBR-lit 3D seals.
 * Bright pixels = raised metallic beading, lettering, laurel, and heraldic relief; dark = recessed enamel dish.
 */
export function getSealBumpTexture(
  motif: SealMotif = "eagle",
  title = "",
  subtitle = "",
): THREE.CanvasTexture {
  const key = `${motif}|${title}|${subtitle}`;
  const hit = sealBumpCache.get(key);
  if (hit) return hit;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    // Base recessed height
    ctx.fillStyle = "#3A3A3A";
    ctx.fillRect(0, 0, size, size);

    // Outer raised rim
    ctx.beginPath();
    ctx.arc(cx, cy, 244, 0, Math.PI * 2);
    ctx.fillStyle = "#D4D4D4";
    ctx.fill();

    // Recessed inscription band
    ctx.beginPath();
    ctx.arc(cx, cy, 218, 0, Math.PI * 2);
    ctx.fillStyle = "#484848";
    ctx.fill();

    // Raised beaded rope border
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI * 2) / 48;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 231, cy + Math.sin(a) * 231, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = "#F5F5F5";
      ctx.fill();
    }

    // Raised inner ring & slightly recessed central field
    ctx.beginPath();
    ctx.arc(cx, cy, 158, 0, Math.PI * 2);
    ctx.fillStyle = "#CFCFCF";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.fillStyle = "#525252";
    ctx.fill();
    drawGuillocheField(ctx, cx, cy, 144, "rgba(255,255,255,0.22)");

    // Embossed curved lettering + stars
    const topLabel = title.trim() || (motif === "bsp" ? "BANGKO SENTRAL NG PILIPINAS" : motif === "wax" ? "" : "OFFICIAL SEAL");
    const botLabel = subtitle.trim() || (motif === "bsp" ? "1993" : "");
    if (topLabel) drawCurvedText(ctx, topLabel, cx, cy, motif === "wax" ? 138 : 188, true, "#F2F2F2", motif === "wax" ? 22 : 26);
    if (botLabel) drawCurvedText(ctx, botLabel, cx, cy, motif === "wax" ? 138 : 188, false, "#F2F2F2", motif === "wax" ? 20 : 24);
    if (motif !== "wax") {
      drawStar(ctx, cx - 188, cy + 6, 10, 4.4, "#F5F5F5");
      drawStar(ctx, cx + 188, cy + 6, 10, 4.4, "#F5F5F5");
    }

    // Embossed center emblem in bright grayscale
    drawSealMotifEmblem(ctx, motif, cx, cy, "#F5F5F5", "#DCDCDC", "#B0B0B0", "#7A7A7A");
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  sealBumpCache.set(key, tex);
  return tex;
}

/** Draw the inner emblem motif for a character chest badge at (cx, cy) with scale r. */
function drawBadgeInnerMotif(
  ctx: CanvasRenderingContext2D,
  motif: BadgeMotif,
  cx: number,
  cy: number,
  r: number,
  gold: string,
  accent: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (motif === "star") {
    drawStar(ctx, 0, 0, r * 0.92, r * 0.4, gold, INK, 4);
  } else if (motif === "cross" || motif === "medical") {
    const col = motif === "medical" ? "#EF4444" : gold;
    const arm = r * 0.34;
    const len = r * 0.84;
    ctx.fillStyle = col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.rect(-arm, -len, arm * 2, len * 2);
    ctx.rect(-len, -arm, len * 2, arm * 2);
    ctx.fill();
    ctx.stroke();
  } else if (motif === "crown") {
    ctx.scale(r / 76, r / 76);
    drawCrownEmblem(ctx, 0, 0, "#FFF3C4", gold, accent);
  } else if (motif === "scales") {
    ctx.scale(r / 88, r / 88);
    drawScalesEmblem(ctx, 0, 0, "#FFF3C4", gold);
  } else if (motif === "eagle") {
    ctx.scale(r / 92, r / 92);
    drawHeraldicEagle(ctx, 0, 4, "eagle", "#FFF3C4", gold, accent);
  } else if (motif === "sun") {
    ctx.scale(r / 96, r / 96);
    drawSunRaysEmblem(ctx, 0, 0, "#FFF3C4", gold);
  } else if (motif === "stripes") {
    ctx.strokeStyle = gold;
    ctx.lineWidth = r * 0.24;
    ctx.lineCap = "round";
    for (const dy of [-r * 0.42, 0, r * 0.42]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, dy + r * 0.22);
      ctx.lineTo(0, dy - r * 0.22);
      ctx.lineTo(r * 0.65, dy + r * 0.22);
      ctx.stroke();
    }
  } else if (motif === "press") {
    ctx.fillStyle = "#F8FAFC";
    ctx.font = `900 ${Math.round(r * 0.72)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PRESS", 0, 2);
  }
  ctx.restore();
}

/**
 * Crisp 256×256 illustrated official lapel/chest badge texture supporting multiple real-world
 * silhouettes (`round`, `shield`, `star`, `ribbon-medal`, `id-card`, `lapel-pin`) and inner motifs.
 */
export function getBadgeTexture(
  primaryColor = "#E9C46A",
  accentColor = "#1B365D",
  shape: BadgeShape = "round",
  motif: BadgeMotif = "star",
): THREE.CanvasTexture {
  const key = `${primaryColor}|${accentColor}|${shape}|${motif}`;
  const hit = badgeCache.get(key);
  if (hit) return hit;

  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const rimGrad = ctx.createLinearGradient(24, 24, size - 24, size - 24);
    rimGrad.addColorStop(0, "#FFF7D6");
    rimGrad.addColorStop(0.45, primaryColor);
    rimGrad.addColorStop(1, "#A16207");

    if (shape === "shield") {
      // Police / official heraldic shield
      ctx.beginPath();
      ctx.moveTo(46, 30);
      ctx.quadraticCurveTo(cx, 12, size - 46, 30);
      ctx.lineTo(size - 38, 126);
      ctx.quadraticCurveTo(size - 44, 198, cx, 236);
      ctx.quadraticCurveTo(44, 198, 38, 126);
      ctx.closePath();
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Inner enamel shield inset
      ctx.beginPath();
      ctx.moveTo(64, 50);
      ctx.quadraticCurveTo(cx, 36, size - 64, 50);
      ctx.lineTo(size - 58, 124);
      ctx.quadraticCurveTo(size - 62, 180, cx, 210);
      ctx.quadraticCurveTo(62, 180, 58, 124);
      ctx.closePath();
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      drawBadgeInnerMotif(ctx, motif, cx, 124, 50, "#FEF08A", accentColor);
    } else if (shape === "star") {
      // 6-pointed sheriff / marshal star with ball tips
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const rad = i % 2 === 0 ? 106 : 52;
        const a = -Math.PI / 2 + (i * Math.PI) / 6;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = INK;
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 106, cy + Math.sin(a) * 106, 9, 0, Math.PI * 2);
        ctx.fillStyle = "#FFF7D6";
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.stroke();
      drawBadgeInnerMotif(ctx, motif, cx, cy, 34, "#FEF08A", accentColor);
    } else if (shape === "ribbon-medal") {
      // Military / state ribbon bar + hanging medallion
      ctx.fillStyle = accentColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      ctx.fillRect(62, 16, 132, 84);
      ctx.strokeRect(62, 16, 132, 84);
      // Ribbon center stripe
      ctx.fillStyle = "#DC2626";
      ctx.fillRect(108, 20, 40, 76);
      ctx.fillStyle = "#FEF08A";
      ctx.fillRect(120, 20, 16, 76);
      // Gold clasp bar
      ctx.fillStyle = rimGrad;
      ctx.fillRect(54, 94, 148, 18);
      ctx.strokeRect(54, 94, 148, 18);
      // Hanging circular medal
      ctx.beginPath();
      ctx.arc(cx, 178, 62, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, 178, 46, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.stroke();
      drawBadgeInnerMotif(ctx, motif, cx, 178, 36, "#FEF08A", accentColor);
    } else if (shape === "id-card") {
      // Rectangular press / corporate / staff ID badge with clip & photo box
      ctx.fillStyle = "#64748B";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.fillRect(cx - 26, 8, 52, 24);
      ctx.strokeRect(cx - 26, 8, 52, 24);
      ctx.fillStyle = "#F8FAFC";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.roundRect(36, 30, size - 72, size - 46, 18);
      ctx.fill();
      ctx.stroke();
      // Top header bar
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.roundRect(41, 35, size - 82, 54, [13, 13, 0, 0]);
      ctx.fill();
      if (motif === "press") {
        drawBadgeInnerMotif(ctx, "press", cx, 62, 42, "#FFFFFF", accentColor);
      } else {
        drawBadgeInnerMotif(ctx, motif, cx, 62, 24, "#FEF08A", accentColor);
      }
      // Portrait silhouette box + text lines
      ctx.fillStyle = "#CBD5E1";
      ctx.fillRect(56, 108, 60, 74);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 108, 60, 74);
      ctx.fillStyle = "#334155";
      ctx.fillRect(130, 118, 68, 12);
      ctx.fillRect(130, 142, 54, 10);
      ctx.fillRect(130, 162, 62, 10);
      ctx.fillStyle = primaryColor;
      ctx.fillRect(56, 198, size - 112, 16);
    } else if (shape === "lapel-pin") {
      // Compact metallic lapel pin
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.stroke();
      drawBadgeInnerMotif(ctx, motif, cx, cy, 48, "#FEF08A", accentColor);
    } else {
      // Default "round": gold rim + enamel ring + laurel dots + inner motif + shine
      ctx.beginPath();
      ctx.arc(cx, cy, 112, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 80, 0, Math.PI * 2);
      ctx.fillStyle = accentColor;
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = INK;
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#FEF08A";
        ctx.fill();
      }
      drawBadgeInnerMotif(ctx, motif, cx, cy, 50, "#FEF08A", accentColor);

      ctx.beginPath();
      ctx.arc(cx, cy, 92, Math.PI * 1.1, Math.PI * 1.45);
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  badgeCache.set(key, tex);
  return tex;
}
