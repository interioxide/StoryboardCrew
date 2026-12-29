import React, { useMemo } from "react";
import * as THREE from "three";
import { useRenderStyle } from "./RenderStyleContext";
import { RealisticSea } from "./realistic/Sea";
import { toonGradient } from "./toon";
import { getShoreFoamTexture, getWaterNormalTexture, waterWaveAt } from "./waterTex";

export { getShoreFoamTexture, getWaterNormalTexture, waterWaveAt } from "./waterTex";

const waterTexCache = new Map<string, THREE.CanvasTexture>();

function getWaterSurfaceTexture(shallow: string, deep: string): THREE.CanvasTexture {
  const key = `${shallow}:${deep}`;
  const hit = waterTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Shore-to-deep color gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, deep);
    grad.addColorStop(0.55, shallow);
    grad.addColorStop(1.0, deep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Stylized curved wave crests and whitecap glints
    for (let row = 0; row < 16; row++) {
      const y = row * 32 + 10;
      ctx.strokeStyle = row % 2 === 0 ? "rgba(224,242,254,0.34)" : "rgba(15,23,42,0.16)";
      ctx.lineWidth = row % 2 === 0 ? 3.5 : 2.5;
      for (let col = 0; col < 4; col++) {
        const x = col * 128 + ((row * 47) % 64);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 28, y - 7, x + 56, y);
        ctx.quadraticCurveTo(x + 84, y + 6, x + 108, y - 1);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.needsUpdate = true;
  waterTexCache.set(key, tex);
  return tex;
}

export type Water3DProps = {
  baseY: number;
  shallowColor: string;
  deepColor: string;
  frame: number;
  fps?: number;
  amp?: number;
  /** Ocean swells vs directional river current. */
  mode?: "ocean" | "river";
  /** Optional pier/shoreline Z where animated white foam laps against the edge. */
  foamZ?: number;
  foamWidth?: number;
};

/** Animated 3D wave surface with reflective PBR ripples, shallow-to-deep gradient, and organic scalloped shoreline foam. */
export const Water3D: React.FC<Water3DProps> = props => {
  const { look } = useRenderStyle();
  if (look === "realistic") {
    const { baseY, shallowColor, deepColor, frame, fps = 30, amp = 0.09, mode = "ocean", foamZ } = props;
    return <RealisticSea baseY={baseY} shallow={shallowColor} deep={deepColor} t={frame / Math.max(1, fps)} amp={amp} river={mode === "river"} foamZ={foamZ} />;
  }
  return <IllustratedWater {...props} />;
};

const IllustratedWater: React.FC<Water3DProps> = ({
  baseY,
  shallowColor,
  deepColor,
  frame,
  fps = 30,
  amp = 0.09,
  mode = "ocean",
  foamZ,
  foamWidth = 26,
}) => {
  const { shadingMode } = useRenderStyle();
  const tSec = frame / Math.max(1, fps);
  const effectiveAmp = mode === "river" ? amp * 0.65 : amp;

  const map = useMemo(() => {
    if (shadingMode === "pbr") return null;
    const tex = getWaterSurfaceTexture(shallowColor, deepColor);
    tex.offset.set((tSec * (mode === "river" ? 0.14 : 0.04)) % 1, (tSec * (mode === "river" ? 0.008 : 0.025)) % 1);
    return tex;
  }, [shadingMode, shallowColor, deepColor, tSec, mode]);

  const normalMap = useMemo(() => {
    if (shadingMode !== "pbr") return null;
    const tex = getWaterNormalTexture(mode);
    if (mode === "river") {
      tex.offset.set((tSec * 0.22) % 1, Math.sin(tSec * 0.4) * 0.02);
    } else {
      tex.offset.set((tSec * 0.055) % 1, (tSec * 0.038) % 1);
    }
    return tex;
  }, [shadingMode, mode, tSec]);

  const foamTex = useMemo(() => {
    const tex = getShoreFoamTexture();
    tex.offset.set((tSec * (mode === "river" ? 0.12 : 0.025)) % 1, 0);
    return tex;
  }, [tSec, mode]);

  const normalScaleVec = useMemo(
    () => new THREE.Vector2(mode === "river" ? 0.58 : 0.72, mode === "river" ? 0.42 : 0.72),
    [mode],
  );

  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(96, 96, 32, 32);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const cShallow = new THREE.Color(shallowColor);
    const cDeep = new THREE.Color(deepColor);
    const cCrest = new THREE.Color("#D8F0FA");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const wy = waterWaveAt(vx, vz, tSec, effectiveAmp).y;
      pos.setY(i, wy);

      // Shallow turquoise near shoreline (foamZ), deepening smoothly offshore + subtle crest highlight
      const distFromShore = foamZ !== undefined ? Math.abs(vz - foamZ) : Math.abs(vz) * 0.35;
      const depthT = Math.max(0, Math.min(1, distFromShore / 18));
      tmp.copy(cShallow).lerp(cDeep, Math.pow(depthT, 0.78));
      const crestT = Math.max(0, Math.min(1, (wy / Math.max(0.02, effectiveAmp) - 0.35) * 0.28));
      if (crestT > 0) tmp.lerp(cCrest, crestT);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    pos.needsUpdate = true;
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return g;
  }, [tSec, effectiveAmp, shallowColor, deepColor, foamZ]);

  const foamPulse = 0.58 + 0.18 * Math.sin(tSec * 2.1);
  const foamDepth = 0.95 + 0.22 * Math.sin(tSec * 2.1);
  const foamShift = Math.sin(tSec * 1.55) * 0.18;

  return (
    <group>
      <mesh geometry={geo} position={[0, baseY, 0]} receiveShadow>
        {shadingMode === "pbr" ? (
          <meshPhysicalMaterial
            vertexColors
            roughness={mode === "river" ? 0.14 : 0.1}
            metalness={0.04}
            clearcoat={0.78}
            clearcoatRoughness={0.09}
            ior={1.33}
            envMapIntensity={1.4}
            normalMap={normalMap ?? undefined}
            normalScale={normalScaleVec}
          />
        ) : (
          <meshToonMaterial gradientMap={toonGradient(3)} map={map ?? undefined} />
        )}
      </mesh>
      {foamZ !== undefined && (
        <>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, baseY + 0.055 + Math.sin(tSec * 1.55) * effectiveAmp * 0.5, foamZ + foamShift]}
          >
            <planeGeometry args={[foamWidth, foamDepth]} />
            <meshBasicMaterial map={foamTex} transparent opacity={foamPulse} depthWrite={false} />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[1.8, baseY + 0.048 + Math.cos(tSec * 1.35) * effectiveAmp * 0.4, foamZ + (foamZ < 0 ? 0.55 : -0.55) - foamShift * 0.7]}
          >
            <planeGeometry args={[foamWidth, foamDepth * 0.72]} />
            <meshBasicMaterial map={foamTex} transparent opacity={foamPulse * 0.58} depthWrite={false} />
          </mesh>
        </>
      )}
    </group>
  );
};
