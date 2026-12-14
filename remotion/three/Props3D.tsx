import React, { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { continueRender, delayRender, staticFile } from "remotion";
import type { Prop3dSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { InkBox } from "./Environments";
import { ContactShadow } from "./ContactShadow";
import { Inked } from "./Inked";
import { buildFoliageCanopyData, buildSculptedIslandData, type TerrainMeshData } from "../lib/terrain3d";
import { getBuildingWallTexture, getFacadeTexture, getRoofTexture, getSurfaceRoughnessMap } from "./textures";
import { SurfaceMaterial } from "./materials";
import { harmonizeGlbMaterial } from "../lib/materials";
import { useRenderStyle } from "./RenderStyleContext";
import { waterWaveAt } from "./Water3D";
import { Flag3D } from "./Flag3D";
import { banknoteEdgeTexture, banknoteFaceTexture, currencyStrapTexture, currencyThemeFor } from "./cashTextures";
import { computeCashStackLayout } from "../lib/cashStack";
import { ExtraProp3D } from "./ExtraProps3D";
import { BioProp3D, isBioProp } from "./BioProps3D";
import { SpaceProp3D, isSpaceProp } from "./SpaceProps3D";
import { UnderwaterProp3D, isSeabedProp, isUnderwaterProp } from "./UnderwaterProps3D";
import { Desk3D } from "./Desk3D";
import { ShoesPair3D } from "./Shoe3D";
import { Drum3D } from "./Drum3D";
import { GrainPatch3D } from "./Grain3D";
import { Crocodile3D, CrocodileSkeleton3D } from "./Crocodile3D";

const INK = "#1D1D1F";

/** Real-life pointed cargo-ship hull shape (top-down profile extruded vertically). */
function makeShipHullGeo(len: number, beam: number, height: number): THREE.ExtrudeGeometry {
  const hl = len / 2;
  const hb = beam / 2;
  const s = new THREE.Shape();
  s.moveTo(-hl, -hb * 0.85);
  s.lineTo(hl * 0.45, -hb);
  s.quadraticCurveTo(hl * 0.88, -hb * 0.6, hl, 0); // pointed bow
  s.quadraticCurveTo(hl * 0.88, hb * 0.6, hl * 0.45, hb);
  s.lineTo(-hl, hb * 0.85);
  s.quadraticCurveTo(-hl * 1.06, 0, -hl, -hb * 0.85); // gently rounded stern
  const geo = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Sweeping 16th-century Spanish Galleon side-profile hull (upturned prow, wide boardable waist, towering rising stern sheer). */
function makeGalleonSideHullGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Bottom keel (stern -1.85 to bow +1.95)
  s.moveTo(-1.85, 0.0);
  s.lineTo(1.85, 0.0);
  // Curved upturned bow stem & projecting beakhead prow
  s.quadraticCurveTo(2.35, 0.35, 2.65, 1.18);
  s.lineTo(2.22, 1.24);
  // Forecastle upper sheer dropping gently into the wide midship waist deck (x: -0.88 .. +1.08, y: 0.92)
  s.lineTo(1.32, 1.15);
  s.lineTo(1.08, 0.92);
  s.lineTo(-0.88, 0.92);
  // Rising multi-tiered sterncastle (Castillo de Popa)
  s.lineTo(-1.12, 1.42);
  s.lineTo(-1.52, 1.52);
  s.lineTo(-1.72, 2.04);
  s.lineTo(-2.28, 2.18);
  // Raked stern transom sloping down to keel
  s.quadraticCurveTo(-2.15, 0.95, -1.85, 0.0);
  s.closePath();
  const depth = 1.44;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Billowing curved square sail for 16th-century galleons (curved forward in +X wind belly). */
function makeBillowingSailGeo(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 8);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x / w) + 0.5;
    const v = (y / h) + 0.5;
    const belly = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.32;
    pos.setZ(i, belly);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.rotateY(Math.PI / 2);
  return g;
}

/** Curved rigging stay line between two 3D points. */
function makeRiggingStayGeo(from: [number, number, number], to: [number, number, number]): THREE.TubeGeometry {
  const mid: [number, number, number] = [
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2 - 0.12,
    (from[2] + to[2]) / 2,
  ];
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(...from),
    new THREE.Vector3(...mid),
    new THREE.Vector3(...to),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.018, 5, false);
}

/** Triangular lateen sail for the aft mizzenmast of a 16th-century Manila galleon. */
function makeLateenSailGeo(len: number, height: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-len * 0.5, 0);
  s.lineTo(len * 0.45, height);
  s.lineTo(len * 0.35, -height * 0.15);
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

let cachedGalleonSailTex: THREE.CanvasTexture | null = null;
function getGalleonCrossSailTexture(): THREE.CanvasTexture {
  if (cachedGalleonSailTex) return cachedGalleonSailTex;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  if (ctx) {
    // Warm Ilocos cotton canvas sail
    ctx.fillStyle = "#F4EBD6";
    ctx.fillRect(0, 0, 256, 256);
    // Subtle vertical stitched cloth seams
    ctx.strokeStyle = "rgba(120, 95, 65, 0.18)";
    ctx.lineWidth = 2;
    for (let x = 32; x < 256; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
    }
    // Bold crimson Cross of Burgundy (Cruz de Borgoña) saltire on mainsail
    ctx.strokeStyle = "#B92B27";
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(34, 34); ctx.lineTo(222, 222);
    ctx.moveTo(222, 34); ctx.lineTo(34, 222);
    ctx.stroke();
    ctx.fillStyle = "#B92B27";
    for (const t of [0.26, 0.74]) {
      const x1 = 34 + 188 * t;
      const y1 = 34 + 188 * t;
      ctx.fillRect(x1 - 10, y1 - 18, 20, 12);
      ctx.fillRect(256 - x1 - 10, y1 + 6, 20, 12);
    }
    ctx.strokeStyle = "#1D1D1F";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 248);
  }
  cachedGalleonSailTex = new THREE.CanvasTexture(c);
  cachedGalleonSailTex.colorSpace = THREE.SRGBColorSpace;
  return cachedGalleonSailTex;
}

