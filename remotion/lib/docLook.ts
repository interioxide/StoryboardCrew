import * as THREE from "three";
import type { DocRevealSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import type { DocRevealConfig } from "./docReveal.js";

/** Paper, ink and type of one document (also the texture cache key). */
export type DocLookSpec = {
  modern: boolean;
  print?: boolean;
  paper: string;
  ink: string;
  stamp: string;
  accent: string;
};

/** Corner radius of a phone screen / ID card as a fraction of its width (shared with the 3D outline). */
export const DOC_CORNER: Partial<Record<DocRevealSpec["kind"], number>> = { phone: 0.075, "id-card": 0.055 };
/** Receipt torn edge: teeth across the bottom and their depth (fraction of the width). */
export const RECEIPT_TEETH = { count: 14, depth: 0.035 } as const;

const MODERN_ERAS = new Set(["vintage", "modern", "futuristic"]);
/** Eras whose modern paper is set in clean print (vintage keeps the typewriter). */
const PRINT_ERAS = new Set(["modern", "futuristic"]);
/** Present-day objects: always modern, always clean print. */
const PRESENT_KINDS = new Set<DocRevealSpec["kind"]>(["phone", "id-card"]);

/** Paper, ink and type for a document in this scene's era. */
export function docLook(spec: DocRevealSpec, era: Scene3dSpec["era"], cfg: DocRevealConfig): DocLookSpec {
  const present = PRESENT_KINDS.has(spec.kind);
  const modern = present || spec.kind === "receipt" || (era ? MODERN_ERAS.has(era) : spec.kind === "newspaper" || spec.kind === "telegram");
  // Telegrams and till receipts are typed whatever the year; everything else modern is printed after the vintage era.
  const print = present || (modern && spec.kind !== "telegram" && spec.kind !== "receipt" && (era ? PRINT_ERAS.has(era) : false));
  return { modern, print, paper: modern ? cfg.paper_modern : cfg.paper, ink: cfg.ink, stamp: cfg.stamp, accent: "#1E3A8A" };
}

/** Outline of a sheet of width w and height h, centred (null = a plain rectangle). */
export function sheetShape(kind: DocRevealSpec["kind"], w: number, h: number): THREE.Shape | null {
  const corner = DOC_CORNER[kind];
  if (corner) {
    const r = Math.min(corner * w, h / 2);
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  if (kind === "receipt") {
    const n = RECEIPT_TEETH.count;
    const d = RECEIPT_TEETH.depth * w;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, h / 2);
    s.lineTo(-w / 2, -h / 2 + d);
    for (let i = 0; i < n; i++) {
      s.lineTo(-w / 2 + ((i + 0.5) / n) * w, -h / 2);
      s.lineTo(-w / 2 + ((i + 1) / n) * w, -h / 2 + d);
    }
    s.lineTo(w / 2, h / 2);
    s.closePath();
    return s;
  }
  return null;
}

