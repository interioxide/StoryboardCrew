import * as THREE from "three";

export type PaintingMotif = "medieval-trial" | "portrait" | "landscape" | "religious" | "battle" | "maritime";
export type PaintingStyle = "fresco" | "oil" | "tapestry" | "icon";

const paintingTexCache = new Map<string, THREE.CanvasTexture>();

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawAgedSurface(ctx: CanvasRenderingContext2D, w: number, h: number, style: PaintingStyle, baseColor: string) {
  // Base warm plaster / primed canvas wash
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (style === "fresco") {
    bg.addColorStop(0, "#E4D7BE");
    bg.addColorStop(0.6, "#D6C5A7");
    bg.addColorStop(1, "#C4B190");
  } else if (style === "icon") {
    bg.addColorStop(0, "#D9B45A");
    bg.addColorStop(0.5, "#C79E3F");
    bg.addColorStop(1, "#A67C28");
  } else if (style === "tapestry") {
    bg.addColorStop(0, "#314257");
    bg.addColorStop(1, "#233040");
  } else {
    bg.addColorStop(0, baseColor || "#463D34");
    bg.addColorStop(1, "#2A241E");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle organic blotches / fresco plaster mottling
  for (let i = 0; i < 42; i++) {
    const x = hash01(i * 3.1) * w;
    const y = hash01(i * 7.3) * h;
    const r = 30 + hash01(i * 11.7) * 95;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const dark = i % 2 === 0;
    g.addColorStop(0, dark ? "rgba(74,56,38,0.065)" : "rgba(255,248,232,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFrescoPatinaAndFrame(ctx: CanvasRenderingContext2D, w: number, h: number, style: PaintingStyle, label: string) {
  // Fine craquelure / aged plaster cracks
  ctx.save();
  ctx.strokeStyle = style === "fresco" ? "rgba(76,58,40,0.22)" : "rgba(35,25,18,0.16)";
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 18; i++) {
    let cx = hash01(i * 5.7) * w;
    let cy = hash01(i * 9.3) * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash01(i * 13 + s * 3.1) - 0.5) * 48;
      cy += (hash01(i * 17 + s * 2.7) - 0.35) * 42;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Subtle brushwork grain / weave overlay
  ctx.strokeStyle = style === "tapestry" ? "rgba(255,245,220,0.08)" : "rgba(65,48,32,0.045)";
  ctx.lineWidth = 1;
  const step = style === "tapestry" ? 6 : 12;
  for (let y = 0; y < h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Painted Gothic fresco border / ornate frame inner molding
  const pad = 22;
  ctx.strokeStyle = style === "oil" || style === "icon" ? "#C59B3B" : "#8F3B30";
  ctx.lineWidth = 6;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.strokeStyle = style === "fresco" ? "#5C4430" : "#7A5B22";
  ctx.lineWidth = 2;
  ctx.strokeRect(pad + 9, pad + 9, w - (pad + 9) * 2, h - (pad + 9) * 2);

  // Corner Gothic trefoil / floral ornaments
  ctx.fillStyle = style === "fresco" ? "#9C4638" : "#D4AF37";
  for (const [cx, cy] of [
    [pad + 18, pad + 18],
    [w - pad - 18, pad + 18],
    [pad + 18, h - pad - 18],
    [w - pad - 18, h - pad - 18],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft edge vignette so the mural feels genuinely painted into aged limestone
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.68);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(42,30,20,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Optional faded inscription ribbon at bottom
  if (label) {
    ctx.fillStyle = "rgba(232,220,196,0.78)";
    ctx.fillRect(w * 0.24, h - 56, w * 0.52, 26);
    ctx.strokeStyle = "#6B4E37";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w * 0.24, h - 56, w * 0.52, 26);
    ctx.fillStyle = "#3B281B";
    ctx.font = "italic 600 15px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label.slice(0, 34), w / 2, h - 43);
  }
  ctx.restore();
}

function drawMedievalTrialFresco(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const pad = 31;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, innerW, innerH);
  ctx.clip();

  // 1. Muted fresco sky wash (tempera slate-blue blending to warm parchment horizon)
  const sky = ctx.createLinearGradient(0, pad, 0, h * 0.64);
  sky.addColorStop(0, "#88969E");
  sky.addColorStop(0.55, "#B7BCBA");
  sky.addColorStop(1, "#DED3BC");
  ctx.fillStyle = sky;
  ctx.fillRect(pad, pad, innerW, h * 0.62);

  // Soft medieval sun/cloud halo in upper fresco
  const halo = ctx.createRadialGradient(w * 0.72, h * 0.24, 8, w * 0.72, h * 0.24, 90);
  halo.addColorStop(0, "rgba(244,232,198,0.65)");
  halo.addColorStop(1, "rgba(244,232,198,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(pad, pad, innerW, innerH);

  // 2. Distant Château de Falaise & Norman town houses silhouette in muted fresco pigments
  ctx.fillStyle = "#9E9584";
  ctx.strokeStyle = "#5C4D3E";
  ctx.lineWidth = 2;
  // Fortress keep & round tower
  ctx.fillRect(w * 0.14, h * 0.28, 74, 120);
  ctx.strokeRect(w * 0.14, h * 0.28, 74, 120);
  for (let b = 0; b < 4; b++) {
    ctx.fillRect(w * 0.14 + b * 20, h * 0.26, 13, 14);
  }
  ctx.fillRect(w * 0.24, h * 0.24, 38, 140);
  ctx.beginPath();
  ctx.moveTo(w * 0.235, h * 0.24);
  ctx.lineTo(w * 0.265, h * 0.16);
  ctx.lineTo(w * 0.295, h * 0.24);
  ctx.closePath();
  ctx.fillStyle = "#5A626B";
  ctx.fill();

  // Half-timbered houses left & right
  const houses = [
    { x: w * 0.06, y: h * 0.42, bw: 92, bh: 110, roof: "#6E4B3A" },
    { x: w * 0.74, y: h * 0.39, bw: 112, bh: 128, roof: "#5E4F46" },
    { x: w * 0.86, y: h * 0.45, bw: 80, bh: 100, roof: "#7C4C38" },
  ];
  for (const hs of houses) {
    ctx.fillStyle = "#CBBFA9";
    ctx.fillRect(hs.x, hs.y, hs.bw, hs.bh);
    ctx.strokeStyle = "#5B4837";
    ctx.lineWidth = 2;
    ctx.strokeRect(hs.x, hs.y, hs.bw, hs.bh);
    // Timber cross-beams
    for (let tx = hs.x + 22; tx < hs.x + hs.bw - 8; tx += 24) {
      ctx.beginPath();
      ctx.moveTo(tx, hs.y);
      ctx.lineTo(tx, hs.y + hs.bh);
      ctx.stroke();
    }
    // Steep pitched roof
    ctx.fillStyle = hs.roof;
    ctx.beginPath();
    ctx.moveTo(hs.x - 10, hs.y);
    ctx.lineTo(hs.x + hs.bw / 2, hs.y - 44);
    ctx.lineTo(hs.x + hs.bw + 10, hs.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3. Cobblestone town square ground
  const groundGrad = ctx.createLinearGradient(0, h * 0.62, 0, h - pad);
  groundGrad.addColorStop(0, "#B7A991");
  groundGrad.addColorStop(1, "#8D7D67");
  ctx.fillStyle = groundGrad;
  ctx.fillRect(pad, h * 0.62, innerW, h - pad - h * 0.62);

  // 4. Timber Gallows Scaffold (center-right)
  ctx.fillStyle = "#6F4E35";
  ctx.strokeStyle = "#3A271A";
  ctx.lineWidth = 2.5;
  // Raised wooden platform
  ctx.fillRect(w * 0.38, h * 0.61, w * 0.38, 36);
  ctx.strokeRect(w * 0.38, h * 0.61, w * 0.38, 36);
  // Platform support legs
  ctx.fillRect(w * 0.4, h * 0.67, 14, 48);
  ctx.fillRect(w * 0.72, h * 0.67, 14, 48);
  // Upright oak post + overhead beam + diagonal brace
  ctx.fillStyle = "#5E3F29";
  ctx.fillRect(w * 0.47, h * 0.24, 18, h * 0.38);
  ctx.strokeRect(w * 0.47, h * 0.24, 18, h * 0.38);
  ctx.fillRect(w * 0.45, h * 0.24, w * 0.23, 16);
  ctx.strokeRect(w * 0.45, h * 0.24, w * 0.23, 16);
  ctx.beginPath();
  ctx.moveTo(w * 0.49, h * 0.34);
  ctx.lineTo(w * 0.56, h * 0.26);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#5E3F29";
  ctx.stroke();
  // Hemp rope hanging cleanly from beam
  ctx.strokeStyle = "#C9B080";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.61, h * 0.268);
  ctx.lineTo(w * 0.61, h * 0.43);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(w * 0.61, h * 0.455, 10, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Realistic Painted Medieval Sow on the wooden stage (center-right)
  ctx.save();
  ctx.translate(w * 0.61, h * 0.565);
  // Shadow under sow
  ctx.fillStyle = "rgba(42,28,18,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 26, 46, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // 4 tapered legs with dark cloven hooves
  ctx.fillStyle = "#5E4F45";
  ctx.strokeStyle = "#2E241E";
  ctx.lineWidth = 2;
  for (const lx of [-28, -14, 16, 28]) {
    ctx.beginPath();
    ctx.roundRect(lx - 5, 4, 10, 22, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#292320";
    ctx.fillRect(lx - 5, 22, 10, 5);
    ctx.fillStyle = "#5E4F45";
  }
  // Full rounded medieval sow torso
  const sowGrad = ctx.createLinearGradient(0, -28, 0, 16);
  sowGrad.addColorStop(0, "#6E5D52");
  sowGrad.addColorStop(0.55, "#877568");
  sowGrad.addColorStop(1, "#A69586");
  ctx.fillStyle = sowGrad;
  ctx.beginPath();
  ctx.ellipse(2, -4, 42, 23, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head & tapered snout facing left toward magistrate
  ctx.fillStyle = "#7D6C60";
  ctx.beginPath();
  ctx.ellipse(-36, -6, 19, 15, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Snout + pink-tan nasal disc
  ctx.fillStyle = "#B5867A";
  ctx.beginPath();
  ctx.ellipse(-55, -2, 7, 9, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Broad drooping pig ear
  ctx.fillStyle = "#68584E";
  ctx.beginPath();
  ctx.ellipse(-30, -18, 12, 7, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Eye + curly tail
  ctx.fillStyle = "#1E1917";
  ctx.beginPath();
  ctx.arc(-41, -10, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#5C4C42";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(46, -6, 7, -Math.PI * 0.7, Math.PI * 0.8);
  ctx.stroke();
  ctx.restore();

  // 6. Crimson-Robed Medieval Magistrate (Vicomte de Falaise, left-center)
  ctx.save();
  ctx.translate(w * 0.29, h * 0.59);
  // Long crimson houppelande robe with dark fur trim
  const robeGrad = ctx.createLinearGradient(-30, -90, 30, 80);
  robeGrad.addColorStop(0, "#9E2E2E");
  robeGrad.addColorStop(1, "#6E1D1F");
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = "#2E1C1A";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-22, -62);
  ctx.lineTo(22, -62);
  ctx.lineTo(36, 72);
  ctx.lineTo(-34, 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Fur center facing & navy shoulder mantle
  ctx.fillStyle = "#3E2D24";
  ctx.fillRect(-6, -60, 12, 130);
  ctx.fillStyle = "#273A54";
  ctx.beginPath();
  ctx.moveTo(-26, -64);
  ctx.lineTo(26, -64);
  ctx.lineTo(32, -32);
  ctx.lineTo(-30, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Extended arm holding parchment verdict scroll
  ctx.fillStyle = "#8C2627";
  ctx.beginPath();
  ctx.moveTo(16, -48);
  ctx.lineTo(54, -36);
  ctx.lineTo(50, -20);
  ctx.lineTo(14, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#EFE2C4";
  ctx.fillRect(48, -46, 16, 26);
  ctx.strokeRect(48, -46, 16, 26);
  // Head, beard & navy chaperon hood
  ctx.fillStyle = "#DFBA99";
  ctx.beginPath();
  ctx.ellipse(0, -82, 16, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#8E8D89";
  ctx.beginPath();
  ctx.arc(0, -72, 12, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#273A54";
  ctx.beginPath();
  ctx.arc(0, -90, 18, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 7. Hooded Executioner on scaffold (right of sow, holding crisp off-white leather gloves)
  ctx.save();
  ctx.translate(w * 0.71, h * 0.54);
  ctx.fillStyle = "#3B3E45";
  ctx.strokeStyle = "#1E1F22";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-16, -42, 32, 62, 6);
  ctx.fill();
  ctx.stroke();
  // Leather apron
  ctx.fillStyle = "#5B3E2B";
  ctx.fillRect(-12, -26, 24, 48);
  // Legs
  ctx.fillStyle = "#2C2E33";
  ctx.fillRect(-12, 18, 9, 26);
  ctx.fillRect(3, 18, 9, 26);
  // Hooded head
  ctx.fillStyle = "#D8AE8D";
  ctx.beginPath();
  ctx.arc(0, -56, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2B2E35";
  ctx.beginPath();
  ctx.arc(0, -60, 14, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  // Conspicuous bright new leather gloves (historical detail from the 1386 receipt)
  ctx.fillStyle = "#F0E6D2";
  ctx.strokeStyle = "#5B4A38";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-20, -16, 7, 0, Math.PI * 2);
  ctx.arc(20, -16, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 8. Medieval townsfolk crowd watching along the bottom edge
  const crowdColors = ["#5B4A3C", "#46586B", "#6D5E47", "#7D483E", "#4A5948", "#6B5A4C", "#524958"];
  for (let i = 0; i < 9; i++) {
    const cx = w * 0.12 + i * (w * 0.095);
    const cy = h * 0.8 + (i % 2) * 14;
    ctx.fillStyle = crowdColors[i % crowdColors.length]!;
    ctx.strokeStyle = "#2B221B";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(cx - 17, cy - 22, 34, 62, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#DFBC9D";
    ctx.beginPath();
    ctx.arc(cx, cy - 33, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Linen wimple or wool cap
    ctx.fillStyle = i % 2 === 0 ? "#E6DAC4" : "#4A3F36";
    ctx.beginPath();
    ctx.arc(cx, cy - 37, 12, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGenericMotif(ctx: CanvasRenderingContext2D, w: number, h: number, motif: PaintingMotif) {
  const pad = 31;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.clip();

  if (motif === "portrait") {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.45, w * 0.55);
    bg.addColorStop(0, "#6E563F");
    bg.addColorStop(1, "#2A2018");
    ctx.fillStyle = bg;
    ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
    // Classical bust silhouette
    ctx.fillStyle = "#2D2A32";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.82, w * 0.24, h * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E5C1A0";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.4, 64, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F2EAD8";
    ctx.beginPath();
    ctx.moveTo(w * 0.44, h * 0.55);
    ctx.lineTo(w * 0.5, h * 0.67);
    ctx.lineTo(w * 0.56, h * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (motif === "maritime") {
    const sky = ctx.createLinearGradient(0, pad, 0, h * 0.62);
    sky.addColorStop(0, "#5E7B94");
    sky.addColorStop(1, "#D8C8AE");
    ctx.fillStyle = sky;
    ctx.fillRect(pad, pad, w - pad * 2, h * 0.6);
    ctx.fillStyle = "#31536B";
    ctx.fillRect(pad, h * 0.6, w - pad * 2, h * 0.4);
    // Galleon hull & billowing sails
    ctx.fillStyle = "#4A3122";
    ctx.beginPath();
    ctx.moveTo(w * 0.32, h * 0.62);
    ctx.lineTo(w * 0.68, h * 0.62);
    ctx.lineTo(w * 0.62, h * 0.7);
    ctx.lineTo(w * 0.38, h * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#EFE5CE";
    for (const sx of [w * 0.44, w * 0.56]) {
      ctx.beginPath();
      ctx.ellipse(sx, h * 0.44, 34, 62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (motif === "battle") {
    const sky = ctx.createLinearGradient(0, pad, 0, h * 0.6);
    sky.addColorStop(0, "#6E5A4F");
    sky.addColorStop(1, "#C99A6B");
    ctx.fillStyle = sky;
    ctx.fillRect(pad, pad, w - pad * 2, h * 0.58);
    ctx.fillStyle = "#6B5A42";
    ctx.fillRect(pad, h * 0.58, w - pad * 2, h * 0.42);
    // Banners & spears
    ctx.strokeStyle = "#3A2C22";
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const bx = w * 0.16 + i * (w * 0.095);
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.72);
      ctx.lineTo(bx + 18, h * 0.25);
      ctx.stroke();
    }
    ctx.fillStyle = "#9E2E2E";
    ctx.fillRect(w * 0.28, h * 0.28, 72, 42);
    ctx.fillStyle = "#2A4B7C";
    ctx.fillRect(w * 0.58, h * 0.3, 72, 42);
  } else if (motif === "religious") {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 15, w * 0.5, h * 0.34, w * 0.46);
    bg.addColorStop(0, "#F2D48A");
    bg.addColorStop(0.55, "#B78F4A");
    bg.addColorStop(1, "#4F3B2A");
    ctx.fillStyle = bg;
    ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.strokeStyle = "#F5E2A8";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.36, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#8C2C2C";
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.44);
    ctx.lineTo(w * 0.58, h * 0.44);
    ctx.lineTo(w * 0.66, h * 0.88);
    ctx.lineTo(w * 0.34, h * 0.88);
    ctx.closePath();
    ctx.fill();
  } else {
    // Classic pastoral landscape
    const sky = ctx.createLinearGradient(0, pad, 0, h * 0.56);
    sky.addColorStop(0, "#7593A8");
    sky.addColorStop(1, "#DFD4BE");
    ctx.fillStyle = sky;
    ctx.fillRect(pad, pad, w - pad * 2, h * 0.56);
    ctx.fillStyle = "#7A8B6F";
    ctx.beginPath();
    ctx.moveTo(pad, h * 0.62);
    ctx.quadraticCurveTo(w * 0.32, h * 0.42, w * 0.64, h * 0.58);
    ctx.quadraticCurveTo(w * 0.82, h * 0.48, w - pad, h * 0.56);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(pad, h - pad);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#5C6F52";
    ctx.fillRect(pad, h * 0.68, w - pad * 2, h * 0.32);
  }
  ctx.restore();
}

/** Procedural high-resolution painterly fresco / oil / tapestry texture for `shape: "painting"`. */
export function getPaintingTexture(
  motif: PaintingMotif,
  style: PaintingStyle,
  baseColor: string,
  label: string,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `${motif}:${style}:${baseColor}:${label}`;
  const hit = paintingTexCache.get(key);
  if (hit) return hit;

  const w = 768;
  const h = 576;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  drawAgedSurface(ctx, w, h, style, baseColor);
  if (motif === "medieval-trial") {
    drawMedievalTrialFresco(ctx, w, h);
  } else {
    drawGenericMotif(ctx, w, h, motif);
  }
  drawFrescoPatinaAndFrame(ctx, w, h, style, label);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  paintingTexCache.set(key, tex);
  return tex;
}
