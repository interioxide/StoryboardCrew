import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { continueRender, delayRender, staticFile } from "remotion";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { InkBox } from "./Environments";
import { Inked } from "./Inked";
import { getFacadeTexture } from "./textures";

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
            // Toon-shade imported models so they match the cartoon world (keep colour + texture).
            const src = obj.material as THREE.MeshStandardMaterial;
            obj.material = new THREE.MeshToonMaterial({
              color: src.color ?? new THREE.Color("#FFFFFF"),
              map: src.map ?? null,
              gradientMap: toonGradient(3),
            });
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
  return scene ? <Inked thickness={0.03}><primitive object={scene} /></Inked> : null;
};

const SingleProp: React.FC<{ prop: Prop3dSpec; frame: number }> = ({
  prop, frame,
}) => {
  const scale = Math.max(0.001, prop.scale);
  const c = prop.color;

  return (
    <group position={[prop.x, 0, prop.z]} rotation={[0, prop.rotY ?? 0, 0]} scale={[scale, scale, scale]}>
      {prop.type === "model" && prop.model && <GlbModelProp modelId={prop.model} />}
      <Inked>
      {prop.type === "building" && (
        <group>
          <InkBox size={[2.2, 3.4, 2.0]} position={[0, 1.7, 0]} color={c ?? "#E2A97A"} map={getFacadeTexture(c ?? "#E2A97A", true)} />
          <InkBox size={[2.35, 0.22, 2.15]} position={[0, 3.48, 0]} color="#334155" castShadow={false} />
          <InkBox size={[0.6, 1.05, 0.12]} position={[0, 0.55, 1.02]} color="#475569" castShadow={false} />
        </group>
      )}
      {prop.type === "tower" && (
        <group>
          <InkBox size={[1.9, 5.4, 1.9]} position={[0, 2.7, 0]} color={c ?? "#76B900"} map={getFacadeTexture(c ?? "#76B900", true)} />
          <InkBox size={[1.1, 0.5, 1.1]} position={[0, 5.65, 0]} color="#FFD84D" />
        </group>
      )}
      {prop.type === "server-rack" && (
        <group>
          <InkBox size={[1.4, 3.6, 1.2]} position={[0, 1.8, 0]} color={c ?? "#1E293B"} />
          {[0.9, 1.6, 2.3, 3.0].map(y => (
            <mesh key={y} position={[0, y, 0.63]}>
              <boxGeometry args={[1.0, 0.14, 0.05]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color="#76B900" emissive="#76B900" emissiveIntensity={0.9} />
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
          <InkBox size={[1.8, 0.32, 0.95]} position={[0, 0.16, 0]} color="#15803D" />
          <InkBox size={[1.8, 0.32, 0.95]} position={[0.06, 0.48, 0.03]} color="#22C55E" />
          <InkBox size={[1.8, 0.32, 0.95]} position={[-0.04, 0.8, -0.02]} color="#4ADE80" />
          <InkBox size={[0.42, 0.98, 1.02]} position={[0.02, 0.49, 0.01]} color="#FACC15" />
        </group>
      )}
      {prop.type === "ship" && (
        <group position={[0, 0.0, 0]}>
          {/* Hull + red waterline */}
          <InkBox size={[3.4, 0.28, 1.2]} position={[0, 0.14, 0]} color="#B91C1C" />
          <InkBox size={[3.6, 0.65, 1.25]} position={[0, 0.6, 0]} color={c ?? "#334155"} />
          {/* Cargo containers on foredeck */}
          <InkBox size={[0.85, 0.55, 0.9]} position={[0.9, 1.2, 0]} color="#D97706" />
          <InkBox size={[0.85, 0.55, 0.9]} position={[0.0, 1.2, 0]} color="#2563EB" />
          {/* White bridge cabin + dark bridge window */}
          <InkBox size={[1.05, 0.95, 0.95]} position={[-1.0, 1.4, 0]} color="#F1F5F9" />
          <InkBox size={[0.85, 0.26, 1.0]} position={[-1.0, 1.62, 0]} color="#0F172A" castShadow={false} />
          {/* Smokestack */}
          <InkBox size={[0.3, 0.85, 0.3]} position={[-1.1, 2.25, 0]} color="#DC2626" />
        </group>
      )}
      {prop.type === "island" && (
        <group>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[2.2, 2.6, 0.7, 9]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#4ADE80"} />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <coneGeometry args={[1.1, 1.2, 7]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#16A34A" />
          </mesh>
        </group>
      )}
      {prop.type === "trophy" && (
        <group>
          <InkBox size={[1.1, 0.36, 1.1]} position={[0, 0.18, 0]} color="#1E293B" />
          <InkBox size={[0.8, 0.16, 0.8]} position={[0, 0.44, 0]} color="#334155" />
          <mesh position={[0, 0.82, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.2, 0.6, 12]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#FACC15"} />
          </mesh>
          <mesh position={[0, 1.48, 0]} castShadow>
            <cylinderGeometry args={[0.62, 0.32, 0.85, 16]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#FACC15"} />
          </mesh>
          {/* Twin trophy handles */}
          <InkBox size={[0.24, 0.52, 0.1]} position={[-0.65, 1.48, 0]} color="#EAB308" />
          <InkBox size={[0.24, 0.52, 0.1]} position={[0.65, 1.48, 0]} color="#EAB308" />
        </group>
      )}
      {prop.type === "desk" && (
        <group>
          {/* Tabletop + legs + front modesty panel */}
          <InkBox size={[2.8, 0.18, 1.3]} position={[0, 1.24, 0]} color={c ?? "#92400E"} />
          <InkBox size={[0.2, 1.18, 1.15]} position={[-1.2, 0.59, 0]} color="#78350F" />
          <InkBox size={[0.2, 1.18, 1.15]} position={[1.2, 0.59, 0]} color="#78350F" />
          <InkBox size={[2.2, 0.9, 0.12]} position={[0, 0.65, -0.45]} color="#6B3A14" />
          {/* Monitor + stack of papers on desk */}
          <InkBox size={[0.92, 0.62, 0.08]} position={[-0.45, 1.72, -0.15]} color="#1E293B" />
          <InkBox size={[0.8, 0.5, 0.09]} position={[-0.45, 1.72, -0.14]} color="#38BDF8" castShadow={false} />
          <InkBox size={[0.16, 0.24, 0.16]} position={[-0.45, 1.4, -0.15]} color="#475569" />
          <InkBox size={[0.52, 0.1, 0.68]} position={[0.65, 1.38, 0.1]} color="#F7F4EC" />
        </group>
      )}
      {prop.type === "tree" && (
        <group>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.32, 1.8, 8]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#78350F" />
          </mesh>
          <mesh position={[0, 2.3, 0]} castShadow>
            <dodecahedronGeometry args={[1.15, 0]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#22C55E"} />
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
            <meshToonMaterial gradientMap={toonGradient(3)} color={c ?? "#F8FAFC"} />
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow>
            <coneGeometry args={[0.48, 0.9, 14]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#EF4444" />
          </mesh>
          <mesh position={[0, -1.45, 0]}>
            <coneGeometry args={[0.38, 0.7, 10]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#FACC15" emissive="#F97316" emissiveIntensity={0.9} />
          </mesh>
        </group>
      )}
      </Inked>
      {/* Subtle ink base shadow ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[1.3, 20]} />
        <meshBasicMaterial color={INK} transparent opacity={0.18} />
      </mesh>
    </group>
  );
};

export const Props3D: React.FC<{ props: Prop3dSpec[]; frame: number; fps: number; revealAt: number }> = ({
  props, frame,
}) => (
  <>
    {props.map((p, i) => (
      <SingleProp key={`${p.type}-${i}`} prop={p} frame={frame} />
    ))}
  </>
);
