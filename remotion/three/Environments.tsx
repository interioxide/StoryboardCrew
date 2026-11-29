import React, { useMemo } from "react";
import * as THREE from "three";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";

const INK = "#1D1D1F";

type LightMood = {
  sky: string;
  fog: string;
  ground: string;
  ambient: string;
  ambientIntensity: number;
  key: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  fill: string;
  fillIntensity: number;
};

const LIGHTING: Record<Scene3dSpec["lighting"], LightMood> = {
  day: {
    sky: "#7DD3FC", fog: "#BAE6FD", ground: "#86EFAC",
    ambient: "#FFFFFF", ambientIntensity: 0.72,
    key: "#FFF7ED", keyIntensity: 1.35, keyPos: [9, 14, 8],
    fill: "#93C5FD", fillIntensity: 0.45,
  },
  golden: {
    sky: "#FDBA74", fog: "#FED7AA", ground: "#D9A066",
    ambient: "#FEF3C7", ambientIntensity: 0.62,
    key: "#FDE68A", keyIntensity: 1.55, keyPos: [12, 7, 6],
    fill: "#FB7185", fillIntensity: 0.42,
  },
  night: {
    sky: "#1E293B", fog: "#0F172A", ground: "#1E293B",
    ambient: "#93C5FD", ambientIntensity: 0.45,
    key: "#60A5FA", keyIntensity: 1.15, keyPos: [-8, 12, 7],
    fill: "#A78BFA", fillIntensity: 0.5,
  },
  dramatic: {
    sky: "#271729", fog: "#1F1221", ground: "#332536",
    ambient: "#FDE68A", ambientIntensity: 0.42,
    key: "#F87171", keyIntensity: 1.5, keyPos: [10, 11, 5],
    fill: "#38BDF8", fillIntensity: 0.5,
  },
  noir: {
    sky: "#0F172A", fog: "#0B1120", ground: "#1E293B",
    ambient: "#CBD5E1", ambientIntensity: 0.35,
    key: "#F8FAFC", keyIntensity: 1.65, keyPos: [-11, 13, 7],
    fill: "#F59E0B", fillIntensity: 0.38,
  },
};

const ENV_GROUND: Record<Scene3dSpec["environment"], string> = {
  city: "#64748B",
  road: "#334155",
  courtroom: "#78350F",
  office: "#CBD5E1",
  lab: "#E2E8F0",
  harbor: "#0369A1",
  diner: "#991B1B",
  "map-ocean": "#0284C7",
  "historic-town": "#D6B284",
  "data-center": "#18212F",
  stage: "#334155",
};

/** Helper: box mesh with crisp dark cartoon ink edges. */
export const InkBox: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  castShadow?: boolean;
}> = ({ size, position = [0, 0, 0], rotation = [0, 0, 0], color, castShadow = true }) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size[0], size[1], size[2]]);
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow={castShadow} receiveShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.78} metalness={0.05} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={INK} />
      </lineSegments>
    </group>
  );
};

