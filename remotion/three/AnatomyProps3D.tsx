import { made } from "./realistic/made";
import React from "react";
import * as THREE from "three";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { heartSqueeze } from "../lib/scienceShapes";
import { RimSkin } from "./scienceMaterials";
import {
  HEART_TILT,
  airwayGeometry,
  bodyGeometry,
  brainstemGeometry,
  cerebellumGeometry,
  cerebrumGeometry,
  colonGeometry,
  coronaryGeometry,
  greatVesselsGeometry,
  leftAtriumGeometry,
  liverGeometry,
  lungGeometry,
  pancreasGeometry,
  rightAtriumGeometry,
  smallBowelGeometry,
  spineGeometry,
  stomachGeometry,
  ventriclesGeometry,
} from "./organShapes";

type OrganProps = { color?: string; tSec: number; glow?: boolean };

/** Wet organ surface. `painted` uses the shading stored in the geometry. */
const Wet: React.FC<{ color: string; painted?: boolean; glow?: number; roughness?: number }> = ({ color, painted = false, glow = 0, roughness = 0.42 }) => (
  <meshPhysicalMaterial {...made("matte")} color={color} vertexColors={painted} roughness={roughness} metalness={0} clearcoat={0.25} clearcoatRoughness={0.4} emissive={color} emissiveIntensity={glow} />
);

const HeartModel: React.FC<OrganProps> = ({ color, tSec, glow }) => {
  // Upper chambers squeeze just before the lower ones, which shorten and twist; the big vessels stay put.
  const squeeze = heartSqueeze(tSec), early = heartSqueeze(tSec + 0.13);
  const g = glow ? 0.4 : 0.05;
  const thin = 1 - squeeze * 0.075;
  return (
    <group>
      <mesh geometry={greatVesselsGeometry()} castShadow><Wet color="#FFFFFF" painted /></mesh>
      <group position={[0, 0.16, 0]} rotation={[0, squeeze * 0.09, HEART_TILT]} scale={[thin, 1 - squeeze * 0.045, thin]}>
        <mesh geometry={ventriclesGeometry()} position={[0, -0.16, 0]} castShadow receiveShadow><Wet color={color ?? "#FFFFFF"} painted glow={glow ? 0.12 : 0} /></mesh>
        <mesh geometry={coronaryGeometry()} position={[0, -0.16, 0]}><Wet color="#FFFFFF" painted /></mesh>
      </group>
      <mesh geometry={rightAtriumGeometry()} position={[-0.31, 0.2, 0.02]} scale={1 - early * 0.07} castShadow><Wet color={color ?? "#9A2B2B"} painted glow={g} /></mesh>
      <mesh geometry={leftAtriumGeometry()} position={[0.29, 0.31, -0.1]} scale={1 - early * 0.07} castShadow><Wet color={color ?? "#A63230"} painted glow={g} /></mesh>
    </group>
  );
};

