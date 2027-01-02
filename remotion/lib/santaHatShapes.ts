/** Outlines of a floppy Santa hat: velvet body drooping to one side, folds, thick fur trim and a pompom. */
import { outline, type Pt } from "./profileShapes.ts";

export type SantaHatView = "front" | "side" | "rear";
export type SantaHatRole = "cloth" | "clothDark" | "clothLight" | "fur" | "furShade";
export type SantaHatLayer = { pts: Pt[]; role: SantaHatRole; z: number; ink: boolean };

/** A lumpy edge, like the pile of white fur. */
export function fluff(cx: number, cy: number, rx: number, ry: number, bumps: number, depth = 0.09): Pt[] {
  const n = bumps * 4;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + depth * (Math.abs(Math.sin((a * bumps) / 2)) - 0.6);
    // Squarer than an ellipse, so a wide band keeps its thickness to the ends.
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [cx + Math.sign(c) * Math.abs(c) ** 0.7 * rx * k, cy + Math.sign(s) * Math.abs(s) ** 0.8 * ry * k];
  });
}

export function santaHatLayers(view: SantaHatView): SantaHatLayer[] {
  // The tip flops toward the back of the head: left in the side view (the face is +x), right from the front.
  const side = view === "side" ? -1 : view === "rear" ? -1 : 1;
  const flip = (pts: Pt[]): Pt[] => (side === 1 ? pts : pts.map(([x, y]) => [-x, y]));
  const shift = view === "side" ? -0.03 : 0;
  const layers: SantaHatLayer[] = [];
  const add = (role: SantaHatRole, z: number, pts: Pt[], ink = false) => layers.push({ pts: pts.map(([x, y]) => [x + shift, y]), role, z, ink });

  add("cloth", 0.016, flip(outline([
    [-0.42, 0.06], [-0.36, 0.3], [-0.18, 0.47], [0.08, 0.55], [0.34, 0.5], [0.52, 0.34], [0.6, 0.12], [0.57, -0.06],
    [0.49, -0.05], [0.46, 0.12], [0.36, 0.26], [0.35, 0.16], [0.42, 0.06], [0, 0.04],
  ])), true);
  // The crease where the tip folds over, and soft velvet folds.
  add("clothDark", 0.018, flip(outline([[0.36, 0.26], [0.2, 0.36], [0, 0.4], [0.18, 0.31], [0.33, 0.14]])));
  add("clothDark", 0.0185, flip(outline([[0.14, 0.1], [0.3, 0.12], [0.4, 0.09], [0.24, 0.17]])));
  add("clothDark", 0.019, flip(outline([[0.54, 0.02], [0.55, 0.18], [0.45, 0.34], [0.5, 0.18]])));
  add("clothLight", 0.02, flip(outline([[-0.34, 0.14], [-0.27, 0.32], [-0.1, 0.45], [0.1, 0.49], [-0.08, 0.4], [-0.22, 0.27]])));

  add("fur", 0.03, fluff(0, 0.055, 0.47, 0.09, 22, 0.14), true);
  add("furShade", 0.032, fluff(0.01, 0.015, 0.42, 0.032, 18, 0.2));
  const [px, py] = [0.54 * side, -0.09];
  add("fur", 0.034, fluff(px, py, 0.11, 0.11, 11, 0.2), true);
  add("furShade", 0.036, fluff(px + 0.02, py - 0.03, 0.06, 0.05, 7, 0.25));
  return layers;
}
