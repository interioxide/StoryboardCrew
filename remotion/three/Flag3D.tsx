import React, { useMemo } from "react";
import * as THREE from "three";
import type { FlagSpec } from "../../src/script/scriptJson.js";
import {
  BUILTIN_FLAG_CANVAS,
  flagClothVertex,
  getBurgundyBranchKnots,
  getChinaSmallStarOffsets,
  getPhilippinesEmblemLayout,
  getPhilippinesSunRays,
  getUsCantonStars,
  type Poly2D,
} from "../lib/flags";
import { SurfaceMaterial } from "./materials";

const flagTexCache = new Map<string, THREE.CanvasTexture>();

function fillPoly(ctx: CanvasRenderingContext2D, pts: Poly2D) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]![0], pts[i]![1]);
  ctx.closePath();
  ctx.fill();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
  angle = 0,
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle !== 0) ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Castile three-towered golden castle silhouette inside `(x, y, cw, ch)`. */
function drawCastileCastle(ctx: CanvasRenderingContext2D, x: number, y: number, cw: number, ch: number) {
  ctx.save();
  ctx.fillStyle = "#F5C518";
  ctx.strokeStyle = "#5C3D00";
  ctx.lineWidth = Math.max(1.2, cw * 0.045);

  // Main keep body
  const baseY = y + ch * 0.88;
  const keepW = cw * 0.72;
  const keepX = x + (cw - keepW) / 2;
  ctx.fillRect(keepX, y + ch * 0.4, keepW, baseY - (y + ch * 0.4));
  ctx.strokeRect(keepX, y + ch * 0.4, keepW, baseY - (y + ch * 0.4));

  // Flanking & taller center turrets
  const turrets: Array<[number, number, number]> = [
    [keepX - cw * 0.03, y + ch * 0.24, cw * 0.2],
    [x + cw * 0.5 - cw * 0.13, y + ch * 0.1, cw * 0.26],
    [keepX + keepW - cw * 0.17, y + ch * 0.24, cw * 0.2],
  ];
  for (const [tx, ty, tw] of turrets) {
    const th = y + ch * 0.44 - ty;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeRect(tx, ty, tw, th);
    // Battlement merlons
    const mw = tw * 0.26;
    ctx.fillRect(tx, ty - ch * 0.07, mw, ch * 0.07);
    ctx.fillRect(tx + tw * 0.37, ty - ch * 0.07, mw, ch * 0.07);
    ctx.fillRect(tx + tw - mw, ty - ch * 0.07, mw, ch * 0.07);
  }

  // Blue arched doorway & turret windows
  ctx.fillStyle = "#1E3A8A";
  ctx.beginPath();
  ctx.arc(x + cw * 0.5, baseY - ch * 0.16, cw * 0.1, Math.PI, 0);
  ctx.lineTo(x + cw * 0.6, baseY);
  ctx.lineTo(x + cw * 0.4, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(keepX + cw * 0.12, y + ch * 0.48, cw * 0.08, ch * 0.14);
  ctx.fillRect(keepX + keepW - cw * 0.2, y + ch * 0.48, cw * 0.08, ch * 0.14);
  ctx.restore();
}

/** León crowned purplish-crimson lion rampant silhouette inside `(x, y, lw, lh)`. */
function drawLeonLion(ctx: CanvasRenderingContext2D, x: number, y: number, lw: number, lh: number) {
  ctx.save();
  ctx.fillStyle = "#9E1B5E";
  ctx.strokeStyle = "#4A092B";
  ctx.lineWidth = Math.max(1, lw * 0.04);

  // Rearing lion silhouette facing hoist (left)
  ctx.beginPath();
  ctx.moveTo(x + lw * 0.48, y + lh * 0.24); // head top
  ctx.lineTo(x + lw * 0.3, y + lh * 0.32); // snout
  ctx.lineTo(x + lw * 0.34, y + lh * 0.4); // jaw
  ctx.lineTo(x + lw * 0.2, y + lh * 0.46); // extended forepaw
  ctx.lineTo(x + lw * 0.38, y + lh * 0.48); // chest
  ctx.lineTo(x + lw * 0.22, y + lh * 0.62); // lower forepaw
  ctx.lineTo(x + lw * 0.4, y + lh * 0.62); // torso front
  ctx.lineTo(x + lw * 0.34, y + lh * 0.88); // front hind leg
  ctx.lineTo(x + lw * 0.45, y + lh * 0.88);
  ctx.lineTo(x + lw * 0.56, y + lh * 0.68); // belly
  ctx.lineTo(x + lw * 0.64, y + lh * 0.88); // rear hind leg
  ctx.lineTo(x + lw * 0.76, y + lh * 0.88);
  ctx.lineTo(x + lw * 0.72, y + lh * 0.56); // haunch
  ctx.lineTo(x + lw * 0.82, y + lh * 0.28); // raised S-tail
  ctx.lineTo(x + lw * 0.72, y + lh * 0.24);
  ctx.lineTo(x + lw * 0.66, y + lh * 0.48); // back
  ctx.lineTo(x + lw * 0.58, y + lh * 0.3); // mane
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Small gold crown atop lion
  ctx.fillStyle = "#F5C518";
  ctx.fillRect(x + lw * 0.36, y + lh * 0.16, lw * 0.2, lh * 0.08);
  ctx.restore();
}

/** Draws a beaded royal Spanish crown centered horizontally at `(cx, baseY)`. */
function drawRoyalCrown(ctx: CanvasRenderingContext2D, cx: number, baseY: number, cw: number, ch: number) {
  ctx.save();
  // Crimson velvet inner cap
  ctx.fillStyle = "#B91C1C";
  ctx.beginPath();
  ctx.ellipse(cx, baseY - ch * 0.42, cw * 0.44, ch * 0.38, 0, Math.PI, 0);
  ctx.fill();

  // Gold arches with pearl dots
  ctx.strokeStyle = "#F5C518";
  ctx.lineWidth = Math.max(2, cw * 0.07);
  for (const xScale of [-0.32, 0, 0.32]) {
    ctx.beginPath();
    ctx.moveTo(cx + cw * xScale * 1.15, baseY - ch * 0.2);
    ctx.quadraticCurveTo(cx + cw * xScale * 0.55, baseY - ch * 0.9, cx, baseY - ch * 0.84);
    ctx.stroke();
  }

  // Jeweled circlet base band
  ctx.fillStyle = "#F5C518";
  ctx.strokeStyle = "#6B4400";
  ctx.lineWidth = Math.max(1.5, cw * 0.035);
  ctx.fillRect(cx - cw * 0.46, baseY - ch * 0.24, cw * 0.92, ch * 0.22);
  ctx.strokeRect(cx - cw * 0.46, baseY - ch * 0.24, cw * 0.92, ch * 0.22);

  // Crown fleurons / alternating jewels along circlet
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#B91C1C" : "#1D4ED8";
    ctx.beginPath();
    ctx.arc(cx + i * cw * 0.16, baseY - ch * 0.13, cw * 0.042, 0, Math.PI * 2);
    ctx.fill();
  }

  // Monde & cross atop crown
  ctx.fillStyle = "#F5C518";
  ctx.beginPath();
  ctx.arc(cx, baseY - ch * 0.9, cw * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#F5C518";
  ctx.lineWidth = Math.max(2, cw * 0.055);
  ctx.beginPath();
  ctx.moveTo(cx, baseY - ch * 1.12);
  ctx.lineTo(cx, baseY - ch * 0.92);
  ctx.moveTo(cx - cw * 0.08, baseY - ch * 1.04);
  ctx.lineTo(cx + cw * 0.08, baseY - ch * 1.04);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the detailed modern Heraldic Coat of Arms of Spain (*Escudo de España*):
 * Royal Crown, quartered shield (Castile, León, Aragon, Navarre, Granada, Bourbon-Anjou
 * inescutcheon), and twin Pillars of Hercules wrapped by the crimson *Plus Ultra* ribbon.
 */
function drawSpanishCoatOfArms(ctx: CanvasRenderingContext2D, cx: number, cy: number, emblemH: number) {
  ctx.save();
  const sw = emblemH * 0.52;
  const sh = emblemH * 0.64;
  const sx = cx - sw * 0.5;
  const sy = cy - emblemH * 0.16;

  // Pillars of Hercules flanking shield
  const pillarW = emblemH * 0.11;
  const pillarH = emblemH * 0.66;
  const leftPX = sx - pillarW * 1.55;
  const rightPX = sx + sw + pillarW * 0.55;
  const pillarTopY = sy - emblemH * 0.02;

  for (const [px, isImperial] of [
    [leftPX, true],
    [rightPX, false],
  ] as const) {
    // Silver fluted column shaft + dark ink contour
    ctx.fillStyle = "#E5E7EB";
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = Math.max(1.5, emblemH * 0.012);
    ctx.fillRect(px, pillarTopY, pillarW, pillarH);
    ctx.strokeRect(px, pillarTopY, pillarW, pillarH);
    // Capital & base plinth
    ctx.fillStyle = "#F5C518";
    ctx.fillRect(px - pillarW * 0.18, pillarTopY, pillarW * 1.36, pillarH * 0.09);
    ctx.fillRect(px - pillarW * 0.18, pillarTopY + pillarH * 0.91, pillarW * 1.36, pillarH * 0.09);
    // Top crown (Imperial left / Royal right)
    drawRoyalCrown(ctx, px + pillarW * 0.5, pillarTopY, pillarW * 1.35, emblemH * 0.13);
    if (isImperial) {
      ctx.fillStyle = "#F5C518";
      ctx.beginPath();
      ctx.arc(px + pillarW * 0.5, pillarTopY - emblemH * 0.055, pillarW * 0.36, Math.PI, 0);
      ctx.fill();
    }
    // Blue/silver sea waves at column base
    ctx.fillStyle = "#1D4ED8";
    ctx.fillRect(px - pillarW * 0.2, pillarTopY + pillarH * 0.95, pillarW * 1.4, pillarH * 0.06);
  }

  // Crimson *Plus Ultra* ribbon winding over both pillars
  ctx.fillStyle = "#C8102E";
  ctx.strokeStyle = "#690818";
  ctx.lineWidth = Math.max(1.2, emblemH * 0.008);
  for (const px of [leftPX, rightPX]) {
    ctx.beginPath();
    ctx.moveTo(px - pillarW * 0.32, pillarTopY + pillarH * 0.42);
    ctx.lineTo(px + pillarW * 1.32, pillarTopY + pillarH * 0.56);
    ctx.lineTo(px + pillarW * 1.32, pillarTopY + pillarH * 0.72);
    ctx.lineTo(px - pillarW * 0.32, pillarTopY + pillarH * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Iberian rounded-bottom shield path
  const shieldPath = () => {
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw, sy);
    ctx.lineTo(sx + sw, sy + sh * 0.62);
    ctx.quadraticCurveTo(sx + sw, sy + sh, cx, sy + sh);
    ctx.quadraticCurveTo(sx, sy + sh, sx, sy + sh * 0.62);
    ctx.closePath();
  };

  ctx.save();
  shieldPath();
  ctx.clip();

  const halfW = sw * 0.5;
  const midY = sy + sh * 0.44;
  // Q1: Castile (red field, gold castle)
  ctx.fillStyle = "#C8102E";
  ctx.fillRect(sx, sy, halfW, midY - sy);
  drawCastileCastle(ctx, sx + halfW * 0.14, sy + (midY - sy) * 0.12, halfW * 0.72, (midY - sy) * 0.76);

  // Q2: León (silver field, crimson-purple lion)
  ctx.fillStyle = "#F7F5EE";
  ctx.fillRect(sx + halfW, sy, halfW, midY - sy);
  drawLeonLion(ctx, sx + halfW * 1.12, sy + (midY - sy) * 0.08, halfW * 0.76, (midY - sy) * 0.84);

  // Q3: Aragon (gold field, 4 crimson vertical pales)
  const lowH = sy + sh * 0.82 - midY;
  ctx.fillStyle = "#F5C518";
  ctx.fillRect(sx, midY, halfW, lowH);
  ctx.fillStyle = "#C8102E";
  const stripeW = halfW / 9;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(sx + (1 + i * 2) * stripeW, midY, stripeW, lowH);
  }

  // Q4: Navarre (red field, gold cross-linked chains)
  ctx.fillStyle = "#C8102E";
  ctx.fillRect(sx + halfW, midY, halfW, lowH);
  ctx.strokeStyle = "#F5C518";
  ctx.lineWidth = Math.max(1.8, sw * 0.025);
  const nx = sx + halfW * 1.5;
  const ny = midY + lowH * 0.48;
  ctx.strokeRect(sx + halfW * 1.16, midY + lowH * 0.16, halfW * 0.68, lowH * 0.64);
  ctx.beginPath();
  ctx.moveTo(sx + halfW * 1.16, midY + lowH * 0.16);
  ctx.lineTo(sx + halfW * 1.84, midY + lowH * 0.8);
  ctx.moveTo(sx + halfW * 1.84, midY + lowH * 0.16);
  ctx.lineTo(sx + halfW * 1.16, midY + lowH * 0.8);
  ctx.moveTo(nx, midY + lowH * 0.14);
  ctx.lineTo(nx, midY + lowH * 0.82);
  ctx.moveTo(sx + halfW * 1.14, ny);
  ctx.lineTo(sx + halfW * 1.86, ny);
  ctx.stroke();

  // Bottom point enté en point: Granada (silver with red pomegranate)
  ctx.fillStyle = "#F7F5EE";
  ctx.fillRect(sx, sy + sh * 0.82, sw, sh * 0.2);
  ctx.fillStyle = "#C8102E";
  ctx.beginPath();
  ctx.arc(cx, sy + sh * 0.9, sw * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Quarter divider hairlines
  ctx.strokeStyle = "#262626";
  ctx.lineWidth = Math.max(1, emblemH * 0.008);
  ctx.beginPath();
  ctx.moveTo(cx, sy);
  ctx.lineTo(cx, sy + sh * 0.82);
  ctx.moveTo(sx, midY);
  ctx.lineTo(sx + sw, midY);
  ctx.stroke();

  // Center Bourbon-Anjou oval inescutcheon
  ctx.fillStyle = "#0038A8";
  ctx.strokeStyle = "#C8102E";
  ctx.lineWidth = Math.max(2, sw * 0.032);
  ctx.beginPath();
  ctx.ellipse(cx, midY, sw * 0.16, sh * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#F5C518";
  for (const [fx, fy] of [
    [cx - sw * 0.055, midY - sh * 0.04],
    [cx + sw * 0.055, midY - sh * 0.04],
    [cx, midY + sh * 0.06],
  ] as const) {
    ctx.beginPath();
    ctx.arc(fx, fy, sw * 0.028, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Crisp shield outline
  ctx.strokeStyle = "#1F2937";
  ctx.lineWidth = Math.max(2, emblemH * 0.015);
  shieldPath();
  ctx.stroke();

  // Royal Spanish Crown above shield
  drawRoyalCrown(ctx, cx, sy - emblemH * 0.01, sw * 0.92, emblemH * 0.34);
  ctx.restore();
}

/**
 * Draws the 1785–1898 Spanish colonial & naval war ensign emblem: royal crown over an
 * oval shield impaling Castile (castle) and León (lion).
 */
function drawSpanishColonialArms(ctx: CanvasRenderingContext2D, cx: number, cy: number, emblemH: number) {
  ctx.save();
  const rx = emblemH * 0.25;
  const ry = emblemH * 0.33;
  const ey = cy + emblemH * 0.12;

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Left: Castile
  ctx.fillStyle = "#C8102E";
  ctx.fillRect(cx - rx, ey - ry, rx, ry * 2);
  drawCastileCastle(ctx, cx - rx * 0.9, ey - ry * 0.65, rx * 0.84, ry * 1.3);

  // Right: León
  ctx.fillStyle = "#F7F5EE";
  ctx.fillRect(cx, ey - ry, rx, ry * 2);
  drawLeonLion(ctx, cx + rx * 0.06, ey - ry * 0.7, rx * 0.84, ry * 1.4);

  ctx.strokeStyle = "#262626";
  ctx.lineWidth = Math.max(1.2, emblemH * 0.01);
  ctx.beginPath();
  ctx.moveTo(cx, ey - ry);
  ctx.lineTo(cx, ey + ry);
  ctx.stroke();
  ctx.restore();

  // Gold & dark rim around oval escutcheon
  ctx.strokeStyle = "#B45309";
  ctx.lineWidth = Math.max(3, emblemH * 0.025);
  ctx.beginPath();
  ctx.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#1F2937";
  ctx.lineWidth = Math.max(1.5, emblemH * 0.01);
  ctx.stroke();

  // Royal crown directly above oval shield
  drawRoyalCrown(ctx, cx, ey - ry - emblemH * 0.01, rx * 1.85, emblemH * 0.34);
  ctx.restore();
}

/** Draws an authentic 1506–1785 Spanish Cross of Burgundy (*Cruz de Borgoña*). */
function drawCrossOfBurgundy(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fieldColor: string,
  armColor: string,
) {
  ctx.save();
  ctx.fillStyle = fieldColor;
  ctx.fillRect(0, 0, w, h);

  const padX = w * 0.05;
  const padY = h * 0.065;
  const armW = Math.min(w, h) * 0.135;

  // Main crossed timber beams
  ctx.strokeStyle = armColor;
  ctx.lineCap = "butt";
  ctx.lineWidth = armW;
  ctx.beginPath();
  ctx.moveTo(padX, padY);
  ctx.lineTo(w - padX, h - padY);
  ctx.moveTo(w - padX, padY);
  ctx.lineTo(padX, h - padY);
  ctx.stroke();

  // Subtle wood-grain core highlight along diagonals
  ctx.strokeStyle = "rgba(80, 10, 14, 0.22)";
  ctx.lineWidth = armW * 0.2;
  ctx.beginPath();
  ctx.moveTo(padX, padY);
  ctx.lineTo(w - padX, h - padY);
  ctx.moveTo(w - padX, padY);
  ctx.lineTo(padX, h - padY);
  ctx.stroke();

  // Angled lopped branch stubs (`raguly`) projecting cleanly along both beams
  ctx.fillStyle = armColor;
  ctx.strokeStyle = "rgba(80, 10, 14, 0.28)";
  ctx.lineWidth = Math.max(1.5, armW * 0.04);
  for (const poly of getBurgundyBranchKnots(w, h)) {
    fillPoly(ctx, poly);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws subtle woven cloth grain, stitched border hems, and hoist canvas heading + brass grommets. */
function applyRealisticClothFinish(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isWall: boolean,
  isNobori: boolean,
) {
  ctx.save();
  // Subtle woven linen grain (deterministic diagonal micro-weave)
  ctx.strokeStyle = "rgba(18, 20, 26, 0.032)";
  ctx.lineWidth = 1;
  const step = 12;
  ctx.beginPath();
  for (let x = 0; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // Gentle edge fabric vignette + stitched hem seam
  const hemInset = Math.max(6, Math.round(Math.min(w, h) * 0.018));
  ctx.strokeStyle = "rgba(15, 18, 24, 0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);

  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = "rgba(15, 18, 24, 0.18)";
  ctx.lineWidth = 1.6;
  ctx.strokeRect(hemInset, hemInset, w - hemInset * 2, h - hemInset * 2);
  ctx.setLineDash([]);

  // Natural hoist canvas heading strip + double seam + metallic grommets on pole flags
  if (!isWall && !isNobori) {
    const bandW = Math.round(w * 0.028);
    ctx.fillStyle = "#EAE5D8";
    ctx.fillRect(0, 0, bandW, h);
    ctx.strokeStyle = "rgba(30, 32, 38, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bandW, 0);
    ctx.lineTo(bandW, h);
    ctx.stroke();

    for (const gy of [h * 0.12, h * 0.88]) {
      const gx = bandW * 0.52;
      const rOuter = bandW * 0.34;
      ctx.fillStyle = "#D4A438";
      ctx.beginPath();
      ctx.arc(gx, gy, rOuter, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#26282E";
      ctx.beginPath();
      ctx.arc(gx, gy, rOuter * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawUsFlag(ctx: CanvasRenderingContext2D, w: number, h: number, starCount: 45 | 48 | 50) {
  const sh = h / 13;
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#B22234" : "#F8FAFC";
    ctx.fillRect(0, i * sh, w, Math.ceil(sh) + 0.5);
  }
  const cantonW = w * 0.4;
  const cantonH = sh * 7;
  ctx.fillStyle = "#3C3B6E";
  ctx.fillRect(0, 0, cantonW, cantonH);
  ctx.fillStyle = "#F8FAFC";
  for (const s of getUsCantonStars(starCount)) {
    const outerR = s.radius * cantonH;
    drawStar(ctx, s.x * cantonW, s.y * cantonH, outerR, outerR * 0.382);
  }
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
  } else if (key === "katipunan-kkk" || key === "katipunan-supremo") {
    // 1896–1897 Andrés Bonifacio / Katipunan Supremo banner: crimson red with white radiant sun + "K K K"
    ctx.fillStyle = "#B51F24";
    ctx.fillRect(0, 0, w, h);
    const scx = w * 0.5;
    const scy = h * 0.36;
    const discR = h * 0.115;
    ctx.fillStyle = "#F7F4EC";
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const tipR = i % 2 === 0 ? h * 0.275 : h * 0.205;
      const spread = i % 2 === 0 ? 0.14 : 0.1;
      ctx.beginPath();
      ctx.moveTo(scx + Math.cos(a - spread) * discR * 0.9, scy + Math.sin(a - spread) * discR * 0.9);
      ctx.lineTo(scx + Math.cos(a) * tipR, scy + Math.sin(a) * tipR);
      ctx.lineTo(scx + Math.cos(a + spread) * discR * 0.9, scy + Math.sin(a + spread) * discR * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(scx, scy, discR, 0, Math.PI * 2);
    ctx.fill();
    // Three bold white "K K K" letters drawn as clean vector strokes (font-independent)
    const kH = h * 0.22;
    const kW = kH * 0.68;
    const kY = h * 0.77;
    const strokeW = Math.max(5, h * 0.038);
    ctx.strokeStyle = "#F7F4EC";
    ctx.lineWidth = strokeW;
    ctx.lineCap = "square";
    ctx.lineJoin = "miter";
    for (const kx of [w * 0.28, w * 0.5, w * 0.72]) {
      const left = kx - kW * 0.45;
      const right = kx + kW * 0.48;
      const top = kY - kH * 0.5;
      const bot = kY + kH * 0.5;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(left, bot);
      ctx.moveTo(right, top);
      ctx.lineTo(left + strokeW * 0.25, kY);
      ctx.lineTo(right, bot);
      ctx.stroke();
    }
  } else if (key === "katipunan-magdiwang" || key === "katipunan-magdalo") {
    // 1896–1897 Cavite Katipunan faction flags: crimson field + white radiant sun (16-ray Magdiwang / 8-ray Magdalo) + crimson Baybayin "Ka" (ᜃ)
    const isMagdalo = key === "katipunan-magdalo";
    const field = isMagdalo ? "#C41E24" : "#9E1B20";
    ctx.fillStyle = field;
    ctx.fillRect(0, 0, w, h);
    const scx = w * 0.5;
    const scy = h * 0.5;
    const discR = h * (isMagdalo ? 0.19 : 0.175);
    const rays = isMagdalo ? 8 : 16;
    ctx.fillStyle = "#F7F4EC";
    for (let i = 0; i < rays; i++) {
      const a = (i * Math.PI * 2) / rays - Math.PI / 2;
      const tipR = isMagdalo ? h * 0.41 : (i % 2 === 0 ? h * 0.41 : h * 0.31);
      const spread = isMagdalo ? 0.22 : (i % 2 === 0 ? 0.13 : 0.09);
      ctx.beginPath();
      ctx.moveTo(scx + Math.cos(a - spread) * discR * 0.92, scy + Math.sin(a - spread) * discR * 0.92);
      ctx.lineTo(scx + Math.cos(a) * tipR, scy + Math.sin(a) * tipR);
      ctx.lineTo(scx + Math.cos(a + spread) * discR * 0.92, scy + Math.sin(a + spread) * discR * 0.92);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(scx, scy, discR, 0, Math.PI * 2);
    ctx.fill();
    // Classic Katipunan ancient Baybayin "Ka" (ᜃ) centered inside the white sun disc
    const kr = discR * 0.62;
    ctx.strokeStyle = field;
    ctx.lineWidth = Math.max(4, discR * 0.18);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Top wavy horizontal bar
    ctx.beginPath();
    ctx.moveTo(scx - kr, scy - kr * 0.52);
    ctx.quadraticCurveTo(scx - kr * 0.35, scy - kr * 0.88, scx, scy - kr * 0.52);
    ctx.quadraticCurveTo(scx + kr * 0.35, scy - kr * 0.16, scx + kr, scy - kr * 0.52);
    ctx.stroke();
    // Bottom wavy horizontal bar
    ctx.beginPath();
    ctx.moveTo(scx - kr, scy + kr * 0.52);
    ctx.quadraticCurveTo(scx - kr * 0.35, scy + kr * 0.88, scx, scy + kr * 0.52);
    ctx.quadraticCurveTo(scx + kr * 0.35, scy + kr * 0.16, scx + kr, scy + kr * 0.52);
    ctx.stroke();
    // Vertical connecting stem
    ctx.beginPath();
    ctx.moveTo(scx, scy - kr * 0.52);
    ctx.lineTo(scx, scy + kr * 0.52);
    ctx.stroke();
  } else if (key === "philippines" || key === "ph") {
    ctx.fillStyle = "#0038A8";
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = "#CE1126";
    ctx.fillRect(0, h / 2, w, h / 2);
    const layout = getPhilippinesEmblemLayout(w, h);
    // Equilateral white hoist triangle
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(layout.tipX, h / 2);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    // Golden 8-ray sun (central longer ray + 2 shorter flanking rays per direction)
    ctx.fillStyle = "#FCD116";
    ctx.beginPath();
    ctx.arc(layout.sunX, layout.sunY, layout.sunRadius, 0, Math.PI * 2);
    ctx.fill();
    for (const triplet of getPhilippinesSunRays()) {
      const translatePoly = (poly: Poly2D): Poly2D =>
        poly.map(([lx, ly]) => [layout.sunX + lx * h, layout.sunY + ly * h]);
      fillPoly(ctx, translatePoly(triplet.main));
      fillPoly(ctx, translatePoly(triplet.flanks[0]));
      fillPoly(ctx, translatePoly(triplet.flanks[1]));
    }
    // 3 radially oriented corner stars
    for (const star of layout.cornerStars) {
      drawStar(ctx, star.x, star.y, star.radius, star.radius * 0.382, 5, star.angle);
    }
  } else if (key === "taiwan" || key === "roc" || key === "tw") {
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
    ctx.fillStyle = "#1A356B";
    ctx.beginPath();
    ctx.arc(sx, sy, ch * 0.215, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F7F4EC";
    ctx.beginPath();
    ctx.arc(sx, sy, ch * 0.185, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === "uk" || key === "british-empire" || key === "britain") {
    ctx.fillStyle = "#012169";
    ctx.fillRect(0, 0, w, h);
    // White St. Andrew diagonal saltire
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = h * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, h);
    ctx.moveTo(w, 0); ctx.lineTo(0, h);
    ctx.stroke();

    // Counterchanged (pinwheeled) St. Patrick red saltire offset half-stripes
    ctx.save();
    const diagLen = Math.hypot(w, h);
    const offset = h * 0.033;
    const nx1 = h / diagLen;
    const ny1 = -w / diagLen;
    const nx2 = h / diagLen;
    const ny2 = w / diagLen;
    ctx.strokeStyle = "#C8102E";
    ctx.lineWidth = h * 0.066;
    // Top-left -> center (shifted one way), center -> bottom-right (shifted opposite)
    ctx.beginPath();
    ctx.moveTo(nx1 * offset, ny1 * offset);
    ctx.lineTo(w * 0.5 + nx1 * offset, h * 0.5 + ny1 * offset);
    ctx.moveTo(w * 0.5 - nx1 * offset, h * 0.5 - ny1 * offset);
    ctx.lineTo(w - nx1 * offset, h - ny1 * offset);
    // Bottom-left -> center, center -> top-right
    ctx.moveTo(nx2 * offset, h + ny2 * offset);
    ctx.lineTo(w * 0.5 + nx2 * offset, h * 0.5 + ny2 * offset);
    ctx.moveTo(w * 0.5 - nx2 * offset, h * 0.5 - ny2 * offset);
    ctx.lineTo(w - nx2 * offset, -ny2 * offset);
    ctx.stroke();
    ctx.restore();

    // White fimbriation & crimson St. George cross
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(w * 0.4, 0, w * 0.2, h);
    ctx.fillRect(0, h * 0.34, w, h * 0.32);
    ctx.fillStyle = "#C8102E";
    ctx.fillRect(w * 0.435, 0, w * 0.13, h);
    ctx.fillRect(0, h * 0.4, w, h * 0.2);
  } else if (key === "usa" || key === "us") {
    drawUsFlag(ctx, w, h, 50);
  } else if (key === "usa-45") {
    drawUsFlag(ctx, w, h, 45);
  } else if (key === "usa-48") {
    drawUsFlag(ctx, w, h, 48);
  } else if (key === "spain") {
    ctx.fillStyle = "#AA151B";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#F1BF00";
    ctx.fillRect(0, h * 0.25, w, h * 0.5);
    drawSpanishCoatOfArms(ctx, w * 0.32, h * 0.5, h * 0.44);
  } else if (key === "spain-colonial") {
    ctx.fillStyle = "#AA151B";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#F1BF00";
    ctx.fillRect(0, h * 0.25, w, h * 0.5);
    drawSpanishColonialArms(ctx, w * 0.32, h * 0.5, h * 0.42);
  } else if (key === "spain-burgundy" || key === "spanish-empire" || key === "cross-of-burgundy") {
    drawCrossOfBurgundy(ctx, w, h, "#F7F5EE", "#B91C1C");
  } else if (key === "japan") {
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#BC002D";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === "china") {
    ctx.fillStyle = "#DE2910";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#FFDE00";
    const stars = getChinaSmallStarOffsets(w / h);
    const largeR = h * stars.largeStar.radius;
    drawStar(ctx, w * stars.largeStar.x, h * stars.largeStar.y, largeR, largeR * 0.382);
    const smallR = h * 0.048;
    for (const s of stars.smallStars) {
      drawStar(ctx, w * s.x, h * s.y, smallR, smallR * 0.382, 5, s.angle);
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
    ctx.fillStyle = "#8F1D24";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#E6B84C";
    ctx.lineWidth = Math.round(h * 0.04);
    ctx.strokeRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    for (const [angle, col] of [[-0.65, "#E6B84C"], [0.65, "#E5E7EB"]] as const) {
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = Math.round(h * 0.045);
      ctx.beginPath(); ctx.moveTo(0, -h * 0.24); ctx.lineTo(0, h * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, h * 0.22, h * 0.085, 0, Math.PI * 2); ctx.stroke();
      ctx.fillRect(0, -h * 0.24, h * 0.11, h * 0.055);
      ctx.fillRect(0, -h * 0.16, h * 0.085, h * 0.045);
      ctx.restore();
    }
    ctx.restore();
  } else if (key === "east-francia" || key === "carolingian" || key === "holy-roman-empire" || key === "hre") {
    ctx.fillStyle = "#E6B84C";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = Math.round(h * 0.04);
    ctx.strokeRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);
    ctx.fillStyle = "#1D1D1F";
    const cx = w / 2, cy = h / 2;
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
    ctx.beginPath();
    ctx.arc(cx, cy - h * 0.18, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#C83E3B";
    ctx.fillRect(cx - w * 0.04, cy - h * 0.2, w * 0.08, h * 0.04);
  } else if (key === "spoleto") {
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
    ctx.lineWidth = Math.round(h * 0.04);
    ctx.strokeRect(w * 0.04, h * 0.05, w * 0.92, h * 0.9);
    // Twin golden laurel wreath arcs flanking SPQR
    ctx.strokeStyle = "#F4B942";
    ctx.lineWidth = Math.round(h * 0.025);
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.34, Math.PI * 0.72, Math.PI * 1.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, h * 0.34, -Math.PI * 0.28, Math.PI * 0.28);
    ctx.stroke();
    ctx.fillStyle = "#F4B942";
    ctx.font = `900 ${Math.round(h * 0.32)}px serif`;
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
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const R = h * 0.25;
    const diagAngle = Math.atan2(h, w);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(diagAngle);
    ctx.fillStyle = "#CD2E3A";
    ctx.beginPath();
    ctx.arc(0, 0, R, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0047A0";
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#CD2E3A";
    ctx.beginPath();
    ctx.arc(-R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0047A0";
    ctx.beginPath();
    ctx.arc(R / 2, 0, R / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const trigrams: Array<[number, [boolean, boolean, boolean]]> = [
      [Math.PI + diagAngle, [false, false, false]],
      [diagAngle, [true, true, true]],
      [-diagAngle, [true, false, true]],
      [Math.PI - diagAngle, [false, true, false]],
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
    const stripes = ["#006400", "#FFD200", "#D40000", "#1D1D1F", "#D40000", "#FFD200", "#006400"];
    const sh = h / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * sh, w, Math.ceil(sh) + 1);
    });
    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = Math.round(h * 0.025);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.42, h / 2);
    ctx.lineTo(0, h);
    ctx.stroke();
    const sx = w * 0.15;
    const sy = h * 0.5;
    ctx.fillStyle = "#D40000";
    drawStar(ctx, sx, sy, h * 0.165, h * 0.068);
    ctx.fillStyle = "#FFD200";
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = Math.max(2, h * 0.01);
    ctx.beginPath();
    ctx.moveTo(sx - h * 0.055, sy + h * 0.095);
    ctx.lineTo(sx + h * 0.055, sy + h * 0.095);
    ctx.lineTo(sx + h * 0.045, sy + h * 0.025);
    ctx.lineTo(sx + h * 0.032, sy - h * 0.055);
    ctx.lineTo(sx + h * 0.05, sy - h * 0.088);
    ctx.lineTo(sx + h * 0.01, sy - h * 0.105);
    ctx.lineTo(sx - h * 0.03, sy - h * 0.065);
    ctx.lineTo(sx - h * 0.05, sy + h * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === "venezuela" || key === "ve") {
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
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Azimuthal projection circles + 8 meridians
    ctx.strokeStyle = "rgba(248, 250, 252, 0.55)";
    ctx.lineWidth = Math.max(2, h * 0.008);
    for (const rr of [0.09, 0.18, 0.27]) {
      ctx.beginPath();
      ctx.arc(cx, cy, h * rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * h * 0.27, cy + Math.sin(a) * h * 0.27);
      ctx.stroke();
    }
    // Stylized white azimuthal landmasses
    ctx.fillStyle = "#F8FAFC";
    for (const [lx, ly, rx, ry, rot] of [
      [-0.08, -0.1, 0.07, 0.04, -0.4],
      [0.09, -0.07, 0.08, 0.05, 0.3],
      [-0.06, 0.08, 0.045, 0.075, 0.2],
      [0.08, 0.09, 0.055, 0.065, -0.2],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(cx + lx * h, cy + ly * h, rx * h, ry * h, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    // Twin curved olive wreath branches
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = Math.max(3, h * 0.015);
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      if (side === -1) ctx.arc(cx, cy, h * 0.35, Math.PI * 0.62, Math.PI * 1.25);
      else ctx.arc(cx, cy, h * 0.35, -Math.PI * 0.25, Math.PI * 0.38);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = side === -1
          ? Math.PI * (0.66 + i * 0.085)
          : Math.PI * (-0.2 + i * 0.085);
        const px = cx + Math.cos(a) * h * 0.35;
        const py = cy + Math.sin(a) * h * 0.35;
        ctx.beginPath();
        ctx.ellipse(px, py, h * 0.032, h * 0.014, a + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, w, h / 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(0, h / 2, w, h / 2);
  }
}

function drawCustomFlagCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, spec: FlagSpec) {
  const c0 = spec.colors[0] ?? "#F7F4EC";
  const c1 = spec.colors[1] ?? "#C83E2B";
  const c2 = spec.colors[2] ?? c0;
  const emb = spec.emblem ?? "none";

  if (emb === "ragged-saltire") {
    drawCrossOfBurgundy(ctx, w, h, c0, spec.emblemColor ?? c1);
    return;
  }

  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, w, h);

  if (spec.layout === "horizontal-stripes") {
    const n = spec.colors.length;
    const sh = h / n;
    spec.colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * sh, w, Math.ceil(sh) + 1);
    });
  } else if (spec.layout === "vertical-stripes") {
    const n = spec.colors.length;
    const sw = w / n;
    spec.colors.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, Math.ceil(sw) + 1, h);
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
    ctx.fillStyle = c1;
    ctx.fillRect(0, h * 0.1, w, h * 0.08);
    ctx.fillRect(0, h * 0.82, w, h * 0.08);
  }

  const embCol = spec.emblemColor ?? c2;
  ctx.fillStyle = embCol;
  ctx.strokeStyle = embCol;
  if (emb === "circle") {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (emb === "sun") {
    const r = Math.min(w, h) * 0.16;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = Math.max(4, h * 0.015);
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
      ctx.lineWidth = Math.max(6, h * 0.025);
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
      ctx.lineWidth = Math.max(4, h * 0.015);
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
}

function getFlagTexture(flagId: string, fallbackColor: string, flagSpec?: FlagSpec): THREE.CanvasTexture {
  const isWall = flagSpec?.mounted === "wall";
  const isNobori = flagSpec?.layout === "nobori-vertical";
  const useCustom = Boolean(flagSpec && (!flagId || flagId.toLowerCase().trim() === "custom"));
  const key = useCustom
    ? `v2:custom:${JSON.stringify(flagSpec)}`
    : `v2:${flagId.toLowerCase()}:${fallbackColor}:${isWall ? "w" : "p"}`;
  const hit = flagTexCache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = isNobori ? BUILTIN_FLAG_CANVAS.noboriWidth : BUILTIN_FLAG_CANVAS.width;
  c.height = isNobori ? BUILTIN_FLAG_CANVAS.noboriHeight : BUILTIN_FLAG_CANVAS.height;
  const ctx = c.getContext("2d");
  if (ctx) {
    if (useCustom && flagSpec) drawCustomFlagCanvas(ctx, c.width, c.height, flagSpec);
    else drawFlagCanvas(ctx, c.width, c.height, flagId, fallbackColor);
    applyRealisticClothFinish(ctx, c.width, c.height, isWall, isNobori);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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
    const g = new THREE.PlaneGeometry(w, h, 28, 14);
    if (!isWall) {
      // Shift so hoist edge sits at x = 0 (attached to the flagpole)
      g.translate(w / 2, 0, 0);
    }
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const u = isWall ? (vx + w / 2) / w : vx / w;
      const v = (vy + h / 2) / h;
      const { dx, dy, dz } = flagClothVertex(u, v, w, h, tSec, isNobori, isWall);
      pos.setXYZ(i, vx + dx, vy + dy, pos.getZ(i) + dz);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [tSec, isNobori, isWall]);

  if (isWall) {
    const rodW = isNobori ? 1.45 : 2.5;
    const clothH = isNobori ? 2.4 : 1.55;
    const clothW = isNobori ? 1.2 : 2.2;
    return (
      <group>
        {/* Horizontal brass/timber hanging rod */}
        <mesh position={[0, clothH / 2 + 0.06, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, rodW, 12]} />
          <SurfaceMaterial kind="metal" color="#B48A3E" />
        </mesh>
        {/* Brass hanging rings along rod */}
        {[-0.4, 0, 0.4].map((rx, idx) => (
          <mesh key={idx} position={[rx * clothW, clothH / 2 + 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.055, 0.012, 8, 16]} />
            <SurfaceMaterial kind="metal" color="#D4A438" />
          </mesh>
        ))}
        {/* Pleated interior tapestry */}
        <mesh geometry={clothGeo} position={[0, 0, 0]} castShadow>
          <SurfaceMaterial kind="fabric" color="#FFFFFF" map={map} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      {/* Pedestal base */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.3, 0.24, 12]} />
        <SurfaceMaterial kind="stone" color="#475569" />
      </mesh>
      {/* Tall flagpole */}
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 4.3, 12]} />
        <SurfaceMaterial kind={isNobori ? "wood" : "metal"} color={isNobori ? "#6B4226" : "#CBD5E1"} />
      </mesh>
      {isNobori && (
        /* Horizontal bamboo top crossbar for vertical Sengoku nobori banner */
        <mesh position={[0.4, 4.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.82, 8]} />
          <SurfaceMaterial kind="wood" color="#6B4226" />
        </mesh>
      )}
      {!isNobori && [4.18, 3.32].map((ry, idx) => (
        /* Brass grommet mounting rings clipping hoist edge to flagpole */
        <mesh key={idx} position={[0.02, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.055, 0.012, 8, 16]} />
          <SurfaceMaterial kind="metal" color="#D4A438" />
        </mesh>
      ))}
      {/* Golden finial sphere */}
      <mesh position={[0, 4.46, 0]} castShadow>
        <sphereGeometry args={[0.1, 14, 12]} />
        <SurfaceMaterial kind="metal" color="#F4B942" />
      </mesh>
      {/* Waving flag cloth */}
      <mesh geometry={clothGeo} position={[0.04, isNobori ? 3.28 : 3.75, 0]} castShadow>
        <SurfaceMaterial kind="fabric" color="#FFFFFF" map={map} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};
