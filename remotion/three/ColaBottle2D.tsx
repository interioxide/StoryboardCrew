import React, { useMemo } from "react";
import * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { COCA_COLA_LOGO } from "../lib/brandLogos";

const INK = "#1D1D1F";
/** Half outline of the contour bottle, [half width, height], from the foot to the lip. The hand grips y = 0. */
const HALF_OUTLINE: [number, number][] = [
  [0.07, -0.16], [0.092, -0.13], [0.088, -0.06], [0.07, 0.01], [0.074, 0.06], [0.096, 0.13], [0.1, 0.22],
  [0.088, 0.28], [0.05, 0.34], [0.034, 0.4], [0.032, 0.46], [0.04, 0.47], [0.04, 0.485],
];
/** A real bottle is slim: about a quarter as wide as it is tall, so a hand closes round it. */
const SLIM = 0.74;
const PROFILE = HALF_OUTLINE.map(([x, y]) => [x * SLIM, y] as [number, number]);

function outline(profile: [number, number][]): THREE.Shape {
  const shape = new THREE.Shape();
  profile.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  [...profile].reverse().forEach(([x, y]) => shape.lineTo(-x, y));
  shape.closePath();
  return shape;
}

const Flat: React.FC<{ geometry: THREE.BufferGeometry; color: string; z: number; opacity?: number }> = ({ geometry, color, z, opacity }) => (
  <mesh geometry={geometry} position={[0, 0, z]}>
    <meshBasicMaterial color={color} side={THREE.DoubleSide} toneMapped={false} {...(opacity !== undefined ? { transparent: true, opacity } : {})} />
  </mesh>
);

export const ColaBottle2D: React.FC = () => {
  const geo = useMemo(() => {
    const glass = new THREE.ShapeGeometry(outline(PROFILE));
    const ink = new THREE.ShapeGeometry(outline(PROFILE.map(([x, y], i) => [x + 0.012, i === 0 ? y - 0.012 : i === PROFILE.length - 1 ? y + 0.012 : y])));
    const label = new THREE.PlaneGeometry(0.162, 0.072).translate(0, 0.175, 0);
    const paths = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${COCA_COLA_LOGO.path}"/></svg>`).paths;
    const k = 0.148 / COCA_COLA_LOGO.width;
    const logo = new THREE.ShapeGeometry(paths.flatMap(p => SVGLoader.createShapes(p)));
    // SVG y runs downwards.
    logo.translate(-COCA_COLA_LOGO.width / 2, -COCA_COLA_LOGO.height / 2, 0).scale(k, -k, 1).translate(0, 0.175, 0);
    const cap = new THREE.PlaneGeometry(0.062, 0.036).translate(0, 0.5, 0);
    const capInk = new THREE.PlaneGeometry(0.086, 0.058).translate(0, 0.5, 0);
    const shine = new THREE.PlaneGeometry(0.018, 0.14).translate(-0.04, -0.05, 0);
    return { glass, ink, label, logo, cap, capInk, shine };
  }, []);
  return (
    // Set a little outward, so the gripping hand shows beside the glass.
    <group position={[0.035, 0, 0]}>
      <Flat geometry={geo.ink} color={INK} z={0} />
      <Flat geometry={geo.capInk} color={INK} z={0.001} />
      <Flat geometry={geo.glass} color="#4A1F12" z={0.002} />
      <Flat geometry={geo.cap} color="#E61D2B" z={0.003} />
      <Flat geometry={geo.shine} color="#FFFFFF" z={0.004} opacity={0.35} />
      <Flat geometry={geo.label} color="#E61D2B" z={0.005} />
      <Flat geometry={geo.logo} color="#FFFFFF" z={0.006} />
    </group>
  );
};