export const Environment3D: React.FC<{
  environment: Scene3dSpec["environment"];
  lighting: Scene3dSpec["lighting"];
  accentColor?: string;
  frame: number;
}> = ({ environment, lighting, accentColor, frame }) => {
  const mood = LIGHTING[lighting];
  const groundColor = ENV_GROUND[environment];
  const cloudDrift = (frame * 0.015) % 16;

  return (
    <>
      <color attach="background" args={[mood.sky]} />
      <fog attach="fog" args={[mood.fog, 16, 44]} />

      <hemisphereLight args={[mood.ambient, groundColor, mood.ambientIntensity]} />
      <directionalLight
        position={mood.keyPos}
        intensity={mood.keyIntensity}
        color={mood.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <directionalLight position={[-10, 8, -6]} intensity={mood.fillIntensity} color={mood.fill} />
      {accentColor && <pointLight position={[0, 5.5, 4]} intensity={0.85} distance={18} color={accentColor} />}

      {/* Ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 90]} />
        <meshStandardMaterial color={groundColor} roughness={0.92} />
      </mesh>

      {/* Stylized floating clouds for outdoor sets */}
      {(environment === "city" || environment === "road" || environment === "harbor" || environment === "historic-town" || environment === "map-ocean") && (
        <group position={[-8 + cloudDrift, 9.5, -14]}>
          {[-6, 1, 8].map((cx, i) => (
            <group key={i} position={[cx, (i % 2) * 0.9, -i * 2]}>
              <mesh><sphereGeometry args={[1.1, 10, 10]} /><meshStandardMaterial color="#FFFFFF" roughness={1} /></mesh>
              <mesh position={[1.1, -0.2, 0]}><sphereGeometry args={[0.85, 10, 10]} /><meshStandardMaterial color="#FFFFFF" roughness={1} /></mesh>
              <mesh position={[-1.0, -0.25, 0]}><sphereGeometry args={[0.8, 10, 10]} /><meshStandardMaterial color="#FFFFFF" roughness={1} /></mesh>
            </group>
          ))}
        </group>
      )}

      {/* Environment backdrop architecture */}
      {environment === "city" && (
        <group position={[0, 0, -10]}>
          {[-7, -4.2, -1.5, 1.8, 4.6, 7.2].map((x, i) => {
            const h = 4.5 + ((i * 2.3) % 5.5);
            return <InkBox key={i} size={[2.2, h, 2.2]} position={[x, h / 2, -(i % 3) * 1.4]} color={i % 2 ? "#475569" : "#334155"} />;
          })}
        </group>
      )}

      {environment === "historic-town" && (
        <group position={[0, 0, -9.5]}>
          {[-6.5, -3.6, -0.8, 2.4, 5.4].map((x, i) => {
            const h = 3.2 + (i % 3) * 1.1;
            const c = ["#E6B88A", "#D99B66", "#C87D55", "#E8C39E", "#D4966A"][i]!;
            return (
              <group key={i} position={[x, 0, -(i % 2) * 1.4]}>
                <InkBox size={[2.4, h, 2.2]} position={[0, h / 2, 0]} color={c} />
                <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                  <coneGeometry args={[1.9, 1.2, 4]} />
                  <meshStandardMaterial color="#9A3412" roughness={0.85} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {environment === "data-center" && (
        <group position={[0, 0, -9]}>
          {[-6, -3.5, -1, 1.5, 4, 6.5].map((x, i) => (
            <group key={i} position={[x, 0, -1]}>
              <InkBox size={[1.7, 5.4, 1.5]} position={[0, 2.7, 0]} color="#1E293B" />
              <mesh position={[0, 3.8, 0.78]}>
                <boxGeometry args={[1.2, 0.16, 0.05]} />
                <meshStandardMaterial color={accentColor ?? "#76B900"} emissive={accentColor ?? "#76B900"} emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[0, 2.6, 0.78]}>
                <boxGeometry args={[1.2, 0.16, 0.05]} />
                <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {(environment === "office" || environment === "lab" || environment === "diner") && (
        <group position={[0, 0, -8.5]}>
          <InkBox
            size={[20, 8, 0.6]}
            position={[0, 4, 0]}
            color={environment === "diner" ? "#FEF3C7" : environment === "lab" ? "#F1F5F9" : "#E2E8F0"}
            castShadow={false}
          />
          <InkBox
            size={[20, 0.45, 0.8]}
            position={[0, 1.4, 0.2]}
            color={environment === "diner" ? "#DC2626" : accentColor ?? "#3B82F6"}
            castShadow={false}
          />
        </group>
      )}

      {environment === "map-ocean" && (
        <group position={[0, 0.05, -3]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 3.6, 48]} />
            <meshBasicMaterial color="#E0F2FE" transparent opacity={0.45} />
          </mesh>
        </group>
      )}

      {environment === "stage" && (
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <cylinderGeometry args={[4.8, 5.2, 0.5, 32]} />
          <meshStandardMaterial color={accentColor ?? "#475569"} roughness={0.7} />
        </mesh>
      )}

      {environment === "road" && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
            <planeGeometry args={[6.4, 80]} />
            <meshStandardMaterial color="#1E293B" roughness={0.95} />
          </mesh>
          {[-24, -18, -12, -6, 0, 6, 12, 18].map(z => (
            <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]}>
              <planeGeometry args={[0.24, 2.6]} />
              <meshBasicMaterial color="#FACC15" />
            </mesh>
          ))}
        </group>
      )}

      {environment === "courtroom" && (
        <group position={[0, 0, -8.5]}>
          <InkBox size={[22, 9, 0.6]} position={[0, 4.5, 0]} color="#92400E" castShadow={false} />
          <InkBox size={[7.2, 2.6, 2.2]} position={[0, 1.3, 2.4]} color="#78350F" />
          <InkBox size={[7.6, 0.25, 2.5]} position={[0, 2.68, 2.4]} color="#B45309" />
        </group>
      )}

      {environment === "harbor" && (
        <group>
          <InkBox size={[24, 0.5, 8]} position={[0, 0.25, 3.2]} color="#94A3B8" castShadow={false} />
          {[-7, -3.5, 0, 3.5, 7].map((x, i) => (
            <InkBox key={i} size={[0.35, 1.0, 0.35]} position={[x, 0.75, -0.6]} color="#475569" />
          ))}
        </group>
      )}
    </>
  );
};
