import * as THREE from "three";

export type ScreenMotif =
  | "generic"
  | "terminal"
  | "email"
  | "alert"
  | "code"
  | "tv-news"
  | "tv-bw"
  | "chart"
  | "radar"
  | "cctv"
  | "medical"
  | "social";

export type ScreenSubject =
  | "auto"
  | "anchor"
  | "firing-squad"
  | "courtroom"
  | "raid"
  | "crowd"
  | "protest"
  | "city"
  | "ship"
  | "rocket"
  | "factory"
  | "hospital"
  | "map";

const screenCache = new Map<string, THREE.CanvasTexture>();

function isDarkHex(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return true;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

/** Infers a story-appropriate illustrated TV/CCTV/social subject from title & screen lines. */
export function inferScreenSubject(subject: ScreenSubject | undefined, title: string, lines: string[]): Exclude<ScreenSubject, "auto"> {
  if (subject && subject !== "auto") return subject;
  const blob = `${title} ${lines.join(" ")}`.toLowerCase();
  if (/firing|squad|execut|bitay|bonifacio|musketry|baril|poste/.test(blob)) return "firing-squad";
  if (/raid|arrest|police|drug|heroin|cartel|lab|swat|seize/.test(blob)) return "raid";
  if (/court|trial|judge|tribunal|verdict|guilty|sentence|law|hatol/.test(blob)) return "courtroom";
  if (/protest|rally|march|riot|strike|people power/.test(blob)) return "protest";
  if (/crowd|thousand|libo|stadium|concert|audience|public/.test(blob)) return "crowd";
  if (/ship|sea|ocean|boat|vessel|navy|port|harbor|maritime/.test(blob)) return "ship";
  if (/rocket|space|launch|moon|mars|orbit|nasa|satellite/.test(blob)) return "rocket";
  if (/factory|plant|industry|mill|power|refinery|smokestack/.test(blob)) return "factory";
  if (/hospital|doctor|patient|medic|clinic|surgery|icu|virus/.test(blob)) return "hospital";
  if (/map|border|region|island|country|route|invasion|territory/.test(blob)) return "map";
  if (/city|manila|street|skyline|metro|building|tower|urban/.test(blob)) return "city";
  return "anchor";
}

interface Palette {
  skyTop: string;
  skyBot: string;
  ground: string;
  mid: string;
  dark: string;
  light: string;
  accent: string;
  highlight: string;
}

function subjectPalette(bw: boolean, accent: string): Palette {
  if (bw) {
    return {
      skyTop: "#4B5259",
      skyBot: "#C6CDD2",
      ground: "#697077",
      mid: "#8A9299",
      dark: "#1B1F24",
      light: "#E6ECEF",
      accent: "#B8C2C9",
      highlight: "#F4F7F9",
    };
  }
  return {
    skyTop: "#1E3A5F",
    skyBot: "#7BA4C7",
    ground: "#4A5948",
    mid: "#64748B",
    dark: "#141923",
    light: "#F1F5F9",
    accent: accent || "#DC2626",
    highlight: "#FFE14D",
  };
}

/** Draws a crisp, story-specific 2D vector broadcast illustration inside the viewport rect. */
function drawBroadcastIllustration(
  ctx: CanvasRenderingContext2D,
  subject: Exclude<ScreenSubject, "auto">,
  x: number,
  y: number,
  w: number,
  h: number,
  bw: boolean,
  accent: string,
): void {
  const pal = subjectPalette(bw, accent);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Backdrop gradient
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.68, pal.skyBot);
  grad.addColorStop(1, pal.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const groundY = y + h * 0.72;

  if (subject === "firing-squad") {
    // Dawn/range backdrop with earthen berm + palm silhouettes
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w * 0.08, groundY - h * 0.19);
    ctx.lineTo(x + w * 0.92, groundY - h * 0.19);
    ctx.lineTo(x + w, groundY);
    ctx.closePath();
    ctx.fill();

    // Ground plane
    ctx.fillStyle = pal.ground;
    ctx.fillRect(x, groundY, w, h - (groundY - y));

    // Distant tropical palm silhouettes above berm
    const drawPalm = (px: number, py: number, s: number) => {
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = Math.max(2, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px - s * 0.12, py - s * 0.45, px + s * 0.05, py - s * 0.9);
      ctx.stroke();
      for (const ang of [-2.4, -1.9, -1.2, -0.5, 0.2]) {
        ctx.beginPath();
        ctx.moveTo(px + s * 0.05, py - s * 0.9);
        ctx.quadraticCurveTo(
          px + s * 0.05 + Math.cos(ang) * s * 0.28,
          py - s * 0.9 + Math.sin(ang) * s * 0.22 - s * 0.08,
          px + s * 0.05 + Math.cos(ang) * s * 0.48,
          py - s * 0.9 + Math.sin(ang) * s * 0.26 + s * 0.08,
        );
        ctx.stroke();
      }
    };
    drawPalm(x + w * 0.14, groundY - h * 0.16, h * 0.36);
    drawPalm(x + w * 0.86, groundY - h * 0.16, h * 0.32);

    // Upright wooden execution pole on left-center + bound prisoner silhouette
    const poleX = x + w * 0.24;
    ctx.fillStyle = pal.dark;
    ctx.fillRect(poleX - w * 0.015, groundY - h * 0.48, w * 0.03, h * 0.52);
    // Prisoner head + white blindfold + torso + dark chest band
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(poleX + w * 0.008, groundY - h * 0.34, h * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.light;
    ctx.fillRect(poleX - w * 0.025, groundY - h * 0.365, w * 0.068, h * 0.028);
    ctx.fillStyle = pal.light;
    ctx.fillRect(poleX - w * 0.028, groundY - h * 0.28, w * 0.072, h * 0.15);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(poleX - w * 0.028, groundY - h * 0.23, w * 0.072, h * 0.036);
    ctx.fillRect(poleX - w * 0.024, groundY - h * 0.13, w * 0.064, h * 0.17);

    // Firing squad riflemen silhouette line on right aiming left
    const squadCount = 4;
    for (let i = 0; i < squadCount; i++) {
      const sx = x + w * (0.62 + i * 0.085);
      const sy = groundY + (i - 1.5) * h * 0.025;
      ctx.fillStyle = pal.dark;
      // Helmet + head
      ctx.beginPath();
      ctx.arc(sx, sy - h * 0.31, h * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy - h * 0.33, h * 0.058, Math.PI, 0);
      ctx.fill();
      // Torso + legs
      ctx.fillRect(sx - w * 0.024, sy - h * 0.26, w * 0.048, h * 0.15);
      ctx.fillRect(sx - w * 0.026, sy - h * 0.11, w * 0.02, h * 0.15);
      ctx.fillRect(sx + w * 0.004, sy - h * 0.11, w * 0.02, h * 0.15);
      // Aimed rifle barrel pointing left
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = Math.max(3, h * 0.014);
      ctx.beginPath();
      ctx.moveTo(sx + w * 0.01, sy - h * 0.22);
      ctx.lineTo(sx - w * 0.12, sy - h * 0.235);
      ctx.stroke();
      // Crisp muzzle flash burst
      if (i < 2) {
        ctx.fillStyle = pal.highlight;
        ctx.beginPath();
        ctx.arc(sx - w * 0.13, sy - h * 0.235, h * 0.032, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (subject === "anchor") {
    // Classic TV news studio: studio backdrop + globe/panel + desk + anchor silhouette
    ctx.fillStyle = bw ? "#394047" : "#172A45";
    ctx.fillRect(x, y, w, h);
    // Over-the-shoulder news graphic box
    ctx.fillStyle = bw ? "#6E767E" : "#1E40AF";
    ctx.fillRect(x + w * 0.56, y + h * 0.12, w * 0.36, h * 0.38);
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + w * 0.56, y + h * 0.12, w * 0.36, h * 0.38);
    // Globe lines inside graphic box
    ctx.strokeStyle = bw ? "#CBD2D6" : "#93C5FD";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + w * 0.74, y + h * 0.31, h * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.74, y + h * 0.31, h * 0.06, h * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Anchor head & shoulders
    const ax = x + w * 0.34;
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.arc(ax, y + h * 0.34, h * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(ax, y + h * 0.30, h * 0.115, Math.PI, 0);
    ctx.fill();
    // Suit jacket
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(ax - w * 0.18, y + h * 0.78);
    ctx.quadraticCurveTo(ax - w * 0.16, y + h * 0.46, ax, y + h * 0.46);
    ctx.quadraticCurveTo(ax + w * 0.16, y + h * 0.46, ax + w * 0.18, y + h * 0.78);
    ctx.closePath();
    ctx.fill();
    // White collar & tie
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.moveTo(ax - w * 0.04, y + h * 0.46);
    ctx.lineTo(ax + w * 0.04, y + h * 0.46);
    ctx.lineTo(ax, y + h * 0.62);
    ctx.closePath();
    ctx.fill();
    // News desk foreground
    ctx.fillStyle = bw ? "#586067" : "#334155";
    ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(x, y + h * 0.72, w, h * 0.04);
  } else if (subject === "courtroom") {
    // Wood/slate courtroom wall, raised judge's bench, scales emblem, gavel
    ctx.fillStyle = bw ? "#464C52" : "#4A3426";
    ctx.fillRect(x, y, w, h);
    // Wall seal
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.26, h * 0.13, 0, Math.PI * 2);
    ctx.stroke();
    // Judge silhouette behind bench
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.46, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + w * 0.4, y + h * 0.54, w * 0.2, h * 0.16);
    // Bench
    ctx.fillStyle = bw ? "#2B3036" : "#6E4A32";
    ctx.fillRect(x + w * 0.12, y + h * 0.64, w * 0.76, h * 0.36);
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + w * 0.16, y + h * 0.70, w * 0.68, h * 0.22);
  } else if (subject === "raid") {
    // Dim interior with flashlight cones & agent silhouettes
    ctx.fillStyle = bw ? "#23282E" : "#161E2C";
    ctx.fillRect(x, y, w, h);
    // Flashlight beam cone
    ctx.fillStyle = bw ? "rgba(230,236,240,0.28)" : "rgba(186,230,253,0.28)";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.24, y + h * 0.45);
    ctx.lineTo(x + w * 0.92, y + h * 0.16);
    ctx.lineTo(x + w * 0.92, y + h * 0.76);
    ctx.closePath();
    ctx.fill();
    // Crates & table silhouette on right
    ctx.fillStyle = pal.mid;
    ctx.fillRect(x + w * 0.58, y + h * 0.54, w * 0.32, h * 0.22);
    ctx.fillStyle = pal.light;
    ctx.fillRect(x + w * 0.64, y + h * 0.48, w * 0.12, h * 0.06);
    // Advancing officer silhouette on left
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.arc(x + w * 0.2, y + h * 0.34, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + w * 0.14, y + h * 0.43, w * 0.12, h * 0.36);
  } else if (subject === "crowd" || subject === "protest") {
    ctx.fillStyle = pal.ground;
    ctx.fillRect(x, groundY, w, h - (groundY - y));
    // Layered crowd silhouettes
    const count = 9;
    for (let i = 0; i < count; i++) {
      const cx = x + w * (0.08 + (i / (count - 1)) * 0.84);
      const cy = groundY + (i % 2 === 0 ? -h * 0.02 : h * 0.06);
      ctx.fillStyle = i % 2 === 0 ? pal.dark : pal.mid;
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.18, h * 0.062, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - w * 0.04, cy - h * 0.12, w * 0.08, h * 0.26);
      if (subject === "protest" && i % 2 === 1) {
        ctx.fillStyle = pal.light;
        ctx.fillRect(cx - w * 0.055, cy - h * 0.42, w * 0.11, h * 0.11);
        ctx.fillStyle = pal.dark;
        ctx.fillRect(cx - 2, cy - h * 0.31, 4, h * 0.16);
      }
    }
  } else if (subject === "city" || subject === "factory") {
    ctx.fillStyle = pal.ground;
    ctx.fillRect(x, groundY, w, h - (groundY - y));
    const bars = subject === "factory"
      ? [0.22, 0.44, 0.26, 0.52, 0.24, 0.48, 0.22]
      : [0.34, 0.52, 0.38, 0.64, 0.45, 0.56, 0.32];
    const bwBar = w / bars.length;
    bars.forEach((bh, i) => {
      const rx = x + i * bwBar + 4;
      const rh = h * bh;
      ctx.fillStyle = i % 2 === 0 ? pal.dark : pal.mid;
      ctx.fillRect(rx, groundY - rh, bwBar - 8, rh);
      if (subject === "city") {
        ctx.fillStyle = pal.highlight;
        for (let wy = groundY - rh + 14; wy < groundY - 14; wy += 22) {
          for (let wx = rx + 10; wx < rx + bwBar - 22; wx += 18) {
            ctx.fillRect(wx, wy, 9, 10);
          }
        }
      }
    });
  } else if (subject === "ship") {
    const seaY = y + h * 0.62;
    ctx.fillStyle = bw ? "#49525A" : "#1D4E89";
    ctx.fillRect(x, seaY, w, h - (seaY - y));
    // Ship hull & superstructure
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.16, seaY - h * 0.06);
    ctx.lineTo(x + w * 0.84, seaY - h * 0.06);
    ctx.lineTo(x + w * 0.76, seaY + h * 0.08);
    ctx.lineTo(x + w * 0.24, seaY + h * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.light;
    ctx.fillRect(x + w * 0.36, seaY - h * 0.22, w * 0.26, h * 0.16);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(x + w * 0.44, seaY - h * 0.34, w * 0.08, h * 0.12);
  } else if (subject === "rocket") {
    ctx.fillStyle = bw ? "#1B2026" : "#0F172A";
    ctx.fillRect(x, y, w, h);
    // Exhaust plume
    ctx.fillStyle = pal.highlight;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.44, y + h * 0.62);
    ctx.lineTo(x + w * 0.56, y + h * 0.62);
    ctx.lineTo(x + w * 0.5, y + h * 0.94);
    ctx.closePath();
    ctx.fill();
    // Rocket body + nose cone + fins
    ctx.fillStyle = pal.light;
    ctx.fillRect(x + w * 0.44, y + h * 0.26, w * 0.12, h * 0.36);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.44, y + h * 0.26);
    ctx.lineTo(x + w * 0.5, y + h * 0.1);
    ctx.lineTo(x + w * 0.56, y + h * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.44, y + h * 0.48);
    ctx.lineTo(x + w * 0.36, y + h * 0.64);
    ctx.lineTo(x + w * 0.44, y + h * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.56, y + h * 0.48);
    ctx.lineTo(x + w * 0.64, y + h * 0.64);
    ctx.lineTo(x + w * 0.56, y + h * 0.62);
    ctx.closePath();
    ctx.fill();
  } else if (subject === "hospital") {
    ctx.fillStyle = bw ? "#5E666D" : "#E2E8F0";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = bw ? "#D8DFE4" : "#FFFFFF";
    ctx.fillRect(x + w * 0.18, y + h * 0.18, w * 0.64, h * 0.62);
    // Bold medical cross
    ctx.fillStyle = bw ? "#2B3036" : "#DC2626";
    ctx.fillRect(x + w * 0.46, y + h * 0.28, w * 0.08, h * 0.36);
    ctx.fillRect(x + w * 0.36, y + h * 0.41, w * 0.28, h * 0.1);
  } else {
    // "map": stylized broadcast map with landmass + glowing target pin
    ctx.fillStyle = bw ? "#3D444C" : "#1E3A5F";
    ctx.fillRect(x, y, w, h);
    // Grid lines
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    for (let gx = x + w * 0.2; gx < x + w; gx += w * 0.2) {
      ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke();
    }
    for (let gy = y + h * 0.25; gy < y + h; gy += h * 0.25) {
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke();
    }
    // Stylized island/archipelago landmass
    ctx.fillStyle = bw ? "#9DA6AE" : "#5D8A66";
    ctx.beginPath();
    ctx.ellipse(x + w * 0.46, y + h * 0.42, w * 0.14, h * 0.22, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.56, y + h * 0.66, w * 0.11, h * 0.14, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Pulsing target ring
    ctx.strokeStyle = pal.highlight;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + w * 0.48, y + h * 0.42, h * 0.09, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(x + w * 0.48, y + h * 0.42, h * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export const DEFAULT_SCREEN_HEADERS: Record<ScreenMotif, string> = {
  "tv-bw": "SPECIAL REPORT",
  "tv-news": "BREAKING NEWS",
  chart: "KEY NUMBERS",
  radar: "RADAR",
  cctv: "CAM-01",
  medical: "VITALS",
  social: "TRENDING POST",
  generic: "SUMMARY",
  email: "INBOX",
  alert: "IMPORTANT NOTICE",
  terminal: "RECORD",
  code: "NOTES",
};

const HEADER_PROMOTE_MOTIFS = new Set<ScreenMotif>(["chart", "generic", "alert", "terminal", "code"]);

/**
 * Resolves a screen's header bar and body lines without technical-jargon fallbacks.
 * When `title` is omitted on header-bar motifs and ≥2 lines are given, promotes `lines[0]`
 * to the header bar so the screen shows story content instead of a generic label.
 */
export function resolveScreenContent(
  motif: ScreenMotif,
  title: string,
  lines: string[],
): { header: string; bodyLines: string[] } {
  const cleanTitle = title.trim();
  const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
  if (cleanTitle) return { header: cleanTitle, bodyLines: cleanLines };
  if (HEADER_PROMOTE_MOTIFS.has(motif) && cleanLines.length >= 2) {
    return { header: cleanLines[0]!, bodyLines: cleanLines.slice(1) };
  }
  return { header: DEFAULT_SCREEN_HEADERS[motif], bodyLines: cleanLines };
}

/**
 * Generates a crisp, self-lit CanvasTexture for 3D TVs, computer monitors, CRT screens,
 * and wall displays so every screen visually reflects what is happening in the story.
 */
export function getScreenTexture(
  motif: ScreenMotif,
  bg: string,
  accent: string,
  title: string,
  lines: string[],
  aspect = 1.33,
  subject?: ScreenSubject,
): THREE.CanvasTexture {
  const clampedAspect = Math.max(0.75, Math.min(3.2, Number.isFinite(aspect) ? aspect : 1.33));
  const resolvedSubject = inferScreenSubject(subject, title, lines);
  const key = `${motif}|${resolvedSubject}|${bg}|${accent}|${title}|${lines.join("||")}|${clampedAspect.toFixed(2)}`;
  const cached = screenCache.get(key);
  if (cached) return cached;

  const h = 512;
  const w = Math.round(h * clampedAspect);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const cleanTitle = title.trim();
    const { header, bodyLines: cleanLines } = resolveScreenContent(motif, title, lines);
    const pad = Math.round(w * 0.055);
    const barH = Math.round(h * 0.2);

    if (motif === "tv-bw" || motif === "tv-news") {
      const isBw = motif === "tv-bw";
      // Full-bleed illustrated broadcast footage in upper 66% + lower-third chyron in bottom 34%
      const chyronH = Math.round(h * 0.34);
      const viewH = h - chyronH;
      drawBroadcastIllustration(ctx, resolvedSubject, 0, 0, w, viewH, isBw, accent);

      // Top-left broadcast bug badge ("SPECIAL REPORT" / "LIVE" / custom title)
      const badgeText = header.toUpperCase();
      ctx.font = `900 ${Math.round(h * 0.055)}px sans-serif`;
      const badgeW = Math.min(w * 0.62, ctx.measureText(badgeText).width + 34);
      const badgeH = Math.round(h * 0.095);
      ctx.fillStyle = isBw ? "#1D2228" : (accent || "#DC2626");
      ctx.fillRect(pad * 0.7, pad * 0.55, badgeW, badgeH);
      ctx.strokeStyle = isBw ? "#E6ECEF" : "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.strokeRect(pad * 0.7, pad * 0.55, badgeW, badgeH);
      ctx.fillStyle = isBw ? "#F4F7F9" : "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, pad * 0.7 + 16, pad * 0.55 + badgeH / 2 + 1, badgeW - 28);

      // Lower-third broadcast chyron bar
      ctx.fillStyle = isBw ? "#1D2228" : "#0F172A";
      ctx.fillRect(0, viewH, w, chyronH);
      ctx.fillStyle = isBw ? "#CBD4DA" : (accent || "#DC2626");
      ctx.fillRect(0, viewH, w, 10);

      const headline = cleanLines[0] || header;
      const subline = cleanLines.slice(1).join("  •  ");
      ctx.fillStyle = isBw ? "#F4F7F9" : "#FFFFFF";
      ctx.font = `900 ${Math.round(chyronH * (subline ? 0.34 : 0.44))}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(headline.toUpperCase(), pad, viewH + chyronH * (subline ? 0.36 : 0.54), w - pad * 2);

      if (subline) {
        ctx.fillStyle = isBw ? "#B8C4CC" : "#FFE14D";
        ctx.font = `800 ${Math.round(chyronH * 0.24)}px sans-serif`;
        ctx.fillText(subline.toUpperCase(), pad, viewH + chyronH * 0.74, w - pad * 2);
      }

      // Authentic CRT scanlines + subtle curved phosphor vignette on B&W TV
      if (isBw) {
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        for (let sy = 0; sy < h; sy += 7) {
          ctx.fillRect(0, sy, w, 2);
        }
        const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, Math.max(w, h) * 0.68);
        vig.addColorStop(0, "rgba(255,255,255,0.06)");
        vig.addColorStop(1, "rgba(0,0,0,0.45)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      }
    } else if (motif === "chart") {
      // Dynamic data / stock / financial analytics monitor
      const dark = isDarkHex(bg);
      ctx.fillStyle = dark ? (bg || "#0F172A") : "#F8FAFC";
      ctx.fillRect(0, 0, w, h);
      const lineCol = accent || "#22C55E";

      // Header bar
      ctx.fillStyle = dark ? "#1E293B" : "#E2E8F0";
      ctx.fillRect(0, 0, w, Math.round(h * 0.18));
      ctx.fillStyle = dark ? "#F8FAFC" : "#0F172A";
      ctx.font = `900 ${Math.round(h * 0.075)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(header, pad, Math.round(h * 0.09), w - pad * 2);

      // Grid + dynamic upward trend polyline + bars
      const gx = pad;
      const gy = Math.round(h * 0.24);
      const gw = w - pad * 2;
      const gh = Math.round(h * 0.44);
      ctx.strokeStyle = dark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 3; i++) {
        const yy = gy + (gh / 3) * i;
        ctx.beginPath(); ctx.moveTo(gx, yy); ctx.lineTo(gx + gw, yy); ctx.stroke();
      }
      const pts = [0.78, 0.68, 0.72, 0.52, 0.58, 0.34, 0.22, 0.14];
      // Soft bar columns underneath
      ctx.fillStyle = dark ? "rgba(56,189,248,0.20)" : "rgba(14,165,233,0.18)";
      const colW = gw / pts.length;
      pts.forEach((pv, i) => {
        const bh = gh * (1 - pv) * 0.75;
        ctx.fillRect(gx + i * colW + 6, gy + gh - bh, colW - 12, bh);
      });
      // Bold trend line
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 7;
      ctx.beginPath();
      pts.forEach((pv, i) => {
        const px = gx + (i / (pts.length - 1)) * gw;
        const py = gy + pv * gh;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // KPI readout strip at bottom
      const heroStat = cleanLines[0] || "+24.8%";
      const subStat = cleanLines.slice(1).join("  •  ");
      ctx.fillStyle = dark ? "#FFE14D" : lineCol;
      ctx.font = `900 ${Math.round(h * 0.12)}px sans-serif`;
      ctx.fillText(heroStat, pad, Math.round(h * 0.8), w - pad * 2);
      if (subStat) {
        ctx.fillStyle = dark ? "#CBD5E1" : "#334155";
        ctx.font = `700 ${Math.round(h * 0.055)}px sans-serif`;
        ctx.fillText(subStat, pad, Math.round(h * 0.92), w - pad * 2);
      }
    } else if (motif === "radar") {
      // Tactical / weather tracking radar screen
      ctx.fillStyle = "#081C15";
      ctx.fillRect(0, 0, w, h);
      const radCol = accent || "#4ADE80";
      const cx = Math.round(w * 0.36);
      const cy = Math.round(h * 0.52);
      const maxR = Math.round(Math.min(w * 0.31, h * 0.4));

      // Concentric range rings & crosshairs
      ctx.strokeStyle = "rgba(74,222,128,0.35)";
      ctx.lineWidth = 3;
      for (const f of [0.33, 0.66, 1.0]) {
        ctx.beginPath(); ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy);
      ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR);
      ctx.stroke();

      // Sweeping radar wedge
      ctx.fillStyle = "rgba(74,222,128,0.22)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, -0.95, -0.25);
      ctx.closePath();
      ctx.fill();

      // Target blips
      ctx.fillStyle = "#FFE14D";
      for (const [bx, by] of [[0.42, -0.35], [-0.3, 0.45], [0.18, 0.28]] as const) {
        ctx.beginPath();
        ctx.arc(cx + maxR * bx, cy + maxR * by, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Right-hand telemetry panel
      const tx = Math.round(w * 0.68);
      ctx.fillStyle = radCol;
      ctx.font = `900 ${Math.round(h * 0.062)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(header, tx, Math.round(h * 0.2), w - tx - pad);
      const list = cleanLines.length ? cleanLines : ["TRACKING", "RANGE: 120KM", "STATUS: LOCK"];
      list.slice(0, 4).forEach((ln, i) => {
        ctx.fillStyle = i === 0 ? "#FFE14D" : "#BBF7D0";
        ctx.font = `800 ${Math.round(h * 0.052)}px monospace`;
        ctx.fillText(ln, tx, Math.round(h * (0.36 + i * 0.14)), w - tx - pad);
      });
    } else if (motif === "cctv") {
      // Monochrome security camera feed with REC dot, corner viewfinders & subject
      drawBroadcastIllustration(ctx, resolvedSubject, 0, 0, w, h, true, accent);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      for (let sy = 0; sy < h; sy += 6) ctx.fillRect(0, sy, w, 2);

      // Corner viewfinder brackets
      ctx.strokeStyle = "#F8FAFC";
      ctx.lineWidth = 5;
      const bLen = 36;
      const m = 24;
      for (const [bx, by, sx, sy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]] as const) {
        ctx.beginPath();
        ctx.moveTo(bx, by + sy * bLen); ctx.lineTo(bx, by); ctx.lineTo(bx + sx * bLen, by);
        ctx.stroke();
      }
      // Top-left REC dot
      ctx.fillStyle = "#EF4444";
      ctx.beginPath(); ctx.arc(m + 24, m + 28, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 ${Math.round(h * 0.058)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`REC  ${header}`, m + 46, m + 28, w - m * 2 - 60);

      // Bottom timestamp / location bar
      const footer = cleanLines.join("  |  ") || "SECURITY FEED";
      ctx.fillStyle = "rgba(0,0,0,0.68)";
      ctx.fillRect(0, h - 78, w, 78);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = `800 ${Math.round(h * 0.058)}px monospace`;
      ctx.fillText(footer, m + 10, h - 38, w - m * 2 - 20);
    } else if (motif === "medical") {
      // Hospital patient vitals ECG monitor
      ctx.fillStyle = "#09141C";
      ctx.fillRect(0, 0, w, h);
      const ecgCol = accent || "#22C55E";
      // Subtle grid
      ctx.strokeStyle = "rgba(34,197,94,0.14)";
      ctx.lineWidth = 2;
      for (let gx = 0; gx < w; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
      for (let gy = 0; gy < h; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
      // ECG waveform across top half
      ctx.strokeStyle = ecgCol;
      ctx.lineWidth = 6;
      ctx.beginPath();
      const midY = h * 0.34;
      ctx.moveTo(pad, midY);
      const segW = (w - pad * 2) / 3;
      for (let i = 0; i < 3; i++) {
        const bx = pad + i * segW;
        ctx.lineTo(bx + segW * 0.3, midY);
        ctx.lineTo(bx + segW * 0.38, midY - h * 0.05);
        ctx.lineTo(bx + segW * 0.45, midY + h * 0.06);
        ctx.lineTo(bx + segW * 0.52, midY - h * 0.22);
        ctx.lineTo(bx + segW * 0.6, midY + h * 0.14);
        ctx.lineTo(bx + segW * 0.68, midY);
        ctx.lineTo(bx + segW, midY);
      }
      ctx.stroke();

      // Vitals readouts at bottom
      ctx.fillStyle = ecgCol;
      ctx.font = `900 ${Math.round(h * 0.14)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(cleanLines[0] || "HR 84 BPM", pad, Math.round(h * 0.68), w - pad * 2);
      ctx.fillStyle = "#38BDF8";
      ctx.font = `800 ${Math.round(h * 0.075)}px monospace`;
      ctx.fillText(cleanLines[1] || cleanTitle || "SpO2 98%  •  STABLE", pad, Math.round(h * 0.86), w - pad * 2);
    } else if (motif === "social") {
      // Modern viral social post / livestream feed
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(0, 0, w, h);
      // Top social header
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, Math.round(h * 0.16));
      ctx.fillStyle = accent || "#2563EB";
      ctx.beginPath(); ctx.arc(pad + 22, Math.round(h * 0.08), 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0F172A";
      ctx.font = `800 ${Math.round(h * 0.06)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(header, pad + 58, Math.round(h * 0.08), w - pad * 2 - 60);

      // Embedded illustrated media card
      drawBroadcastIllustration(ctx, resolvedSubject, pad, Math.round(h * 0.18), w - pad * 2, Math.round(h * 0.48), false, accent);

      // Caption & engagement footer
      ctx.fillStyle = "#0F172A";
      ctx.font = `800 ${Math.round(h * 0.066)}px sans-serif`;
      ctx.fillText(cleanLines[0] || "VIRAL STORY", pad, Math.round(h * 0.76), w - pad * 2);
      ctx.fillStyle = accent || "#DC2626";
      ctx.font = `700 ${Math.round(h * 0.052)}px sans-serif`;
      ctx.fillText(cleanLines.slice(1).join("  •  ") || "LIVE  •  TRENDING", pad, Math.round(h * 0.88), w - pad * 2);
    } else if (motif === "generic") {
      // Clean modern web browser / app window (no warning triangle, no red alert bars)
      const dark = isDarkHex(bg);
      ctx.fillStyle = dark ? (bg || "#132232") : (bg || "#F8FAFC");
      ctx.fillRect(0, 0, w, h);

      // Sleek top window bar with 3 subtle window dots
      ctx.fillStyle = dark ? "#1E3246" : "#E6ECF2";
      ctx.fillRect(0, 0, w, barH);
      const dotR = Math.round(barH * 0.14);
      const dotY = Math.round(barH * 0.5);
      (["#E06C75", "#E5C07B", "#98C379"] as const).forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(pad + dotR + i * (dotR * 3), dotY, dotR, 0, Math.PI * 2);
        ctx.fill();
      });

      // Clean title / address pill
      const pillX = pad + dotR * 10;
      const pillW = Math.max(80, w - pillX - pad);
      const pillH = Math.round(barH * 0.58);
      const pillY = Math.round((barH - pillH) / 2);
      ctx.fillStyle = dark ? "rgba(255,255,255,0.10)" : "#FFFFFF";
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.fillStyle = dark ? "#E2E8F0" : "#334155";
      ctx.font = `700 ${Math.round(pillH * 0.54)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(header, pillX + 18, barH / 2 + 1, pillW - 36);

      // Subtle accent underline below top bar
      ctx.fillStyle = accent || "#2A9D8F";
      ctx.fillRect(0, barH, w, 6);

      // Clean content rows / cards
      const bodyTop = barH + 34;
      const bodyBottom = h - 32;
      const count = Math.max(1, cleanLines.length);
      const step = (bodyBottom - bodyTop) / count;
      const fontPx = Math.min(54, Math.max(28, Math.round(step * 0.5)));

      cleanLines.forEach((line, idx) => {
        const cy = bodyTop + step * (idx + 0.5);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.07)" : "#FFFFFF";
        ctx.fillRect(pad, cy - step * 0.36, w - pad * 2, step * 0.72);
        ctx.fillStyle = accent || "#2A9D8F";
        ctx.fillRect(pad, cy - step * 0.36, 10, step * 0.72);
        ctx.fillStyle = idx === count - 1 ? (dark ? "#FFE14D" : (accent || "#0F766E")) : (dark ? "#F8FAFC" : "#1E293B");
        ctx.font = `800 ${fontPx}px sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(line, pad + 26, cy, w - pad * 2 - 42);
      });
    } else if (motif === "email") {
      // Classic retro email client window (Windows 98 / Outlook style)
      ctx.fillStyle = "#F5F3EE";
      ctx.fillRect(0, 0, w, h);

      // Title bar
      ctx.fillStyle = accent || "#B91C1C";
      ctx.fillRect(0, 0, w, barH);

      // Window control box [X]
      const btnSize = Math.round(barH * 0.56);
      const btnX = w - pad - btnSize;
      const btnY = Math.round((barH - btnSize) / 2);
      ctx.fillStyle = "#E5E0D5";
      ctx.fillRect(btnX, btnY, btnSize, btnSize);
      ctx.strokeStyle = "#1D1D1F";
      ctx.lineWidth = 4;
      ctx.strokeRect(btnX, btnY, btnSize, btnSize);
      ctx.fillStyle = "#1D1D1F";
      ctx.font = `900 ${Math.round(btnSize * 0.72)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("X", btnX + btnSize / 2, btnY + btnSize / 2 + 2);

      // Envelope icon in title bar
      const envH = Math.round(barH * 0.5);
      const envW = Math.round(envH * 1.45);
      const envX = pad;
      const envY = Math.round((barH - envH) / 2);
      ctx.fillStyle = "#FFF8E7";
      ctx.fillRect(envX, envY, envW, envH);
      ctx.strokeStyle = "#1D1D1F";
      ctx.lineWidth = 4;
      ctx.strokeRect(envX, envY, envW, envH);
      ctx.beginPath();
      ctx.moveTo(envX, envY);
      ctx.lineTo(envX + envW / 2, envY + envH * 0.62);
      ctx.lineTo(envX + envW, envY);
      ctx.stroke();

      // Title text
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const titleX = envX + envW + 18;
      const titleMaxW = btnX - titleX - 16;
      ctx.font = `900 ${Math.round(barH * 0.48)}px sans-serif`;
      ctx.fillText(header, titleX, barH / 2 + 2, Math.max(40, titleMaxW));

      // Subtle header divider
      ctx.fillStyle = "#D6D1C4";
      ctx.fillRect(0, barH, w, 6);

      // Body lines inside email window
      const bodyTop = barH + 34;
      const bodyBottom = h - 30;
      const count = Math.max(1, cleanLines.length);
      const step = (bodyBottom - bodyTop) / count;
      const fontPx = Math.min(54, Math.max(30, Math.round(step * 0.5)));

      cleanLines.forEach((line, idx) => {
        const cy = bodyTop + step * (idx + 0.5);
        const isHighlight =
          idx === 0 ||
          /\.txt|\.vbs|love|alert|infect|send|click|open/i.test(line);
        if (idx === 0) {
          // Attachment / subject pill
          ctx.fillStyle = "#FEE2E2";
          ctx.fillRect(pad, cy - step * 0.36, w - pad * 2, step * 0.72);
          ctx.strokeStyle = accent || "#DC2626";
          ctx.lineWidth = 4;
          ctx.strokeRect(pad, cy - step * 0.36, w - pad * 2, step * 0.72);
        }
        ctx.fillStyle = isHighlight ? "#991B1B" : "#1D1D1F";
        ctx.font = `800 ${fontPx}px monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(line, pad + (idx === 0 ? 18 : 4), cy, w - pad * 2 - 24);
      });
    } else if (motif === "alert") {
      // High-contrast operations-center warning wall display
      ctx.fillStyle = "#1E0B10";
      ctx.fillRect(0, 0, w, h);

      // Top red alert header bar
      ctx.fillStyle = accent || "#DC2626";
      ctx.fillRect(0, 0, w, barH);

      // Warning triangle badge
      const triR = Math.round(barH * 0.34);
      const triCx = pad + triR + 4;
      const triCy = Math.round(barH * 0.54);
      ctx.fillStyle = "#FFE14D";
      ctx.beginPath();
      ctx.moveTo(triCx, triCy - triR);
      ctx.lineTo(triCx + triR, triCy + triR * 0.8);
      ctx.lineTo(triCx - triR, triCy + triR * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1D1D1F";
      ctx.font = `900 ${Math.round(triR * 1.15)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", triCx, triCy + 4);

      // Banner title
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const tx = triCx + triR + 22;
      ctx.font = `900 ${Math.round(barH * 0.5)}px sans-serif`;
      ctx.fillText(header, tx, barH / 2 + 2, w - tx - pad);

      // Readout rows
      const bodyTop = barH + 28;
      const bodyBottom = h - 34;
      const count = Math.max(1, cleanLines.length);
      const step = (bodyBottom - bodyTop) / count;
      const fontPx = Math.min(56, Math.max(30, Math.round(step * 0.54)));

      cleanLines.forEach((line, idx) => {
        const cy = bodyTop + step * (idx + 0.5);
        ctx.fillStyle = idx % 2 === 0 ? "rgba(230,57,70,0.22)" : "rgba(255,255,255,0.06)";
        ctx.fillRect(pad, cy - step * 0.38, w - pad * 2, step * 0.76);
        ctx.fillStyle = idx === count - 1 ? "#FFE14D" : "#F8FAFC";
        ctx.font = `900 ${fontPx}px monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(line, pad + 20, cy, w - pad * 2 - 40);
      });
    } else {
      // "terminal" or "code": Retro CRT phosphor screen
      const darkBg = isDarkHex(bg) ? bg : "#0F2426";
      ctx.fillStyle = darkBg;
      ctx.fillRect(0, 0, w, h);

      // Subtle CRT scanlines
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      for (let y = 0; y < h; y += 10) {
        ctx.fillRect(0, y, w, 3);
      }

      // Header bar
      ctx.fillStyle = accent || "#2A9D8F";
      ctx.fillRect(0, 0, w, barH);
      ctx.fillStyle = isDarkHex(accent || "#2A9D8F") ? "#F8FAFC" : "#0B1618";
      ctx.font = `900 ${Math.round(barH * 0.48)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(header, pad, barH / 2 + 2, w - pad * 2);

      // Terminal / code lines
      const bodyTop = barH + 30;
      const bodyBottom = h - 30;
      const count = Math.max(1, cleanLines.length);
      const step = (bodyBottom - bodyTop) / count;
      const fontPx = Math.min(50, Math.max(28, Math.round(step * 0.52)));

      cleanLines.forEach((line, idx) => {
        const cy = bodyTop + step * (idx + 0.5);
        const isWarn = /error|no load|disconnect|breach|fail|₱0/i.test(line);
        ctx.fillStyle = isWarn ? "#FFE14D" : "#A7F3D0";
        ctx.font = `800 ${fontPx}px monospace`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        const prefix = motif === "code" ? `${idx + 1}  ` : "";
        ctx.fillText(`${prefix}${line}`, pad, cy, w - pad * 2);
      });
    }

    // Crisp outer CRT bezel frame
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  screenCache.set(key, tex);
  return tex;
}
