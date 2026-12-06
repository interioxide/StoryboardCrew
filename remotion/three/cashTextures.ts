import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

export type CurrencyTheme = {
  base: string;
  light: string;
  dark: string;
  strapAccent: string;
  defaultDenom: string;
};

/** Authentic real-world banknote palettes keyed by currency symbol. */
export function currencyThemeFor(currency = "$", overrideColor?: string): CurrencyTheme {
  const sym = currency.trim();
  const baseMap: Record<string, CurrencyTheme> = {
    "₱": { base: "#2B6CB0", light: "#DBEAFE", dark: "#1E3A8A", strapAccent: "#D97706", defaultDenom: "1000" },
    "$": { base: "#2E7D52", light: "#DCFCE7", dark: "#14532D", strapAccent: "#B45309", defaultDenom: "100" },
    "€": { base: "#3B6EA5", light: "#E0F2FE", dark: "#1E3A5F", strapAccent: "#B45309", defaultDenom: "100" },
    "₽": { base: "#9A4A3A", light: "#FFEDD5", dark: "#5C261D", strapAccent: "#B45309", defaultDenom: "5000" },
    "£": { base: "#2B7A78", light: "#CCFBF1", dark: "#134E4A", strapAccent: "#B45309", defaultDenom: "50" },
    "¥": { base: "#8C7A5B", light: "#FEF3C7", dark: "#4A3F2B", strapAccent: "#B45309", defaultDenom: "10000" },
    "₩": { base: "#A1824A", light: "#FEF9C3", dark: "#5C471E", strapAccent: "#B45309", defaultDenom: "50000" },
  };
  const picked = baseMap[sym] ?? baseMap["$"]!;
  if (!overrideColor) return picked;
  return { ...picked, base: overrideColor };
}

/** Realistic 512×256 illustrated banknote face with guilloché frame, security thread, corners & bold currency symbol. */
export function banknoteFaceTexture(currency = "$", denomination?: string, overrideColor?: string): THREE.CanvasTexture {
  const theme = currencyThemeFor(currency, overrideColor);
  const denom = denomination ?? theme.defaultDenom;
  const key = `face:${currency}:${denom}:${theme.base}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    // 1. Paper base with subtle warm gradient
    const bg = ctx.createLinearGradient(0, 0, 512, 256);
    bg.addColorStop(0, theme.light);
    bg.addColorStop(0.5, "#F8FAFC");
    bg.addColorStop(1, theme.light);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    // 2. Soft tinted inner body field
    ctx.fillStyle = theme.base;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(16, 16, 480, 224);
    ctx.globalAlpha = 1;

    // 3. Ornate double guilloché border
    ctx.strokeStyle = theme.dark;
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 228);
    ctx.strokeStyle = theme.base;
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, 460, 204);

    // Decorative micro-scallop inner line
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = theme.dark;
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 444, 188);
    ctx.setLineDash([]);

    // 4. Metallic vertical security thread
    const secGrad = ctx.createLinearGradient(352, 0, 368, 256);
    secGrad.addColorStop(0, "rgba(253,224,71,0.18)");
    secGrad.addColorStop(0.5, "rgba(250,204,21,0.55)");
    secGrad.addColorStop(1, "rgba(253,224,71,0.18)");
    ctx.fillStyle = secGrad;
    ctx.fillRect(352, 22, 16, 212);

    // 5. Fine engraved guilloché wave lines behind central medallion
    ctx.save();
    ctx.strokeStyle = theme.base;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      for (let x = 44; x <= 468; x += 8) {
        const y = 128 + k * 14 + Math.sin(x * 0.045 + k) * 10;
        if (x === 44) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 6. Central engraved oval medallion with bold currency symbol
    ctx.save();
    ctx.translate(256, 128);
    ctx.fillStyle = theme.base;
    ctx.beginPath();
    ctx.ellipse(0, 0, 84, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = theme.dark;
    ctx.stroke();

    ctx.fillStyle = "#F8FAFC";
    ctx.beginPath();
    ctx.ellipse(0, 0, 68, 55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.base;
    ctx.stroke();

    // Bold currency symbol inside medallion
    ctx.fillStyle = theme.dark;
    ctx.font = "900 84px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(currency.trim(), 0, 4);
    ctx.restore();

    // 7. Crisp denomination numerals in all 4 corners
    ctx.fillStyle = theme.dark;
    ctx.font = "900 32px sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText(denom, 42, 38);
    ctx.textAlign = "right";
    ctx.fillText(denom, 470, 38);
    ctx.textBaseline = "bottom";
    ctx.textAlign = "left";
    ctx.fillText(denom, 42, 218);
    ctx.textAlign = "right";
    ctx.fillText(denom, 470, 218);

    // 8. Subtle serial code micro-line
    ctx.fillStyle = theme.dark;
    ctx.globalAlpha = 0.65;
    ctx.font = "700 14px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`${currency.trim()} ${denom} · SER 400892`, 44, 186);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Realistic layered paper-edge sheet texture for the sides of a banknote bundle. */
export function banknoteEdgeTexture(currency = "$", overrideColor?: string): THREE.CanvasTexture {
  const theme = currencyThemeFor(currency, overrideColor);
  const key = `edge:${theme.base}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#E9EEF2";
    ctx.fillRect(0, 0, 256, 128);
    // 22 distinct paper sheets with alternating light/shadow creases
    for (let y = 0; y < 128; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? "#F8FAFC" : theme.light;
      ctx.fillRect(0, y, 256, 4);
      ctx.fillStyle = theme.dark;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(0, y + 4, 256, 2);
      ctx.globalAlpha = 1;
    }
    // Ink border frame
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 122);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Realistic printed paper currency wrapper band showing the currency symbol + bundle amount or denomination. */
export function currencyStrapTexture(
  currency = "$",
  denomination?: string,
  overrideColor?: string,
  strapLabel?: string,
): THREE.CanvasTexture {
  const theme = currencyThemeFor(currency, overrideColor);
  const denom = denomination ?? theme.defaultDenom;
  const label = strapLabel ?? `${currency.trim()}${denom}`;
  const key = `strap:${label}:${theme.strapAccent}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#FEF3C7";
    ctx.fillRect(0, 0, 256, 128);
    // Top & bottom bank-band stripes
    ctx.fillStyle = theme.strapAccent;
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillRect(0, 110, 256, 18);
    // Crisp dark currency label centered on the strap
    ctx.fillStyle = "#1D1D1F";
    ctx.font = "900 48px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 128, 66, 232);
    // Ink outline
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 122);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}
