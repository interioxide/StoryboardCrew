import React, { useMemo } from "react";
import * as THREE from "three";
import type { AnimalSpec } from "../../src/script/scriptJson.js";
import { ANIMAL_PRESETS, avoidCharacterCollisions, avoidObstacleCollisions, equineGaitKinematics, evaluateAnimal3d, expandAnimalFlock, type AnimalKinematicState, type AnimalPreset, type EquineGaitKinematics, type SolidObstacleBox } from "../lib/animal3d";
import { Inked } from "./Inked";
import { SurfaceMaterial } from "./materials";
import { AnimatedGlbHorse } from "./AnimatedGlbHorse";

const INK = "#1D1D1F";

const organicTexCache = new Map<string, THREE.CanvasTexture>();

/** Procedural cel-illustrated organic surface texture (fur strokes, feather barbs, or scales). */
export function getOrganicTexture(kind: "fur" | "feather" | "scales", color: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `${kind}:${color}`;
  const hit = organicTexCache.get(key);
  if (hit) return hit;

  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);

  if (kind === "feather") {
    // Overlapping layered feather scallops + subtle dark shaft ribs
    ctx.strokeStyle = "rgba(29,29,31,0.22)";
    ctx.lineWidth = 2;
    for (let row = 0; row < 6; row++) {
      const y = row * 22;
      const off = (row % 2) * 16;
      for (let x = -16 + off; x < size + 16; x += 32) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1.5;
    for (let x = 8; x < size; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 3, size);
      ctx.stroke();
    }
  } else if (kind === "fur") {
    // Directional short brush tufts (light + dark ink strokes)
    for (let y = 4; y < size; y += 12) {
      for (let x = 4; x < size; x += 14) {
        const jx = ((x * 13 + y * 7) % 7) - 3;
        ctx.strokeStyle = (x + y) % 2 === 0 ? "rgba(29,29,31,0.16)" : "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + jx, y);
        ctx.lineTo(x + jx + 5, y + 6);
        ctx.stroke();
      }
    }
  } else if (kind === "scales") {
    ctx.strokeStyle = "rgba(29,29,31,0.2)";
    ctx.lineWidth = 2;
    for (let row = 0; row < 8; row++) {
      const y = row * 16;
      const off = (row % 2) * 10;
      for (let x = -10 + off; x < size + 10; x += 20) {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  organicTexCache.set(key, tex);
  return tex;
}

/** Sculpted inner wing airfoil (from shoulder x=0 outward to wrist x=len). */
function makeInnerWingGeo(len: number, chord: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, chord * 0.45);
  s.quadraticCurveTo(len * 0.5, chord * 0.52, len, chord * 0.36);
  s.lineTo(len, -chord * 0.42);
  s.quadraticCurveTo(len * 0.45, -chord * 0.48, 0, -chord * 0.35);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.025, 0);
  return geo;
}

/** Sculpted outer wing with fanned slotted primary wingtip feathers (classic vulture/eagle silhouette). */
function makeOuterWingGeo(len: number, chord: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, chord * 0.36);
  s.quadraticCurveTo(len * 0.55, chord * 0.34, len * 0.96, chord * 0.24);
  // 4 distinct slotted primary finger feathers along the wingtip
  s.lineTo(len * 1.08, chord * 0.14);
  s.lineTo(len * 0.82, chord * 0.06);
  s.lineTo(len * 1.04, -chord * 0.04);
  s.lineTo(len * 0.78, -chord * 0.12);
  s.lineTo(len * 0.94, -chord * 0.22);
  s.lineTo(len * 0.7, -chord * 0.28);
  s.lineTo(len * 0.8, -chord * 0.38);
  s.quadraticCurveTo(len * 0.4, -chord * 0.44, 0, -chord * 0.42);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.042, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.02, 0);
  return geo;
}

/** Fanned avian tail geometry (extends along -Z behind the bird). */
function makeBirdTailGeo(w: number, len: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.25, 0);
  s.lineTo(w * 0.25, 0);
  s.lineTo(w * 0.55, len);
  s.quadraticCurveTo(0, len * 1.14, -w * 0.55, len);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  return geo;
}

/** Broad, rounded porcine ear geometry (extends forward-outward from ear root). */
function makePigEarGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.045);
  s.quadraticCurveTo(0.08, -0.085, 0.165, -0.035);
  s.quadraticCurveTo(0.215, 0.0, 0.195, 0.055);
  s.quadraticCurveTo(0.145, 0.105, 0.055, 0.085);
  s.quadraticCurveTo(0.01, 0.06, 0, 0.045);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  geo.translate(0, 0, -0.011);
  return geo;
}

