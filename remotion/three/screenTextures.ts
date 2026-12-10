import * as THREE from "three";

export type ScreenMotif = "generic" | "terminal" | "email" | "alert" | "code";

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

/**
 * Generates a crisp, self-lit CanvasTexture for 3D computer monitors, CRT screens,
 * and operations-center wall displays so screens show what is actually happening in the story.
 */
export function getScreenTexture(
  motif: ScreenMotif,
  bg: string,
  accent: string,
  title: string,
  lines: string[],
  aspect = 1.33,
): THREE.CanvasTexture {
  const clampedAspect = Math.max(0.75, Math.min(3.2, Number.isFinite(aspect) ? aspect : 1.33));
  const key = `${motif}|${bg}|${accent}|${title}|${lines.join("||")}|${clampedAspect.toFixed(2)}`;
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
    const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
    const pad = Math.round(w * 0.055);
    const barH = Math.round(h * 0.2);

    if (motif === "generic") {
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
      ctx.fillText(cleanTitle || "WEB PAGE", pillX + 18, barH / 2 + 1, pillW - 36);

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
      ctx.fillText(cleanTitle || "INBOX", titleX, barH / 2 + 2, Math.max(40, titleMaxW));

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
      ctx.fillText(cleanTitle || "SYSTEM ALERT", tx, barH / 2 + 2, w - tx - pad);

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
      ctx.fillText(cleanTitle || (motif === "code" ? "SCRIPT.VBS" : "TERMINAL"), pad, barH / 2 + 2, w - pad * 2);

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