/** Traditional curved Southeast Asian sampan / fishing-boat hull (side-swept double-ended prow). */
function makeSampanHullGeo(len: number, beam: number, height: number): THREE.ExtrudeGeometry {
  const hl = len / 2;
  const hb = beam / 2;
  const s = new THREE.Shape();
  s.moveTo(-hl, 0);
  s.quadraticCurveTo(-hl * 0.5, -hb, 0, -hb);
  s.quadraticCurveTo(hl * 0.55, -hb, hl, 0);
  s.quadraticCurveTo(hl * 0.55, hb, 0, hb);
  s.quadraticCurveTo(-hl * 0.5, hb, -hl, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Lathed classic trophy chalice profile. */
function makeTrophyCupGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.11, 0.42),
    new THREE.Vector2(0.26, 0.54),
    new THREE.Vector2(0.52, 0.92),
    new THREE.Vector2(0.58, 1.24),
    new THREE.Vector2(0.48, 1.24),
    new THREE.Vector2(0.36, 0.72),
    new THREE.Vector2(0.0, 0.62),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

/** Sculpted Singapore Merlion fish-body S-curve profile (facing +X, extruded symmetrically along Z). */
function makeMerlionBodyGeo(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  // Base of pedestal under the curled tail
  s.moveTo(-0.72, 0.0);
  // Sweeping curled fish tail & forked caudal fin at the back (-X)
  s.quadraticCurveTo(-1.12, 0.3, -1.06, 0.88);
  s.quadraticCurveTo(-1.42, 1.18, -1.48, 1.56);
  s.quadraticCurveTo(-1.12, 1.48, -0.96, 1.24);
  s.quadraticCurveTo(-0.98, 1.52, -0.78, 1.72);
  s.quadraticCurveTo(-0.62, 1.32, -0.58, 0.96);
  // Graceful S-curved fish torso rising to the lion's shoulders
  s.quadraticCurveTo(-0.46, 1.62, -0.22, 2.28);
  s.lineTo(0.42, 2.38);
  // Proud arched chest (+X)
  s.quadraticCurveTo(0.76, 1.74, 0.62, 1.0);
  s.quadraticCurveTo(0.44, 0.36, 0.56, 0.0);
  s.closePath();
  const depth = 0.68;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Smooth parabolic tube for the Merlion's spouting water stream. */
function makeMerlionWaterArcGeo(): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    pts.push(new THREE.Vector3(u * 2.65, u * 0.45 - 3.45 * u * u, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 24, 0.095, 10, false);
}

/** Gabled pitched roof with eaves overhang for standalone residential houses. */
function makeGableRoofGeo(width: number, height: number, depth: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(0, height);
  s.lineTo(hw, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

const propTerrainGeoCache = new Map<string, THREE.BufferGeometry>();
function cachedPropMeshGeo(key: string, build: () => TerrainMeshData): THREE.BufferGeometry {
  const hit = propTerrainGeoCache.get(key);
  if (hit) return hit;
  const d = build();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(d.positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(d.normals, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(d.colors, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(d.uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(d.indices, 1));
  propTerrainGeoCache.set(key, geo);
  return geo;
}

const glbCache = new Map<string, THREE.Object3D>();

function normalizeGlbScene(raw: THREE.Object3D, targetHeightM?: number, harmonize = true): THREE.Group {
  const root = raw.clone(true);
  const microRough = harmonize ? getSurfaceRoughnessMap("plaster") : null;
  root.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if ("side" in m) m.side = THREE.DoubleSide;
          if (m instanceof THREE.MeshStandardMaterial) {
            if (harmonize) {
              harmonizeGlbMaterial(m, microRough);
            } else {
              m.envMapIntensity = Math.max(m.envMapIntensity ?? 1, 0.85);
              m.needsUpdate = true;
            }
          }
        }
      }
    }
  });
  // Scale to real-world catalog targetHeightM when available, otherwise normalize largest dimension to 2.4m,
  // centered on X/Z and grounded cleanly on y = 0.
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const normScale = targetHeightM && targetHeightM > 0
    ? targetHeightM / Math.max(size.y, 0.001)
    : 2.4 / maxDim;
  const wrapper = new THREE.Group();
  root.scale.multiplyScalar(normScale);
  root.position.set(
    -center.x * normScale,
    -box.min.y * normScale,
    -center.z * normScale,
  );
  wrapper.add(root);
  return wrapper;
}

export const GlbModelProp: React.FC<{ modelId: string; targetHeightM?: number }> = ({ modelId, targetHeightM }) => {
  const { advance } = useThree();
  const { glbHarmonize } = useRenderStyle();
  const harmonize = glbHarmonize ?? true;
  const cacheKey = `${modelId}:${targetHeightM ?? "auto"}:h${harmonize ? 1 : 0}`;
  const cached = glbCache.get(cacheKey);
  const [scene, setScene] = useState<THREE.Object3D | null>(() => (cached ? cached.clone(true) : null));
  const [done, setDone] = useState<boolean>(() => Boolean(cached));
  // Register delayRender synchronously during initial render so Remotion waits
  // for async GLB loading inside ThreeCanvas before taking the screenshot.
  const [handle] = useState<number | null>(() => (cached ? null : delayRender(`load glb ${modelId}`)));
  const releasedRef = React.useRef(false);

  useEffect(() => {
    if (cached) return;
    const loader = new GLTFLoader();
    let active = true;
    loader.load(
      staticFile(`models/${modelId}.glb`),
      gltf => {
        if (!active) return;
        const normalized = normalizeGlbScene(gltf.scene, targetHeightM, harmonize);
        glbCache.set(cacheKey, normalized);
        setScene(normalized.clone(true));
        setDone(true);
      },
      undefined,
      err => {
        console.error(`[GlbModelProp] Failed to load models/${modelId}.glb:`, err);
        if (active) setDone(true);
      },
    );
    return () => { active = false; };
  }, [modelId, targetHeightM, harmonize, cacheKey, cached]);

  useEffect(() => {
    if (!done || handle === null || releasedRef.current) return;
    releasedRef.current = true;
    const raf = requestAnimationFrame(() => {
      // ThreeCanvas uses frameloop="never"; trigger an explicit R3F frame
      // after <primitive> mounts so WebGL paints the GLB before screenshot.
      advance(Date.now());
      continueRender(handle);
    });
    return () => cancelAnimationFrame(raf);
  }, [done, scene, handle, advance]);

  return scene ? <primitive object={scene} /> : null;
};

const SingleProp: React.FC<{
  prop: Prop3dSpec;
  frame: number;
  fps: number;
  era?: Scene3dSpec["era"];
  targetHeightM?: number;
}> = ({ prop, frame, fps, era, targetHeightM }) => {
  const scale = Math.max(0.001, prop.scale);
  const c = prop.color;
  const tSec = frame / Math.max(1, fps);

  const shipHullGeo = useMemo(() => (prop.type === "ship" ? makeShipHullGeo(3.8, 1.32, 0.66) : null), [prop.type]);
  const shipKeelGeo = useMemo(() => (prop.type === "ship" ? makeShipHullGeo(3.65, 1.24, 0.24) : null), [prop.type]);
  const isHistoricEra = era === "ancient" || era === "medieval" || era === "renaissance" || era === "early-modern";
  const galleonHullGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeGalleonSideHullGeo() : null), [prop.type, isHistoricEra]);
  const galleonMainSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(1.85, 1.25) : null), [prop.type, isHistoricEra]);
  const galleonTopSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(1.32, 0.84) : null), [prop.type, isHistoricEra]);
  const galleonSpritSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(0.9, 0.62) : null), [prop.type, isHistoricEra]);
  const galleonLateenGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeLateenSailGeo(1.5, 1.15) : null), [prop.type, isHistoricEra]);
  const galleonCrossTex = useMemo(() => (prop.type === "ship" && isHistoricEra ? getGalleonCrossSailTexture() : null), [prop.type, isHistoricEra]);
  const galleonStays = useMemo(
    () =>
      prop.type === "ship" && isHistoricEra
        ? [
            makeRiggingStayGeo([2.95, 1.85, 0], [1.15, 3.65, 0]),
            makeRiggingStayGeo([1.15, 3.65, 0], [0.05, 4.45, 0]),
            makeRiggingStayGeo([0.05, 4.45, 0], [-1.25, 3.75, 0]),
            makeRiggingStayGeo([0.05, 3.5, 0], [-0.45, 1.05, 0.68]),
            makeRiggingStayGeo([0.05, 3.5, 0], [-0.45, 1.05, -0.68]),
          ]
        : [],
    [prop.type, isHistoricEra],
  );
  const sampanGeo = useMemo(() => (prop.type === "fishing-boat" ? makeSampanHullGeo(3.4, 1.15, 0.5) : null), [prop.type]);
  const trophyGeo = useMemo(() => (prop.type === "trophy" ? makeTrophyCupGeo() : null), [prop.type]);
  const merlionBodyGeo = useMemo(() => (prop.type === "merlion" ? makeMerlionBodyGeo() : null), [prop.type]);
  const merlionWaterGeo = useMemo(() => (prop.type === "merlion" ? makeMerlionWaterArcGeo() : null), [prop.type]);
  const houseRoofGeo = useMemo(() => (prop.type === "house" ? makeGableRoofGeo(3.05, 1.15, 2.48) : null), [prop.type]);

  // Real buoyancy physics for water vessels (sample the same wave field as Water3D).
  // When prop.y is explicitly set (e.g. a hero galleon aligned so characters stand on its waist deck),
  // honour prop.y and damp rocking to a gentle swell so characters never clip through the deck.
  const isBoat = prop.type === "ship" || prop.type === "fishing-boat" || prop.type === "wooden-skiff" || prop.type === "warship";
  const wave = isBoat ? waterWaveAt(prop.x, prop.z, tSec, 0.09) : null;
  const waveScale = isBoat && prop.y !== undefined ? 0.12 : 1;

  // Airborne hover & gentle banking for aircraft & satellites.
  const isAirborne = prop.type === "airplane" || prop.type === "fighter-jet" || prop.type === "helicopter" || prop.type === "satellite";
  const isBio = isBioProp(prop.type);
  const isSpace = isSpaceProp(prop.type);
  const isUnderwater = isUnderwaterProp(prop.type);
  const isSeabed = isSeabedProp(prop.type);
  const airHoverY = isAirborne ? (prop.type === "satellite" ? 4.4 : 3.6) + Math.sin(tSec * 2.1 + prop.x) * 0.16 : 0;
  const airBank = isAirborne ? Math.sin(tSec * 1.4 + prop.z) * 0.08 : 0;
  const baseY = isBoat ? (prop.y ?? -0.52) + (wave?.y ?? 0) * waveScale : (prop.y ?? 0) + airHoverY;

  // Subtle wind sway for trees.
  const treeWind = prop.type === "tree" ? Math.sin(tSec * 1.4 + prop.x * 0.7) * 0.032 : 0;

  return (
    <group
      position={[prop.x, baseY, prop.z]}
      rotation={[wave ? wave.pitch * waveScale : airBank, prop.rotY ?? 0, wave ? wave.roll * waveScale : treeWind]}
      scale={[scale, scale, scale]}
    >
      {prop.type === "model" && prop.model && <GlbModelProp modelId={prop.model} targetHeightM={targetHeightM} />}
      <Inked>
        {prop.type === "flag" && <Flag3D flagId={prop.flag ?? "singapore"} flagSpec={prop.flagSpec} color={c} frame={frame} fps={fps} />}

        {/* Architectural mid-rise building with stone lobby base, pilasters, storefront glazing, entrance canopy, cornice & rooftop penthouse */}
        {prop.type === "building" && (
          <group>
            {/* Ground-floor stone podium + recessed storefront glass + flanking lobby pilasters */}
            <InkBox size={[2.4, 0.96, 2.18]} position={[0, 0.48, 0]} color="#475569" />
            <InkBox size={[0.8, 0.8, 0.14]} position={[0, 0.42, 1.06]} color="#0F172A" castShadow={false} />
            <InkBox size={[0.04, 0.78, 0.16]} position={[0, 0.42, 1.08]} color="#CBD5E1" castShadow={false} />
            {([-0.78, 0.78] as const).map((sx, i) => (
              <InkBox key={`sf-${i}`} size={[0.48, 0.56, 0.1]} position={[sx, 0.5, 1.08]} color="#BAE6FD" castShadow={false} />
            ))}
            <InkBox size={[1.28, 0.12, 0.46]} position={[0, 0.9, 1.22]} color="#CBD5E1" />
            {/* Main windowed facade + vertical corner pilasters + mid-floor stringcourse */}
            <InkBox size={[2.22, 2.7, 2.02]} position={[0, 2.3, 0]} color={c ?? "#E2A97A"} map={getFacadeTexture(c ?? "#E2A97A", true)} />
            {([-1.06, 1.06] as const).map((px, i) => (
              <InkBox key={`pil-${i}`} size={[0.16, 2.74, 0.18]} position={[px, 2.3, 0.98]} color="#CBD5E1" castShadow={false} />
            ))}
            <InkBox size={[2.32, 0.1, 2.12]} position={[0, 2.25, 0]} color="#94A3B8" castShadow={false} />
            {/* Stepped roof parapet, cornice, stairwell penthouse & twin HVAC units */}
            <InkBox size={[2.46, 0.24, 2.26]} position={[0, 3.74, 0]} color="#334155" castShadow={false} />
            <InkBox size={[0.98, 0.46, 0.86]} position={[-0.45, 4.08, -0.22]} color="#64748B" />
            <InkBox size={[0.56, 0.28, 0.56]} position={[0.52, 3.98, -0.15]} color="#94A3B8" />
            <mesh position={[-0.45, 4.65, -0.22]}>
              <cylinderGeometry args={[0.025, 0.04, 0.7, 8]} />
              <SurfaceMaterial kind="metal" color="#94A3B8" />
            </mesh>
          </group>
        )}

        {/* Sculpted residential house with stone foundation, textured stucco walls, tiled gabled roof, porch columns, shuttered reflective windows, flower boxes & brick chimney */}
        {prop.type === "house" && houseRoofGeo && (
          <group>
            {/* Stone foundation plinth & front porch deck + steps */}
            <InkBox size={[2.8, 0.26, 2.3]} position={[0, 0.13, 0]} color="#64748B" kind="stone" />
            <InkBox size={[1.45, 0.16, 0.62]} position={[0, 0.08, 1.38]} color="#94A3B8" kind="stone" />
            {/* Main textured stucco walls */}
            <InkBox
              size={[2.68, 1.84, 2.16]}
              position={[0, 1.18, 0]}
              color={c ?? "#F5EFE6"}
              map={getBuildingWallTexture("stucco", c ?? "#F5EFE6")}
              kind="stucco"
            />
            {/* Inked gabled pitched roof with procedural clay tile texture + ridge beam */}
            <Inked thickness={0.032}>
              <mesh geometry={houseRoofGeo} position={[0, 2.04, 0]} castShadow receiveShadow>
                <SurfaceMaterial kind="roof-tile" color="#9A3412" map={getRoofTexture("tile", "#9A3412")} />
              </mesh>
            </Inked>
            <InkBox size={[0.14, 0.14, 2.54]} position={[0, 3.18, 0]} color="#7C2D12" kind="roof-tile" castShadow={false} />
            {/* Textured brick chimney + stone cap */}
            <InkBox size={[0.38, 0.96, 0.38]} position={[0.76, 2.78, -0.35]} color="#7C2D12" map={getBuildingWallTexture("brick", "#7C2D12")} kind="brick" />
            <InkBox size={[0.48, 0.12, 0.48]} position={[0.76, 3.3, -0.35]} color="#475569" kind="stone" />
            {/* Covered front porch roof + twin columns + paneled wooden door + warm porch lantern */}
            <InkBox size={[1.38, 0.12, 0.56]} position={[0, 1.48, 1.34]} rotation={[0.12, 0, 0]} color="#9A3412" kind="roof-tile" />
            {([-0.56, 0.56] as const).map((px, i) => (
              <InkBox key={`pc-${i}`} size={[0.1, 1.24, 0.1]} position={[px, 0.82, 1.54]} color="#F8FAFC" kind="wood" />
            ))}
            <InkBox size={[0.62, 1.12, 0.1]} position={[0, 0.82, 1.09]} color="#78350F" kind="wood" castShadow={false} />
            <mesh position={[0.4, 1.18, 1.16]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshBasicMaterial color="#FEF08A" />
            </mesh>
            {/* Shuttered framed front windows with reflective glass, muntin crossbars, warm glow & flower boxes */}
            {([-0.86, 0.86] as const).map((wx, i) => (
              <group key={`hw-${i}`} position={[wx, 1.24, 1.09]}>
                <InkBox size={[0.52, 0.58, 0.08]} position={[0, 0, 0]} color="#334155" kind="wood" castShadow={false} />
                <mesh position={[0, 0, 0.042]}>
                  <planeGeometry args={[0.44, 0.5]} />
                  <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.55} roughness={0.5} />
                </mesh>
                <mesh position={[0, 0, 0.048]}>
                  <planeGeometry args={[0.44, 0.5]} />
                  <SurfaceMaterial kind="glass" color="#BAE6FD" transparent opacity={0.36} proceduralMaps={false} />
                </mesh>
                {/* Window cross muntins */}
                <InkBox size={[0.52, 0.04, 0.1]} position={[0, 0, 0.02]} color="#475569" kind="wood" castShadow={false} />
                <InkBox size={[0.04, 0.58, 0.1]} position={[0, 0, 0.02]} color="#475569" kind="wood" castShadow={false} />
                {/* Decorative shutters */}
                <InkBox size={[0.14, 0.58, 0.06]} position={[-0.34, 0, 0.01]} color="#2E5B47" kind="wood" castShadow={false} />
                <InkBox size={[0.14, 0.58, 0.06]} position={[0.34, 0, 0.01]} color="#2E5B47" kind="wood" castShadow={false} />
                {/* Sill + flower box */}
                <InkBox size={[0.6, 0.12, 0.16]} position={[0, -0.34, 0.05]} color="#78350F" kind="wood" castShadow={false} />
                <InkBox size={[0.52, 0.08, 0.12]} position={[0, -0.25, 0.05]} color="#16A34A" kind="foliage" castShadow={false} />
              </group>
            ))}
          </group>
        )}

        {/* Modern stepped glass skyscraper with podium, upper setback, crown, and spire */}
        {prop.type === "tower" && (
          <group>
            {/* Lower wide podium base */}
            <InkBox size={[2.25, 1.2, 2.15]} position={[0, 0.6, 0]} color="#334155" />
            {/* Main skyscraper shaft */}
            <InkBox size={[1.9, 4.1, 1.9]} position={[0, 3.2, 0]} color={c ?? "#76B900"} map={getFacadeTexture(c ?? "#76B900", true)} />
            {/* Upper architectural setback tier */}
            <InkBox size={[1.45, 0.95, 1.45]} position={[0, 5.7, 0]} color={c ?? "#76B900"} map={getFacadeTexture(c ?? "#76B900", true)} />
            {/* Roof parapet & crown */}
            <InkBox size={[1.6, 0.18, 1.6]} position={[0, 6.24, 0]} color="#334155" />
            <InkBox size={[0.92, 0.34, 0.92]} position={[0, 6.48, 0]} color="#E2E8F0" />
            {/* Rooftop communications spire + aviation beacon */}
            <mesh position={[0, 7.18, 0]} castShadow>
              <cylinderGeometry args={[0.03, 0.09, 1.1, 8]} />
              <SurfaceMaterial kind="metal" color="#94A3B8" />
            </mesh>
            <mesh position={[0, 7.76, 0]}>
              <sphereGeometry args={[0.08, 8, 8]} />
              <meshBasicMaterial color="#EF4444" />
            </mesh>
          </group>
        )}

        {prop.type === "server-rack" && (
          <group>
            <InkBox size={[1.4, 3.6, 1.2]} position={[0, 1.8, 0]} color={c ?? "#1E293B"} />
            {[0.9, 1.6, 2.3, 3.0].map(y => (
              <mesh key={y} position={[0, y, 0.63]}>
                <boxGeometry args={[1.0, 0.14, 0.05]} />
                <SurfaceMaterial kind="plastic" color="#76B900" emissive="#76B900" emissiveIntensity={0.9} />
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

        {/* Realistic illustrated banknote bundles aligned to the script's currency & monetary amount */}
        {prop.type === "cash-stack" && (() => {
          const cur = prop.currency ?? "$";
          const layout = computeCashStackLayout({
            currency: cur,
            denomination: prop.denomination,
            amount: prop.amount,
          });
          const theme = currencyThemeFor(cur, c);
          const faceTex = banknoteFaceTexture(cur, layout.denomination, c);
          const edgeTex = banknoteEdgeTexture(cur, c);
          const strapTex = currencyStrapTexture(cur, layout.denomination, c, layout.strapLabel);
          return (
            <group>
              {layout.bundles.map((b, i) => {
                const p = Math.max(0, Math.min(1, (tSec - b.delay) / 0.28));
                if (p <= 0.001) return null;
                const ease = 1 - Math.pow(1 - p, 3);
                const dropY = (1 - ease) * 0.42;
                const s = 0.72 + 0.28 * ease;
                const h = 0.155 * b.heightScale;
                return (
                  <group key={i} position={[b.pos[0], b.pos[1] + dropY, b.pos[2]]} rotation={[0, b.rotY, 0]} scale={[s, s, s]}>
                    {/* Layered paper-edge banknote stack body */}
                    <mesh castShadow receiveShadow>
                      <boxGeometry args={[0.58, h, 0.31]} />
                      <meshBasicMaterial attach="material-0" map={edgeTex} />
                      <meshBasicMaterial attach="material-1" map={edgeTex} />
                      <meshBasicMaterial attach="material-2" map={faceTex} />
                      <meshBasicMaterial attach="material-3" color={theme.dark} />
                      <meshBasicMaterial attach="material-4" map={edgeTex} />
                      <meshBasicMaterial attach="material-5" map={edgeTex} />
                    </mesh>
                    {/* Crisp ink rim around bundle */}
                    <InkBox size={[0.59, 0.014, 0.32]} position={[0, -h / 2 + 0.002, 0]} color={theme.dark} castShadow={false} />
                    {/* Printed paper currency wrapper strap (bundle value visible from front & top) */}
                    <mesh position={[0, 0.003, 0]} castShadow>
                      <boxGeometry args={[0.165, h + 0.013, 0.328]} />
                      <meshBasicMaterial attach="material-0" color="#FEF3C7" />
                      <meshBasicMaterial attach="material-1" color="#FEF3C7" />
                      <meshBasicMaterial attach="material-2" map={strapTex} />
                      <meshBasicMaterial attach="material-3" color="#FEF3C7" />
                      <meshBasicMaterial attach="material-4" map={strapTex} />
                      <meshBasicMaterial attach="material-5" map={strapTex} />
                    </mesh>
                  </group>
                );
              })}
              {/* Slightly fanned single banknote resting on top of the highest bundle */}
              {tSec >= layout.topBillDelay && (
                <mesh position={layout.topBillPos} rotation={[-Math.PI / 2, 0.04, 0.18]} castShadow>
                  <planeGeometry args={[0.58, 0.31]} />
                  <meshBasicMaterial map={faceTex} side={THREE.DoubleSide} />
                </mesh>
              )}
              {/* Gleaming metallic coin mini-stacks beside the cash */}
              {[
                [0.64, 0.06, 0.18, 0.12],
                [0.76, 0.04, 0.12, 0.08],
                [-0.65, 0.05, 0.16, 0.1],
              ].map(([cx, cy, cz, ch], ci) => (
                <mesh key={`coin-${ci}`} position={[cx!, cy!, cz!]} castShadow>
                  <cylinderGeometry args={[0.09, 0.09, ch!, 16]} />
                  <SurfaceMaterial kind="metal" color="#FACC15" />
                </mesh>
              ))}
            </group>
          );
        })()}

        {/* Real-life tapered cargo ship hull + bridge + containers + cylindrical smokestack */}
        {/* Ornate 16th-century Spanish Manila Galleon (pre-1900 eras) OR modern container ship */}
        {prop.type === "ship" && shipHullGeo && shipKeelGeo && (
          isHistoricEra && galleonHullGeo && galleonMainSailGeo && galleonTopSailGeo && galleonSpritSailGeo && galleonLateenGeo ? (
            <group>
              {/* Sweeping carvel-planked Philippine teak galleon hull with high stern sheer & beakhead prow */}
              <mesh geometry={galleonHullGeo} position={[0, 0.05, 0]} castShadow receiveShadow>
                <SurfaceMaterial kind="wood" color={c ?? "#6B4226"} />
              </mesh>
              {/* Planked wooden waist deck + starboard & port bulwark railings (so characters stand cleanly INSIDE the galleon) */}
              <InkBox size={[1.98, 0.03, 1.38]} position={[0.1, 0.97, 0]} color="#7D5434" castShadow={false} />
              <InkBox size={[2.0, 0.22, 0.09]} position={[0.1, 1.09, 0.71]} color={c ?? "#6B4226"} castShadow={false} />
              <InkBox size={[2.04, 0.05, 0.12]} position={[0.1, 1.21, 0.71]} color="#B68B56" castShadow={false} />
              <InkBox size={[2.0, 0.28, 0.09]} position={[0.1, 1.12, -0.71]} color={c ?? "#6B4226"} castShadow={false} />
              <InkBox size={[2.04, 0.05, 0.12]} position={[0.1, 1.27, -0.71]} color="#B68B56" castShadow={false} />
              {/* 2 dark-oak rubbing wales + golden ornamental trim band along the hull */}
              <InkBox size={[3.8, 0.11, 1.56]} position={[0.05, 0.48, 0]} color="#3D2412" castShadow={false} />
              <InkBox size={[3.95, 0.1, 1.58]} position={[0.0, 0.92, 0]} color="#D4A359" castShadow={false} />
              {/* Row of 5 gunports with tiny protruding bronze cannon muzzles (visible above waterline even on boardable hero scale) */}
              {[-0.85, -0.35, 0.15, 0.65, 1.15].map((gx, gi) => (
                <group key={gi} position={[gx, 0.87, 0]}>
                  <InkBox size={[0.18, 0.14, 1.6]} position={[0, 0, 0]} color="#1D1D1F" castShadow={false} />
                  <mesh position={[0, 0, 0.84]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.038, 0.046, 0.2, 8]} />
                    <SurfaceMaterial kind="metal" color="#8C6D3B" />
                  </mesh>
                  <mesh position={[0, 0, -0.84]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.038, 0.046, 0.2, 8]} />
                    <SurfaceMaterial kind="metal" color="#8C6D3B" />
                  </mesh>
                </group>
              ))}
              {/* Ornate gilded Sterncastle (Castillo de Popa) cabin windows, gallery balcony & golden stern lantern */}
              <InkBox size={[0.16, 0.42, 1.06]} position={[-2.14, 1.62, 0]} color="#FDE68A" castShadow={false} />
              <InkBox size={[0.2, 0.1, 1.24]} position={[-2.16, 1.38, 0]} color="#D4A359" castShadow={false} />
              <InkBox size={[0.88, 0.12, 1.42]} position={[-1.72, 2.2, 0]} color="#D4A359" castShadow={false} />
              {/* Glowing golden stern lantern (farol de popa) */}
              <mesh position={[-2.12, 2.48, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.09, 0.34, 8]} />
                <SurfaceMaterial kind="glass" color="#FDE047" emissive="#F59E0B" emissiveIntensity={0.8} />
              </mesh>
              <mesh position={[-2.12, 2.72, 0]}>
                <coneGeometry args={[0.14, 0.18, 8]} />
                <SurfaceMaterial kind="metal" color="#B48A3E" />
              </mesh>
              {/* Angled Bowsprit + Golden Figurehead + Spritsail */}
              <InkBox size={[0.28, 0.24, 0.22]} position={[2.42, 1.22, 0]} color="#E6B84C" castShadow={false} />
              <mesh position={[2.68, 1.56, 0]} rotation={[0, 0, -1.06]} castShadow>
                <cylinderGeometry args={[0.04, 0.08, 1.75, 8]} />
                <SurfaceMaterial kind="wood" color="#4A2D18" />
              </mesh>
              <mesh geometry={galleonSpritSailGeo} position={[2.75, 1.35, 0]} rotation={[0, -0.5, 0]} castShadow>
                <SurfaceMaterial kind="fabric" color="#EFE4CC" side={THREE.DoubleSide} />
              </mesh>

              {/* Fore-mast (Palo Trinquete) + wooden yardarms + billowing square course & topsail */}
              <mesh position={[1.15, 2.38, 0]} castShadow>
                <cylinderGeometry args={[0.05, 0.085, 3.0, 8]} />
                <SurfaceMaterial kind="wood" color="#4A2D18" />
              </mesh>
              <InkBox size={[0.08, 0.08, 1.55]} position={[1.15, 2.86, 0]} rotation={[0, -0.58, 0]} color="#3D2412" castShadow={false} />
              <InkBox size={[0.07, 0.07, 1.15]} position={[1.15, 3.6, 0]} rotation={[0, -0.58, 0]} color="#3D2412" castShadow={false} />
              <mesh geometry={galleonTopSailGeo} position={[1.22, 2.48, 0]} rotation={[0, -0.58, 0]} castShadow>
                <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
              </mesh>
              <mesh geometry={galleonTopSailGeo} position={[1.2, 3.3, 0]} rotation={[0, -0.58, 0]} scale={[0.78, 0.72, 1]} castShadow>
                <SurfaceMaterial kind="fabric" color="#EFE4CC" side={THREE.DoubleSide} />
              </mesh>

              {/* Main-mast (Palo Mayor) — tallest mast, crow's nest, yardarms, Cross of Burgundy mainsail, topsail & crimson pennon */}
              <mesh position={[0.05, 2.88, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.1, 4.35, 8]} />
                <SurfaceMaterial kind="wood" color="#4A2D18" />
              </mesh>
              <mesh position={[0.05, 3.55, 0]} castShadow>
                <cylinderGeometry args={[0.26, 0.18, 0.24, 10]} />
                <SurfaceMaterial kind="wood" color="#5B361C" />
              </mesh>
              <InkBox size={[0.09, 0.09, 2.05]} position={[0.05, 3.16, 0]} rotation={[0, -0.58, 0]} color="#3D2412" castShadow={false} />
              <InkBox size={[0.07, 0.07, 1.45]} position={[0.05, 4.24, 0]} rotation={[0, -0.58, 0]} color="#3D2412" castShadow={false} />
              <mesh geometry={galleonMainSailGeo} position={[0.14, 2.6, 0]} rotation={[0, -0.58, 0]} castShadow>
                <SurfaceMaterial kind="fabric" map={galleonCrossTex ?? undefined} color="#FFFFFF" side={THREE.DoubleSide} />
              </mesh>
              <mesh geometry={galleonTopSailGeo} position={[0.12, 3.94, 0]} rotation={[0, -0.58, 0]} scale={[0.94, 0.88, 1]} castShadow>
                <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
              </mesh>
              {/* Crimson imperial pennon streaming from mainmast peak */}
              <InkBox size={[0.92, 0.18, 0.03]} position={[-0.42, 4.95, 0]} color="#C83E2B" castShadow={false} />

              {/* Mizzen-mast (Palo de Mesana) atop sterncastle with angled lateen yard & triangular lateen sail */}
              <mesh position={[-1.25, 2.95, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.07, 2.15, 8]} />
                <SurfaceMaterial kind="wood" color="#4A2D18" />
              </mesh>
              <mesh position={[-1.22, 3.1, 0.05]} rotation={[0, 0, 0.62]} castShadow>
                <cylinderGeometry args={[0.03, 0.035, 1.95, 6]} />
                <SurfaceMaterial kind="wood" color="#3D2412" />
              </mesh>
              <mesh geometry={galleonLateenGeo} position={[-1.25, 2.88, 0.06]} castShadow>
                <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
              </mesh>

              {/* Abaca standing rigging stays */}
              {galleonStays.map((sg, si) => (
                <mesh key={si} geometry={sg}>
                  <meshBasicMaterial color="#3A281A" />
                </mesh>
              ))}
            </group>
          ) : (
            <group>
              {/* Sculpted crimson anti-fouling keel & flared steel cargo hull with crisp ink outlines */}
              <Inked thickness={0.032}>
                <mesh geometry={shipKeelGeo} position={[0, 0.0, 0]} castShadow receiveShadow>
                  <SurfaceMaterial kind="metal" color="#B91C1C" roughness={0.48} />
                </mesh>
                <mesh geometry={shipHullGeo} position={[0, 0.24, 0]} castShadow receiveShadow>
                  <SurfaceMaterial kind="metal" color={c ?? "#1E293B"} roughness={0.45} />
                </mesh>
              </Inked>
              {/* Raised forecastle bow mast & deck coaming */}
              <InkBox size={[0.07, 0.85, 0.07]} position={[1.72, 1.32, 0]} color="#F8FAFC" castShadow={false} />
              {/* 2-tier multi-color intermodal container stacks */}
              <InkBox size={[0.78, 0.44, 0.88]} position={[0.92, 1.12, 0]} color="#D97706" />
              <InkBox size={[0.78, 0.44, 0.88]} position={[0.92, 1.56, 0]} color="#0D9488" />
              <InkBox size={[0.78, 0.44, 0.88]} position={[0.06, 1.12, 0]} color="#2563EB" />
              <InkBox size={[0.78, 0.44, 0.88]} position={[0.06, 1.56, 0]} color="#DC2626" />
              {/* Deck cargo crane between container bays */}
              <InkBox size={[0.14, 1.15, 0.14]} position={[0.5, 1.48, 0]} color="#FACC15" />
              <InkBox size={[0.75, 0.1, 0.1]} position={[0.82, 2.02, 0]} rotation={[0, 0, 0.24]} color="#FACC15" castShadow={false} />
              {/* Tiered white accommodation block + winged navigation bridge + radar mast */}
              <InkBox size={[1.05, 0.96, 0.98]} position={[-1.08, 1.38, 0]} color="#F1F5F9" />
              <InkBox size={[0.82, 0.36, 1.24]} position={[-1.02, 1.98, 0]} color="#F8FAFC" />
              <InkBox size={[0.72, 0.18, 1.28]} position={[-0.98, 2.0, 0]} color="#0F172A" castShadow={false} />
              {/* Orange lifeboats on side davits */}
              {([-0.54, 0.54] as const).map((lz, i) => (
                <InkBox key={`lb-${i}`} size={[0.38, 0.16, 0.14]} position={[-1.05, 1.44, lz]} color="#F97316" castShadow={false} />
              ))}
              {/* Radar mast + banded angled funnel smokestack */}
              <InkBox size={[0.06, 0.72, 0.06]} position={[-0.95, 2.52, 0]} color="#94A3B8" castShadow={false} />
              <InkBox size={[0.36, 0.05, 0.06]} position={[-0.95, 2.76, 0]} color="#F8FAFC" castShadow={false} />
              <group position={[-1.34, 2.42, 0]} rotation={[0, 0, 0.14]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.15, 0.2, 0.76, 12]} />
                  <SurfaceMaterial kind="metal" color="#DC2626" roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.28, 0]}>
                  <cylinderGeometry args={[0.155, 0.165, 0.18, 12]} />
                  <SurfaceMaterial kind="metal" color="#0F172A" roughness={0.5} />
                </mesh>
              </group>
            </group>
          )
        )}

        {/* Traditional 1950s wooden Southeast Asian sampan / fishing boat with curved hull & arched roof */}
        {prop.type === "fishing-boat" && sampanGeo && (
          <group>
            <mesh geometry={sampanGeo} position={[0, 0.0, 0]} castShadow receiveShadow>
              <SurfaceMaterial kind="wood" color={c ?? "#7C4A22"} />
            </mesh>
            {/* Arched woven bamboo canopy roof (half-cylinder) */}
            <mesh position={[-0.25, 0.58, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <cylinderGeometry args={[0.56, 0.56, 1.35, 14, 1, false, 0, Math.PI]} />
              <SurfaceMaterial kind="thatch" color="#D6B284" side={THREE.DoubleSide} />
            </mesh>
            {/* Tapered wooden mast + yardarm */}
            <mesh position={[0.85, 1.25, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.04, 0.06, 1.65, 8]} />
              <SurfaceMaterial kind="wood" color="#5C3A21" />
            </mesh>
            <InkBox size={[0.06, 0.06, 0.95]} position={[0.85, 1.85, 0]} color="#5C3A21" />
          </group>
        )}

        {prop.type === "island" && (
          <group>
            <mesh
              geometry={cachedPropMeshGeo(`island:${c ?? "default"}`, () =>
                buildSculptedIslandData({
                  radius: 2.75,
                  peakHeight: 1.85,
                  sandHex: "#DFC28C",
                  grassHex: c ?? "#3E8446",
                  rockHex: "#64748B",
                }),
              )}
              position={[0, 0.02, 0]}
              castShadow
              receiveShadow
            >
              <SurfaceMaterial kind="rock" color="#FFFFFF" vertexColors normalScale={0.6} />
            </mesh>
            {/* Miniature highland foliage clusters anchoring the island ridge */}
            {[
              [-0.65, 0.88, 0.42, 0.36],
              [0.58, 0.78, -0.35, 0.32],
              [0.12, 1.05, 0.55, 0.28],
            ].map(([fx, fy, fz, fr], fi) => (
              <mesh
                key={fi}
                geometry={cachedPropMeshGeo(`island-fol:${fi}`, () =>
                  buildFoliageCanopyData({ radius: fr!, baseHex: "#2D7A43", tipHex: "#55B869", shadowHex: "#154223", seed: 71 + fi * 13 }),
                )}
                position={[fx!, fy!, fz!]}
                castShadow
              >
                <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
              </mesh>
            ))}
          </group>
        )}

        {/* Real-life lathed chalice trophy + curved torus handles */}
        {prop.type === "trophy" && trophyGeo && (
          <group>
            <InkBox size={[1.05, 0.32, 1.05]} position={[0, 0.16, 0]} color="#1E293B" />
            <InkBox size={[0.78, 0.14, 0.78]} position={[0, 0.39, 0]} color="#334155" />
            <mesh geometry={trophyGeo} position={[0, 0.46, 0]} castShadow receiveShadow>
              <SurfaceMaterial kind="metal" color={c ?? "#FACC15"} />
            </mesh>
            <mesh position={[-0.5, 1.42, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <torusGeometry args={[0.24, 0.055, 8, 16, Math.PI]} />
              <SurfaceMaterial kind="metal" color="#EAB308" />
            </mesh>
            <mesh position={[0.5, 1.42, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
              <torusGeometry args={[0.24, 0.055, 8, 16, Math.PI]} />
              <SurfaceMaterial kind="metal" color="#EAB308" />
            </mesh>
          </group>
        )}

        {/* Era-aware illustrated table/desk (computer workstation is optional via prop.hasComputer) */}
        {prop.type === "desk" && (
          <Desk3D
            color={c}
            era={era}
            deskStyle={prop.deskStyle}
            hasComputer={prop.hasComputer}
            screenMotif={prop.screenMotif}
            screenSubject={prop.screenSubject}
            screenTitle={prop.screenTitle}
            screenLines={prop.screenLines}
            screenAccent={prop.screenAccent}
          />
        )}

        {/* Sculpted pair of 3D leather shoes (any color, e.g. red shoes, dress shoes, slippers) */}
        {prop.type === "shoes" && (
          <ShoesPair3D color={c ?? "#C8242B"} />
        )}

        {/* Sculpted 3D rope-laced wooden drum with counter-hoops, skin head, and drumsticks */}
        {prop.type === "drum" && (
          <group position={[0, 0.28, 0]}>
            <Drum3D size={[0.68, 0.56, 0.68]} color={c ?? "#9E5C2A"} />
          </group>
        )}

        {/* Lush swaying 3D botanical grain/wheat/rye field patch */}
        {prop.type === "grain-field" && (
          <GrainPatch3D size={[4.2, 1.25, 2.2]} color={c ?? "#D2AE50"} frame={frame} />
        )}

        {/* Realistic sculpted 3D saltwater crocodile */}
        {prop.type === "crocodile" && (
          <Crocodile3D size={[1.6, 0.82, 6.4]} color={c ?? "#4A5E35"} frame={frame} />
        )}

        {/* Museum-grade suspended 3D crocodile skeleton */}
        {prop.type === "crocodile-skeleton" && (
          <CrocodileSkeleton3D size={[1.5, 1.2, 6.2]} color={c ?? "#EDE4CE"} />
        )}

        {/* Sculpted illustrated tree with bark-textured flared roots, forked branches, and noise-displaced vertex-AO canopy */}
        {prop.type === "tree" && (
          <group>
            {/* Flared root base + tapered bark trunk */}
            <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.26, 0.44, 0.42, 10]} />
              <SurfaceMaterial kind="bark" color="#6B3A14" />
            </mesh>
            <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.16, 0.27, 1.55, 10]} />
              <SurfaceMaterial kind="bark" color="#78350F" />
            </mesh>
            {/* Forked boughs reaching into the canopy */}
            <mesh position={[-0.3, 1.72, 0.04]} rotation={[0, 0, 0.52]} castShadow>
              <cylinderGeometry args={[0.08, 0.13, 0.85, 8]} />
              <SurfaceMaterial kind="bark" color="#78350F" />
            </mesh>
            <mesh position={[0.32, 1.76, -0.05]} rotation={[0, 0, -0.48]} castShadow>
              <cylinderGeometry args={[0.08, 0.13, 0.82, 8]} />
              <SurfaceMaterial kind="bark" color="#78350F" />
            </mesh>
            {/* Lush 6-lobe noise-displaced organic canopy with baked vertical/radial AO */}
            {[
              { pos: [-0.74, 2.15, 0.16] as [number, number, number], sc: [1.12, 0.84, 0.96] as [number, number, number], r: 0.68, col: "#14532D", seed: 11 },
              { pos: [0.76, 2.2, -0.14] as [number, number, number], sc: [1.1, 0.84, 0.96] as [number, number, number], r: 0.7, col: "#15803D", seed: 19 },
              { pos: [0.0, 2.48, 0.0] as [number, number, number], sc: [1.18, 0.92, 1.05] as [number, number, number], r: 0.9, col: c ?? "#22C55E", seed: 29 },
              { pos: [-0.46, 2.74, -0.18] as [number, number, number], sc: [1.05, 0.86, 0.95] as [number, number, number], r: 0.64, col: "#16A34A", seed: 37 },
              { pos: [0.48, 2.78, 0.2] as [number, number, number], sc: [1.05, 0.86, 0.95] as [number, number, number], r: 0.62, col: c ?? "#22C55E", seed: 47 },
              { pos: [0.06, 3.16, 0.06] as [number, number, number], sc: [1.12, 0.78, 1.0] as [number, number, number], r: 0.66, col: "#4ADE80", seed: 59 },
            ].map((lobe, li) => (
              <mesh
                key={li}
                geometry={cachedPropMeshGeo(`tree-lobe:${lobe.r}:${lobe.col}:${lobe.seed}`, () =>
                  buildFoliageCanopyData({ radius: lobe.r, baseHex: lobe.col, tipHex: "#7AE582", shadowHex: "#0E381E", seed: lobe.seed }),
                )}
                position={lobe.pos}
                scale={lobe.sc}
                castShadow
                receiveShadow
              >
                <SurfaceMaterial kind="foliage" color="#FFFFFF" vertexColors />
              </mesh>
            ))}
          </group>
        )}

        {/* Neoclassical monument with stepped stone base, fluted columns, and triangular pediment */}
        {prop.type === "monument" && (
          <group>
            <InkBox size={[2.5, 0.35, 1.6]} position={[0, 0.175, 0]} color="#CBD5E1" kind="stone" />
            <InkBox size={[2.2, 0.25, 1.3]} position={[0, 0.475, 0]} color="#E2E8F0" kind="stone" />
            {[-0.75, 0, 0.75].map((cx, i) => (
              <mesh key={i} position={[cx, 1.9, 0]} castShadow>
                <cylinderGeometry args={[0.19, 0.22, 2.6, 12]} />
                <SurfaceMaterial kind="stone" color={c ?? "#F8FAFC"} />
              </mesh>
            ))}
            <InkBox size={[2.45, 0.32, 1.2]} position={[0, 3.36, 0]} color={c ?? "#F8FAFC"} kind="stone" />
            <mesh position={[0, 3.85, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.6, 0.72, 4]} />
              <SurfaceMaterial kind="stone" color="#CBD5E1" />
            </mesh>
          </group>
        )}

        {/* Iconic Singapore Merlion statue with sculpted stone fish body & lush lion mane */}
        {prop.type === "merlion" && merlionBodyGeo && (
          <group>
            {/* Marina Bay stepped marble pedestal */}
            <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[1.38, 1.52, 0.36, 20]} />
              <SurfaceMaterial kind="stone" color="#CBD5E1" />
            </mesh>
            <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[1.08, 1.24, 0.34, 20]} />
              <SurfaceMaterial kind="stone" color="#E2E8F0" />
            </mesh>
            {/* Sculpted S-curve fish torso & forked tail */}
            <mesh geometry={merlionBodyGeo} position={[0, 0.64, 0]} castShadow receiveShadow>
              <SurfaceMaterial kind="stone" color={c ?? "#F8FAFC"} />
            </mesh>
            {/* Sculpted lion head & layered flowing mane */}
            <group position={[0.24, 3.22, 0]}>
              {/* Full sculpted lion mane collar framing the head & flowing down the nape */}
              <mesh position={[-0.14, -0.06, 0]} scale={[1.05, 1.18, 1.08]} castShadow>
                <dodecahedronGeometry args={[0.62, 1]} />
                <SurfaceMaterial kind="stone" color="#E2E8F0" />
              </mesh>
              <mesh position={[-0.24, -0.44, 0]} scale={[0.92, 0.95, 1.02]} castShadow>
                <dodecahedronGeometry args={[0.52, 1]} />
                <SurfaceMaterial kind="stone" color="#E2E8F0" />
              </mesh>
              {/* Head cranium */}
              <mesh position={[0.08, 0.04, 0]} castShadow>
                <sphereGeometry args={[0.45, 16, 14]} />
                <SurfaceMaterial kind="stone" color={c ?? "#F8FAFC"} />
              </mesh>
              {/* Rounded lion ears */}
              {[-0.26, 0.26].map((ez, i) => (
                <mesh key={i} position={[0.04, 0.42, ez]} castShadow>
                  <sphereGeometry args={[0.12, 10, 8]} />
                  <SurfaceMaterial kind="stone" color={c ?? "#F8FAFC"} />
                </mesh>
              ))}
              {/* Projecting lion snout */}
              <mesh position={[0.45, -0.04, 0]} castShadow>
                <boxGeometry args={[0.42, 0.32, 0.38]} />
                <SurfaceMaterial kind="stone" color={c ?? "#F8FAFC"} />
              </mesh>
              {/* Nose & open spouting mouth */}
              <mesh position={[0.67, 0.06, 0]}>
                <sphereGeometry args={[0.075, 10, 8]} />
                <meshBasicMaterial color="#475569" />
              </mesh>
              <mesh position={[0.64, -0.11, 0]}>
                <sphereGeometry args={[0.095, 10, 8]} />
                <meshBasicMaterial color="#1E293B" />
              </mesh>
              {/* Fierce eyes on both sides */}
              {[-0.22, 0.22].map((ez, i) => (
                <mesh key={i} position={[0.34, 0.14, ez]}>
                  <sphereGeometry args={[0.065, 8, 8]} />
                  <meshBasicMaterial color={INK} />
                </mesh>
              ))}
            </group>
          </group>
        )}

        {/* Real-life rocket with tapered metallic nosecone, fuselage, and delta fins */}
        {prop.type === "rocket" && (
          <group position={[0, 1.6, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.45, 0.56, 2.35, 16]} />
              <SurfaceMaterial kind="metal" color={c ?? "#F8FAFC"} roughness={0.34} />
            </mesh>
            <mesh position={[0, 1.65, 0]} castShadow>
              <coneGeometry args={[0.45, 0.95, 16]} />
              <SurfaceMaterial kind="metal" color="#EF4444" roughness={0.32} />
            </mesh>
            {[-0.58, 0.58].map((fx, i) => (
              <InkBox key={i} size={[0.38, 0.65, 0.08]} position={[fx, -0.85, 0]} rotation={[0, 0, fx > 0 ? -0.35 : 0.35]} color="#DC2626" kind="metal" />
            ))}
            <mesh position={[0, -1.45, 0]}>
              <coneGeometry args={[0.38, 0.7, 10]} />
              <SurfaceMaterial kind="plastic" color="#FACC15" emissive="#F97316" emissiveIntensity={0.9} proceduralMaps={false} />
            </mesh>
          </group>
        )}

        {/* Air/Space, Land Transport, History/Landmarks & Military sculpted 3D props */}
        <ExtraProp3D prop={prop} tSec={tSec} />
      </Inked>

      {/* Microscopic & internal-body biological 3D props (manage their own inked cores + translucent membranes) */}
      {isBio && <BioProp3D prop={prop} tSec={tSec} />}

      {/* Outer-space cosmic & spacecraft 3D props */}
      {isSpace && <SpaceProp3D prop={prop} tSec={tSec} />}

      {/* Underwater & deep-sea 3D creatures and objects */}
      {isUnderwater && <UnderwaterProp3D prop={prop} tSec={tSec} />}

      {/* Translucent un-inked spouting water stream + foam spray for Merlion */}
      {prop.type === "merlion" && merlionWaterGeo && (
        <group position={[0.88, 3.11, 0]}>
          <mesh geometry={merlionWaterGeo}>
            <meshBasicMaterial color="#BAE6FD" transparent opacity={0.78} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => {
            const u = ((i / 10) + tSec * 1.05) % 1;
            const wx = u * 2.65;
            const wy = u * 0.45 - 3.45 * u * u;
            const r = 0.065 + u * 0.1;
            return (
              <mesh key={i} position={[wx, wy, Math.sin(i * 2.1 + tSec * 8) * 0.06]}>
                <sphereGeometry args={[r, 8, 8]} />
                <meshBasicMaterial color="#F0F9FF" transparent opacity={0.9 - u * 0.25} />
              </mesh>
            );
          })}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.65, -2.98, 0]}>
            <ringGeometry args={[0.24 + Math.sin(tSec * 7) * 0.06, 0.62 + Math.sin(tSec * 7) * 0.08, 20]} />
            <meshBasicMaterial color="#F0F9FF" transparent opacity={0.75} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Grounded radial contact shadow (omitted for floating boats, airborne craft, bio/space/swimming props) */}
      {!isBoat && !isAirborne && !isBio && !isSpace && (!isUnderwater || isSeabed) && (
        <ContactShadow
          width={prop.type === "cash-stack" ? 0.9 : 1.9}
          depth={prop.type === "cash-stack" ? 0.9 : 1.9}
          position={[0, 0.006, 0]}
          opacity={prop.y && prop.y > 0.05 ? 0.32 : 0.42}
        />
      )}
    </group>
  );
};

export const Props3D: React.FC<{
  props: Prop3dSpec[];
  frame: number;
  fps: number;
  revealAt: number;
  era?: Scene3dSpec["era"];
  modelCatalog?: Record<string, { targetHeightM: number }>;
  hiddenIndices?: ReadonlySet<number>;
}> = ({ props, frame, fps, era, modelCatalog, hiddenIndices }) => (
  <>
    {props.map((p, i) =>
      hiddenIndices?.has(i) ? null : (
        <SingleProp
          key={`${p.type}-${i}`}
          prop={p}
          frame={frame}
          fps={fps}
          era={era}
          targetHeightM={p.type === "model" && p.model ? modelCatalog?.[p.model]?.targetHeightM : undefined}
        />
      ),
    )}
  </>
);
