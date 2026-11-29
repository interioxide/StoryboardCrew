import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { continueRender, delayRender, spring, staticFile } from "remotion";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { InkBox } from "./Environments";

const INK = "#1D1D1F";

const GlbModelProp: React.FC<{ modelId: string }> = ({ modelId }) => {
  const [scene, setScene] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    const handle = delayRender(`load glb ${modelId}`);
    const loader = new GLTFLoader();
    let active = true;
    loader.load(
      staticFile(`models/${modelId}.glb`),
      gltf => {
        if (!active) return;
        const root = gltf.scene.clone(true);
        root.traverse(obj => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        setScene(root);
        continueRender(handle);
      },
      undefined,
      () => {
        if (active) continueRender(handle);
      },
    );
    return () => { active = false; };
  }, [modelId]);
  return scene ? <primitive object={scene} /> : null;
};

const SingleProp: React.FC<{ prop: Prop3dSpec; frame: number; fps: number; enterAt: number }> = ({
  prop, frame, fps, enterAt,
}) => {
  const s = frame < enterAt ? 0 : spring({ frame: frame - enterAt, fps, config: { damping: 10, stiffness: 155 } });
  const scale = Math.max(0.001, prop.scale * s);
  const c = prop.color;

  return (
    <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY ?? 0, 0]} scale={[scale, scale, scale]}>
      {prop.type === "model" && prop.model && <GlbModelProp modelId={prop.model} />}
      {prop.type === "building" && (
        <group>
          <InkBox size={[2.2, 3.4, 2.0]} position={[0, 1.7, 0]} color={c ?? "#E2A97A"} />
          <InkBox size={[0.5, 0.6, 0.1]} position={[-0.5, 2.3, 1.02]} color="#FEF08A" castShadow={false} />
          <InkBox size={[0.5, 0.6, 0.1]} position={[0.5, 2.3, 1.02]} color="#FEF08A" castShadow={false} />
          <InkBox size={[0.6, 1.1, 0.1]} position={[0, 0.55, 1.02]} color="#475569" castShadow={false} />
        </group>
      )}
      {prop.type === "tower" && (
        <group>
          <InkBox size={[1.9, 5.4, 1.9]} position={[0, 2.7, 0]} color={c ?? "#76B900"} />
          <InkBox size={[1.1, 0.5, 1.1]} position={[0, 5.65, 0]} color="#FFD84D" />
        </group>
      )}
      {prop.type === "server-rack" && (
        <group>
          <InkBox size={[1.4, 3.6, 1.2]} position={[0, 1.8, 0]} color={c ?? "#1E293B"} />
          {[0.9, 1.6, 2.3, 3.0].map(y => (
            <mesh key={y} position={[0, y, 0.63]}>
              <boxGeometry args={[1.0, 0.14, 0.05]} />
              <meshStandardMaterial color="#76B900" emissive="#76B900" emissiveIntensity={0.9} />
            </mesh>
          ))}
        </group>
      )}
      {prop.type === "microchip" && (
        <group position={[0, 1.5, 0]} rotation={[0.25, frame * 0.015, 0]}>
          <InkBox size={[2.2, 2.2, 0.35]} color="#1E293B" />
          <InkBox size={[1.3, 1.3, 0.42]} color={c ?? "#76B900"} />
        </group>
      )}
      {prop.type === "cash-stack" && (
        <group>
          <InkBox size={[2.0, 0.45, 1.1]} position={[0, 0.22, 0]} color="#16A34A" />
          <InkBox size={[2.0, 0.45, 1.1]} position={[0.08, 0.68, 0.04]} color={c ?? "#4ADE80"} />
          <InkBox size={[0.55, 0.96, 1.16]} position={[0.04, 0.48, 0.02]} color="#FACC15" />
        </group>
      )}
      {prop.type === "ship" && (
        <group position={[0, 0.35, 0]}>
          <InkBox size={[2.6, 0.65, 1.0]} position={[0, 0, 0]} color={c ?? "#475569"} />
          <InkBox size={[1.1, 0.75, 0.7]} position={[-0.2, 0.68, 0]} color="#E2E8F0" />
          <InkBox size={[0.25, 0.9, 0.25]} position={[0.5, 0.8, 0]} color="#EF4444" />
        </group>
      )}
      {prop.type === "island" && (
        <group>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.2, 2.6, 0.7, 9]} />
            <meshStandardMaterial color={c ?? "#4ADE80"} roughness={0.85} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <coneGeometry args={[1.1, 1.2, 7]} />
            <meshStandardMaterial color="#16A34A" roughness={0.85} />
          </mesh>
        </group>
      )}
      {prop.type === "trophy" && (
        <group>
          <InkBox size={[1.2, 0.45, 1.2]} position={[0, 0.22, 0]} color="#1E293B" />
          <mesh position={[0, 1.35, 0]} castShadow>
            <cylinderGeometry args={[0.85, 0.45, 1.4, 16]} />
            <meshStandardMaterial color={c ?? "#FACC15"} roughness={0.35} metalness={0.4} />
          </mesh>
        </group>
      )}
      {prop.type === "desk" && (
        <group>
          <InkBox size={[2.8, 0.2, 1.3]} position={[0, 1.25, 0]} color={c ?? "#92400E"} />
          <InkBox size={[0.22, 1.2, 1.1]} position={[-1.15, 0.6, 0]} color="#78350F" />
          <InkBox size={[0.22, 1.2, 1.1]} position={[1.15, 0.6, 0]} color="#78350F" />
        </group>
      )}
      {prop.type === "tree" && (
        <group>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.32, 1.8, 8]} />
            <meshStandardMaterial color="#78350F" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.3, 0]} castShadow>
            <dodecahedronGeometry args={[1.15, 0]} />
            <meshStandardMaterial color={c ?? "#22C55E"} roughness={0.8} />
          </mesh>
        </group>
      )}
      {prop.type === "monument" && (
        <group>
          <InkBox size={[2.2, 0.5, 2.2]} position={[0, 0.25, 0]} color="#CBD5E1" />
          <InkBox size={[0.5, 3.0, 0.5]} position={[-0.7, 2.0, 0]} color={c ?? "#F8FAFC"} />
          <InkBox size={[0.5, 3.0, 0.5]} position={[0.7, 2.0, 0]} color={c ?? "#F8FAFC"} />
          <InkBox size={[2.4, 0.45, 1.2]} position={[0, 3.7, 0]} color={c ?? "#F8FAFC"} />
        </group>
      )}
      {prop.type === "rocket" && (
        <group position={[0, 1.6, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.48, 0.58, 2.4, 14]} />
            <meshStandardMaterial color={c ?? "#F8FAFC"} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <coneGeometry args={[0.48, 0.9, 14]} />
            <meshStandardMaterial color="#EF4444" roughness={0.5} />
          </mesh>
          <mesh position={[0, -1.45, 0]}>
            <coneGeometry args={[0.38, 0.7, 10]} />
            <meshStandardMaterial color="#FACC15" emissive="#F97316" emissiveIntensity={0.9} />
          </mesh>
        </group>
      )}
      {/* Subtle ink base shadow ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[1.3, 20]} />
        <meshBasicMaterial color={INK} transparent opacity={0.18} />
      </mesh>
    </group>
  );
};

export const Props3D: React.FC<{ props: Prop3dSpec[]; frame: number; fps: number; revealAt: number }> = ({
  props, frame, fps, revealAt,
}) => (
  <>
    {props.map((p, i) => (
      <SingleProp key={`${p.type}-${i}`} prop={p} frame={frame} fps={fps} enterAt={revealAt + i * 5} />
    ))}
  </>
);
