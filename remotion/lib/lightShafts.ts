import * as THREE from "three";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

export type LightShaftSpec = {
  pos: [number, number, number];
  rot: [number, number, number];
  width: number;
  length: number;
  opacity: number;
  color: string;
};

let cachedShaftTex: THREE.DataTexture | null = null;

/** Deterministic 64x64 soft tapered light-shaft alpha gradient (zero DOM/network deps). */
export function getLightShaftTexture(): THREE.DataTexture {
  if (cachedShaftTex) return cachedShaftTex;
  const w = 64;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = top source, 1 = bottom fadeout
    const vertFade = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.5) * Math.pow(1 - v, 1.35);
    const halfWidth = 0.24 + v * 0.24;
    for (let x = 0; x < w; x++) {
      const u = (x / (w - 1)) * 2 - 1; // -1..1
      const edge = Math.max(0, 1 - Math.abs(u) / Math.max(0.05, halfWidth * 2));
      const horizFade = edge * edge * (3 - 2 * edge);
      const alpha = Math.max(0, Math.min(255, Math.round(vertFade * horizFade * 255)));
      const idx = (y * w + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedShaftTex = tex;
  return tex;
}

/**
 * Pure deterministic layout for indoor window sunbeams / outdoor practical light cones.
 * Returns an empty array when `practicalGlow <= 0` or the lighting mood does not motivate shafts.
 */
export function computeLightShafts(opts: {
  mode: "window-sunbeam" | "practical-cone";
  lighting: Scene3dSpec["lighting"];
  practicalGlow: number;
  frame: number;
  anchors?: Array<[number, number, number]>;
}): LightShaftSpec[] {
  const glow = Math.max(0, opts.practicalGlow);
  if (glow <= 0.001) return [];

  if (opts.mode === "window-sunbeam") {
    const isSunlit = opts.lighting === "day" || opts.lighting === "golden" || opts.lighting === "sunset";
    if (!isSunlit) return [];
    const color =
      opts.lighting === "sunset"
        ? "#FDBA74"
        : opts.lighting === "golden"
          ? "#FDE68A"
          : "#FFFBEB";
    const baseOp = Math.min(0.28, (opts.lighting === "day" ? 0.14 : 0.22) * (glow / 0.18));
    const xs = opts.anchors?.map(a => a[0]) ?? [-4.2, 0, 4.2];
    return xs.map((x, i) => {
      const shimmer = 0.88 + 0.12 * Math.sin(opts.frame * 0.03 + i * 1.9);
      return {
        pos: [x + 0.55, 2.75, 2.1],
        rot: [-0.46, 0, -0.22],
        width: 2.35,
        length: 6.4,
        opacity: baseOp * shimmer,
        color,
      };
    });
  }

  // practical-cone (night/noir/candlelit/storm lamps)
  const isDark =
    opts.lighting === "night" ||
    opts.lighting === "noir" ||
    opts.lighting === "candlelit" ||
    opts.lighting === "storm" ||
    opts.lighting === "dramatic";
  if (!isDark || !opts.anchors?.length) return [];
  const color = opts.lighting === "candlelit" ? "#FDBA74" : "#FEF08A";
  const baseOp = Math.min(0.24, 0.16 * (glow / 0.18));
  return opts.anchors.map(([x, y, z], i) => {
    const shimmer = 0.9 + 0.1 * Math.sin(opts.frame * 0.05 + i * 2.3);
    return {
      pos: [x, y - 1.35, z],
      rot: [0, 0, 0],
      width: 1.8,
      length: 3.1,
      opacity: baseOp * shimmer,
      color,
    };
  });
}
