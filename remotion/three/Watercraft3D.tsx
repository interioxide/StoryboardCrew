import React, { useMemo } from "react";
import * as THREE from "three";
import type { Prop3dSpec } from "../../src/script/scriptJson.js";
import { getBeveledBoxGeometry } from "../lib/bevelGeo";
import {
  getBoatHullGeometry,
  type HullStyle,
  hullDeckY,
  sampleHullBeam,
  sampleHullSheer,
} from "../lib/geo/hull";
import { VEHICLE_SCALE_TABLE } from "../lib/vehicleScale";
import { SurfaceMaterial, type SurfaceMaterialKind } from "./materials";

const DARK = "#22262E";

const HullBox: React.FC<{
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  kind?: SurfaceMaterialKind;
  castShadow?: boolean;
}> = ({ size, position = [0, 0, 0], rotation = [0, 0, 0], color, kind = "wood", castShadow = true }) => {
  const geo = useMemo(() => getBeveledBoxGeometry(size[0], size[1], size[2]), [size[0], size[1], size[2]]);
  return (
    <mesh geometry={geo} position={position} rotation={rotation} castShadow={castShadow} receiveShadow>
      <SurfaceMaterial kind={kind} color={color} />
    </mesh>
  );
};

/** Billowing curved square sail for historic sailing ships (curved forward in +X wind belly). */
function makeBillowingSailGeo(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 8, 8);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = x / w + 0.5;
    const v = y / h + 0.5;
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

