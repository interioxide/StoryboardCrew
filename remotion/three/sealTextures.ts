import * as THREE from "three";

export type SealMotif = "bsp" | "eagle" | "scales" | "globe" | "star-wreath" | "bank";

const INK = "#1D1D1F";

const sealCache = new Map<string, THREE.CanvasTexture>();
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

/** Draw text curved along a circular arc (top arc when top=true, bottom arc when top=false). */
function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  top: boolean,
  color: string,
  fontPx: number,
): void {
  const clean = text.trim().toUpperCase();
  if (!clean) return;
  ctx.save();
  ctx.font = `900 ${fontPx}px sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const chars = [...clean];
  // Measure angular width so letters don't collide on long organization names
  const widths = chars.map(ch => Math.max(fontPx * 0.48, ctx.measureText(ch).width + 2.5));
  const totalW = widths.reduce((a, b) => a + b, 0);
  const maxArc = top ? Math.PI * 1.18 : Math.PI * 0.65;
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

/**
 * High-detail 512×512 illustrated government / organization seal texture.
 * Includes metallic gold roped bezel, curved top/bottom legend ring, laurel accents, and heraldic center motif.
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

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    const goldLight = "#FFF3C4";
    const goldMid = baseColor || "#E9C46A";
    const goldDark = "#B58424";
    const ringBg = accentColor || "#1B365D";

    // 1. Outer metallic gold medallion disc
    const outerGrad = ctx.createLinearGradient(40, 40, size - 40, size - 40);
    outerGrad.addColorStop(0, goldLight);
    outerGrad.addColorStop(0.35, goldMid);
    outerGrad.addColorStop(0.75, goldDark);
    outerGrad.addColorStop(1, goldLight);

    ctx.beginPath();
    ctx.arc(cx, cy, 246, 0, Math.PI * 2);
    ctx.fillStyle = outerGrad;
    ctx.fill();
    ctx.lineWidth = 12;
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
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 3. Outer inscription ring (navy / official accent color)
    ctx.beginPath();
    ctx.arc(cx, cy, 218, 0, Math.PI * 2);
    ctx.fillStyle = ringBg;
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner gold ring separating legend from center heraldic field
    ctx.beginPath();
    ctx.arc(cx, cy, 158, 0, Math.PI * 2);
    ctx.fillStyle = goldMid;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Center heraldic field (deep royal blue / warm cream radial gradient)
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
    ctx.lineWidth = 5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // 4. Curved inscription text + flanking 5-pointed stars
    const topLabel = title.trim() || (motif === "bsp" ? "BANGKO SENTRAL NG PILIPINAS" : "OFFICIAL SEAL");
    const botLabel = subtitle.trim() || (motif === "bsp" ? "1993" : "");
    drawCurvedText(ctx, topLabel, cx, cy, 188, true, "#FEF08A", topLabel.length > 22 ? 22 : 26);
    if (botLabel) {
      drawCurvedText(ctx, botLabel, cx, cy, 188, false, "#FEF08A", 24);
    }
    drawStar(ctx, cx - 188, cy + 6, 10, 4.4, "#FEF08A", INK, 2);
    drawStar(ctx, cx + 188, cy + 6, 10, 4.4, "#FEF08A", INK, 2);

    // 5. Center heraldic illustration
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
    } else {
      // star-wreath
      drawLaurelWreath(ctx, cx, cy + 6, 112, goldLight, goldDark);
      drawStar(ctx, cx, cy, 66, 28, goldLight, INK, 5);
      drawStar(ctx, cx, cy, 38, 16, goldDark, INK, 2.5);
    }

    // 6. Subtle diagonal metallic glass specular sweep across the seal
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.clip();
    const spec = ctx.createLinearGradient(80, 40, 260, 260);
    spec.addColorStop(0, "rgba(255,255,255,0.22)");
    spec.addColorStop(0.5, "rgba(255,255,255,0.05)");
    spec.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spec;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  sealCache.set(key, tex);
  return tex;
}

/**
 * Crisp 128×128 illustrated official lapel/chest badge texture (gold rim, enamel ring, central faceted emblem + shine).
 * Replaces blank flat yellow circles on government/executive/police/official uniforms.
 */
export function getBadgeTexture(primaryColor = "#E9C46A", accentColor = "#1B365D"): THREE.CanvasTexture {
  const key = `${primaryColor}|${accentColor}`;
  const hit = badgeCache.get(key);
  if (hit) return hit;

  const size = 128;
  const cx = size / 2;
  const cy = size / 2;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");

  if (ctx) {
    // Outer gold/metallic rim with bold ink outline
    const rimGrad = ctx.createLinearGradient(12, 12, 116, 116);
    rimGrad.addColorStop(0, "#FFF7D6");
    rimGrad.addColorStop(0.45, primaryColor);
    rimGrad.addColorStop(1, "#A16207");

    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Inner enamel ring (deep navy / organization accent)
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = INK;
    ctx.stroke();

    // Miniature laurel dot ring inside the enamel band
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 31, cy + Math.sin(a) * 31, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "#FEF08A";
      ctx.fill();
    }

    // Faceted 5-pointed gold star emblem at center
    drawStar(ctx, cx, cy, 23, 10, "#FEF08A", INK, 3.5);

    // Crisp upper-left specular highlight arc
    ctx.beginPath();
    ctx.arc(cx, cy, 46, Math.PI * 1.1, Math.PI * 1.45);
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  badgeCache.set(key, tex);
  return tex;
}
