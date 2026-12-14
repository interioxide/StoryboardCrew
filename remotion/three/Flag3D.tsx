import React, { useMemo } from "react";
import * as THREE from "three";
import type { FlagSpec } from "../../src/script/scriptJson.js";
import { toonGradient } from "./toon";

const flagTexCache = new Map<string, THREE.CanvasTexture>();

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFlagCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, id: string, fallbackColor: string) {
  const key = id.toLowerCase().trim();
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, w, h);

  if (key === "singapore" || key === "sg") {
    ctx.fillStyle = "#EF3340";
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, h / 2, w, h / 2);
    // White crescent
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.arc(w * 0.22, h * 0.25, h * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#EF3340";
    ctx.beginPath();
    ctx.arc(w * 0.26, h * 0.25, h * 0.145, 0, Math.PI * 2);
    ctx.fill();
    // 5 stars in a pentagon ring
    ctx.fillStyle = "#F8FAFC";
    const scx = w * 0.31;
    const scy = h * 0.25;
    const ringR = h * 0.085;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
      drawStar(ctx, scx + Math.cos(a) * ringR, scy + Math.sin(a) * ringR, h * 0.032, h * 0.013);
    }
  } else if (key === "philippines" || key === "ph") {
    ctx.fillStyle = "#0038A8";
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = "#CE1126";
    ctx.fillRect(0, h / 2, w, h / 2);
    // White hoist triangle
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // Golden 8-ray sun
    ctx.fillStyle = "#FCD116";
    const sx = w * 0.155;
    const sy = h * 0.5;
    ctx.beginPath();
    ctx.arc(sx, sy, h * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#FCD116";
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * h * 0.1, sy + Math.sin(a) * h * 0.1);
      ctx.lineTo(sx + Math.cos(a) * h * 0.175, sy + Math.sin(a) * h * 0.175);
      ctx.stroke();
    }
    // 3 corner stars
    drawStar(ctx, w * 0.06, h * 0.14, h * 0.045, h * 0.018);
    drawStar(ctx, w * 0.06, h * 0.86, h * 0.045, h * 0.018);
    drawStar(ctx, w * 0.33, h * 0.5, h * 0.045, h * 0.018);
  } else if (key === "taiwan" || key === "roc" || key === "tw") {
    // Republic of China (Taiwan): red field, upper-left navy canton (1/4 area), centered 12-ray white sun
    ctx.fillStyle = "#C83E3B";
    ctx.fillRect(0, 0, w, h);
    const cw = w * 0.5;
    const ch = h * 0.5;
    ctx.fillStyle = "#1A356B";
    ctx.fillRect(0, 0, cw, ch);
    const sx = cw * 0.5;
    const sy = ch * 0.5;
    const outerR = ch * 0.375;
    const innerR = ch * 0.21;
    // 12 triangular sun rays
    ctx.fillStyle = "#F7F4EC";
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12 - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR * 0.92;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    // Blue ring separating disc and rays
    ctx.fillStyle = "#1A356B";
    ctx.beginPath();
    ctx.arc(sx, sy, ch * 0.215, 0, Math.PI * 2);
    ctx.fill();
    // White central sun disc
    ctx.fillStyle = "#F7F4EC";
    ctx.beginPath();
    ctx.arc(sx, sy, ch * 0.185, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === "uk" || key === "british-empire" || key === "britain") {
    ctx.fillStyle = "#012169";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = h * 0.16;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    ctx.strokeStyle = "#C8102E";
    ctx.lineWidth = h * 0.06;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(w * 0.42, 0, w * 0.16, h);
    ctx.fillRect(0, h * 0.38, w, h * 0.24);
    ctx.fillStyle = "#C8102E";
    ctx.fillRect(w * 0.45, 0, w * 0.1, h);
    ctx.fillRect(0, h * 0.43, w, h * 0.14);
  } else if (key === "usa" || key === "us") {
    const sh = h / 13;
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#B22234" : "#F8FAFC";
      ctx.fillRect(0, i * sh, w, sh + 1);
    }
    ctx.fillStyle = "#3C3B6E";
    ctx.fillRect(0, 0, w * 0.42, sh * 7);
    ctx.fillStyle = "#F8FAFC";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 5; c++) {
        drawStar(ctx, w * 0.05 + c * w * 0.08, h * 0.07 + r * h * 0.12, 8, 3.5);
      }
    }
  } else if (key === "spain" || key === "spain-colonial") {
    ctx.fillStyle = "#AA151B";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#F1BF00";
    ctx.fillRect(0, h * 0.25, w, h * 0.5);
    ctx.fillStyle = "#AA151B";
    ctx.fillRect(w * 0.22, h * 0.36, w * 0.12, h * 0.28);
  } else if (key === "japan") {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#BC002D";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === "china") {
    ctx.fillStyle = "#DE2910";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#FFDE00";
    drawStar(ctx, w * 0.16, h * 0.26, h * 0.13, h * 0.05);
    for (const [sx, sy] of [[0.3, 0.12], [0.35, 0.22], [0.35, 0.35], [0.3, 0.44]]) {
      drawStar(ctx, w * sx, h * sy, h * 0.045, h * 0.018);
    }
  } else if (key === "france") {
    ctx.fillStyle = "#0055A4"; ctx.fillRect(0, 0, w / 3, h);
    ctx.fillStyle = "#F8FAFC"; ctx.fillRect(w / 3, 0, w / 3, h);
    ctx.fillStyle = "#EF4135"; ctx.fillRect((2 * w) / 3, 0, w / 3, h);
  } else if (key === "germany") {
    ctx.fillStyle = "#1D1D1F"; ctx.fillRect(0, 0, w, h / 3);
    ctx.fillStyle = "#DD0000"; ctx.fillRect(0, h / 3, w, h / 3);
    ctx.fillStyle = "#FFCE00"; ctx.fillRect(0, (2 * h) / 3, w, h / 3);
  } else if (key === "papal-states" || key === "papacy") {
    // Medieval Papal States banner: deep crimson field, gold border, crossed gold & silver keys
    ctx.fillStyle = "#8F1D24";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#E6B84C";
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    for (const [angle, col] of [[-0.65, "#E6B84C"], [0.65, "#E5E7EB"]] as const) {
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 16;
      // Key shaft
      ctx.beginPath(); ctx.moveTo(0, -h * 0.24); ctx.lineTo(0, h * 0.2); ctx.stroke();
      // Key bow (ring) at bottom
      ctx.beginPath(); ctx.arc(0, h * 0.22, h * 0.085, 0, Math.PI * 2); ctx.stroke();
      // Key bit (teeth) at top
      ctx.fillRect(0, -h * 0.24, h * 0.11, h * 0.055);
      ctx.fillRect(0, -h * 0.16, h * 0.085, h * 0.045);
      ctx.restore();
    }
    ctx.restore();
  } else if (key === "east-francia" || key === "carolingian" || key === "holy-roman-empire" || key === "hre") {
    // Medieval Carolingian / East Francia / Imperial banner: gold field with black imperial eagle silhouette
    ctx.fillStyle = "#E6B84C";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#1D1D1F";
    const cx = w / 2, cy = h / 2;
    // Spread wings
    ctx.beginPath();
    ctx.moveTo(cx, cy - h * 0.08);
    ctx.lineTo(cx - w * 0.28, cy - h * 0.22);
    ctx.lineTo(cx - w * 0.24, cy + h * 0.05);
    ctx.lineTo(cx - w * 0.08, cy + h * 0.02);
    ctx.lineTo(cx, cy + h * 0.26);
    ctx.lineTo(cx + w * 0.08, cy + h * 0.02);
    ctx.lineTo(cx + w * 0.24, cy + h * 0.05);
    ctx.lineTo(cx + w * 0.28, cy - h * 0.22);
    ctx.closePath();
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.18, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    // Crimson beak/claws accent
    ctx.fillStyle = "#C83E3B";
    ctx.fillRect(cx - w * 0.04, cy - h * 0.2, w * 0.08, h * 0.04);
  } else if (key === "spoleto") {
    // Medieval Duchy of Spoleto heraldic banner: crimson & deep slate quartered with gold cross
    ctx.fillStyle = "#6E1E24";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2B364B";
    ctx.fillRect(w / 2, 0, w / 2, h / 2);
    ctx.fillRect(0, h / 2, w / 2, h / 2);
    ctx.fillStyle = "#E6B84C";
    ctx.fillRect(w * 0.44, 0, w * 0.12, h);
    ctx.fillRect(0, h * 0.42, w, h * 0.16);
  } else if (key === "rome" || key === "roman-empire") {
    ctx.fillStyle = "#8B1E24";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#F4B942";
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = "#F4B942";
    ctx.font = "900 108px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SPQR", w / 2, h / 2);
  } else if (key === "ottoman") {
    ctx.fillStyle = "#C8102E";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath(); ctx.arc(w * 0.42, h * 0.5, h * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#C8102E";
    ctx.beginPath(); ctx.arc(w * 0.47, h * 0.5, h * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    drawStar(ctx, w * 0.62, h * 0.5, h * 0.1, h * 0.04);
  } else if (key === "south-korea" || key === "korea" || key === "kr") {
    // Taegeukgi: white field, centered red/blue Taegeuk, and 4 black trigrams (Geon, Gam, Ri, Gon)
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = h * 0.25;
    const diagAngle = Math.atan2(h, w);

    // Taegeuk circle rotated along the top-left -> bottom-right diagonal
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(diagAngle);
    // Upper half: Red (#CD2E3A)
    ctx.fillStyle = "#CD2E3A";
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // Lower half: Blue (#0047A0)
    ctx.fillStyle = "#0047A0";
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    // Left (hoist/top-left) red lobe bulging into blue
    ctx.fillStyle = "#CD2E3A";
    ctx.beginPath();
    ctx.arc(-R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    // Right (fly/bottom-right) blue lobe bulging into red
    ctx.fillStyle = "#0047A0";
    ctx.beginPath();
    ctx.arc(R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4 Trigrams: [angle from center, [inner, middle, outer] broken flags]
    // Top-left: Geon (3 solid), Bottom-right: Gon (3 broken),
    // Top-right: Gam (broken, solid, broken), Bottom-left: Ri (solid, broken, solid)
    const trigrams: Array<[number, [boolean, boolean, boolean]]> = [
      [Math.PI + diagAngle, [false, false, false]], // Top-left: Geon
      [diagAngle, [true, true, true]],              // Bottom-right: Gon
      [-diagAngle, [true, false, true]],            // Top-right: Gam
      [Math.PI - diagAngle, [false, true, false]],  // Bottom-left: Ri
    ];
    const barLen = R * 1.0;
    const barThick = R * 0.165;
    const barGap = R * 0.085;
    const innerDist = R * 1.5;
    ctx.fillStyle = "#111827";
    for (const [ang, broken] of trigrams) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      for (let b = 0; b < 3; b++) {
        const x = innerDist + b * (barThick + barGap);
        if (!broken[b]) {
          ctx.fillRect(x, -barLen / 2, barThick, barLen);
        } else {
          const seg = (barLen - barGap) / 2;
          ctx.fillRect(x, -barLen / 2, barThick, seg);
          ctx.fillRect(x, barGap / 2, barThick, seg);
        }
      }
      ctx.restore();
    }
  } else if (key === "zimbabwe" || key === "zw") {
    // 1980 Republic of Zimbabwe flag: 7 horizontal stripes (G-Y-R-B-R-Y-G), black-edged white hoist triangle, red 5-pointed star + gold Zimbabwe Bird
    const stripes = ["#006400", "#FFD200", "#D40000", "#1D1D1F", "#D40000", "#FFD200", "#006400"];
    const sh = h / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * sh, w, sh + 1);
    });
    // White hoist triangle with black fimbriation
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.stroke();
    // Red 5-pointed star centered inside triangle
    const sx = w * 0.15;
    const sy = h * 0.5;
    ctx.fillStyle = "#D40000";
    drawStar(ctx, sx, sy, h * 0.165, h * 0.068);
    // Golden Zimbabwe Bird silhouette over the star
    ctx.fillStyle = "#FFD200";
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - h * 0.055, sy + h * 0.095); // pedestal left
    ctx.lineTo(sx + h * 0.055, sy + h * 0.095); // pedestal right
    ctx.lineTo(sx + h * 0.045, sy + h * 0.025); // tail/back
    ctx.lineTo(sx + h * 0.032, sy - h * 0.055); // neck back
    ctx.lineTo(sx + h * 0.05, sy - h * 0.088);  // beak tip
    ctx.lineTo(sx + h * 0.01, sy - h * 0.105);  // crown
    ctx.lineTo(sx - h * 0.03, sy - h * 0.065);  // throat
    ctx.lineTo(sx - h * 0.05, sy + h * 0.02);   // breast
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === "venezuela" || key === "ve") {
    // 2006 Venezuela flag: yellow, blue, red horizontal tricolor + arc of 8 white stars on the blue band
    ctx.fillStyle = "#FFCC00"; ctx.fillRect(0, 0, w, h / 3);
    ctx.fillStyle = "#00247D"; ctx.fillRect(0, h / 3, w, h / 3);
    ctx.fillStyle = "#CF142B"; ctx.fillRect(0, (2 * h) / 3, w, h / 3);
    ctx.fillStyle = "#F8FAFC";
    const arcR = h * 0.24;
    const acx = w * 0.5;
    const acy = h * 0.65;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI * 0.82 + (i / 7) * Math.PI * 0.64;
      drawStar(ctx, acx + Math.cos(a) * arcR, acy + Math.sin(a) * arcR, h * 0.036, h * 0.015);
    }
  } else if (key === "un") {
    ctx.fillStyle = "#4B92DB";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, h * 0.14, 0, Math.PI * 2); ctx.stroke();
  } else {
    // Clean 2-band fallback flag
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, h / 2, w, h / 2);
  }

  // Subtle fabric fold border for crisp editorial readability
  ctx.strokeStyle = "#1D1D1F";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
}

function drawCustomFlagCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, spec: FlagSpec) {
  const c0 = spec.colors[0] ?? "#F7F4EC";
  const c1 = spec.colors[1] ?? "#C83E2B";
  const c2 = spec.colors[2] ?? c0;
  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, w, h);

  if (spec.layout === "horizontal-stripes") {
    const n = spec.colors.length;
    const sh = h / n;
    spec.colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * sh, w, sh + 1);
    });
  } else if (spec.layout === "vertical-stripes") {
    const n = spec.colors.length;
    const sw = w / n;
    spec.colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, sw + 1, h);
    });
  } else if (spec.layout === "saltire") {
    ctx.strokeStyle = c1;
    ctx.lineWidth = Math.min(w, h) * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, h);
    ctx.moveTo(w, 0); ctx.lineTo(0, h);
    ctx.stroke();
  } else if (spec.layout === "cross") {
    ctx.fillStyle = c1;
    ctx.fillRect(w * 0.42, 0, w * 0.16, h);
    ctx.fillRect(0, h * 0.4, w, h * 0.2);
  } else if (spec.layout === "canton") {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w * 0.45, h * 0.5);
  } else if (spec.layout === "nobori-vertical") {
    // Vertical battlefield banner with horizontal top/bottom bands
    ctx.fillStyle = c1;
    ctx.fillRect(0, h * 0.1, w, h * 0.08);
    ctx.fillRect(0, h * 0.82, w, h * 0.08);
  }

  const emb = spec.emblem ?? "none";
  const embCol = spec.emblemColor ?? c2;
  ctx.fillStyle = embCol;
  ctx.strokeStyle = embCol;
  if (emb === "ragged-saltire") {
    // 16th-century Spanish Cross of Burgundy (ragged crimson saltire with lopped branch knots)
    ctx.lineWidth = Math.min(w, h) * 0.14;
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.08); ctx.lineTo(w * 0.94, h * 0.92);
    ctx.moveTo(w * 0.94, h * 0.08); ctx.lineTo(w * 0.06, h * 0.92);
    ctx.stroke();
    // Lopped branch notches along both diagonals
    for (const t of [0.22, 0.36, 0.64, 0.78]) {
      const x1 = w * (0.06 + 0.88 * t);
      const y1 = h * (0.08 + 0.84 * t);
      ctx.fillRect(x1 - 14, y1 - 24, 28, 16);
      const x2 = w * (0.94 - 0.88 * t);
      ctx.fillRect(x2 - 14, y1 + 8, 28, 16);
    }
  } else if (emb === "circle") {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (emb === "sun") {
    const r = Math.min(w, h) * 0.16;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r * 1.1, h / 2 + Math.sin(a) * r * 1.1);
      ctx.lineTo(w / 2 + Math.cos(a) * r * 1.85, h / 2 + Math.sin(a) * r * 1.85);
      ctx.stroke();
    }
  } else if (emb === "star") {
    drawStar(ctx, w / 2, h / 2, Math.min(w, h) * 0.2, Math.min(w, h) * 0.085);
  } else if (emb === "diamond") {
    const r = Math.min(w, h) * 0.22;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - r);
    ctx.lineTo(w / 2 + r * 0.85, h / 2);
    ctx.lineTo(w / 2, h / 2 + r);
    ctx.lineTo(w / 2 - r * 0.85, h / 2);
    ctx.closePath();
    ctx.fill();
  } else if (emb === "crescent") {
    const r = Math.min(w, h) * 0.2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c0;
    ctx.beginPath();
    ctx.arc(w / 2 + r * 0.35, h / 2, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
  }

  if (spec.hoistTriangle) {
    const ht = spec.hoistTriangle;
    ctx.fillStyle = ht.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    if (ht.borderColor) {
      ctx.strokeStyle = ht.borderColor;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, h / 2);
      ctx.lineTo(0, h);
      ctx.stroke();
    }
    const hEmb = ht.emblem ?? "none";
    const hCol = ht.emblemColor ?? c1;
    ctx.fillStyle = hCol;
    ctx.strokeStyle = hCol;
    const hx = w * 0.15;
    const hy = h * 0.5;
    if (hEmb === "star") {
      drawStar(ctx, hx, hy, h * 0.15, h * 0.062);
    } else if (hEmb === "circle") {
      ctx.beginPath();
      ctx.arc(hx, hy, h * 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else if (hEmb === "sun") {
      const r = h * 0.095;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(hx + Math.cos(a) * r * 1.1, hy + Math.sin(a) * r * 1.1);
        ctx.lineTo(hx + Math.cos(a) * r * 1.8, hy + Math.sin(a) * r * 1.8);
        ctx.stroke();
      }
    } else if (hEmb === "crescent") {
      const r = h * 0.13;
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ht.color;
      ctx.beginPath();
      ctx.arc(hx + r * 0.35, hy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (spec.starArcCount) {
    ctx.fillStyle = spec.emblemColor ?? "#F8FAFC";
    const n = spec.starArcCount;
    const arcR = h * 0.24;
    const acx = w * 0.5;
    const acy = h * 0.65;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.82 + (i / (n - 1)) * Math.PI * 0.64;
      drawStar(ctx, acx + Math.cos(a) * arcR, acy + Math.sin(a) * arcR, h * 0.036, h * 0.015);
    }
  }

  ctx.strokeStyle = "#1D1D1F";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);
}

function getFlagTexture(flagId: string, fallbackColor: string, flagSpec?: FlagSpec): THREE.CanvasTexture {
  const key = flagSpec ? `custom:${JSON.stringify(flagSpec)}` : `${flagId.toLowerCase()}:${fallbackColor}`;
  const hit = flagTexCache.get(key);
  if (hit) return hit;
  const isVertical = flagSpec?.layout === "nobori-vertical";
  const c = document.createElement("canvas");
  c.width = isVertical ? 256 : 512;
  c.height = isVertical ? 512 : 320;
  const ctx = c.getContext("2d");
  if (ctx) {
    if (flagSpec) drawCustomFlagCanvas(ctx, c.width, c.height, flagSpec);
    else drawFlagCanvas(ctx, c.width, c.height, flagId, fallbackColor);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  flagTexCache.set(key, tex);
  return tex;
}

/** Animated waving 3D flag on a grounded flagpole (supports built-in flags AND procedural flagSpec banners). */
export const Flag3D: React.FC<{
  flagId: string;
  flagSpec?: FlagSpec;
  color?: string;
  frame: number;
  fps: number;
}> = ({ flagId, flagSpec, color = "#2563EB", frame, fps }) => {
  const tSec = frame / Math.max(1, fps);
  const isNobori = flagSpec?.layout === "nobori-vertical";
  const isWall = flagSpec?.mounted === "wall";
  const map = useMemo(() => getFlagTexture(flagId, color, flagSpec), [flagId, color, flagSpec]);

  const clothGeo = useMemo(() => {
    const w = isWall ? (isNobori ? 1.2 : 2.2) : (isNobori ? 0.72 : 1.75);
    const h = isWall ? (isNobori ? 2.4 : 1.55) : (isNobori ? 1.95 : 1.1);
    const g = new THREE.PlaneGeometry(w, h, 16, 8);
    if (!isWall) {
      // Shift so hoist edge sits at x = 0 (attached to the flagpole)
      g.translate(w / 2, 0, 0);
      const pos = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const u = vx / w;
        const waveZ = Math.sin(u * 5.2 - tSec * 4.2 + vy * 1.1) * (isNobori ? 0.08 : 0.14) * u;
        const droopY = isNobori ? 0 : -0.05 * u * u;
        pos.setZ(i, waveZ);
        pos.setY(i, vy + droopY);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
    }
    return g;
  }, [tSec, isNobori, isWall]);

  if (isWall) {
    const rodW = isNobori ? 1.45 : 2.5;
    const clothH = isNobori ? 2.4 : 1.55;
    return (
      <group>
        {/* Horizontal brass/timber hanging rod */}
        <mesh position={[0, clothH / 2 + 0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, rodW, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#B48A3E" />
        </mesh>
        {/* Flat interior tapestry */}
        <mesh geometry={clothGeo} position={[0, 0, 0]} castShadow>
          <meshStandardMaterial map={map} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      {/* Pedestal base */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.3, 0.24, 12]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#475569" />
      </mesh>
      {/* Tall flagpole */}
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 4.3, 10]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={isNobori ? "#6B4226" : "#CBD5E1"} />
      </mesh>
      {isNobori && (
        /* Horizontal bamboo top crossbar for vertical Sengoku nobori banner */
        <mesh position={[0.4, 4.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.82, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color="#6B4226" />
        </mesh>
      )}
      {/* Golden finial sphere */}
      <mesh position={[0, 4.46, 0]} castShadow>
        <sphereGeometry args={[0.1, 12, 10]} />
        <meshToonMaterial gradientMap={toonGradient(3)} color="#F4B942" />
      </mesh>
      {/* Waving flag cloth */}
      <mesh geometry={clothGeo} position={[0.04, isNobori ? 3.28 : 3.75, 0]} castShadow>
        <meshStandardMaterial map={map} roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