/** Triangular lateen sail for the aft mizzenmast of a historic galleon. */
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
    ctx.fillStyle = "#F4EBD6";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(120, 95, 65, 0.18)";
    ctx.lineWidth = 2;
    for (let x = 32; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    ctx.strokeStyle = "#B92B27";
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(34, 34);
    ctx.lineTo(222, 222);
    ctx.moveTo(222, 34);
    ctx.lineTo(34, 222);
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

const railGeoCache = new Map<string, THREE.TubeGeometry>();

/** Curved rubbing-wale or gunwale trim tube hugging the exact longitudinal hull contour. */
function getHullContourRailGeo(
  style: HullStyle,
  length: number,
  height: number,
  beam: number,
  sideSign: 1 | -1,
  sFrac: number,
  yFracOfSheer: number,
  radius: number,
  uMin = 0.03,
  uMax = 0.97,
): THREE.TubeGeometry {
  const key = `${style}:${length.toFixed(2)}:${height.toFixed(2)}:${beam.toFixed(2)}:${sideSign}:${sFrac.toFixed(2)}:${yFracOfSheer.toFixed(2)}:${radius.toFixed(3)}:${uMin}:${uMax}`;
  let cached = railGeoCache.get(key);
  if (cached) return cached;
  const pts: THREE.Vector3[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const u = uMin + (uMax - uMin) * (i / segs);
    const x = (u - 0.5) * length;
    const z = sideSign * (sampleHullBeam(style, length, beam, x, sFrac) + radius * 0.45);
    const y = sampleHullSheer(style, length, height, x) * yFracOfSheer;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  cached = new THREE.TubeGeometry(curve, 20, radius, 6, false);
  railGeoCache.set(key, cached);
  return cached;
}

/** Optional boarding gangplank (planked sloped ramp with cleats & rope handrails) or hull-hugging rope ladder. */
const VesselBoardingFitting: React.FC<{
  mode: "gangplank" | "ladder";
  side: "starboard" | "port";
  style: HullStyle;
  length: number;
  height: number;
  beam: number;
  deckY: number;
  xPos?: number;
}> = ({ mode, side, style, length, height, beam, deckY, xPos = 0.1 }) => {
  const sideSign: 1 | -1 = side === "port" ? -1 : 1;
  const hullEdgeZ = sampleHullBeam(style, length, beam, xPos, 0.85);

  if (mode === "gangplank") {
    const run = Math.max(2.6, deckY * 1.65);
    const rampLen = Math.hypot(run, deckY);
    const slopeAngle = Math.atan2(deckY, run);
    const midZ = sideSign * (hullEdgeZ + run * 0.5);
    const midY = deckY * 0.5;
    // Rotate around X so local +Z slopes downward away from hull on starboard (and mirrored on port)
    const rotX = sideSign * slopeAngle;
    const railH = 0.82;
    const plankW = 0.96;
    const cleatCount = Math.max(7, Math.round(rampLen / 0.42));

    return (
      <group position={[xPos, 0, 0]}>
        {/* Sloped wooden gangplank deck + anti-slip cross cleats + stanchions & rope rails */}
        <group position={[0, midY, midZ]} rotation={[rotX, 0, 0]}>
          <HullBox size={[plankW, 0.08, rampLen]} color="#8C6239" kind="wood" />
          {/* Side stringer beams */}
          <HullBox size={[0.08, 0.11, rampLen]} position={[-(plankW * 0.48), 0.02, 0]} color="#634224" kind="wood" castShadow={false} />
          <HullBox size={[0.08, 0.11, rampLen]} position={[plankW * 0.48, 0.02, 0]} color="#634224" kind="wood" castShadow={false} />
          {/* Raised anti-slip foot cleats */}
          {Array.from({ length: cleatCount }, (_, ci) => {
            const cz = -rampLen * 0.43 + (ci / Math.max(1, cleatCount - 1)) * rampLen * 0.86;
            return (
              <HullBox
                key={`cleat-${ci}`}
                size={[plankW - 0.12, 0.03, 0.05]}
                position={[0, 0.05, cz]}
                color="#5C3C20"
                kind="wood"
                castShadow={false}
              />
            );
          })}
          {/* Twin rope handrails + upright wooden stanchions */}
          {([-(plankW * 0.44), plankW * 0.44] as const).map((rx, ri) => (
            <group key={`rail-${ri}`}>
              {([-rampLen * 0.44, 0, rampLen * 0.44] as const).map((sz, si) => (
                <mesh key={`post-${si}`} position={[rx, railH * 0.5, sz]} castShadow>
                  <cylinderGeometry args={[0.03, 0.035, railH, 6]} />
                  <SurfaceMaterial kind="wood" color="#5C3C20" />
                </mesh>
              ))}
              <mesh position={[rx, railH, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.022, 0.022, rampLen * 0.9, 6]} />
                <SurfaceMaterial kind="fabric" color="#C4A878" />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    );
  }

  // Rope boarding ladder draped flush down the curved hull side from waist bulwark to waterline
  const rungs = Math.max(6, Math.round(deckY / 0.34));
  const topY = deckY + 0.18;
  const bottomY = 0.08;
  return (
    <group position={[xPos, 0, 0]}>
      {Array.from({ length: rungs }, (_, i) => {
        const t = i / (rungs - 1);
        const y = topY - (topY - bottomY) * t;
        const sSample = Math.max(0.12, Math.min(0.95, y / Math.max(0.2, height)));
        const z = sideSign * (sampleHullBeam(style, length, beam, xPos, sSample) + 0.06);
        return (
          <group key={`rung-${i}`} position={[0, y, z]}>
            <HullBox size={[0.52, 0.04, 0.06]} color="#9C7144" kind="wood" castShadow={false} />
            {([-0.23, 0.23] as const).map((rx, ri) => (
              <mesh key={`rope-${ri}`} position={[rx, -0.1, 0]}>
                <cylinderGeometry args={[0.018, 0.018, (topY - bottomY) / (rungs - 1) + 0.03, 5]} />
                <SurfaceMaterial kind="fabric" color="#B89B6B" />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
};

/** Realistic sculpted 3D watercraft props: wooden-skiff, fishing-boat, historic/modern ship, and warship. */
export const Watercraft3D: React.FC<{
  prop: Prop3dSpec;
  isHistoricEra: boolean;
}> = ({ prop, isHistoricEra }) => {
  const c = prop.color;
  const boarding = prop.boarding ?? "none";
  const boardingSide = prop.boardingSide ?? "starboard";

  const skiffSpec = VEHICLE_SCALE_TABLE["wooden-skiff"];
  const fishingSpec = VEHICLE_SCALE_TABLE["fishing-boat"];
  const galleonSpec = VEHICLE_SCALE_TABLE["ship-historic"];
  const cargoSpec = VEHICLE_SCALE_TABLE["ship-modern"];
  const warshipSpec = VEHICLE_SCALE_TABLE["warship"];

  // Cached real-scale lofted hull geometries (1u ≈ 1m)
  const skiffHullGeo = useMemo(
    () => (prop.type === "wooden-skiff" ? getBoatHullGeometry({ style: "skiff", length: skiffSpec.length, height: skiffSpec.height, beam: skiffSpec.width, hollow: true }) : null),
    [prop.type, skiffSpec],
  );
  const sampanHullGeo = useMemo(
    () => (prop.type === "fishing-boat" ? getBoatHullGeometry({ style: "sampan", length: fishingSpec.length, height: fishingSpec.height, beam: fishingSpec.width, hollow: true }) : null),
    [prop.type, fishingSpec],
  );
  const galleonHullGeo = useMemo(
    () => (prop.type === "ship" && isHistoricEra ? getBoatHullGeometry({ style: "galleon", length: galleonSpec.length, height: galleonSpec.height, beam: galleonSpec.width, hollow: false }) : null),
    [prop.type, isHistoricEra, galleonSpec],
  );
  const cargoHullGeo = useMemo(
    () => (prop.type === "ship" && !isHistoricEra ? getBoatHullGeometry({ style: "cargo", length: cargoSpec.length, height: cargoSpec.height, beam: cargoSpec.width, hollow: false }) : null),
    [prop.type, isHistoricEra, cargoSpec],
  );
  const cargoKeelGeo = useMemo(
    () => (prop.type === "ship" && !isHistoricEra ? getBoatHullGeometry({ style: "cargo", length: cargoSpec.length - 0.3, height: 0.95, beam: cargoSpec.width - 0.2, hollow: false }) : null),
    [prop.type, isHistoricEra, cargoSpec],
  );
  const warshipHullGeo = useMemo(
    () => (prop.type === "warship" ? getBoatHullGeometry({ style: "warship", length: warshipSpec.length, height: warshipSpec.height, beam: warshipSpec.width, hollow: false }) : null),
    [prop.type, warshipSpec],
  );

  // Historic galleon real-scale sails & rigging (spaced clear of the central waist deck)
  const galleonMainSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(5.6, 3.8) : null), [prop.type, isHistoricEra]);
  const galleonTopSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(3.9, 2.5) : null), [prop.type, isHistoricEra]);
  const galleonSpritSailGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeBillowingSailGeo(2.6, 1.8) : null), [prop.type, isHistoricEra]);
  const galleonLateenGeo = useMemo(() => (prop.type === "ship" && isHistoricEra ? makeLateenSailGeo(4.2, 3.1) : null), [prop.type, isHistoricEra]);
  const galleonCrossTex = useMemo(() => (prop.type === "ship" && isHistoricEra ? getGalleonCrossSailTexture() : null), [prop.type, isHistoricEra]);
  const galleonStays = useMemo(
    () =>
      prop.type === "ship" && isHistoricEra
        ? [
            makeRiggingStayGeo([9.8, 4.4, 0], [4.6, 9.2, 0]),
            makeRiggingStayGeo([4.6, 9.2, 0], [-2.2, 11.8, 0]),
            makeRiggingStayGeo([-2.2, 11.8, 0], [-5.6, 8.8, 0]),
            makeRiggingStayGeo([-2.2, 8.8, 0], [-2.2, 2.9, 2.35]),
            makeRiggingStayGeo([-2.2, 8.8, 0], [-2.2, 2.9, -2.35]),
            makeRiggingStayGeo([4.6, 7.6, 0], [4.6, 3.0, 1.95]),
            makeRiggingStayGeo([4.6, 7.6, 0], [4.6, 3.0, -1.95]),
          ]
        : [],
    [prop.type, isHistoricEra],
  );

  /* ─────────────────────────── WOODEN SKIFF (3.8u × 1.25u) ─────────────────────────── */
  if (prop.type === "wooden-skiff" && skiffHullGeo) {
    const wood = c ?? "#7A5230";
    const { length: L, height: H, width: B } = skiffSpec;
    const railPort = getHullContourRailGeo("skiff", L, H, B, -1, 1.0, 1.01, 0.038, 0.02, 0.98);
    const railStbd = getHullContourRailGeo("skiff", L, H, B, 1, 1.0, 1.01, 0.038, 0.02, 0.98);
    return (
      <group>
        {/* Hollow curved double-ended clinker wooden hull */}
        <mesh geometry={skiffHullGeo} position={[0, 0, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="wood" color={wood} />
        </mesh>
        {/* Contrasting dark-oak curved gunwale trim rails */}
        <mesh geometry={railPort} castShadow>
          <SurfaceMaterial kind="wood" color="#4A2F19" />
        </mesh>
        <mesh geometry={railStbd} castShadow>
          <SurfaceMaterial kind="wood" color="#4A2F19" />
        </mesh>
        {/* Interior wooden floor ribs (duckboards) inside the hollow cockpit */}
        {([-0.72, 0, 0.72] as const).map((rx, i) => {
          const w = Math.max(0.32, sampleHullBeam("skiff", L, B, rx, 0.45) * 1.48);
          return <HullBox key={`rib-${i}`} size={[0.08, 0.035, w]} position={[rx, 0.19, 0]} color="#5C3A20" castShadow={false} />;
        })}
        {/* Two crosswise rowing benches (thwarts) fitted snugly inside the beam */}
        {([-0.58, 0.58] as const).map((tx, i) => {
          const w = Math.max(0.55, sampleHullBeam("skiff", L, B, tx, 0.78) * 1.78);
          return <HullBox key={`thwart-${i}`} size={[0.28, 0.06, w]} position={[tx, 0.34, 0]} color="#9E6E42" />;
        })}
        {/* Brass oarlocks mounted on the gunwales */}
        {([-1, 1] as const).map((side, i) => (
          <mesh key={`lock-${i}`} position={[0.1, 0.43, side * (sampleHullBeam("skiff", L, B, 0.1, 1.0) - 0.01)]}>
            <torusGeometry args={[0.036, 0.012, 6, 10, Math.PI]} />
            <SurfaceMaterial kind="metal" color="#C99B3B" />
          </mesh>
        ))}
        {/* Resting sculpted wooden oar (tapered shaft + flat paddle blade) */}
        <group position={[0.06, 0.40, 0.28]} rotation={[0, 0.14, 0]}>
          <mesh position={[-0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 2.05, 8]} />
            <SurfaceMaterial kind="wood" color="#B68754" />
          </mesh>
          <HullBox size={[0.56, 0.024, 0.13]} position={[0.96, 0, 0]} color="#C89B63" castShadow={false} />
        </group>
      </group>
    );
  }

  /* ─────────────────────────── FISHING BOAT / SAMPAN (6.8u × 2.1u) ─────────────────────────── */
  if (prop.type === "fishing-boat" && sampanHullGeo) {
    const wood = c ?? "#7C4A22";
    const { length: L, height: H, width: B } = fishingSpec;
    const railPort = getHullContourRailGeo("sampan", L, H, B, -1, 1.0, 1.01, 0.052, 0.02, 0.98);
    const railStbd = getHullContourRailGeo("sampan", L, H, B, 1, 1.0, 1.01, 0.052, 0.02, 0.98);
    return (
      <group>
        {/* Hollow curved double-ended Southeast Asian sampan hull with upturned prow */}
        <mesh geometry={sampanHullGeo} position={[0, 0, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="wood" color={wood} />
        </mesh>
        {/* Contrasting curved gunwale trim */}
        <mesh geometry={railPort} castShadow>
          <SurfaceMaterial kind="wood" color="#4E2E16" />
        </mesh>
        <mesh geometry={railStbd} castShadow>
          <SurfaceMaterial kind="wood" color="#4E2E16" />
        </mesh>
        {/* Crosswise thwarts inside hollow cockpit */}
        {([-1.45, 1.1] as const).map((tx, i) => {
          const w = Math.max(0.7, sampleHullBeam("sampan", L, B, tx, 0.78) * 1.72);
          return <HullBox key={`sb-${i}`} size={[0.38, 0.07, w]} position={[tx, 0.48, 0]} color="#9E6E42" />;
        })}
        {/* Arched woven bamboo canopy shell + 4 dark-bamboo frame ribs */}
        <group position={[-0.45, 0.76, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.98, 0.98, 2.45, 16, 1, true, 0, Math.PI]} />
            <SurfaceMaterial kind="thatch" color="#D6B284" side={THREE.DoubleSide} />
          </mesh>
          {([-1.18, -0.39, 0.39, 1.18] as const).map((rx, ri) => (
            <mesh key={`hoop-${ri}`} position={[rx, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.99, 0.036, 6, 16, Math.PI]} />
              <SurfaceMaterial kind="wood" color="#5C3A21" />
            </mesh>
          ))}
        </group>
        {/* Tapered wooden mast + yardarm */}
        <mesh position={[1.75, 1.95, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.088, 3.1, 8]} />
          <SurfaceMaterial kind="wood" color="#5C3A21" />
        </mesh>
        <HullBox size={[0.08, 0.08, 1.85]} position={[1.75, 3.1, 0]} color="#5C3A21" />
        {/* Stern rudder blade + tiller */}
        <HullBox size={[0.36, 0.72, 0.065]} position={[-3.42, 0.4, 0]} color="#5C3A21" />
        <mesh position={[-2.85, 0.85, 0]} rotation={[0, 0, -0.22]}>
          <cylinderGeometry args={[0.032, 0.042, 1.05, 6]} />
          <SurfaceMaterial kind="wood" color="#8C5E35" />
        </mesh>
      </group>
    );
  }

  /* ─────────────────────────── HISTORIC SHIP: REAL-SCALE GALLEON / CARRACK (16.5u × 5.2u) ─────────────────────────── */
  if (prop.type === "ship" && isHistoricEra && galleonHullGeo && galleonMainSailGeo && galleonTopSailGeo && galleonSpritSailGeo && galleonLateenGeo) {
    const hullColor = c ?? "#6B4226";
    const { length: L, height: H, width: B } = galleonSpec;
    const deckY = hullDeckY("galleon", H);
    const railY = deckY + 0.92; // human waist-high bulwark cap rail (~0.92m above deck)
    const waleLowPort = getHullContourRailGeo("galleon", L, H, B, -1, 0.45, 0.45, 0.11, 0.04, 0.94);
    const waleLowStbd = getHullContourRailGeo("galleon", L, H, B, 1, 0.45, 0.45, 0.11, 0.04, 0.94);
    const waleGoldPort = getHullContourRailGeo("galleon", L, H, B, -1, 0.84, 0.86, 0.09, 0.03, 0.94);
    const waleGoldStbd = getHullContourRailGeo("galleon", L, H, B, 1, 0.84, 0.86, 0.09, 0.03, 0.94);

    return (
      <group>
        {/* True 3D lofted carrack/galleon hull (pointed beakhead bow, tumblehome sides, rounded stern tuck, wide playable waist deck) */}
        <mesh geometry={galleonHullGeo} position={[0, 0, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="wood" color={hullColor} />
        </mesh>
        {/* Curved dark-oak rubbing wales & golden sheer trim following the real hull contour */}
        <mesh geometry={waleLowPort} castShadow={false}>
          <SurfaceMaterial kind="wood" color="#3D2412" />
        </mesh>
        <mesh geometry={waleLowStbd} castShadow={false}>
          <SurfaceMaterial kind="wood" color="#3D2412" />
        </mesh>
        <mesh geometry={waleGoldPort} castShadow={false}>
          <SurfaceMaterial kind="metal" color="#D4A359" />
        </mesh>
        <mesh geometry={waleGoldStbd} castShadow={false}>
          <SurfaceMaterial kind="metal" color="#D4A359" />
        </mesh>
        {/* Human-scale waist bulwark walls + timber rail caps (split on boardingSide when gangplank is active) */}
        {([-1, 1] as const).map((sideSign) => {
          const isGangplankSide = boarding === "gangplank" && ((sideSign === 1 && boardingSide === "starboard") || (sideSign === -1 && boardingSide === "port"));
          const z = sideSign * (sampleHullBeam("galleon", L, B, 0.2, 0.95) - 0.08);
          if (isGangplankSide) {
            return (
              <group key={`rail-${sideSign}`}>
                <HullBox size={[3.4, 0.14, 0.22]} position={[-2.2, railY, z]} color="#B68B56" castShadow={false} />
                <HullBox size={[3.4, 0.14, 0.22]} position={[2.6, railY, z]} color="#B68B56" castShadow={false} />
              </group>
            );
          }
          return <HullBox key={`rail-${sideSign}`} size={[8.2, 0.14, 0.22]} position={[0.2, railY, z]} color="#B68B56" castShadow={false} />;
        })}
        {/* Row of 6 gunports per side with bronze cannon muzzles seated flush along the curved beam */}
        {([-3.8, -2.2, -0.6, 1.0, 2.6, 4.1] as const).map((gx, gi) => {
          const sideZ = sampleHullBeam("galleon", L, B, gx, 0.56);
          return (
            <group key={`gp-${gi}`} position={[gx, 1.75, 0]}>
              <HullBox size={[0.42, 0.36, 0.14]} position={[0, 0, sideZ]} color="#1D1D1F" kind="matte" castShadow={false} />
              <HullBox size={[0.42, 0.36, 0.14]} position={[0, 0, -sideZ]} color="#1D1D1F" kind="matte" castShadow={false} />
              <mesh position={[0, 0, sideZ + 0.18]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.085, 0.105, 0.46, 8]} />
                <SurfaceMaterial kind="metal" color="#8C6D3B" />
              </mesh>
              <mesh position={[0, 0, -(sideZ + 0.18)]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.085, 0.105, 0.46, 8]} />
                <SurfaceMaterial kind="metal" color="#8C6D3B" />
              </mesh>
            </group>
          );
        })}
        {/* Ornate gilded Sterncastle (Castillo de Popa) cabin windows, gallery balcony & glowing stern lantern */}
        <HullBox size={[0.28, 0.92, 2.2]} position={[-8.18, 3.15, 0]} color="#FDE68A" kind="glass" castShadow={false} />
        <HullBox size={[0.42, 0.22, 2.6]} position={[-8.22, 2.62, 0]} color="#D4A359" kind="metal" castShadow={false} />
        <HullBox size={[2.8, 0.24, 3.1]} position={[-6.8, 3.92, 0]} color="#D4A359" kind="metal" castShadow={false} />
        <mesh position={[-8.05, 4.65, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.2, 0.78, 8]} />
          <SurfaceMaterial kind="glass" color="#FDE047" emissive="#F59E0B" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[-8.05, 5.18, 0]}>
          <coneGeometry args={[0.32, 0.4, 8]} />
          <SurfaceMaterial kind="metal" color="#B48A3E" />
        </mesh>
        {/* Angled Bowsprit + Golden Figurehead + Spritsail */}
        <HullBox size={[0.68, 0.62, 0.5]} position={[8.1, 2.8, 0]} color="#E6B84C" kind="metal" castShadow={false} />
        <mesh position={[9.4, 3.7, 0]} rotation={[0, 0, -1.06]} castShadow>
          <cylinderGeometry args={[0.11, 0.2, 4.6, 8]} />
          <SurfaceMaterial kind="wood" color="#4A2D18" />
        </mesh>
        <mesh geometry={galleonSpritSailGeo} position={[9.7, 3.1, 0]} rotation={[0, -0.5, 0]} castShadow>
          <SurfaceMaterial kind="fabric" color="#EFE4CC" side={THREE.DoubleSide} />
        </mesh>
        {/* Fore-mast + yardarms + billowing square sails (positioned forward at x=+4.6 clear of waist deck) */}
        <mesh position={[4.6, 5.8, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.24, 7.6, 8]} />
          <SurfaceMaterial kind="wood" color="#4A2D18" />
        </mesh>
        <HullBox size={[0.2, 0.2, 4.4]} position={[4.6, 6.8, 0]} rotation={[0, -0.52, 0]} color="#3D2412" castShadow={false} />
        <HullBox size={[0.16, 0.16, 3.2]} position={[4.6, 8.9, 0]} rotation={[0, -0.52, 0]} color="#3D2412" castShadow={false} />
        <mesh geometry={galleonTopSailGeo} position={[4.8, 5.8, 0]} rotation={[0, -0.52, 0]} castShadow>
          <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={galleonTopSailGeo} position={[4.75, 8.1, 0]} rotation={[0, -0.52, 0]} scale={[0.78, 0.72, 1]} castShadow>
          <SurfaceMaterial kind="fabric" color="#EFE4CC" side={THREE.DoubleSide} />
        </mesh>
        {/* Main-mast + crow's nest + Cross of Burgundy mainsail + topsail + crimson pennon (positioned aft of central waist deck, sails high above human heads) */}
        <mesh position={[-2.2, 7.1, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.28, 10.2, 8]} />
          <SurfaceMaterial kind="wood" color="#4A2D18" />
        </mesh>
        <mesh position={[-2.2, 9.2, 0]} castShadow>
          <cylinderGeometry args={[0.68, 0.48, 0.58, 10]} />
          <SurfaceMaterial kind="wood" color="#5B361C" />
        </mesh>
        <HullBox size={[0.24, 0.24, 6.0]} position={[-2.2, 8.8, 0]} rotation={[0, -0.52, 0]} color="#3D2412" castShadow={false} />
        <HullBox size={[0.18, 0.18, 4.2]} position={[-2.2, 11.0, 0]} rotation={[0, -0.52, 0]} color="#3D2412" castShadow={false} />
        <mesh geometry={galleonMainSailGeo} position={[-1.98, 7.4, 0]} rotation={[0, -0.52, 0]} castShadow>
          <SurfaceMaterial kind="fabric" map={galleonCrossTex ?? undefined} color="#FFFFFF" side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={galleonTopSailGeo} position={[-2.02, 10.2, 0]} rotation={[0, -0.52, 0]} scale={[0.96, 0.9, 1]} castShadow>
          <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
        </mesh>
        <HullBox size={[2.2, 0.42, 0.05]} position={[-3.2, 12.1, 0]} color="#C83E2B" kind="fabric" castShadow={false} />
        {/* Mizzen-mast atop sterncastle with lateen sail */}
        <mesh position={[-5.6, 6.6, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.19, 5.4, 8]} />
          <SurfaceMaterial kind="wood" color="#4A2D18" />
        </mesh>
        <mesh position={[-5.5, 7.0, 0.12]} rotation={[0, 0, 0.62]} castShadow>
          <cylinderGeometry args={[0.08, 0.1, 5.2, 6]} />
          <SurfaceMaterial kind="wood" color="#3D2412" />
        </mesh>
        <mesh geometry={galleonLateenGeo} position={[-5.6, 6.4, 0.14]} castShadow>
          <SurfaceMaterial kind="fabric" color="#F4EBD6" side={THREE.DoubleSide} />
        </mesh>
        {/* Standing rigging stays */}
        {galleonStays.map((sg, si) => (
          <mesh key={`stay-${si}`} geometry={sg}>
            <meshBasicMaterial color="#3A281A" />
          </mesh>
        ))}
        {/* Optional gangplank or hull-hugging rope boarding ladder */}
        {boarding !== "none" && (
          <VesselBoardingFitting
            mode={boarding}
            side={boardingSide}
            style="galleon"
            length={L}
            height={H}
            beam={B}
            deckY={deckY}
            xPos={0.2}
          />
        )}
      </group>
    );
  }

  /* ─────────────────────────── MODERN CARGO SHIP (20.0u × 5.6u) ─────────────────────────── */
  if (prop.type === "ship" && !isHistoricEra && cargoHullGeo && cargoKeelGeo) {
    const { length: L, height: H, width: B } = cargoSpec;
    const deckY = hullDeckY("cargo", H);
    return (
      <group>
        {/* Crimson anti-fouling lower hull + flared raked steel cargo hull + bulbous bow nose */}
        <mesh geometry={cargoKeelGeo} position={[0, 0, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="metal" color="#B91C1C" roughness={0.48} />
        </mesh>
        <mesh geometry={cargoHullGeo} position={[0, 0.12, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="metal" color={c ?? "#1E293B"} roughness={0.45} />
        </mesh>
        <mesh position={[9.8, 0.45, 0]} scale={[1.4, 0.72, 0.72]} castShadow>
          <sphereGeometry args={[0.58, 12, 10]} />
          <SurfaceMaterial kind="metal" color="#B91C1C" roughness={0.48} />
        </mesh>
        {/* Forecastle bow mast */}
        <HullBox size={[0.2, 2.8, 0.2]} position={[8.2, deckY + 1.4, 0]} color="#F8FAFC" kind="metal" castShadow={false} />
        {/* 2-tier multi-color intermodal container stacks */}
        <HullBox size={[3.6, 1.5, 3.6]} position={[4.2, deckY + 0.75, 0]} color="#D97706" kind="metal" />
        <HullBox size={[3.6, 1.5, 3.6]} position={[4.2, deckY + 2.25, 0]} color="#0D9488" kind="metal" />
        <HullBox size={[3.6, 1.5, 3.6]} position={[0.1, deckY + 0.75, 0]} color="#2563EB" kind="metal" />
        <HullBox size={[3.6, 1.5, 3.6]} position={[0.1, deckY + 2.25, 0]} color="#DC2626" kind="metal" />
        {/* Deck cargo crane */}
        <HullBox size={[0.46, 4.2, 0.46]} position={[2.2, deckY + 2.1, 0]} color="#FACC15" kind="metal" />
        <HullBox size={[3.2, 0.32, 0.32]} position={[3.6, deckY + 4.0, 0]} rotation={[0, 0, 0.22]} color="#FACC15" kind="metal" castShadow={false} />
        {/* Tiered white accommodation block + winged navigation bridge */}
        <HullBox size={[4.2, 3.2, 4.2]} position={[-5.4, deckY + 1.6, 0]} color="#F1F5F9" kind="metal" />
        <HullBox size={[3.2, 1.25, 5.2]} position={[-5.2, deckY + 3.8, 0]} color="#F8FAFC" kind="metal" />
        <HullBox size={[2.8, 0.62, 5.3]} position={[-5.0, deckY + 3.85, 0]} color="#0F172A" kind="glass" castShadow={false} />
        {/* Orange lifeboats on side davits */}
        {([-2.3, 2.3] as const).map((lz, i) => (
          <HullBox key={`lb-${i}`} size={[1.5, 0.56, 0.52]} position={[-5.3, deckY + 1.8, lz]} color="#F97316" kind="plastic" castShadow={false} />
        ))}
        {/* Radar mast + banded angled funnel smokestack */}
        <HullBox size={[0.2, 2.4, 0.2]} position={[-4.9, deckY + 5.5, 0]} color="#94A3B8" kind="metal" castShadow={false} />
        <HullBox size={[1.4, 0.16, 0.2]} position={[-4.9, deckY + 6.4, 0]} color="#F8FAFC" kind="metal" castShadow={false} />
        <group position={[-6.5, deckY + 5.0, 0]} rotation={[0, 0, 0.14]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.52, 0.68, 2.5, 12]} />
            <SurfaceMaterial kind="metal" color="#DC2626" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.95, 0]}>
            <cylinderGeometry args={[0.54, 0.58, 0.58, 12]} />
            <SurfaceMaterial kind="metal" color="#0F172A" roughness={0.5} />
          </mesh>
        </group>
        {boarding !== "none" && (
          <VesselBoardingFitting
            mode={boarding}
            side={boardingSide}
            style="cargo"
            length={L}
            height={H}
            beam={B}
            deckY={deckY}
            xPos={-2.2}
          />
        )}
      </group>
    );
  }

  /* ─────────────────────────── NAVAL WARSHIP (22.0u × 4.6u) ─────────────────────────── */
  if (prop.type === "warship" && warshipHullGeo) {
    const naval = c ?? "#64748B";
    const { length: L, height: H, width: B } = warshipSpec;
    const deckY = hullDeckY("warship", H);
    return (
      <group>
        {/* Sleek flared-bow naval destroyer hull with forward sheer rise */}
        <mesh geometry={warshipHullGeo} position={[0, 0, 0]} castShadow receiveShadow>
          <SurfaceMaterial kind="metal" color={naval} roughness={0.48} />
        </mesh>
        {/* Tiered naval bridge deckhouse + dark bridge windows + radar mast */}
        <HullBox size={[6.0, 2.4, 3.0]} position={[-1.0, deckY + 1.2, 0]} color="#94A3B8" kind="metal" />
        <HullBox size={[3.4, 1.75, 2.4]} position={[-0.6, deckY + 3.2, 0]} color="#CBD5E1" kind="metal" />
        <HullBox size={[2.5, 0.52, 2.5]} position={[-0.3, deckY + 3.55, 0]} color="#0F172A" kind="glass" castShadow={false} />
        <mesh position={[-0.6, deckY + 5.5, 0]}>
          <cylinderGeometry args={[0.14, 0.26, 3.4, 8]} />
          <SurfaceMaterial kind="metal" color="#475569" />
        </mesh>
        <HullBox size={[0.18, 0.18, 1.8]} position={[-0.6, deckY + 6.7, 0]} color="#E2E8F0" kind="metal" castShadow={false} />
        {/* Forward naval deck gun turret + tapered barrel */}
        <HullBox size={[1.9, 1.05, 1.6]} position={[5.4, deckY + 0.52, 0]} color="#475569" kind="metal" />
        <mesh position={[7.2, deckY + 0.72, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.12, 0.17, 2.8, 8]} />
          <SurfaceMaterial kind="metal" color={DARK} roughness={0.62} />
        </mesh>
        {boarding !== "none" && (
          <VesselBoardingFitting
            mode={boarding}
            side={boardingSide}
            style="warship"
            length={L}
            height={H}
            beam={B}
            deckY={deckY}
            xPos={-4.2}
          />
        )}
      </group>
    );
  }

  return null;
};
