import React, { useMemo } from "react";
import * as THREE from "three";
import type { AnimalSpec } from "../../src/script/scriptJson.js";
import { ANIMAL_PRESETS, avoidCharacterCollisions, evaluateAnimal3d, expandAnimalFlock, type AnimalKinematicState, type AnimalPreset } from "../lib/animal3d";
import { Inked } from "./Inked";
import { toonGradient } from "./toon";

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

/** Glossy inked eye with white specular catchlight (paired left/right). */
const AnimalEyes: React.FC<{
  positions: [[number, number, number], [number, number, number]];
  radius: number;
  eyeScaleY: number;
}> = ({ positions, radius, eyeScaleY }) => (
  <>
    {positions.map((pos, i) => (
      <group key={i} position={pos} scale={[1, eyeScaleY, 1]}>
        <mesh>
          <sphereGeometry args={[radius, 10, 8]} />
          <meshBasicMaterial color={INK} />
        </mesh>
        {/* Crisp white catchlight dot */}
        <mesh position={[pos[0] > 0 ? radius * 0.45 : -radius * 0.45, radius * 0.35, radius * 0.65]}>
          <sphereGeometry args={[radius * 0.36, 8, 6]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
      </group>
    ))}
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
          <meshToonMaterial gradientMap={toonGradient(3)} color={featherTex ? "#FFFFFF" : color} map={featherTex ?? undefined} />
        </mesh>
      </Inked>

      {/* Curved neck + head + hooked/pointed beak + blinking catchlight eyes */}
      <group position={[0, 0.08, 0.34]} rotation={[kin.birdHeadPitch, 0, 0]}>
        <Inked thickness={0.02}>
          {/* Neck ruff / collar */}
          <mesh position={[0, -0.02, -0.02]} rotation={[0.45, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.15, 0.16, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
          </mesh>
          {/* Head (bare red for turkey vulture, white for eagle, etc.) */}
          <mesh position={[0, 0.06, 0.12]} scale={[0.92, 0.88, 1.1]} castShadow>
            <sphereGeometry args={[0.135, 14, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
          </mesh>
          {/* Upper beak + hooked tip */}
          <mesh position={[0, 0.04, 0.28]} rotation={[Math.PI / 2 + 0.18, 0, 0]} castShadow>
            <coneGeometry args={[0.055, 0.18, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
          </mesh>
          {preset.beakStyle === "hooked" && (
            <mesh position={[0, -0.01, 0.35]} rotation={[Math.PI * 0.85, 0, 0]}>
              <coneGeometry args={[0.032, 0.09, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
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
                <meshToonMaterial gradientMap={toonGradient(3)} color={featherTex ? "#FFFFFF" : color} map={featherTex ?? undefined} />
              </mesh>
            </Inked>
            {/* Outer wing hinged at the wrist */}
            <group position={[innerLen * 0.96, 0, 0]} rotation={[0, 0, kin.wingOuterRot]}>
              <Inked thickness={0.018}>
                <mesh geometry={outerGeo} castShadow>
                  <meshToonMaterial gradientMap={toonGradient(3)} color={tipTex ? "#FFFFFF" : tipColor} map={tipTex ?? undefined} />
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
            <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakStyle === "hooked" && secondaryColor === "#F5F2EB" ? secondaryColor : color} />
          </mesh>
        </Inked>
      </group>

      {/* Tucked legs / talons */}
      {([-0.08, 0.08] as const).map((tx, i) => (
        <mesh key={i} position={[tx, -0.18, -0.1]} rotation={[-0.75, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.018, 0.18, 8]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
        </mesh>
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
            <meshToonMaterial gradientMap={toonGradient(3)} color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Creamy-white chest ruff */}
          <mesh position={[0, -0.05, 0.34]} scale={[0.74, 0.88, 0.72]} castShadow>
            <sphereGeometry args={[bodyR * 0.86, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
          </mesh>
          {/* Tapered waist / abdomen */}
          <mesh position={[0, 0.02, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[bodyR * 0.86, bodyR * 0.72, 0.42, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Muscular hindquarters / pelvis */}
          <mesh position={[0, 0.01, -0.28]} scale={[0.88, 0.94, 1.05]} castShadow receiveShadow>
            <sphereGeometry args={[bodyR * 0.9, 14, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Distinct dark dorsal saddle patch across the back (Aspin / Shepherd-mix coat) */}
          <mesh position={[0, bodyR * 0.46, -0.04]} scale={[0.86, 0.56, 1.55]} castShadow>
            <sphereGeometry args={[bodyR * 0.82, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
          </mesh>
          {/* Optional Collar & Chest Harness (e.g. Kabang's crimson harness) */}
          {spec.collarColor && (
            <group>
              <mesh position={[0, 0.04, 0.36]} rotation={[0.55, 0, 0]} castShadow>
                <torusGeometry args={[bodyR * 0.78, 0.026, 8, 18]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={spec.collarColor} />
              </mesh>
              <mesh position={[0, 0.01, 0.14]} rotation={[0, 0, 0]} castShadow>
                <torusGeometry args={[bodyR * 0.96, 0.024, 8, 18]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={spec.collarColor} />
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
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Slender forearm */}
            <mesh position={[0, -legH * 0.66, 0.03]} rotation={[0.06, 0, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.038, legH * 0.46, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
            </mesh>
            {/* Rounded canine paw */}
            <mesh position={[0, -legH * 0.92, 0.065]} scale={[1.0, 0.62, 1.38]} castShadow>
              <sphereGeometry args={[0.052, 10, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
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
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Angled lower hock / metatarsus */}
            <mesh position={[0, -legH * 0.65, -0.05]} rotation={[-0.24, 0, 0]} castShadow>
              <cylinderGeometry args={[0.046, 0.036, legH * 0.48, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
            </mesh>
            {/* Rounded hind paw */}
            <mesh position={[0, -legH * 0.92, 0.01]} scale={[1.0, 0.62, 1.35]} castShadow>
              <sphereGeometry args={[0.05, 10, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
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
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Sculpted canine cranium */}
            <mesh position={[0, 0.14, 0.15]} scale={[0.96, 0.92, 1.08]} castShadow>
              <sphereGeometry args={[0.165, 14, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Subtle cream lower-jaw cheek blend (sleek canine contour, never puffy) */}
            {([-1, 1] as const).map(s => (
              <mesh key={s} position={[s * 0.07, 0.085, 0.175]} scale={[0.62, 0.56, 0.88]}>
                <sphereGeometry args={[0.072, 10, 8]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
              </mesh>
            ))}

            {/* Snout / Muzzle State: intact vs injured (missing upper snout) vs healed (closed skin flap + 2 nostrils) */}
            {snoutState === "intact" && (
              <group position={[0, 0.095, 0.31]}>
                {/* Tapered upper canine muzzle bridge */}
                <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2 + 0.08, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.056, 0.096, 0.21, 12]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
                </mesh>
                {/* Cream lower jaw / chin */}
                <mesh position={[0, -0.045, -0.01]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.044, 0.075, 0.17, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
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
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#C46A6A" />
                </mesh>
                {/* Exposed protruding lower jaw (upper snout sheared off) */}
                <mesh position={[0, -0.055, 0.06]} rotation={[Math.PI / 2 + 0.12, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.044, 0.072, 0.16, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
                </mesh>
                {/* Soft pink tongue resting on lower jaw */}
                <mesh position={[0, -0.035, 0.11]} scale={[0.72, 0.32, 1.15]}>
                  <sphereGeometry args={[0.042, 8, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={tongueColor} />
                </mesh>
              </group>
            )}

            {snoutState === "healed" && (
              <group position={[0, 0.08, 0.26]}>
                {/* Missing upper snout: smoothly closed tan-furred skin flap (NO prosthetic snout) */}
                <mesh position={[0, 0.02, 0.025]} scale={[0.96, 0.76, 0.48]} castShadow>
                  <sphereGeometry args={[0.092, 12, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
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
                  <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
                </mesh>
                <mesh position={[0, -0.036, 0.105]} scale={[0.7, 0.3, 1.1]}>
                  <sphereGeometry args={[0.04, 8, 6]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={tongueColor} />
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
                      <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
                    </mesh>
                    {/* Slight soft dog ear-tip fold */}
                    <mesh position={[side * 0.02, 0.135, 0.018]} rotation={[0.45, 0, side * -0.35]} scale={[0.78, 0.65, 0.38]} castShadow>
                      <sphereGeometry args={[0.054, 10, 8]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
                    </mesh>
                    {/* Pale pink-cream inner ear recess */}
                    <mesh position={[0, 0.06, 0.018]} scale={[0.56, 0.72, 0.28]}>
                      <capsuleGeometry args={[0.044, 0.08, 6, 8]} />
                      <meshToonMaterial gradientMap={toonGradient(3)} color={innerEar} />
                    </mesh>
                  </group>
                ) : (
                  <mesh position={[0, -0.075, 0.025]} scale={[0.54, 1.25, 0.52]} castShadow>
                    <capsuleGeometry args={[0.062, 0.11, 6, 10]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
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
            <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
          </mesh>
          <mesh position={[0, 0.21, -0.2]} rotation={[-0.25, 0, 0]} castShadow>
            <capsuleGeometry args={[0.038, 0.15, 6, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={creamFur} />
          </mesh>
        </Inked>
      </group>
    </group>
  );
};

/** Articulated 4-legged quadruped rig (pig, horse, cow, sheep, bear, deer, cat, lion, elephant). */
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
      {/* Sculpted barrel torso + chest + haunch (facing +Z) */}
      <group position={[0, bodyY, 0]} scale={[1, kin.breathScaleY, 1]}>
        <Inked thickness={0.024}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[bodyR, bodyLen * 0.52, 8, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={furTex ? "#FFFFFF" : color} map={furTex ?? undefined} />
          </mesh>
          {/* Subtle contrasting belly/chest patch */}
          <mesh position={[0, -bodyR * 0.36, 0.04]} scale={[0.82, 0.65, 1.35]}>
            <sphereGeometry args={[bodyR * 0.78, 12, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
          </mesh>
        </Inked>
      </group>

      {/* 4 Independent Articulated 2-Segment Legs with Paws/Hooves */}
      {legSpecs.map(leg => (
        <group key={leg.key} position={leg.pos} rotation={[leg.rot, 0, 0]}>
          <Inked thickness={0.018}>
            {/* Upper leg / shoulder-thigh */}
            <mesh position={[0, -legH * 0.45, 0]} castShadow>
              <cylinderGeometry args={[bodyR * 0.28, bodyR * 0.21, legH * 0.88, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Paw / Hoof */}
            <mesh position={[0, -legH * 0.92, 0.025]} castShadow>
              <boxGeometry args={[bodyR * 0.46, legH * 0.2, bodyR * 0.56]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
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
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
            {/* Optional Lion/Horse Mane */}
            {preset.hasHornsOrAntlers === "mane" && (
              <mesh position={[0, 0.08, 0.04]} scale={[1.18, 1.18, 0.88]} castShadow>
                <sphereGeometry args={[bodyR * 0.92, 12, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
              </mesh>
            )}
            {/* Head cranium */}
            <mesh position={[0, 0.09, 0.18]} scale={[0.96, 0.92, 1.05]} castShadow>
              <sphereGeometry args={[bodyR * 0.78, 14, 12]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>

            {/* Species-accurate Snout / Muzzle / Trunk */}
            {preset.snoutStyle === "pig" ? (
              <group position={[0, 0.05, 0.36]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.1, 0.115, 0.12, 12]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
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
              <mesh position={[0, -0.1, 0.38]} rotation={[0.35, 0, 0]} castShadow>
                <cylinderGeometry args={[0.09, 0.055, 0.52, 10]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
              </mesh>
            ) : (
              <group position={[0, 0.04, 0.34]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.065, 0.1, preset.snoutStyle === "equine" ? 0.26 : 0.18, 10]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color={preset.snoutStyle === "canine" ? secondaryColor : color} />
                </mesh>
                {/* Dark wet nose tip */}
                <mesh position={[0, 0.02, preset.snoutStyle === "equine" ? 0.13 : 0.095]}>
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
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#E8DFC8" />
                </mesh>
              ))}
            {preset.hasHornsOrAntlers === "tusks" &&
              ([-1, 1] as const).map(s => (
                <mesh key={s} position={[s * 0.12, -0.02, 0.36]} rotation={[1.1, 0, -s * 0.2]}>
                  <coneGeometry args={[0.032, 0.26, 8]} />
                  <meshToonMaterial gradientMap={toonGradient(3)} color="#F7F2E4" />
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
                    <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
                  </mesh>
                ) : preset.earStyle === "broad" ? (
                  <mesh position={[side * 0.08, -0.04, 0]} scale={[1.2, 1.4, 0.25]} castShadow>
                    <sphereGeometry args={[0.15, 10, 8]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
                  </mesh>
                ) : (
                  <mesh position={[0, -0.06, 0.02]} scale={[0.5, 1.1, 0.65]} castShadow>
                    <sphereGeometry args={[0.085, 10, 8]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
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
              <meshToonMaterial gradientMap={toonGradient(3)} color={preset.beakOrSnoutColor} />
            </mesh>
          ) : preset.tailStyle === "stub" ? (
            <mesh position={[0, 0.02, -0.06]}>
              <sphereGeometry args={[0.07, 10, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
            </mesh>
          ) : (
            <mesh position={[0, 0.08, -0.14]} rotation={[-0.7, 0, 0]} castShadow>
              <capsuleGeometry args={[preset.tailStyle === "bushy" ? 0.055 : 0.032, preset.tailStyle === "long" ? 0.34 : 0.22, 6, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={preset.tailStyle === "bushy" ? color : secondaryColor} />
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
          <meshToonMaterial gradientMap={toonGradient(3)} color={scaleTex ? "#FFFFFF" : color} map={scaleTex ?? undefined} />
        </mesh>
        {/* Lighter underbelly */}
        <mesh position={[0, -0.12, 0.05]} scale={[0.62, 0.55, 1.18]}>
          <sphereGeometry args={[0.28, 12, 10]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={secondaryColor} />
        </mesh>
        {/* Dorsal fin */}
        <mesh position={[0, 0.32, -0.04]} rotation={[-0.38, 0, 0]} castShadow>
          <coneGeometry args={[0.1, 0.34, 6]} />
          <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
        </mesh>
      </Inked>

      {/* Pectoral fins with flutter */}
      {([-1, 1] as const).map(side => (
        <group key={side} position={[side * 0.22, -0.06, 0.06]} rotation={[0.2, 0, side * (-0.55 + kin.finFlutter)]}>
          <Inked thickness={0.016}>
            <mesh position={[side * 0.14, 0, -0.04]} scale={[1.4, 0.18, 0.8]}>
              <sphereGeometry args={[0.14, 10, 8]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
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
            <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
          </mesh>
        </Inked>
        <group position={[0, 0, -0.36]} rotation={[0, kin.spineWave2, 0]}>
          <Inked thickness={0.018}>
            <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.12, 0.055, 0.3, 10]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
            </mesh>
          </Inked>
          <group position={[0, 0, -0.28]} rotation={[0, kin.caudalYaw, 0]}>
            <Inked thickness={0.016}>
              <mesh position={[0, 0.14, -0.12]} rotation={[-0.65, 0, 0]} scale={[0.24, 1.3, 0.85]}>
                <coneGeometry args={[0.14, 0.28, 6]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
              </mesh>
              <mesh position={[0, -0.14, -0.12]} rotation={[Math.PI + 0.65, 0, 0]} scale={[0.24, 1.3, 0.85]}>
                <coneGeometry args={[0.14, 0.28, 6]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color={color} />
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
}> = ({ animals, frame, durationFrames, fps, characterFootprints = [] }) => {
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
          const kin = avoidCharacterCollisions(rawKin, spec.species, sc, characterFootprints);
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
                {preset.archetype === "quadruped" && (spec.species === "dog" || spec.species === "wolf") && (
                  <CanineRig preset={preset} spec={spec} color={color} secondaryColor={secondaryColor} kin={kin} />
                )}
                {preset.archetype === "quadruped" && spec.species !== "dog" && spec.species !== "wolf" && (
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
