import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { toonGradient } from "./toon";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Scene3dSpec } from "../../src/script/scriptJson.js";
import {
  getFacadeTexture,
  getGroundTextures,
  getSkyGradientTexture,
  getWallPanelTexture,
  type GroundKind,
} from "./textures";
import { moodFor } from "../lib/lighting";
import { Inked } from "./Inked";

const INK = "#1D1D1F";

const ENV_GROUND: Record<Scene3dSpec["environment"], { color: string; kind: GroundKind }> = {
  city: { color: "#64748B", kind: "asphalt" },
  road: { color: "#475569", kind: "asphalt" },
  courtroom: { color: "#854D27", kind: "wood" },
  office: { color: "#CBD5E1", kind: "tile" },
  lab: { color: "#E2E8F0", kind: "tile" },
  harbor: { color: "#0B6E99", kind: "water" },
  diner: { color: "#991B1B", kind: "tile" },
  "map-ocean": { color: "#0284C7", kind: "water" },
  "historic-town": { color: "#D6B284", kind: "cobble" },
  "data-center": { color: "#1E293B", kind: "tile" },
  stage: { color: "#334155", kind: "asphalt" },
};

/** Helper: box mesh with optional procedural texture and a cartoon ink silhouette + crease lines. */
export const InkBox: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  map?: THREE.Texture;
  castShadow?: boolean;
}> = ({ size, position = [0, 0, 0], rotation = [0, 0, 0], color, map, castShadow = true }) => (
  <group position={position} rotation={rotation}>
    <Inked>
      <mesh castShadow={castShadow} receiveShadow>
        <boxGeometry args={size} />
        <meshToonMaterial gradientMap={toonGradient(3)} color={map ? "#FFFFFF" : color} map={map} />
      </mesh>
    </Inked>
  </group>
);

