import React, { useMemo } from "react";
import * as THREE from "three";
import { GIFT_DRAW_SCALE, GIFT_LAYER_STEP } from "../lib/holding";

const INK = "#1D1D1F";
export type HeldGiftKind = "gold" | "frankincense" | "myrrh" | "gift-box";

type Layer = { shape: THREE.Shape; color: string; ink?: boolean };
const poly = (points: [number, number][]) => {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
};
const rect = (x: number, y: number, w: number, h: number) => poly([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]);
const oval = (x: number, y: number, rx: number, ry: number) => {
  const s = new THREE.Shape();
  s.absellipse(x, y, rx, ry, 0, Math.PI * 2, false, 0);
  return s;
};
/** A turned vessel from [half width, height] pairs, bottom to top. */
const vessel = (profile: [number, number][]) => poly([...profile, ...[...profile].reverse().map(([x, y]) => [-x, y] as [number, number])]);

/** The three gifts of the Magi and a plain present, centred between the hands at (0, 0). */
function layers(kind: HeldGiftKind, color?: string): Layer[] {
  if (kind === "gold") {
    const wood = color ?? "#8A2E2A";
    return [
      // Open lid behind, coins heaped in the casket, brass corners and lock.
      { shape: poly([[-0.17, 0.05], [0.17, 0.05], [0.15, 0.19], [-0.15, 0.19]]), color: wood, ink: true },
      { shape: rect(0, 0.12, 0.25, 0.08), color: "#5A1D1B" },
      ...([[-0.11, 0.07], [-0.04, 0.085], [0.04, 0.08], [0.11, 0.07], [-0.07, 0.11], [0.02, 0.125], [0.08, 0.11]] as const).map(([x, y]) => ({ shape: oval(x, y, 0.045, 0.028), color: "#F2C14E", ink: true })),
      { shape: rect(0, -0.015, 0.36, 0.14), color: wood, ink: true },
      { shape: rect(0, 0.045, 0.36, 0.022), color: "#D9A93C" },
      { shape: rect(-0.15, -0.015, 0.035, 0.14), color: "#D9A93C" },
      { shape: rect(0.15, -0.015, 0.035, 0.14), color: "#D9A93C" },
      { shape: rect(0, 0.005, 0.05, 0.06), color: "#F2C14E", ink: true },
    ];
  }
  if (kind === "frankincense") {
    const brass = color ?? "#C9962E";
    return [
      { shape: vessel([[0.06, -0.12], [0.035, -0.08], [0.11, -0.04], [0.14, 0.03], [0.12, 0.06]]), color: brass, ink: true },
      { shape: rect(0, 0.045, 0.27, 0.022), color: "#8E6A1F" },
      { shape: vessel([[0.115, 0.06], [0.095, 0.11], [0.05, 0.15], [0.018, 0.165]]), color: brass, ink: true },
      { shape: oval(0, 0.18, 0.025, 0.022), color: "#F2C14E", ink: true },
      ...([-0.055, 0, 0.055] as const).map(x => ({ shape: oval(x, 0.098, 0.011, 0.022), color: "#5B431A" })),
    ];
  }
  if (kind === "myrrh") {
    const clay = color ?? "#3F7F77";
    return [
      { shape: vessel([[0.07, -0.13], [0.11, -0.07], [0.12, 0.01], [0.085, 0.07], [0.04, 0.11], [0.038, 0.16], [0.058, 0.175]]), color: clay, ink: true },
      { shape: rect(0, -0.015, 0.232, 0.032), color: "#E6B84C" },
      { shape: rect(0, 0.105, 0.09, 0.022), color: "#E6B84C" },
      { shape: vessel([[0.03, 0.175], [0.035, 0.2], [0.012, 0.22]]), color: "#E6B84C", ink: true },
      { shape: oval(-0.05, 0.025, 0.012, 0.035), color: "#9CC7C0" },
    ];
  }
  const paper = color ?? "#B8433A";
  return [
    { shape: rect(0, -0.01, 0.32, 0.2), color: paper, ink: true },
    { shape: rect(0, 0.105, 0.35, 0.05), color: paper, ink: true },
    { shape: rect(0, 0.01, 0.05, 0.245), color: "#F2C14E" },
    { shape: oval(-0.045, 0.155, 0.045, 0.028), color: "#F2C14E", ink: true },
    { shape: oval(0.045, 0.155, 0.045, 0.028), color: "#F2C14E", ink: true },
  ];
}

export const HeldGift2D: React.FC<{ kind: HeldGiftKind; color?: string; position: [number, number, number]; scale?: [number, number] }> = ({ kind, color, position, scale = [1, 1] }) => {
  const built = useMemo(
    () =>
      layers(kind, color).map(l => {
        const geo = new THREE.ShapeGeometry(l.shape, 20);
        // The ink edge is the same outline pushed out from its own centre.
        let ink: THREE.BufferGeometry | null = null;
        if (l.ink) {
          geo.computeBoundingBox();
          const c = geo.boundingBox!.getCenter(new THREE.Vector3());
          const size = geo.boundingBox!.getSize(new THREE.Vector3());
          ink = geo.clone().translate(-c.x, -c.y, 0).scale(1 + 0.024 / size.x, 1 + 0.024 / size.y, 1).translate(c.x, c.y, 0);
        }
        return { geo, ink, color: l.color };
      }),
    [kind, color],
  );
  return (
    <group position={position} scale={[GIFT_DRAW_SCALE * scale[0], GIFT_DRAW_SCALE * scale[1], 1]}>
      {built.map((l, i) => (
        <group key={i} position={[0, 0, i * GIFT_LAYER_STEP]}>
          {l.ink && (
            <mesh geometry={l.ink}>
              <meshBasicMaterial color={INK} side={THREE.DoubleSide} toneMapped={false} />
            </mesh>
          )}
          <mesh geometry={l.geo} position={[0, 0, GIFT_LAYER_STEP / 2]}>
            <meshBasicMaterial color={l.color} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