/** Glossy inked eye with warm sclera, dark pupil, and white specular catchlight (paired left/right). */
const AnimalEyes: React.FC<{
  positions: [[number, number, number], [number, number, number]];
  radius: number;
  eyeScaleY: number;
}> = ({ positions, radius, eyeScaleY }) => (
  <>
    {positions.map((pos, i) => {
      const side = pos[0] >= 0 ? 1 : -1;
      return (
        <group key={i} position={pos} scale={[1, eyeScaleY, 1]}>
          {/* Subtle dark eyelid rim */}
          <mesh position={[0, 0, -radius * 0.12]}>
            <sphereGeometry args={[radius * 1.12, 10, 8]} />
            <meshBasicMaterial color={INK} />
          </mesh>
          {/* Warm off-white sclera */}
          <mesh>
            <sphereGeometry args={[radius, 10, 8]} />
            <meshBasicMaterial color="#F7F4EC" />
          </mesh>
          {/* Prominent glossy dark pupil/iris */}
          <mesh position={[side * radius * 0.14, 0, radius * 0.45]}>
            <sphereGeometry args={[radius * 0.68, 10, 8]} />
            <meshBasicMaterial color={INK} />
          </mesh>
          {/* Crisp white catchlight dot */}
          <mesh position={[side * radius * 0.34, radius * 0.24, radius * 0.98]}>
            <sphereGeometry args={[radius * 0.24, 8, 6]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        </group>
      );
    })}
  </>
);

/** Articulated 2-joint wing bird rig (vultures, eagles, hawks, crows, owls, seagulls, pigeons). */
const BirdRig: React.FC<{
  preset: AnimalPreset;
  color: string;
  secondaryColor: string;
  kin: AnimalKinematicState;
}> = ({ preset, color, secondaryColor, kin }) => {
  const span = preset.wingspan ?? 2.1;
  const innerLen = span * 0.27;
  const outerLen = span * 0.29;
  const chord = 0.46;

  const innerGeo = useMemo(() => makeInnerWingGeo(innerLen, chord), [innerLen]);
  const outerGeo = useMemo(() => makeOuterWingGeo(outerLen, chord), [outerLen]);
  const tailGeo = useMemo(() => makeBirdTailGeo(0.58, 0.46), []);
  const featherTex = useMemo(() => getOrganicTexture("feather", color), [color]);
  const tipColor = preset.wingtipAccent ? "#E2DFD5" : color;
  const tipTex = useMemo(() => getOrganicTexture("feather", tipColor), [tipColor]);

  return (
    <group>
      {/* Sculpted aerodynamic torso (facing +Z) */}
      <Inked thickness={0.025}>
        <mesh scale={[0.92, 0.85 * kin.breathScaleY, 1.65]} castShadow>
          <sphereGeometry args={[0.24, 16, 12]} />
          <SurfaceMaterial kind="feather" color={featherTex ? "#FFFFFF" : color} map={featherTex ?? undefined} />
        </mesh>
      </Inked>

      {/* Curved neck + head + hooked/pointed beak + blinking catchlight eyes */}
      <group position={[0, 0.08, 0.34]} rotation={[kin.birdHeadPitch, 0, 0]}>
        <Inked thickness={0.02}>
          {/* Neck ruff / collar */}
          <mesh position={[0, -0.02, -0.02]} rotation={[0.45, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.15, 0.16, 12]} />
            <SurfaceMaterial kind="feather" color={color} />
          </mesh>
          {/* Head (bare red for turkey vulture, white for eagle, etc.) */}
          <mesh position={[0, 0.06, 0.12]} scale={[0.92, 0.88, 1.1]} castShadow>
            <sphereGeometry args={[0.135, 14, 12]} />
            <SurfaceMaterial kind="feather" color={secondaryColor} />
          </mesh>
          {/* Upper beak + lower mandible + hooked raptor tip */}
          <mesh position={[0, 0.048, 0.28]} rotation={[Math.PI / 2 + 0.16, 0, 0]} castShadow>
            <coneGeometry args={[0.052, 0.19, 10]} />
            <SurfaceMaterial kind="feather" color={preset.beakOrSnoutColor} />
          </mesh>
          <mesh position={[0, 0.012, 0.25]} rotation={[Math.PI / 2 + 0.05, 0, 0]} castShadow>
            <coneGeometry args={[0.036, 0.14, 8]} />
            <SurfaceMaterial kind="feather" color={preset.beakOrSnoutColor} />
          </mesh>
          {preset.beakStyle === "hooked" && (
            <mesh position={[0, -0.008, 0.355]} rotation={[Math.PI * 0.85, 0, 0]}>
              <coneGeometry args={[0.032, 0.095, 8]} />
              <SurfaceMaterial kind="feather" color={preset.beakOrSnoutColor} />
            </mesh>
          )}
        </Inked>
        <AnimalEyes
          positions={[[0.095, 0.09, 0.18], [-0.095, 0.09, 0.18]]}
          radius={0.032}
          eyeScaleY={kin.eyeScaleY}
        />
      </group>

      {/* Articulated 2-joint Left & Right Wings (shoulder -> wrist with slotted primaries) */}
      {([1, -1] as const).map(side => (
        <group key={side} scale={[side, 1, 1]} position={[0.14 * side, 0.06, 0.04]}>
          <group rotation={[0, 0, kin.wingInnerRot]}>
            <Inked thickness={0.02}>
              <mesh geometry={innerGeo} castShadow>
                <SurfaceMaterial kind="feather" color={featherTex ? "#FFFFFF" : color} map={featherTex ?? undefined} />
              </mesh>
            </Inked>
            {/* Outer wing hinged at the wrist */}
            <group position={[innerLen * 0.96, 0, 0]} rotation={[0, 0, kin.wingOuterRot]}>
              <Inked thickness={0.018}>
                <mesh geometry={outerGeo} castShadow>
                  <SurfaceMaterial kind="feather" color={tipTex ? "#FFFFFF" : tipColor} map={tipTex ?? undefined} />
                </mesh>
              </Inked>
            </group>
          </group>
        </group>
      ))}

      {/* Fanned tail feathers */}
      <group position={[0, 0.0, -0.34]} rotation={[kin.tailPitch, 0, 0]}>
        <Inked thickness={0.018}>
          <mesh geometry={tailGeo} castShadow>
            <SurfaceMaterial kind="feather" color={preset.beakStyle === "hooked" && secondaryColor === "#F5F2EB" ? secondaryColor : color} />
          </mesh>
        </Inked>
      </group>

      {/* Articulated legs + fanned 3-toe talons */}
      {([-0.08, 0.08] as const).map((tx, i) => (
        <group key={i} position={[tx, -0.18, -0.1]} rotation={[-0.75, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.022, 0.016, 0.18, 8]} />
            <SurfaceMaterial kind="feather" color={preset.beakOrSnoutColor} />
          </mesh>
          {([-0.28, 0, 0.28] as const).map((ang, ti) => (
            <mesh key={ti} position={[Math.sin(ang) * 0.03, -0.1, 0.035]} rotation={[Math.PI / 2, 0, -ang]}>
              <coneGeometry args={[0.01, 0.07, 6]} />
              <SurfaceMaterial kind="feather" color={preset.beakOrSnoutColor} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};

/** Realistic articulated canine rig (dog, wolf) with anatomical chest/waist, 2-segment bent legs, breed ear styles, optional harness, and snoutState ("intact" | "injured" | "healed"). */
const CanineRig: React.FC<{
  preset: AnimalPreset;
  spec: AnimalSpec;
  color: string;
  secondaryColor: string;
  kin: AnimalKinematicState;
}> = ({ preset, spec, color, secondaryColor, kin }) => {
  const furTex = useMemo(() => getOrganicTexture("fur", color), [color]);
  const earStyle = spec.earStyle ?? preset.earStyle ?? "floppy";
  const snoutState = spec.snoutState ?? "intact";
  const creamFur = "#EDE5D2";
  const innerEar = "#DFC7B8";
  const tongueColor = "#D97A82";
  const legH = 0.48;
  const isResting = kin.behavior === "lie_rest";
  const isSitting = kin.behavior === "sit_pant";
  const bodyY = isResting ? 0.22 : isSitting ? 0.56 : legH + 0.16;
  const bodyLen = 0.88;
  const bodyR = 0.21;

  return (
    <group rotation={[kin.torsoPitch, 0, 0]}>
      {/* Sculpted Anatomical Canine Torso: deep chest + tapered waist/loin + muscular rump + dorsal saddle */}
      <group position={[0, bodyY, 0]} scale={[1, kin.breathScaleY, 1]}>
        <Inked thickness={0.022}>
          {/* Deep ribcage / chest */}
          <mesh position={[0, 0.01, 0.22]} scale={[0.92, 1.06, 1.15]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Creamy-white chest ruff */}
          <mesh position={[0, -0.05, 0.34]} scale={[0.74, 0.88, 0.72]} castShadow>
            <sphereGeometry args={[bodyR * 0.86, 12, 10]} />
            <SurfaceMaterial kind="fur" color={creamFur} />
          </mesh>
          {/* Tapered waist / abdomen */}
          <mesh position={[0, 0.02, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[bodyR * 0.86, bodyR * 0.72, 0.42, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Muscular hindquarters / pelvis */}
          <mesh position={[0, 0.01, -0.28]} scale={[0.88, 0.94, 1.05]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.9, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Distinct dark dorsal saddle patch across the back (Aspin / Shepherd-mix coat) */}
          <mesh position={[0, bodyR * 0.46, -0.04]} scale={[0.86, 0.56, 1.55]} castShadow>
            <sphereGeometry args={[bodyR * 0.82, 12, 10]} />
            <SurfaceMaterial kind="fur" color={secondaryColor} />
          </mesh>
          {/* Optional Collar & Chest Harness (e.g. Kabang's crimson harness) */}
          {spec.collarColor && (
            <group>
              <mesh position={[0, 0.04, 0.36]} rotation={[0.55, 0, 0]} castShadow>
                <torusGeometry args={[bodyR * 0.78, 0.026, 8, 18]} />
                <SurfaceMaterial kind="fur" color={spec.collarColor} />
              </mesh>
              <mesh position={[0, 0.01, 0.14]} rotation={[0, 0, 0]} castShadow>
                <torusGeometry args={[bodyR * 0.96, 0.024, 8, 18]} />
                <SurfaceMaterial kind="fur" color={spec.collarColor} />
              </mesh>
            </group>
          )}
        </Inked>
      </group>

      {/* 2 Front Legs: muscular shoulder + slender forearm + rounded multi-toe paw */}
      {([
        { key: "FL", side: 1, rot: kin.legFL },
        { key: "FR", side: -1, rot: kin.legFR },
      ] as const).map(leg => (
        <group
          key={leg.key}
          position={[leg.side * bodyR * 0.58, isResting ? 0.14 : legH, bodyLen * 0.3]}
          rotation={[leg.rot, 0, 0]}
        >
          <Inked thickness={0.016}>
            {/* Upper shoulder */}
            <mesh position={[0, -legH * 0.24, 0.01]} rotation={[-0.12, 0, 0]} castShadow>
              <cylinderGeometry args={[0.068, 0.052, legH * 0.48, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Slender forearm */}
            <mesh position={[0, -legH * 0.66, 0.03]} rotation={[0.06, 0, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.038, legH * 0.46, 10]} />
              <SurfaceMaterial kind="fur" color={creamFur} />
            </mesh>
            {/* Rounded canine paw */}
            <mesh position={[0, -legH * 0.92, 0.065]} scale={[1.0, 0.62, 1.38]} castShadow>
              <sphereGeometry args={[0.052, 10, 8]} />
              <SurfaceMaterial kind="fur" color={creamFur} />
            </mesh>
          </Inked>
        </group>
      ))}

      {/* 2 Hind Legs: muscular thigh + angled canine hock/shin + rounded hind paw */}
      {([
        { key: "RL", side: 1, rot: kin.legRL },
        { key: "RR", side: -1, rot: kin.legRR },
      ] as const).map(leg => (
        <group
          key={leg.key}
          position={[leg.side * bodyR * 0.56, isResting ? 0.14 : legH, -bodyLen * 0.32]}
          rotation={[leg.rot, 0, 0]}
        >
          <Inked thickness={0.016}>
            {/* Muscular upper thigh */}
            <mesh position={[0, -legH * 0.22, -0.02]} rotation={[0.28, 0, 0]} castShadow>
              <capsuleGeometry args={[0.068, legH * 0.26, 6, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Angled lower hock / metatarsus */}
            <mesh position={[0, -legH * 0.65, -0.05]} rotation={[-0.24, 0, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.036, legH * 0.48, 10]} />
              <SurfaceMaterial kind="fur" color={creamFur} />
            </mesh>
            {/* Rounded hind paw */}
            <mesh position={[0, -legH * 0.92, 0.01]} scale={[1.0, 0.62, 1.35]} castShadow>
              <sphereGeometry args={[0.05, 10, 8]} />
              <SurfaceMaterial kind="fur" color={creamFur} />
            </mesh>
          </Inked>
        </group>
      ))}

      {/* Articulated Neck + Sculpted Canine Head + Snout State + Expressive Ears + Amber Eyes */}
      <group position={[0, bodyY + 0.1, bodyLen * 0.42]} rotation={[kin.neckPitch, 0, 0]}>
        <group rotation={[kin.headNod, 0, 0]}>
          <Inked thickness={0.02}>
            {/* Muscular angled neck */}
            <mesh position={[0, 0.04, 0.02]} rotation={[0.42, 0, 0]} castShadow>
              <cylinderGeometry args={[0.105, 0.145, 0.28, 12]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Sculpted canine cranium */}
            <mesh position={[0, 0.14, 0.15]} scale={[0.96, 0.92, 1.08]} castShadow>
              <sphereGeometry args={[0.165, 14, 12]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Subtle cream lower-jaw cheek blend (sleek canine contour, never puffy) */}
            {([-1, 1] as const).map(s => (
              <mesh key={s} position={[s * 0.07, 0.085, 0.175]} scale={[0.62, 0.56, 0.88]}>
                <sphereGeometry args={[0.072, 10, 8]} />
                <SurfaceMaterial kind="fur" color={creamFur} />
              </mesh>
            ))}

            {/* Snout / Muzzle State: intact vs injured (missing upper snout) vs healed (closed skin flap + 2 nostrils) */}
            {snoutState === "intact" && (
              <group position={[0, 0.095, 0.31]}>
                {/* Tapered upper canine muzzle bridge */}
                <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2 + 0.08, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.056, 0.096, 0.21, 12]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                {/* Cream lower jaw / chin */}
                <mesh position={[0, -0.045, -0.01]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.044, 0.075, 0.17, 10]} />
                  <SurfaceMaterial kind="fur" color={creamFur} />
                </mesh>
                {/* Sculpted wet canine nose */}
                <mesh position={[0, 0.036, 0.105]} scale={[1.18, 0.86, 0.92]}>
                  <sphereGeometry args={[0.038, 10, 8]} />
                  <meshBasicMaterial color={INK} />
                </mesh>
              </group>
            )}

            {snoutState === "injured" && (
              <group position={[0, 0.08, 0.26]}>
                {/* Missing upper snout: blunt sloped face below eyes with tasteful recessed pink-rose wound plane */}
                <mesh position={[0, 0.015, 0.02]} scale={[0.92, 0.68, 0.35]}>
                  <sphereGeometry args={[0.085, 10, 8]} />
                  <SurfaceMaterial kind="fur" color="#C46A6A" />
                </mesh>
                {/* Exposed protruding lower jaw (upper snout sheared off) */}
                <mesh position={[0, -0.055, 0.06]} rotation={[Math.PI / 2 + 0.12, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.044, 0.072, 0.16, 10]} />
                  <SurfaceMaterial kind="fur" color={creamFur} />
                </mesh>
                {/* Soft pink tongue resting on lower jaw */}
                <mesh position={[0, -0.035, 0.11]} scale={[0.72, 0.32, 1.15]}>
                  <sphereGeometry args={[0.042, 8, 6]} />
                  <SurfaceMaterial kind="fur" color={tongueColor} />
                </mesh>
              </group>
            )}

            {snoutState === "healed" && (
              <group position={[0, 0.08, 0.26]}>
                {/* Missing upper snout: smoothly closed tan-furred skin flap (NO prosthetic snout) */}
                <mesh position={[0, 0.02, 0.025]} scale={[0.96, 0.76, 0.48]} castShadow>
                  <sphereGeometry args={[0.092, 12, 10]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                {/* Two permanent open nostrils formed by UC Davis surgeons */}
                {([-0.034, 0.034] as const).map((nx, i) => (
                  <mesh key={i} position={[nx, 0.028, 0.066]} scale={[0.85, 1.15, 0.5]}>
                    <sphereGeometry args={[0.016, 8, 6]} />
                    <meshBasicMaterial color={INK} />
                  </mesh>
                ))}
                {/* Lower jaw + happy pink tongue below */}
                <mesh position={[0, -0.055, 0.055]} rotation={[Math.PI / 2 + 0.1, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.044, 0.072, 0.15, 10]} />
                  <SurfaceMaterial kind="fur" color={creamFur} />
                </mesh>
                <mesh position={[0, -0.036, 0.105]} scale={[0.7, 0.3, 1.1]}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                  <SurfaceMaterial kind="fur" color={tongueColor} />
                </mesh>
              </group>
            )}
          </Inked>

          {/* Expressive Articulated Canine Ears (rounded-tip dog ear leather — never sharp cat cones) */}
          {([-1, 1] as const).map(side => (
            <group
              key={side}
              position={[side * 0.145, 0.22, 0.11]}
              rotation={[
                earStyle === "floppy" ? 0.26 + kin.earFlop : 0.18 + kin.earFlop * 0.35,
                side * 0.24,
                side * (earStyle === "floppy" ? -0.78 - kin.earFlop * 0.45 : -0.56 - kin.earFlop * 0.25),
              ]}
            >
              <Inked thickness={0.015}>
                {earStyle === "perked" || earStyle === "semi-erect" ? (
                  <group>
                    {/* Broad rounded-tip canine ear flap (German Shepherd / Aspin shape, soft rounded tip) */}
                    <mesh position={[0, 0.065, 0]} scale={[0.92, 1.0, 0.42]} castShadow>
                      <capsuleGeometry args={[0.056, 0.11, 6, 10]} />
                      <SurfaceMaterial kind="fur" color={color} />
                    </mesh>
                    {/* Slight soft dog ear-tip fold */}
                    <mesh position={[side * 0.02, 0.135, 0.018]} rotation={[0.45, 0, side * -0.35]} scale={[0.78, 0.65, 0.38]} castShadow>
                      <sphereGeometry args={[0.054, 10, 8]} />
                      <SurfaceMaterial kind="fur" color={color} />
                    </mesh>
                    {/* Pale pink-cream inner ear recess */}
                    <mesh position={[0, 0.06, 0.018]} scale={[0.56, 0.72, 0.28]}>
                      <capsuleGeometry args={[0.044, 0.08, 6, 8]} />
                      <SurfaceMaterial kind="fur" color={innerEar} />
                    </mesh>
                  </group>
                ) : (
                  <mesh position={[0, -0.075, 0.025]} scale={[0.54, 1.25, 0.52]} castShadow>
                    <capsuleGeometry args={[0.062, 0.11, 6, 10]} />
                    <SurfaceMaterial kind="fur" color={secondaryColor} />
                  </mesh>
                )}
              </Inked>
            </group>
          ))}

          {/* Expressive Warm Amber-Brown Canine Eyes with Catchlight */}
          {([[0.086, 0.18, 0.275], [-0.086, 0.18, 0.275]] as Array<[number, number, number]>).map((pos, i) => (
            <group key={i} position={pos} scale={[1, kin.eyeScaleY, 1]}>
              <mesh>
                <sphereGeometry args={[0.036, 10, 8]} />
                <meshBasicMaterial color="#6B3E1C" />
              </mesh>
              <mesh position={[0, 0, 0.018]}>
                <sphereGeometry args={[0.024, 10, 8]} />
                <meshBasicMaterial color={INK} />
              </mesh>
              <mesh position={[pos[0] > 0 ? 0.012 : -0.012, 0.012, 0.034]}>
                <sphereGeometry args={[0.011, 8, 6]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Articulated Curved Bushy Canine Tail (dark/tan base + creamy-white upturned tip) */}
      <group position={[0, bodyY + 0.06, -bodyLen * 0.44]} rotation={[0.35, kin.tailWag, 0]}>
        <Inked thickness={0.015}>
          <mesh position={[0, 0.09, -0.11]} rotation={[-0.68, 0, 0]} castShadow>
            <capsuleGeometry args={[0.048, 0.18, 6, 10]} />
            <SurfaceMaterial kind="fur" color={secondaryColor} />
          </mesh>
          <mesh position={[0, 0.21, -0.2]} rotation={[-0.25, 0, 0]} castShadow>
            <capsuleGeometry args={[0.038, 0.15, 6, 10]} />
            <SurfaceMaterial kind="fur" color={creamFur} />
          </mesh>
        </Inked>
      </group>
    </group>
  );
};

/** Realistic articulated porcine rig (medieval & domestic pig/sow) with muscular shoulders/hams, bristly dorsal ridge, sculpted tapered snout with nasal disc & nostrils, cheek jowls, forward-folded leaf ears, 2-segment legs with cloven trotters, and tufted tail. */
const PorcineRig: React.FC<{
  preset: AnimalPreset;
  color: string;
  secondaryColor: string;
  kin: AnimalKinematicState;
}> = ({ color, secondaryColor, kin }) => {
  const furTex = useMemo(() => getOrganicTexture("fur", color), [color]);
  const earGeo = useMemo(() => makePigEarGeo(), []);
  const palette = useMemo(() => {
    const base = new THREE.Color(color);
    const sec = new THREE.Color(secondaryColor);
    const snoutDisc = base.clone().lerp(new THREE.Color("#C48A82"), 0.36).getStyle();
    const belly = base.clone().lerp(new THREE.Color("#D8C8BA"), 0.22).getStyle();
    const innerEar = base.clone().lerp(new THREE.Color("#CFA399"), 0.42).getStyle();
    const bristle = sec.clone().lerp(new THREE.Color("#2A2420"), 0.35).getStyle();
    return { snoutDisc, belly, innerEar, bristle, hoof: "#2B2624", tusk: "#EDE4D0" };
  }, [color, secondaryColor]);

  const legH = 0.34;
  const bodyY = legH + 0.21;
  const bodyLen = 0.96;
  const bodyR = 0.285;

  return (
    <group rotation={[kin.torsoPitch, 0, 0]}>
      {/* Sculpted Anatomical Porcine Torso: heavy withers/shoulders + deep barrel + full hams + smooth dorsal ridge */}
      <group position={[0, bodyY, 0]} scale={[1, kin.breathScaleY, 1]}>
        <Inked thickness={0.018} creases={false}>
          {/* Heavy muscular fore-shoulder / withers */}
          <mesh position={[0, 0.03, 0.22]} scale={[0.96, 1.04, 1.05]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.98, 16, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Deep rounded barrel ribcage */}
          <mesh position={[0, 0.01, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[bodyR * 0.96, bodyR * 0.98, 0.48, 16]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Full rounded hindquarters / hams */}
          <mesh position={[0, 0.02, -0.26]} scale={[0.98, 1.02, 1.04]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.96, 16, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
        </Inked>
        {/* Soft shading details kept outside Inked so they blend smoothly with zero jagged inner outline seams */}
        <mesh position={[0, -bodyR * 0.38, 0.0]} scale={[0.78, 0.56, 1.42]}>
          <sphereGeometry args={[bodyR * 0.78, 12, 10]} />
          <SurfaceMaterial kind="fur" color={palette.belly} />
        </mesh>
        <mesh position={[0, bodyR * 0.38, 0.04]} scale={[0.84, 0.52, 1.38]}>
          <sphereGeometry args={[bodyR * 0.78, 12, 10]} />
          <SurfaceMaterial kind="fur" color={secondaryColor} />
        </mesh>
        {/* Smooth low-profile bristly dorsal spine ridge (no jagged floating triangles) */}
        <mesh position={[0, bodyR * 0.94, 0.08]} rotation={[Math.PI / 2 - 0.06, 0, 0]} scale={[0.42, 1.0, 0.55]}>
          <capsuleGeometry args={[0.065, 0.46, 6, 10]} />
          <SurfaceMaterial kind="fur" color={palette.bristle} />
        </mesh>
      </group>

      {/* 2 Front Legs: muscular shoulder + tapered forearm + split dark cloven trotters */}
      {([
        { key: "FL", side: 1, rot: kin.legFL },
        { key: "FR", side: -1, rot: kin.legFR },
      ] as const).map(leg => (
        <group key={leg.key} position={[leg.side * bodyR * 0.56, legH, bodyLen * 0.28]} rotation={[leg.rot, 0, 0]}>
          <Inked thickness={0.014} creases={false}>
            {/* Upper shoulder / foreleg */}
            <mesh position={[0, -legH * 0.24, 0.01]} rotation={[-0.1, 0, 0]} castShadow>
              <cylinderGeometry args={[0.088, 0.062, legH * 0.5, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Slender lower cannon / pastern */}
            <mesh position={[0, -legH * 0.64, 0.02]} rotation={[0.08, 0, 0]} castShadow>
              <cylinderGeometry args={[0.054, 0.042, legH * 0.42, 10]} />
              <SurfaceMaterial kind="fur" color={secondaryColor} />
            </mesh>
            {/* Split cloven front trotter (two distinct dark hooves) */}
            {([-0.022, 0.022] as const).map((tx, ti) => (
              <mesh key={ti} position={[tx, -legH * 0.91, 0.036]} rotation={[0.16, 0, 0]} scale={[0.85, 1, 1.25]} castShadow>
                <cylinderGeometry args={[0.018, 0.024, legH * 0.22, 8]} />
                <SurfaceMaterial kind="fur" color={palette.hoof} />
              </mesh>
            ))}
          </Inked>
        </group>
      ))}

      {/* 2 Hind Legs: full muscular ham/thigh + angled hock + split dark cloven trotters */}
      {([
        { key: "RL", side: 1, rot: kin.legRL },
        { key: "RR", side: -1, rot: kin.legRR },
      ] as const).map(leg => (
        <group key={leg.key} position={[leg.side * bodyR * 0.56, legH, -bodyLen * 0.28]} rotation={[leg.rot, 0, 0]}>
          <Inked thickness={0.014} creases={false}>
            {/* Full rounded upper ham / thigh */}
            <mesh position={[0, -legH * 0.14, -0.02]} scale={[0.92, 1.15, 1.18]} castShadow>
              <sphereGeometry args={[0.105, 12, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Tapered hock & lower hind shin */}
            <mesh position={[0, -legH * 0.58, -0.03]} rotation={[0.22, 0, 0]} castShadow>
              <cylinderGeometry args={[0.058, 0.042, legH * 0.52, 10]} />
              <SurfaceMaterial kind="fur" color={secondaryColor} />
            </mesh>
            {/* Split cloven hind trotter */}
            {([-0.022, 0.022] as const).map((tx, ti) => (
              <mesh key={ti} position={[tx, -legH * 0.91, 0.015]} rotation={[0.16, 0, 0]} scale={[0.85, 1, 1.25]} castShadow>
                <cylinderGeometry args={[0.018, 0.024, legH * 0.22, 8]} />
                <SurfaceMaterial kind="fur" color={palette.hoof} />
              </mesh>
            ))}
          </Inked>
        </group>
      ))}

      {/* Sculpted Porcine Neck + Head + Cheek Jowls + Tapered Snout + Nasal Disc + Folded Leaf Ears */}
      <group position={[0, bodyY + 0.04, bodyLen * 0.4]} rotation={[kin.neckPitch, 0, 0]}>
        <group rotation={[kin.headNod, 0, 0]}>
          <Inked thickness={0.016} creases={false}>
            {/* Thick muscular porcine neck */}
            <mesh position={[0, 0.01, 0.02]} rotation={[0.95, 0, 0]} castShadow>
              <cylinderGeometry args={[bodyR * 0.66, bodyR * 0.84, 0.24, 14]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Broad sloping cranium */}
            <mesh position={[0, 0.05, 0.16]} scale={[0.92, 0.9, 1.12]} castShadow>
              <sphereGeometry args={[bodyR * 0.74, 16, 12]} />
              <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
            </mesh>
            {/* Tapered conical porcine snout bridging cranium to nasal disc */}
            <mesh position={[0, 0.01, 0.34]} rotation={[Math.PI / 2 + 0.16, 0, 0]} scale={[1.04, 1, 0.92]} castShadow>
              <cylinderGeometry args={[0.072, 0.128, 0.22, 14]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Lower jaw tucked under snout */}
            <mesh position={[0, -0.078, 0.27]} rotation={[0.12, 0, 0]} scale={[0.85, 0.56, 1.18]} castShadow>
              <sphereGeometry args={[0.1, 10, 8]} />
              <SurfaceMaterial kind="fur" color={palette.belly} />
            </mesh>
          </Inked>

          {/* Soft cheek jowls & leathery nasal disc outside Inked so zero black seam rings slice across the face/snout */}
          {([-1, 1] as const).map(side => (
            <mesh key={side} position={[side * 0.105, -0.04, 0.17]} scale={[0.82, 0.84, 1.02]}>
              <sphereGeometry args={[0.108, 12, 10]} />
              <SurfaceMaterial kind="fur" color={palette.belly} />
            </mesh>
          ))}
          <mesh position={[0, -0.006, 0.454]} rotation={[Math.PI / 2 + 0.1, 0, 0]} scale={[1.16, 1, 0.92]} castShadow>
            <cylinderGeometry args={[0.076, 0.08, 0.044, 16]} />
            <SurfaceMaterial kind="fur" color={palette.snoutDisc} />
          </mesh>
          {/* Subtle small medieval sow lower tusks */}
          {([-1, 1] as const).map(side => (
            <mesh key={side} position={[side * 0.068, -0.055, 0.335]} rotation={[0.45, 0, -side * 0.35]}>
              <coneGeometry args={[0.013, 0.045, 6]} />
              <SurfaceMaterial kind="fur" color={palette.tusk} />
            </mesh>
          ))}

          {/* Twin angled oval pig nostrils on the nasal disc */}
          {([-0.032, 0.032] as const).map((nx, i) => (
            <mesh
              key={i}
              position={[nx, -0.002, 0.476]}
              rotation={[0, 0, nx < 0 ? 0.18 : -0.18]}
              scale={[0.78, 1.15, 0.5]}
            >
              <sphereGeometry args={[0.019, 8, 6]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          ))}

          {/* Broad Forward-Drooping Rounded Porcine Ears (ExtrudeGeometry leaf-flap silhouette) */}
          {([-1, 1] as const).map(side => (
            <group
              key={side}
              position={[side * 0.145, 0.175, 0.13]}
              rotation={[0.32 + kin.earFlop * 0.65, side * (-0.52), side * (-0.28 - kin.earFlop * 0.4)]}
              scale={[side, 1, 1]}
            >
              <Inked thickness={0.012} creases={false}>
                <mesh geometry={earGeo} castShadow>
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
              </Inked>
              {/* Warm inner ear lining */}
              <mesh position={[0.085, -0.005, 0.015]} scale={[0.72, 0.68, 0.35]}>
                <sphereGeometry args={[0.075, 10, 8]} />
                <SurfaceMaterial kind="fur" color={palette.innerEar} />
              </mesh>
            </group>
          ))}

          {/* Expressive Porcine Eyes positioned cleanly proud of cranium surface */}
          <AnimalEyes
            positions={[
              [0.148, 0.095, 0.305],
              [-0.148, 0.095, 0.305],
            ]}
            radius={0.038}
            eyeScaleY={kin.eyeScaleY}
          />
        </group>
      </group>

      {/* Realistic Tapered Curly Porcine Tail with Bristle Tuft */}
      <group position={[0, bodyY + 0.08, -bodyLen * 0.48]} rotation={[0.35, kin.tailWag, 0]}>
        <Inked thickness={0.012} creases={false}>
          <mesh position={[0, 0.035, -0.055]} rotation={[0.35, 0, 0]} castShadow>
            <torusGeometry args={[0.058, 0.018, 8, 14, Math.PI * 1.45]} />
            <SurfaceMaterial kind="fur" color={color} />
          </mesh>
          {/* Dark bristle tassel at tail tip */}
          <mesh position={[0.02, 0.01, -0.105]} rotation={[-0.6, 0, 0.3]}>
            <coneGeometry args={[0.022, 0.06, 6]} />
            <SurfaceMaterial kind="fur" color={palette.bristle} />
          </mesh>
        </Inked>
      </group>
    </group>
  );
};

/**
 * Dedicated anatomical 3D equine rig for `species: "horse"` and mounted cavalry.
 * Features a tall arched muscular neck, dorsal flowing horsehair mane + forelock (never a lion ruff),
 * elongated sloped equine head with sculpted muzzle/nostrils/jaw, slender 3-segment hoofed legs grounded at y = 0,
 * flowing horsehair tail, and optional warhorse tack (`saddle`, `bridle`, `bardingColor`).
 */
export const EquineRig: React.FC<{
  color: string;
  secondaryColor: string;
  kin?: AnimalKinematicState;
  gaitOverride?: EquineGaitKinematics;
  tack?: boolean;
  saddleColor?: string;
  bardingColor?: string;
}> = ({
  color,
  secondaryColor,
  kin,
  gaitOverride,
  tack = false,
  saddleColor = "#5C3A24",
  bardingColor,
}) => {
  const furTex = useMemo(() => getOrganicTexture("fur", color), [color]);
  const legH = 0.56;
  const bodyY = legH + 0.17;
  const bodyLen = 0.94;
  const bodyR = 0.21;
  const hoofColor = "#1F1D1B";
  const maneColor = secondaryColor;

  const legFL = gaitOverride ? gaitOverride.legFL : (kin?.legFL ?? 0);
  const legFR = gaitOverride ? gaitOverride.legFR : (kin?.legFR ?? 0);
  const legRL = gaitOverride ? gaitOverride.legRL : (kin?.legRL ?? 0);
  const legRR = gaitOverride ? gaitOverride.legRR : (kin?.legRR ?? 0);
  const torsoPitch = gaitOverride ? gaitOverride.torsoPitch : (kin?.torsoPitch ?? 0);
  const neckPitch = gaitOverride ? gaitOverride.neckPitch : (kin?.neckPitch ?? 0);
  const headNod = gaitOverride ? gaitOverride.headNod : (kin?.headNod ?? 0);
  const tailSway = gaitOverride ? gaitOverride.tailSway : (kin?.tailWag ?? 0);
  const bounceY = gaitOverride ? gaitOverride.bounceY : 0;
  const breathScaleY = kin?.breathScaleY ?? 1;

  const legSpecs: Array<{ key: string; pos: [number, number, number]; rot: number; isFront: boolean }> = [
    { key: "FL", pos: [bodyR * 0.56, legH, bodyLen * 0.34], rot: legFL, isFront: true },
    { key: "FR", pos: [-bodyR * 0.56, legH, bodyLen * 0.34], rot: legFR, isFront: true },
    { key: "RL", pos: [bodyR * 0.56, legH, -bodyLen * 0.34], rot: legRL, isFront: false },
    { key: "RR", pos: [-bodyR * 0.56, legH, -bodyLen * 0.34], rot: legRR, isFront: false },
  ];

  return (
    <group position={[0, bounceY, 0]} rotation={[torsoPitch, 0, 0]}>
      {/* Sculpted equine torso: deep barrel chest + withers + muscular hindquarters (facing +Z) */}
      <group position={[0, bodyY, 0]} scale={[1, breathScaleY, 1]}>
        <Inked thickness={0.022}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[bodyR * 0.92, bodyLen * 0.48, 8, 16]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          <mesh position={[0, 0.035, bodyLen * 0.25]} scale={[0.92, 1.12, 1.06]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 1.02, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          <mesh position={[0, 0.02, -bodyLen * 0.26]} scale={[0.94, 1.04, 1.1]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.98, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
        </Inked>

        {bardingColor && (
          <Inked thickness={0.016}>
            <mesh position={[0, -0.04, 0.02]} scale={[1.05, 0.92, 1.04]} castShadow>
              <boxGeometry args={[bodyR * 2.02, bodyR * 1.25, bodyLen * 0.86]} />
              <SurfaceMaterial kind="fabric" color={bardingColor} />
            </mesh>
          </Inked>
        )}

        {tack && (
          <group position={[0, bodyR * 0.72, -0.02]}>
            <Inked thickness={0.015}>
              <mesh position={[0, -0.02, 0]} castShadow>
                <boxGeometry args={[bodyR * 1.85, 0.06, 0.46]} />
                <SurfaceMaterial kind="fabric" color={bardingColor ?? "#8C221E"} />
              </mesh>
              <mesh position={[0, 0.03, 0]} castShadow>
                <boxGeometry args={[bodyR * 1.45, 0.07, 0.36]} />
                <SurfaceMaterial kind="wood" color={saddleColor} />
              </mesh>
              <mesh position={[0, 0.08, 0.14]} castShadow>
                <boxGeometry args={[bodyR * 1.1, 0.09, 0.08]} />
                <SurfaceMaterial kind="wood" color={saddleColor} />
              </mesh>
              <mesh position={[0, 0.09, -0.15]} castShadow>
                <boxGeometry args={[bodyR * 1.2, 0.11, 0.08]} />
                <SurfaceMaterial kind="wood" color={saddleColor} />
              </mesh>
              {([-1, 1] as const).map(side => (
                <mesh key={side} position={[side * bodyR * 0.96, -0.18, 0.02]}>
                  <boxGeometry args={[0.025, 0.34, 0.035]} />
                  <SurfaceMaterial kind="wood" color={saddleColor} />
                </mesh>
              ))}
            </Inked>
          </group>
        )}
      </group>

      {legSpecs.map(leg => {
        const lowerBend = leg.isFront ? Math.max(0, -leg.rot * 0.45) : Math.max(0, leg.rot * 0.35);
        return (
          <group key={leg.key} position={leg.pos} rotation={[leg.rot, 0, 0]}>
            <Inked thickness={0.016}>
              <mesh position={[0, -legH * 0.22, 0]} castShadow>
                <cylinderGeometry args={[bodyR * 0.32, bodyR * 0.18, legH * 0.44, 10]} />
                <SurfaceMaterial kind="fur" color={color} />
              </mesh>
              <group position={[0, -legH * 0.44, 0]} rotation={[lowerBend, 0, 0]}>
                <mesh castShadow>
                  <sphereGeometry args={[bodyR * 0.17, 8, 8]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                <mesh position={[0, -legH * 0.24, 0]} castShadow>
                  <cylinderGeometry args={[bodyR * 0.145, bodyR * 0.12, legH * 0.42, 10]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                <mesh position={[0, -legH * 0.45, -0.008]}>
                  <sphereGeometry args={[bodyR * 0.135, 8, 6]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                <mesh position={[0, -legH * 0.52, 0.018]} scale={[1, 0.72, 1.28]} castShadow>
                  <cylinderGeometry args={[bodyR * 0.13, bodyR * 0.18, legH * 0.16, 10]} />
                  <SurfaceMaterial kind="wood" color={hoofColor} />
                </mesh>
              </group>
            </Inked>
          </group>
        );
      })}

      {/* Tall Arched Muscular Equine Neck + Flowing Dorsal Mane + Sculpted Equine Head */}
      <group position={[0, bodyY + 0.08, bodyLen * 0.36]} rotation={[neckPitch, 0, 0]}>
        <Inked thickness={0.02}>
          <mesh position={[0, 0.16, 0.1]} rotation={[0.52, 0, 0]} castShadow>
            <cylinderGeometry args={[bodyR * 0.46, bodyR * 0.7, 0.38, 12]} />
            <SurfaceMaterial kind="fur" color={color} />
          </mesh>
          <mesh position={[0, 0.35, 0.19]} rotation={[0.78, 0, 0]} castShadow>
            <cylinderGeometry args={[bodyR * 0.38, bodyR * 0.48, 0.24, 12]} />
            <SurfaceMaterial kind="fur" color={color} />
          </mesh>
          {[
            [0.08, -0.02, 0.16],
            [0.2, 0.04, 0.18],
            [0.32, 0.1, 0.17],
            [0.42, 0.15, 0.14],
          ].map(([my, mz, mh], idx) => (
            <mesh key={idx} position={[0, my, mz]} rotation={[-0.45, 0, 0]} scale={[0.45, 1, 1]} castShadow>
              <coneGeometry args={[0.075, mh, 6]} />
              <SurfaceMaterial kind="fur" color={maneColor} />
            </mesh>
          ))}
        </Inked>

        <group position={[0, 0.43, 0.24]} rotation={[0.38 + headNod, 0, 0]}>
          <Inked thickness={0.018}>
            <mesh position={[0, 0.02, 0.02]} scale={[0.78, 0.92, 1.15]} castShadow>
              <sphereGeometry args={[bodyR * 0.62, 12, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            <mesh position={[0, -0.03, 0.19]} rotation={[Math.PI / 2 + 0.14, 0, 0]} scale={[0.76, 1, 0.92]} castShadow>
              <cylinderGeometry args={[0.056, 0.095, 0.28, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            <mesh position={[0, -0.05, 0.32]} scale={[0.85, 0.82, 0.85]} castShadow>
              <sphereGeometry args={[0.064, 10, 8]} />
              <SurfaceMaterial kind="fur" color={maneColor} />
            </mesh>
            <mesh position={[0, 0.11, 0.07]} rotation={[0.75, 0, 0]} scale={[0.55, 1, 0.6]}>
              <coneGeometry args={[0.048, 0.12, 6]} />
              <SurfaceMaterial kind="fur" color={maneColor} />
            </mesh>
            {([-1, 1] as const).map(side => (
              <mesh key={side} position={[side * 0.065, 0.14, -0.02]} rotation={[0.18, 0, -side * 0.18]} scale={[0.6, 1, 0.5]} castShadow>
                <coneGeometry args={[0.045, 0.14, 6]} />
                <SurfaceMaterial kind="fur" color={color} />
              </mesh>
            ))}
          </Inked>
          {([-0.028, 0.028] as const).map((nx, i) => (
            <mesh key={i} position={[nx, -0.045, 0.365]}>
              <sphereGeometry args={[0.012, 6, 6]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          ))}
          {([-1, 1] as const).map(side => (
            <group key={side} position={[side * 0.092, 0.035, 0.085]}>
              <mesh>
                <sphereGeometry args={[0.024, 8, 8]} />
                <meshBasicMaterial color={INK} />
              </mesh>
              <mesh position={[side * 0.014, 0.008, 0.012]}>
                <sphereGeometry args={[0.008, 6, 6]} />
                <meshBasicMaterial color="#F8FAFC" />
              </mesh>
            </group>
          ))}
          {tack && (
            <group>
              <mesh position={[0, -0.035, 0.25]} rotation={[0.14, 0, 0]}>
                <torusGeometry args={[0.068, 0.01, 6, 14]} />
                <SurfaceMaterial kind="wood" color={saddleColor} />
              </mesh>
              <mesh position={[0, 0.04, 0.08]} rotation={[0.4, 0, 0]}>
                <torusGeometry args={[0.095, 0.01, 6, 14]} />
                <SurfaceMaterial kind="wood" color={saddleColor} />
              </mesh>
            </group>
          )}
        </group>
      </group>

      <group position={[0, bodyY + 0.04, -bodyLen * 0.44]} rotation={[-0.35 + Math.abs(tailSway) * 0.35, tailSway, 0]}>
        <Inked thickness={0.016}>
          <mesh position={[0, -0.14, -0.06]} rotation={[-0.35, 0, 0]} castShadow>
            <cylinderGeometry args={[0.038, 0.062, 0.28, 8]} />
            <SurfaceMaterial kind="fur" color={maneColor} />
          </mesh>
          <mesh position={[0, -0.34, -0.12]} rotation={[-0.18, 0, 0]} castShadow>
            <coneGeometry args={[0.068, 0.32, 8]} />
            <SurfaceMaterial kind="fur" color={maneColor} />
          </mesh>
        </Inked>
      </group>
    </group>
  );
};

/** Articulated 4-legged quadruped rig (cow, sheep, bear, deer, cat, lion, elephant). */
const QuadrupedRig: React.FC<{
  preset: AnimalPreset;
  color: string;
  secondaryColor: string;
  kin: AnimalKinematicState;
}> = ({ preset, color, secondaryColor, kin }) => {
  const furTex = useMemo(() => getOrganicTexture("fur", color), [color]);
  const isStout = preset.snoutStyle === "pig" || preset.snoutStyle === "bovine" || preset.snoutStyle === "trunk";
  const legH = isStout ? 0.34 : 0.44;
  const bodyY = legH + 0.16;
  const bodyLen = isStout ? 0.88 : 0.84;
  const bodyR = isStout ? 0.27 : 0.21;

  const legSpecs: Array<{ key: string; pos: [number, number, number]; rot: number }> = [
    { key: "FL", pos: [bodyR * 0.58, legH, bodyLen * 0.32], rot: kin.legFL },
    { key: "FR", pos: [-bodyR * 0.58, legH, bodyLen * 0.32], rot: kin.legFR },
    { key: "RL", pos: [bodyR * 0.58, legH, -bodyLen * 0.32], rot: kin.legRL },
    { key: "RR", pos: [-bodyR * 0.58, legH, -bodyLen * 0.32], rot: kin.legRR },
  ];

  return (
    <group rotation={[kin.torsoPitch, 0, 0]}>
      {/* Sculpted 3-part anatomical torso: deep chest/withers + tapered waist + rounded haunches (facing +Z) */}
      <group position={[0, bodyY, 0]} scale={[1, kin.breathScaleY, 1]}>
        <Inked thickness={0.024}>
          {/* Tapered waist core */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[bodyR * 0.9, bodyLen * 0.46, 8, 16]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Deep muscular chest & withers */}
          <mesh position={[0, 0.02, bodyLen * 0.24]} scale={[0.96, 1.08, 1.05]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 1.02, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Rounded muscular haunches */}
          <mesh position={[0, 0.01, -bodyLen * 0.24]} scale={[0.94, 1.02, 1.08]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.98, 14, 12]} />
            <SurfaceMaterial kind="fur" color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Subtle contrasting belly/chest patch */}
          <mesh position={[0, -bodyR * 0.36, 0.04]} scale={[0.8, 0.62, 1.32]}>
            <sphereGeometry args={[bodyR * 0.76, 12, 10]} />
            <SurfaceMaterial kind="fur" color={secondaryColor} />
          </mesh>
        </Inked>
      </group>

      {/* 4 Articulated 2-Segment Anatomical Legs (muscular upper thigh -> knee/hock joint -> slender lower leg -> rounded hoof/paw grounded at y = 0) */}
      {legSpecs.map(leg => (
        <group key={leg.key} position={leg.pos} rotation={[leg.rot, 0, 0]}>
          <Inked thickness={0.018}>
            {/* Muscular upper leg / shoulder-thigh */}
            <mesh position={[0, -legH * 0.24, 0]} castShadow>
              <cylinderGeometry args={[bodyR * 0.32, bodyR * 0.21, legH * 0.48, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Knee / hock joint */}
            <mesh position={[0, -legH * 0.48, 0.008]} castShadow>
              <sphereGeometry args={[bodyR * 0.2, 8, 8]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Slender tapered lower cannon / shin */}
            <mesh position={[0, -legH * 0.7, 0]} castShadow>
              <cylinderGeometry args={[bodyR * 0.19, bodyR * 0.15, legH * 0.44, 10]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Rounded sculpted paw / hoof touching y = 0 cleanly */}
            <mesh position={[0, -legH * 0.93, 0.022]} scale={[1, 0.65, 1.25]} castShadow>
              <cylinderGeometry args={[bodyR * 0.18, bodyR * 0.22, legH * 0.22, 10]} />
              <SurfaceMaterial kind="fur" color={preset.beakOrSnoutColor} />
            </mesh>
          </Inked>
        </group>
      ))}

      {/* Articulated Neck + Head + Snout + Expressive Ears + Catchlight Eyes */}
      <group position={[0, bodyY + 0.08, bodyLen * 0.42]} rotation={[kin.neckPitch, 0, 0]}>
        <group rotation={[kin.headNod, 0, 0]}>
          <Inked thickness={0.022}>
            {/* Neck bridge */}
            <mesh position={[0, 0.02, 0.04]} rotation={[0.55, 0, 0]} castShadow>
              <cylinderGeometry args={[bodyR * 0.52, bodyR * 0.68, 0.24, 12]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>
            {/* Optional Lion/Horse Mane */}
            {preset.hasHornsOrAntlers === "mane" && (
              <mesh position={[0, 0.08, 0.04]} scale={[1.18, 1.18, 0.88]} castShadow>
                <sphereGeometry args={[bodyR * 0.92, 12, 10]} />
                <SurfaceMaterial kind="fur" color={secondaryColor} />
              </mesh>
            )}
            {/* Head cranium */}
            <mesh position={[0, 0.09, 0.18]} scale={[0.96, 0.92, 1.05]} castShadow>
              <sphereGeometry args={[bodyR * 0.78, 14, 12]} />
              <SurfaceMaterial kind="fur" color={color} />
            </mesh>

            {/* Species-accurate Snout / Muzzle / Trunk */}
            {preset.snoutStyle === "pig" ? (
              <group position={[0, 0.05, 0.36]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.1, 0.115, 0.12, 12]} />
                  <SurfaceMaterial kind="fur" color={preset.beakOrSnoutColor} />
                </mesh>
                {/* Twin pig nostrils */}
                {([-0.036, 0.036] as const).map((nx, i) => (
                  <mesh key={i} position={[nx, 0.005, 0.062]}>
                    <sphereGeometry args={[0.018, 8, 6]} />
                    <meshBasicMaterial color={INK} />
                  </mesh>
                ))}
              </group>
            ) : preset.snoutStyle === "trunk" ? (
              <group>
                {/* Curved 2-segment elephant trunk */}
                <mesh position={[0, -0.04, 0.36]} rotation={[0.42, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.07, 0.32, 10]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
                <mesh position={[0, -0.26, 0.43]} rotation={[0.05, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.068, 0.045, 0.28, 10]} />
                  <SurfaceMaterial kind="fur" color={color} />
                </mesh>
              </group>
            ) : (
              <group position={[0, 0.04, 0.34]}>
                {/* Sculpted upper muzzle + lower jaw bridge */}
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.062, 0.098, preset.snoutStyle === "equine" ? 0.27 : 0.18, 10]} />
                  <SurfaceMaterial kind="fur" color={preset.snoutStyle === "canine" ? secondaryColor : color} />
                </mesh>
                <mesh position={[0, -0.045, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.045, 0.072, preset.snoutStyle === "equine" ? 0.22 : 0.14, 8]} />
                  <SurfaceMaterial kind="fur" color={secondaryColor} />
                </mesh>
                {/* Dark wet nose tip */}
                <mesh position={[0, 0.02, preset.snoutStyle === "equine" ? 0.135 : 0.095]}>
                  <sphereGeometry args={[0.036, 8, 6]} />
                  <meshBasicMaterial color={INK} />
                </mesh>
              </group>
            )}

            {/* Optional Horns / Antlers / Tusks */}
            {preset.hasHornsOrAntlers === "horns" &&
              ([-1, 1] as const).map(s => (
                <mesh key={s} position={[s * 0.14, 0.26, 0.16]} rotation={[0.2, 0, -s * 0.45]}>
                  <coneGeometry args={[0.035, 0.2, 8]} />
                  <SurfaceMaterial kind="fur" color="#E8DFC8" />
                </mesh>
              ))}
            {preset.hasHornsOrAntlers === "tusks" &&
              ([-1, 1] as const).map(s => (
                <mesh key={s} position={[s * 0.12, -0.02, 0.36]} rotation={[1.1, 0, -s * 0.2]}>
                  <coneGeometry args={[0.032, 0.26, 8]} />
                  <SurfaceMaterial kind="fur" color="#F7F2E4" />
                </mesh>
              ))}
          </Inked>

          {/* Expressive Articulated Ears (with follow-through flop) */}
          {([-1, 1] as const).map(side => (
            <group
              key={side}
              position={[side * bodyR * 0.62, 0.21, 0.14]}
              rotation={[
                preset.earStyle === "floppy" ? 0.35 + kin.earFlop : -0.1,
                0,
                side * (preset.earStyle === "floppy" ? -0.55 - kin.earFlop * 0.6 : preset.earStyle === "broad" ? -0.9 : -0.22),
              ]}
            >
              <Inked thickness={0.015}>
                {preset.earStyle === "perked" ? (
                  <mesh position={[0, 0.08, 0]} castShadow>
                    <coneGeometry args={[0.055, 0.16, 8]} />
                    <SurfaceMaterial kind="scales" color={color} />
                  </mesh>
                ) : preset.earStyle === "broad" ? (
                  <mesh position={[side * 0.08, -0.04, 0]} scale={[1.2, 1.4, 0.25]} castShadow>
                    <sphereGeometry args={[0.15, 10, 8]} />
                    <SurfaceMaterial kind="scales" color={color} />
                  </mesh>
                ) : (
                  <mesh position={[0, -0.06, 0.02]} scale={[0.5, 1.1, 0.65]} castShadow>
                    <sphereGeometry args={[0.085, 10, 8]} />
                    <SurfaceMaterial kind="scales" color={preset.beakOrSnoutColor} />
                  </mesh>
                )}
              </Inked>
            </group>
          ))}

          {/* Glossy Blinking Catchlight Eyes */}
          <AnimalEyes
            positions={[[bodyR * 0.48, 0.14, 0.29], [-bodyR * 0.48, 0.14, 0.29]]}
            radius={0.036}
            eyeScaleY={kin.eyeScaleY}
          />
        </group>
      </group>

      {/* Articulated Wagging/Swishing Tail */}
      <group position={[0, bodyY + 0.06, -bodyLen * 0.48]} rotation={[0.4, kin.tailWag, 0]}>
        <Inked thickness={0.016}>
          {preset.tailStyle === "curly" ? (
            <mesh position={[0, 0.04, -0.06]} rotation={[0.4, 0, 0]}>
              <torusGeometry args={[0.065, 0.022, 8, 14, Math.PI * 1.55]} />
              <SurfaceMaterial kind="scales" color={preset.beakOrSnoutColor} />
            </mesh>
          ) : preset.tailStyle === "stub" ? (
            <mesh position={[0, 0.02, -0.06]}>
              <sphereGeometry args={[0.07, 10, 8]} />
              <SurfaceMaterial kind="scales" color={secondaryColor} />
            </mesh>
          ) : (
            <mesh position={[0, 0.08, -0.14]} rotation={[-0.7, 0, 0]} castShadow>
              <capsuleGeometry args={[preset.tailStyle === "bushy" ? 0.055 : 0.032, preset.tailStyle === "long" ? 0.34 : 0.22, 6, 10]} />
              <SurfaceMaterial kind="scales" color={preset.tailStyle === "bushy" ? color : secondaryColor} />
            </mesh>
          )}
        </Inked>
      </group>
    </group>
  );
};

/** Multi-segment sinusoidal aquatic rig (fish, shark, whale, dolphin). */
const AquaticRig: React.FC<{
  color: string;
  secondaryColor: string;
  kin: AnimalKinematicState;
}> = ({ color, secondaryColor, kin }) => {
  const scaleTex = useMemo(() => getOrganicTexture("scales", color), [color]);
  return (
    <group>
      {/* Head + Front Torso (facing +Z) */}
      <Inked thickness={0.024}>
        <mesh scale={[0.72, 0.82, 1.35]} castShadow>
          <sphereGeometry args={[0.32, 16, 12]} />
          <SurfaceMaterial kind="scales" color={scaleTex ? "#FFFFFF" : color} map={scaleTex ?? undefined} />
        </mesh>
        {/* Lighter underbelly */}
        <mesh position={[0, -0.12, 0.05]} scale={[0.62, 0.55, 1.18]}>
          <sphereGeometry args={[0.28, 12, 10]} />
          <SurfaceMaterial kind="scales" color={secondaryColor} />
        </mesh>
        {/* Tapered hydrodynamic snout/rostrum */}
        <mesh position={[0, -0.01, 0.4]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.16, 0.26, 12]} />
          <SurfaceMaterial kind="scales" color={color} />
        </mesh>
        {/* Sleek blade-profile swept dorsal fin */}
        <mesh position={[0, 0.31, -0.05]} rotation={[-0.45, 0, 0]} scale={[0.26, 1.08, 1.1]} castShadow>
          <coneGeometry args={[0.14, 0.36, 8]} />
          <SurfaceMaterial kind="scales" color={color} />
        </mesh>
        {/* Subtle gill slits along both flanks */}
        {([-1, 1] as const).map(side =>
          [0.08, 0.14, 0.2].map((gz, gi) => (
            <mesh key={`gl-${side}-${gi}`} position={[side * 0.225, 0.0, gz]}>
              <boxGeometry args={[0.012, 0.12, 0.014]} />
              <meshBasicMaterial color={INK} />
            </mesh>
          )),
        )}
      </Inked>

      {/* Pectoral fins with flutter */}
      {([-1, 1] as const).map(side => (
        <group key={side} position={[side * 0.22, -0.06, 0.06]} rotation={[0.2, 0, side * (-0.55 + kin.finFlutter)]}>
          <Inked thickness={0.016}>
            <mesh position={[side * 0.14, 0, -0.04]} scale={[1.4, 0.18, 0.8]}>
              <sphereGeometry args={[0.14, 10, 8]} />
              <SurfaceMaterial kind="scales" color={color} />
            </mesh>
          </Inked>
        </group>
      ))}

      <AnimalEyes
        positions={[[0.18, 0.08, 0.26], [-0.18, 0.08, 0.26]]}
        radius={0.042}
        eyeScaleY={kin.eyeScaleY}
      />

      {/* Articulated Mid-Spine -> Tail Peduncle -> Forked Caudal Fin */}
      <group position={[0, 0, -0.34]} rotation={[0, kin.spineWave1, 0]}>
        <Inked thickness={0.02}>
          <mesh position={[0, 0, -0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.12, 0.38, 12]} />
            <SurfaceMaterial kind="scales" color={color} />
          </mesh>
        </Inked>
        <group position={[0, 0, -0.36]} rotation={[0, kin.spineWave2, 0]}>
          <Inked thickness={0.018}>
            <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.055, 0.3, 10]} />
              <SurfaceMaterial kind="scales" color={color} />
            </mesh>
          </Inked>
          <group position={[0, 0, -0.28]} rotation={[0, kin.caudalYaw, 0]}>
            <Inked thickness={0.016}>
              <mesh position={[0, 0.14, -0.12]} rotation={[-0.65, 0, 0]} scale={[0.24, 1.3, 0.85]}>
                <coneGeometry args={[0.14, 0.28, 6]} />
                <SurfaceMaterial kind="scales" color={color} />
              </mesh>
              <mesh position={[0, -0.14, -0.12]} rotation={[Math.PI + 0.65, 0, 0]} scale={[0.24, 1.3, 0.85]}>
                <coneGeometry args={[0.14, 0.28, 6]} />
                <SurfaceMaterial kind="scales" color={color} />
              </mesh>
            </Inked>
          </group>
        </group>
      </group>
    </group>
  );
};

export const Animals3D: React.FC<{
  animals: AnimalSpec[];
  frame: number;
  durationFrames: number;
  fps: number;
  /** Standing character [x, z] positions so ground animals automatically keep clear of character legs. */
  characterFootprints?: ReadonlyArray<readonly [number, number]>;
  /** Solid ground-level setPiece AABBs so ground animals never clip their body or snout into 3D furniture/props. */
  solidObstacles?: ReadonlyArray<SolidObstacleBox>;
}> = ({ animals, frame, durationFrames, fps, characterFootprints = [], solidObstacles = [] }) => {
  return (
    <>
      {animals.map((spec, ai) => {
        const preset = ANIMAL_PRESETS[spec.species];
        const color = spec.color ?? preset.color;
        const secondaryColor = spec.secondaryColor ?? preset.secondaryColor;
        const baseScale = (spec.scale ?? 1) * preset.defaultScale;
        const members = expandAnimalFlock(spec);

        return members.map(member => {
          const rawKin = evaluateAnimal3d(spec, frame, durationFrames, fps, member);
          const sc = baseScale * member.scaleMult;
          const charSafeKin = avoidCharacterCollisions(rawKin, spec.species, sc, characterFootprints);
          const kin = avoidObstacleCollisions(charSafeKin, spec.species, sc, solidObstacles);
          // Ground contact shadow softens & expands as a flying bird rises
          const alt = Math.max(0, kin.y);
          const shadowOpacity = preset.archetype === "aquatic" ? 0 : Math.max(0.06, 0.28 - alt * 0.04);
          const shadowR = 0.45 * sc * (1 + alt * 0.12);

          return (
            <React.Fragment key={`${spec.id ?? spec.species}-${ai}-${member.index}`}>
              <group
                position={[kin.x, kin.y, kin.z]}
                rotation={[kin.pitch, kin.yaw, kin.roll]}
                scale={[sc, sc, sc]}
              >
                {preset.archetype === "bird" && (
                  <BirdRig preset={preset} color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
                {preset.archetype === "quadruped" && spec.species === "horse" && (
                  <AnimatedGlbHorse
                    color={color}
                    secondaryColor={secondaryColor}
                    behavior={spec.behavior ?? "stand"}
                    tSec={frame / Math.max(1, fps)}
                    phaseOffset={member.index * 0.41}
                    gaitOverride={equineGaitKinematics(spec.behavior ?? "stand", frame / fps, member.index * 1.1)}
                    fallback={
                      <EquineRig
                        color={color}
                        secondaryColor={secondaryColor}
                        kin={kin}
                        gaitOverride={equineGaitKinematics(spec.behavior ?? "stand", frame / fps, member.index * 1.1)}
                      />
                    }
                  />
                )}
                {preset.archetype === "quadruped" && (spec.species === "dog" || spec.species === "wolf") && (
                  <CanineRig preset={preset} spec={spec} color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
                {preset.archetype === "quadruped" && spec.species === "pig" && (
                  <PorcineRig preset={preset} color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
                {preset.archetype === "quadruped" && spec.species !== "horse" && spec.species !== "dog" && spec.species !== "wolf" && spec.species !== "pig" && (
                  <QuadrupedRig preset={preset} color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
                {preset.archetype === "aquatic" && (
                  <AquaticRig color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
              </group>
              {shadowOpacity > 0.05 && (
                <mesh position={[kin.x, 0.015, kin.z]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[shadowR, 16]} />
                  <meshBasicMaterial color="#0F172A" transparent opacity={shadowOpacity} depthWrite={false} />
                </mesh>
              )}
            </React.Fragment>
          );
        });
      })}
    </>
  );
};