/** Offline image-based light (PMREM of three's built-in RoomEnvironment) plus per-mood ACES exposure. */
const MoodEnvironment: React.FC<{ envIntensity: number; exposure: number }> = ({ envIntensity, exposure }) => {
  const { gl, scene } = useThree();
  const envTex = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const tex = pmrem.fromScene(room, 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = exposure;
  scene.environment = envTex;
  scene.environmentIntensity = envIntensity;
  useEffect(() => () => {
    if (scene.environment === envTex) scene.environment = null;
    envTex.dispose();
  }, [scene, envTex]);
  return null;
};

export const Environment3D: React.FC<{
  environment: Scene3dSpec["environment"];
  lighting: Scene3dSpec["lighting"];
  accentColor?: string;
  frame: number;
}> = ({ environment, lighting, accentColor, frame }) => {
  const mood = moodFor(lighting);
  const groundSpec = ENV_GROUND[environment];
  const cloudDrift = (frame * 0.012) % 18;

  const skyTex = useMemo(
    () => getSkyGradientTexture(mood.skyZenith, mood.skyHorizon, groundSpec.color),
    [mood.skyZenith, mood.skyHorizon, groundSpec.color],
  );
  // Stage sits on a floor in the mood's fog colour instead of a dark void.
  const groundKind: GroundKind = environment === "stage" ? "tile" : groundSpec.kind;
  const groundColor = environment === "stage" ? mood.fog : groundSpec.color;
  const ground = useMemo(
    () => getGroundTextures(groundKind, groundColor, [96, 96]),
    [groundKind, groundColor],
  );
  const pierWood = useMemo(() => getGroundTextures("wood", "#9C7A54", [26, 8.8]), []);
  const bumpScale = groundKind === "wood" || groundKind === "cobble" ? 0.6 : 0.25;
  const cityFacadeA = useMemo(() => getFacadeTexture("#475569", mood.litWindows), [mood.litWindows]);
  const cityFacadeB = useMemo(() => getFacadeTexture("#334155", mood.litWindows), [mood.litWindows]);
  const townFacade = useMemo(() => getFacadeTexture("#D99B66", mood.litWindows, "#FEF08A"), [mood.litWindows]);
  const wallTex = useMemo(() => {
    const wallBase = environment === "courtroom" ? "#8A4319" : environment === "diner" ? "#FEF3C7" : environment === "lab" ? "#F1F5F9" : "#E2E8F0";
    const trim = environment === "courtroom" ? "#5C2A0E" : environment === "diner" ? "#DC2626" : accentColor ?? "#3B82F6";
    return getWallPanelTexture(wallBase, trim);
  }, [environment, accentColor]);

  const isOutdoor = environment === "city" || environment === "road" || environment === "harbor" || environment === "historic-town" || environment === "map-ocean";

  return (
    <>
      <MoodEnvironment envIntensity={mood.envIntensity} exposure={mood.exposure} />
      <color attach="background" args={[mood.skyHorizon]} />
      <fog attach="fog" args={[mood.fog, 16, 46]} />

      {/* Smooth illustrated sky gradient dome */}
      <mesh scale={[-1, 1, 1]}>
        <sphereGeometry args={[55, 24, 16]} />
        <meshBasicMaterial map={skyTex} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>

      <hemisphereLight args={[mood.ambient, groundSpec.color, mood.ambientIntensity]} />
      <directionalLight
        position={mood.keyPos}
        intensity={mood.keyIntensity}
        color={mood.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={48}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
      />
      <directionalLight position={[-10, 8, 4]} intensity={mood.fillIntensity} color={mood.fill} />
      <directionalLight position={[0, 7.5, -12]} intensity={mood.rimIntensity} color={mood.rim} />
      {accentColor && <pointLight position={[0, 5.5, 4]} intensity={0.85} distance={18} color={accentColor} />}

      {/* Textured ground plane (recessed below y=0 for harbor water & raised stage so actors stand flush at y=0) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, environment === "harbor" ? -0.55 : environment === "stage" ? -0.45 : 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[96, 96]} />
        <meshToonMaterial gradientMap={toonGradient(3)} map={ground.map} bumpMap={ground.bumpMap ?? undefined} bumpScale={bumpScale} />
      </mesh>

      {/* Soft stylized illustrated clouds for outdoor sets */}
      {isOutdoor && (
        <group position={[-9 + cloudDrift, 10.2, -18]}>
          {[-7, 1.5, 9.5].map((cx, i) => (
            <group key={i} position={[cx, (i % 2) * 0.8, -i * 2]} scale={[1.25, 0.58, 0.7]}>
              <Inked thickness={0.05} creases={false}>
              <mesh><sphereGeometry args={[1.2, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.82} /></mesh>
              <mesh position={[1.15, -0.18, 0]}><sphereGeometry args={[0.92, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.78} /></mesh>
              <mesh position={[-1.08, -0.22, 0]}><sphereGeometry args={[0.88, 12, 10]} /><meshBasicMaterial color={mood.cloudTint} transparent opacity={0.78} /></mesh>
              </Inked>
            </group>
          ))}
        </group>
      )}

      {/* Environment backdrop architecture with procedural window/panel textures */}
      {environment === "city" && (
        <group position={[0, 0, -11]}>
          {[-7.5, -4.5, -1.6, 1.8, 4.8, 7.6].map((x, i) => {
            const h = 5.2 + ((i * 2.3) % 5.8);
            return (
              <InkBox
                key={i}
                size={[2.3, h, 2.3]}
                position={[x, h / 2, -(i % 3) * 1.6]}
                color={i % 2 ? "#475569" : "#334155"}
                map={i % 2 ? cityFacadeA : cityFacadeB}
              />
            );
          })}
        </group>
      )}

      {environment === "historic-town" && (
        <group position={[0, 0, -10]}>
          {[-6.5, -3.6, -0.8, 2.4, 5.4].map((x, i) => {
            const h = 3.4 + (i % 3) * 1.1;
            const c = ["#E6B88A", "#D99B66", "#C87D55", "#E8C39E", "#D4966A"][i]!;
            return (
              <group key={i} position={[x, 0, -(i % 2) * 1.4]}>
                <InkBox size={[2.4, h, 2.2]} position={[0, h / 2, 0]} color={c} map={townFacade} />
                <Inked>
                  <mesh position={[0, h + 0.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                    <coneGeometry args={[1.95, 1.2, 4]} />
                    <meshToonMaterial gradientMap={toonGradient(3)} color="#9A3412" />
                  </mesh>
                </Inked>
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
                <meshToonMaterial gradientMap={toonGradient(3)} color={accentColor ?? "#76B900"} emissive={accentColor ?? "#76B900"} emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[0, 2.6, 0.78]}>
                <boxGeometry args={[1.2, 0.16, 0.05]} />
                <meshToonMaterial gradientMap={toonGradient(3)} color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {(environment === "office" || environment === "lab" || environment === "diner") && (
        <group position={[0, 0, -8.5]}>
          <InkBox
            size={[22, 8.5, 0.6]}
            position={[0, 4.25, 0]}
            color="#E2E8F0"
            map={wallTex}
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
        <group>
          <Inked creases={false}>
            <mesh position={[0, -0.225, 0]} receiveShadow>
              <cylinderGeometry args={[5.4, 5.8, 0.45, 32]} />
              <meshToonMaterial gradientMap={toonGradient(3)} color={accentColor ?? "#475569"} />
            </mesh>
          </Inked>
          <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <ringGeometry args={[5.15, 5.4, 32]} />
            <meshBasicMaterial color="#F4B942" />
          </mesh>
        </group>
      )}

      {environment === "road" && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
            <planeGeometry args={[6.4, 80]} />
            <meshToonMaterial gradientMap={toonGradient(3)} color="#1E293B" />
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
          <InkBox size={[22, 9, 0.6]} position={[0, 4.5, 0]} color="#92400E" map={wallTex} castShadow={false} />
          <InkBox size={[7.2, 2.6, 2.2]} position={[0, 1.3, 2.4]} color="#78350F" />
          <InkBox size={[7.6, 0.25, 2.5]} position={[0, 2.68, 2.4]} color="#B45309" />
        </group>
      )}

      {environment === "harbor" && (
        <group>
          {/* Pier deck top flush at y = 0.0 so characters and crates never sink into the pier */}
          <InkBox size={[26, 0.55, 8.8]} position={[0, -0.275, 2.8]} color="#9C7A54" map={pierWood.map} castShadow={false} />
          <InkBox size={[26, 0.14, 0.28]} position={[0, 0.05, -1.55]} color="#64748B" castShadow={false} />
          {[-7, -3.5, 0, 3.5, 7].map((x, i) => (
            <InkBox key={i} size={[0.38, 0.72, 0.38]} position={[x, 0.36, -1.45]} color="#475569" />
          ))}
        </group>
      )}
    </>
  );
};
