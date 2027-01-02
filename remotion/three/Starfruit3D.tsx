import { made } from "./realistic/made";
import React, { useMemo } from "react";
import * as THREE from "three";

/**
 * Parametric 5-ribbed Philippine balimbing (starfruit / Averrhoa carambola)
 * with smooth waxy skin, green-to-gold vertex coloring, calyx cap, and curved stem.
 */
function buildStarfruitGeometry(w: number, h: number, d: number): THREE.BufferGeometry {
  const uSteps = 32;
  const vSteps = 80;
  const rxMax = w * 0.5;
  const rzMax = d * 0.5;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cValley = new THREE.Color("#7DB82F");
  const cFlank = new THREE.Color("#EED93E");
  const cRidge = new THREE.Color("#8EB82A");
  const cPole = new THREE.Color("#75A528");
  const tmp = new THREE.Color();

  for (let iu = 0; iu <= uSteps; iu++) {
    const u = iu / uSteps;
    const y = (u - 0.5) * h;
    // Smooth tapered oval-oblong profile with gently pointed ends
    const sinU = Math.sin(Math.PI * u);
    const profile = Math.pow(Math.max(0, sinU), 0.76);
    const poleBlend = Math.max(0, 1 - sinU * 1.6);

    for (let iv = 0; iv <= vSteps; iv++) {
      const v = iv / vSteps;
      const theta = v * Math.PI * 2;
      // 5 prominent rounded star-ribs separated by deep smooth valleys
      const lobe = Math.pow(0.5 + 0.5 * Math.cos(5 * theta), 1.45);
      const radialFactor = 0.40 + 0.60 * lobe;

      const x = rxMax * profile * radialFactor * Math.cos(theta);
      const z = rzMax * profile * radialFactor * Math.sin(theta);
      positions.push(x, y, z);

      if (lobe < 0.35) {
        tmp.copy(cValley).lerp(cFlank, lobe / 0.35);
      } else if (lobe < 0.85) {
        tmp.copy(cFlank);
      } else {
        tmp.copy(cFlank).lerp(cRidge, (lobe - 0.85) / 0.15);
      }
      if (poleBlend > 0) {
        tmp.lerp(cPole, poleBlend * 0.65);
      }
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  const stride = vSteps + 1;
  for (let iu = 0; iu < uSteps; iu++) {
    for (let iv = 0; iv < vSteps; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = (iu + 1) * stride + iv;
      const dIdx = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildStemGeometry(h: number): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, h * 0.47, 0),
    new THREE.Vector3(0.015, h * 0.56, 0.01),
    new THREE.Vector3(0.05, h * 0.63, 0.025),
    new THREE.Vector3(0.09, h * 0.67, 0.03),
  ]);
  return new THREE.TubeGeometry(curve, 12, Math.max(0.016, h * 0.025), 8, false);
}

export const Starfruit3D: React.FC<{
  size: [number, number, number];
}> = ({ size }) => {
  const [w, h, d] = size;
  const bodyGeo = useMemo(() => buildStarfruitGeometry(w, h, d), [w, h, d]);
  const stemGeo = useMemo(() => buildStemGeometry(h), [h]);

  return (
    <group>
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial {...made("plastic")}
          vertexColors
          roughness={0.22}
          metalness={0.02}
          clearcoat={0.5}
          clearcoatRoughness={0.18}
        />
      </mesh>
      {/* Top calyx cap */}
      <mesh position={[0, h * 0.48, 0]} castShadow>
        <cylinderGeometry args={[w * 0.055, w * 0.09, h * 0.04, 5]} />
        <meshStandardMaterial {...made("foliage")} color="#5A7228" roughness={0.6} />
      </mesh>
      {/* Curved woody stem */}
      <mesh geometry={stemGeo} castShadow>
        <meshStandardMaterial {...made("bark")} color="#5C4827" roughness={0.75} />
      </mesh>
      {/* Bottom calyx tip */}
      <mesh position={[0, -h * 0.485, 0]}>
        <coneGeometry args={[w * 0.04, h * 0.035, 5]} />
        <meshStandardMaterial {...made("foliage")} color="#4D5E22" roughness={0.7} />
      </mesh>
    </group>
  );
};