const LungsModel: React.FC<OrganProps> = ({ color, tSec, glow }) => {
  // About 14 breaths a minute: in, then a slower out. Each lung opens from where its airway enters.
  const p = (tSec * 0.235) % 1;
  const breath = p < 0.42 ? 0.5 - 0.5 * Math.cos((p / 0.42) * Math.PI) : 0.5 + 0.5 * Math.cos(((p - 0.42) / 0.58) * Math.PI);
  return (
    <group>
      <mesh geometry={airwayGeometry()} castShadow><Wet color="#FFFFFF" painted /></mesh>
      {([-1, 1] as const).map(side => (
        <group key={side} position={[side * 0.2, 0.14, 0]} scale={[1 + breath * 0.07, 1 + breath * 0.075, 1 + breath * 0.09]}>
          <mesh geometry={lungGeometry(side)} position={[-side * 0.1, -0.1, 0]} castShadow receiveShadow>
            <Wet color={color ?? "#D98C8A"} painted glow={glow ? 0.3 : 0.04} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const BrainModel: React.FC<OrganProps> = ({ color, glow }) => (
  <group>
    <mesh geometry={cerebrumGeometry()} castShadow receiveShadow><Wet color={color ?? "#DDA79C"} painted glow={glow ? 0.3 : 0.03} roughness={0.5} /></mesh>
    <mesh geometry={cerebellumGeometry()} position={[0, -0.21, -0.4]} castShadow><Wet color={color ?? "#CE9489"} painted glow={glow ? 0.25 : 0.03} /></mesh>
    <mesh geometry={brainstemGeometry()} castShadow><Wet color="#E8CDB8" /></mesh>
  </group>
);

const DigestiveModel: React.FC<OrganProps> = ({ color, tSec, glow }) => {
  // Slow squeezing waves, stronger in the stomach.
  const wave = Math.sin(tSec * 1.1);
  const g = glow ? 0.25 : 0.03;
  return (
    <group>
      <mesh geometry={colonGeometry()} castShadow receiveShadow><Wet color="#B5695A" glow={g} /></mesh>
      <mesh geometry={smallBowelGeometry()} scale={[1 + wave * 0.008, 1, 1 - wave * 0.015]} castShadow receiveShadow><Wet color="#DE9C8C" glow={g} /></mesh>
      <mesh geometry={pancreasGeometry()} castShadow><Wet color="#DDB878" glow={g} /></mesh>
      <mesh geometry={stomachGeometry()} position={[0, 0, wave * 0.004]} scale={[1 + wave * 0.012, 1, 1 - wave * 0.02]} castShadow receiveShadow><Wet color={color ?? "#D27F70"} glow={g} /></mesh>
      <mesh geometry={liverGeometry()} castShadow receiveShadow><Wet color="#7E352B" painted glow={g * 0.6} /></mesh>
      <mesh position={[-0.26, 0.24, 0.17]} rotation={[0, 0, 0.3]} scale={[0.6, 1, 0.6]}><sphereGeometry args={[0.085, 20, 14]} /><Wet color="#6E8B4A" /></mesh>
    </group>
  );
};

/** Where each organ sits in the standing body: position and scale. */
const IN_BODY = {
  brain: { pos: [0, 3.115, -0.02] as const, scale: 0.27, ring: 0.2 },
  lungs: { pos: [0, 2.31, -0.015] as const, scale: 0.36, ring: 0.31 },
  heart: { pos: [0.03, 2.26, 0.07] as const, scale: 0.17, ring: 0.17 },
  digestive: { pos: [0, 1.87, 0.03] as const, scale: 0.36, ring: 0.3 },
};

/**
 * Human organs, alone or inside a see-through body. Shapes are in `organShapes`; the body's right side is
 * on the viewer's left.
 */
export const AnatomyProp3D: React.FC<{ prop: Prop3dSpec; tSec: number }> = ({ prop, tSec }) => {
  const seed = prop.x * 1.7 + prop.z * 2.3 + (prop.y ?? 0) * 1.1;
  const turn = (speed: number, amount: number) => Math.sin(tSec * speed + seed) * amount;

  switch (prop.type) {
    case "organ-heart":
      return <group position={[0, 1.4, 0]} rotation={[0, turn(0.4, 0.3), 0]}><HeartModel color={prop.color} tSec={tSec + seed} /></group>;
    case "organ-lungs":
      return <group position={[0, 1.45, 0]} rotation={[0, turn(0.35, 0.25), 0]}><LungsModel color={prop.color} tSec={tSec + Math.abs(seed)} /></group>;
    case "organ-brain":
      // Starts three-quarter on, where the folds, side lobe and little brain all read.
      return <group position={[0, 1.45, 0]} rotation={[0.22, 0.95 + tSec * 0.2 + seed, 0]} scale={1.12}><BrainModel color={prop.color} tSec={tSec} /></group>;
    case "organ-digestive":
      return <group position={[0, 1.45, 0]} rotation={[0, turn(0.35, 0.22), 0]}><DigestiveModel color={prop.color} tSec={tSec + seed} /></group>;
    case "body-silhouette": {
      const skin = prop.color ?? "#6FB7DE";
      const hi = prop.highlightOrgan ?? "heart";
      const focus = hi === "none" ? null : IN_BODY[hi];
      const pulse = 1 + Math.sin(tSec * 2.4) * 0.05;
      return (
        <group position={[0, 0.02, 0]}>
          <mesh geometry={spineGeometry()} renderOrder={0}><meshBasicMaterial color="#DDEBF2" transparent opacity={0.3} depthWrite={false} /></mesh>
          <group position={IN_BODY.brain.pos} scale={IN_BODY.brain.scale}><BrainModel tSec={tSec} glow={hi === "brain"} /></group>
          <group position={IN_BODY.lungs.pos} scale={IN_BODY.lungs.scale}><LungsModel tSec={tSec} glow={hi === "lungs"} /></group>
          <group position={IN_BODY.heart.pos} scale={IN_BODY.heart.scale}><HeartModel tSec={tSec} glow={hi === "heart"} /></group>
          <group position={IN_BODY.digestive.pos} scale={IN_BODY.digestive.scale}><DigestiveModel tSec={tSec} glow={hi === "digestive"} /></group>
          <mesh geometry={bodyGeometry()} renderOrder={2}><RimSkin color={skin} core={0.12} rim={0.95} power={1.7} /></mesh>
          {focus && (
            <mesh position={[focus.pos[0], focus.pos[1], 0.3]} scale={focus.ring * pulse} renderOrder={3}>
              <ringGeometry args={[1, 1.17, 64]} />
              <meshBasicMaterial color="#FFD84D" transparent opacity={0.95} fog={false} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
          )}
        </group>
      );
    }
    default:
      return null;
  }
};
