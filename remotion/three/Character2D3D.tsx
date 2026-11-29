import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { CharacterSpec, Scene3dSpec } from "../../src/script/scriptJson.js";
import { billboardYaw, blinkOffset, bodyProportions, EYE_HEIGHT_2D, gazeOffset, characterShading, evaluateActor3d, evaluateActorPose } from "../lib/actor3d";
import { moodFor, rimLight } from "../lib/lighting";
import { FaceFx3D } from "./FaceFx3D";
import { hoseLimbPoints, ribbonOutline } from "../lib/hoseLimb";
import { isBlinking } from "../lib/motion";
import { ribbonGeometry } from "./ribbonCache";

const INK = "#1D1D1F";
const OUTLINE_PAD = 0.042;

const ROLE_COLORS: Record<CharacterSpec["role"], { skin: string; hair: string; outfit: string }> = {
  founder: { skin: "#F3C39B", hair: "#2B2D34", outfit: "#23262E" },
  executive: { skin: "#F0C5A2", hair: "#3B3E47", outfit: "#2C3E66" },
  worker: { skin: "#E5B28A", hair: "#4E342E", outfit: "#4A8FE7" },
  scientist: { skin: "#F5CBA7", hair: "#6B7280", outfit: "#F5F7FA" },
  soldier: { skin: "#E2B18C", hair: "#3A312A", outfit: "#4B644A" },
  leader: { skin: "#F1C29B", hair: "#4B4F58", outfit: "#3B2F63" },
  citizen: { skin: "#DDA67E", hair: "#2E2421", outfit: "#E76F51" },
  narrator: { skin: "#F2C6A0", hair: "#3E2723", outfit: "#2A9D8F" },
};

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

/** Curved smile or frown mouth shape so characters look expressive instead of flat bars. */
function makeCurvedMouthShape(w: number, curve: number, thickness: number): THREE.Shape {
  const hw = w / 2;
  const ht = thickness / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw, ht);
  s.quadraticCurveTo(0, curve + ht, hw, ht);
  s.lineTo(hw, -ht);
  s.quadraticCurveTo(0, curve - ht, -hw, -ht);
  s.closePath();
  return s;
}

/** Mood self-light shared by every flat part of the character being drawn (set per render by Character2D3D). */
const ShadingContext = React.createContext<{ emissiveIntensity: number; tint: string }>({ emissiveIntensity: 0.12, tint: "#FFFFFF" });

const Flat2DPart: React.FC<{
  w: number;
  h: number;
  r?: number;
  color: string;
  position?: [number, number, number];
  rotationZ?: number;
  outline?: boolean;
  castShadow?: boolean;
}> = ({ w, h, r = 0.08, color, position = [0, 0, 0], rotationZ = 0, outline = true, castShadow = true }) => {
  const shading = React.useContext(ShadingContext);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  const fillGeo = useMemo(() => new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r)), [w, h, r]);
  const inkGeo = useMemo(
    () => (outline ? new THREE.ShapeGeometry(makeRoundedRectShape(w + OUTLINE_PAD * 2, h + OUTLINE_PAD * 2, r + OUTLINE_PAD)) : null),
    [w, h, r, outline],
  );
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {inkGeo && (
        <mesh geometry={inkGeo} position={[0, 0, -0.006]} castShadow={castShadow}>
          <meshStandardMaterial color={INK} roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={fillGeo} castShadow={castShadow}>
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={shading.emissiveIntensity}
          roughness={0.78}
          metalness={0.02}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
    </group>
  );
};

/** Curved rubber-hose limb: a flat ribbon along a Bézier centreline with an ink ribbon behind it. */
const HoseLimb: React.FC<{
  root: [number, number];
  upperRot: number;
  lowerRot: number;
  upperLen: number;
  lowerLen: number;
  width: number;
  color: string;
  z: number;
}> = ({ root, upperRot, lowerRot, upperLen, lowerLen, width, color, z }) => {
  const shading = React.useContext(ShadingContext);
  const emissive = useMemo(() => new THREE.Color(color).multiply(new THREE.Color(shading.tint)), [color, shading.tint]);
  // Rebuild only when the pose changes by ≥0.01 rad.
  const r1 = Math.round(upperRot * 100) / 100;
  const r2 = Math.round(lowerRot * 100) / 100;
  // Shared LRU-cached geometry (disposed on eviction) instead of a new, never-disposed one per pose.
  const key = `${root[0]},${root[1]},${r1},${r2},${upperLen},${lowerLen}`;
  const pts = () => hoseLimbPoints(root, r1, r2, upperLen, lowerLen);
  const fillGeo = ribbonGeometry(`${key},${width}`, () => ribbonOutline(pts(), width));
  const inkGeo = ribbonGeometry(`${key},${width + OUTLINE_PAD * 2}`, () => ribbonOutline(pts(), width + OUTLINE_PAD * 2));
  return (
    <group position={[0, 0, z]}>
      <mesh geometry={inkGeo} position={[0, 0, -0.006]} castShadow>
        <meshStandardMaterial color={INK} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={fillGeo} castShadow>
        <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={shading.emissiveIntensity} roughness={0.78} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
    </group>
  );
};

/** End point of a two-bone limb (forward kinematics, rig angle convention). */
function limbEnd(root: [number, number], a1: number, a2: number, l1: number, l2: number): [number, number] {
  const ex = root[0] + l1 * Math.sin(a1);
  const ey = root[1] - l1 * Math.cos(a1);
  return [ex + l2 * Math.sin(a1 + a2), ey - l2 * Math.cos(a1 + a2)];
}

const CurvedMouth2D: React.FC<{
  mood: "neutral" | "smile" | "frown" | "open";
  w: number;
  h: number;
  open: boolean;
}> = ({ mood, w, h, open }) => {
  const smileGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(w, -0.055, 0.028)), [w]);
  const frownGeo = useMemo(() => new THREE.ShapeGeometry(makeCurvedMouthShape(w, 0.05, 0.028)), [w]);

  if (mood === "open" || open) {
    return (
      <Flat2DPart
        w={w}
        h={h}
        r={Math.min(w, h) * 0.45}
        color="#7F1D1D"
        outline={false}
        castShadow={false}
        position={[0, 0.21, 0.024]}
      />
    );
  }
  if (mood === "smile") {
    return (
      <mesh geometry={smileGeo} position={[0, 0.225, 0.024]}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  if (mood === "frown") {
    return (
      <mesh geometry={frownGeo} position={[0, 0.195, 0.024]}>
        <meshBasicMaterial color={INK} side={THREE.DoubleSide} />
      </mesh>
    );
  }
  return (
    <Flat2DPart
      w={w}
      h={0.026}
      r={0.013}
      color={INK}
      outline={false}
      castShadow={false}
      position={[0, 0.21, 0.024]}
    />
  );
};

const HeldProp2D: React.FC<{ prop: CharacterSpec["prop"] }> = ({ prop }) => {
  if (prop === "none") return null;
  if (prop === "briefcase") {
    return (
      <group position={[0.14, -0.18, 0]}>
        <Flat2DPart w={0.44} h={0.32} r={0.05} color="#7C4A22" />
        <Flat2DPart w={0.18} h={0.08} r={0.03} color="#D4A373" position={[0, 0.18, -0.01]} />
      </group>
    );
  }
  if (prop === "money") {
    return (
      <group position={[0.14, 0.04, 0]} rotation={[0, 0, -0.12]}>
        <Flat2DPart w={0.38} h={0.22} r={0.03} color="#22C55E" />
        <Flat2DPart w={0.1} h={0.23} r={0.01} color="#FACC15" outline={false} position={[0, 0, 0.012]} />
      </group>
    );
  }
  if (prop === "document" || prop === "chart") {
    return (
      <group position={[0.16, 0.12, 0]} rotation={[0, 0, -0.08]}>
        <Flat2DPart w={0.34} h={0.44} r={0.03} color="#F7F4EC" />
        <Flat2DPart w={0.22} h={0.04} r={0.01} color={prop === "chart" ? "#2563EB" : "#94A3B8"} outline={false} position={[0, 0.08, 0.012]} />
        <Flat2DPart w={0.18} h={0.04} r={0.01} color={prop === "chart" ? "#EF4444" : "#94A3B8"} outline={false} position={[-0.02, -0.02, 0.012]} />
      </group>
    );
  }
  if (prop === "gavel") {
    return (
      <group position={[0.12, 0.16, 0]} rotation={[0, 0, -0.35]}>
        <Flat2DPart w={0.08} h={0.42} r={0.02} color="#8D5524" />
        <Flat2DPart w={0.3} h={0.14} r={0.03} color="#5C3A21" position={[0, 0.18, 0.012]} />
      </group>
    );
  }
  if (prop === "megaphone") {
    return (
      <group position={[0.2, 0.06, 0]}>
        <Flat2DPart w={0.36} h={0.22} r={0.04} color="#EF4444" />
        <Flat2DPart w={0.12} h={0.24} r={0.03} color="#F7F4EC" position={[0.16, 0, 0.012]} />
      </group>
    );
  }
  if (prop === "magnifying-glass") {
    return (
      <group position={[0.14, 0.16, 0]} rotation={[0, 0, -0.2]}>
        <Flat2DPart w={0.07} h={0.28} r={0.02} color="#475569" position={[0, -0.14, 0]} />
        <Flat2DPart w={0.28} h={0.28} r={0.14} color="#BAE6FD" position={[0, 0.08, 0.012]} />
      </group>
    );
  }
  if (prop === "chip") {
    return (
      <group position={[0.14, 0.06, 0]}>
        <Flat2DPart w={0.28} h={0.28} r={0.04} color="#1E293B" />
        <Flat2DPart w={0.14} h={0.14} r={0.02} color="#76B900" outline={false} position={[0, 0, 0.012]} />
      </group>
    );
  }
  return (
    <group position={[0.16, 0.18, 0]}>
      <Flat2DPart w={0.06} h={0.44} r={0.02} color="#78716C" position={[0, -0.1, 0]} />
      <Flat2DPart w={0.46} h={0.26} r={0.04} color="#FEF08A" position={[0, 0.16, 0.012]} />
    </group>
  );
};

export type Character2D3DProps = {
  spec: CharacterSpec;
  /** Stable per-character key (actorKey); offsets the blink cycle. */
  actorId?: string;
  /** World point the eyes look at (another character's eyes), or the camera. */
  gaze?: [number, number, number] | "camera";
  /** Scene light mood; sets how much the flat parts self-light. */
  lighting?: Scene3dSpec["lighting"];
  /** Lie flat facing up (top-down shots), head toward -z. */
  lieFlat?: boolean;
  /** Surface the character lies on when lieFlat (e.g. a bed's top). */
  lieHeight?: number;
  frame: number;
  sceneFrame: number;
  durationFrames: number;
  fps: number;
  revealAt: number;
  talking?: boolean;
  mouthShape?: string;
};

/** Native Three.js flat articulated 2D character rig with elbow joints, clean Z-layering, expressive face, upright props, and cast shadows. */
export const Character2D3D: React.FC<Character2D3DProps> = ({
  spec, actorId, gaze = "camera", lighting = "day", lieFlat = false, lieHeight = 0, frame, sceneFrame, durationFrames, fps, talking = false, mouthShape,
}) => {
  const shading = characterShading(lighting);
  const { camera } = useThree();
  const state = evaluateActor3d(spec, sceneFrame, durationFrames, fps);
  const tSec = frame / Math.max(1, fps);
  const pose = evaluateActorPose(state, tSec, talking, mouthShape);
  const base = ROLE_COLORS[spec.role];
  const skin = spec.palette?.skin ?? base.skin;
  const hairColor = spec.palette?.hair ?? base.hair;
  const outfit = spec.palette?.outfit ?? base.outfit;

  const blink = isBlinking(frame + blinkOffset(actorId ?? spec.id ?? spec.role));
  const yaw = billboardYaw(
    [camera.position.x, camera.position.y, camera.position.z],
    [state.x, state.y, state.z],
  );
  // Turn view: −1 profile left … +1 profile right. Narrows torso/head and slides the face toward the facing side.
  const turn = pose.turn;
  const turnAbs = Math.abs(turn);
  const facingSign = turn < 0 ? -1 : 1;
  const bodySX = 1 - 0.28 * turnAbs;
  const faceShift = 0.14 * turn;
  // Gaze in head space: rotate the world offset into the billboard's axes.
  const gazeLocal: [number, number, number] | "camera" =
    gaze === "camera"
      ? "camera"
      : (() => {
          const dx = gaze[0] - state.x;
          const dz = gaze[2] - state.z;
          return [dx * Math.cos(yaw) - dz * Math.sin(yaw), gaze[1] - EYE_HEIGHT_2D, 0];
        })();
  const g = gazeOffset([0, 0, 0], gazeLocal, tSec, actorId ?? spec.id ?? spec.role);
  const rim = rimLight(lighting, moodFor(lighting).keyPos[0], facingSign);
  // Rim edge: a mood-coloured copy of a silhouette, nudged sideways just behind the ink outline.
  const rimX = rim.side * rim.width;
  const hairStyle = spec.hair ?? (spec.costume === "crown" ? "crown" : spec.costume === "helmet" ? "helmet" : "short");

  // Exclusive costume details (never overlap suit tie with uniform sash).
  const isUniform = spec.costume === "uniform";
  const isSuit = spec.costume === "suit" || (!spec.costume && (spec.role === "executive" || spec.role === "leader"));
  const isLabcoat = spec.costume === "labcoat";

  // Line of action: shear the torso so its top (y ≈ 1.03) shifts by lineOfAction × 0.6; shoulders and head ride along.
  const shearK = (pose.lineOfAction * 0.6) / 1.03;
  const torsoShear = useMemo(() => new THREE.Matrix4().makeShear(0, 0, shearK, 0, 0, 0), [shearK]);
  const shoulderShift = shearK * 0.82;
  const body = bodyProportions(spec.build, actorId ?? spec.id ?? spec.role);
  const shoulderX = (body.torsoW / 2 + 0.02) * bodySX;
  const headShift = shearK * 1.1;

  // Counter-rotate held prop so documents/gavels/signs stay naturally upright in hand.
  const propCounterRot = -(pose.torsoTiltZ + pose.armRRot + pose.elbowRRot);

  return (
    <ShadingContext.Provider value={shading}>
    <group position={[state.x, 0, state.z]}>
      {/* Grounded contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[0.72, 24]} />
        <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* Y-axis billboarded 2D articulated rig — feet always planted on y = 0 (crouch bends legs instead of sinking into floor) */}
      <group position={[0, lieFlat ? lieHeight + 0.06 : state.y, 0]} rotation={lieFlat ? [-Math.PI / 2, 0, 0] : [0, yaw, 0]} scale={[1, pose.breathScaleY * body.height, 1]}>
        {/* Legs (z = -0.025) — bottom stays anchored at y = 0.01 even during crouch/sneak/collapse */}
        <group position={[0, 0, 0]} scale={[1, Math.max(0.7, 1 + Math.min(0, pose.bodyOffsetY) * 0.95), 1]}>
          {([[-0.2 * bodySX + 0.06 * turn, pose.legLRot], [0.2 * bodySX + 0.06 * turn, pose.legRRot]] as const).map(([hx, rot]) => {
            const knee = -0.5 * rot;
            const foot = limbEnd([hx, 0.92], rot, knee, 0.42, 0.42);
            return (
              <group key={hx}>
                <HoseLimb root={[hx, 0.92]} upperRot={rot} lowerRot={knee} upperLen={0.42} lowerLen={0.42} width={0.15} color="#1F2937" z={-0.025} />
                <Flat2DPart w={0.28} h={0.14} r={0.06} color="#111827" position={[foot[0] + 0.04 + 0.06 * turn, foot[1] + 0.02, -0.01]} />
              </group>
            );
          })}
        </group>

        {/* Upper body pivoted at hips (lowers with crouch while shoes stay grounded) */}
        <group position={[0, Math.max(0.64, 0.92 + pose.bodyOffsetY), 0]} rotation={[0, 0, pose.torsoTiltZ]}>
          {/* Left arm — curved hose sleeve + hand (z = -0.05) */}
          <HoseLimb root={[-shoulderX + shoulderShift, 0.82]} upperRot={pose.armLRot} lowerRot={pose.elbowLRot} upperLen={0.34} lowerLen={0.38} width={0.14} color={outfit} z={-0.05} />
          <Flat2DPart w={0.17} h={0.17} r={0.085} color={skin} position={[...limbEnd([-shoulderX + shoulderShift, 0.82], pose.armLRot, pose.elbowLRot, 0.34, 0.38), -0.038]} />

          {/* Torso (z = 0.0) */}
          <group matrixAutoUpdate={false} matrix={torsoShear}>
          <group position={[0, 0.5, 0]} scale={[bodySX, 1, 1]}>
            <Flat2DPart w={body.torsoW} h={1.06} r={0.24} color={rim.color} outline={false} castShadow={false} position={[rimX, 0, -0.012]} />
            <Flat2DPart w={body.torsoW} h={1.06} r={0.24} color={outfit} />
            {isSuit && (
              <>
                <Flat2DPart w={0.22} h={0.42} r={0.04} color="#F7F4EC" outline={false} position={[0, 0.24, 0.012]} />
                <Flat2DPart w={0.09} h={0.44} r={0.02} color="#DC2626" outline={false} position={[0, 0.16, 0.018]} />
              </>
            )}
            {isUniform && (
              <>
                <Flat2DPart w={0.14} h={0.94} r={0.03} color="#FACC15" outline={false} position={[0.04, 0, 0.012]} rotationZ={-0.36} />
                <Flat2DPart w={0.26} h={0.08} r={0.03} color="#CBD5E1" outline={false} position={[0, 0.44, 0.015]} />
              </>
            )}
            {isLabcoat && (
              <Flat2DPart w={0.24} h={0.9} r={0.04} color="#3B82F6" outline={false} position={[0, -0.02, 0.012]} />
            )}
            {/* Neck (cleanly spaced at z = +0.026 so zero Z-fighting with torso) */}
            <Flat2DPart w={0.24} h={0.24} r={0.07} color={skin} position={[0, 0.56, 0.026]} />
          </group>
          </group>

          {/* Right arm — curved hose sleeve + hand + upright held prop (z = +0.085) */}
          <HoseLimb root={[shoulderX + shoulderShift, 0.82]} upperRot={pose.armRRot} lowerRot={pose.elbowRRot} upperLen={0.34} lowerLen={0.38} width={0.14} color={outfit} z={0.085} />
          <group position={[...limbEnd([shoulderX + shoulderShift, 0.82], pose.armRRot, pose.elbowRRot, 0.34, 0.38), 0.1]} rotation={[0, 0, pose.armRRot + pose.elbowRRot]}>
            <Flat2DPart w={0.17} h={0.17} r={0.085} color={skin} />
            {/* Hand shape: a finger along the forearm for pointing, a thumb out for open palms */}
            {pose.handR === "point" && <Flat2DPart w={0.05} h={0.16} r={0.025} color={skin} position={[0, -0.12, -0.004]} />}
            {pose.handR === "open" && <Flat2DPart w={0.16} h={0.06} r={0.03} color={skin} position={[0.08, 0.02, -0.004]} rotationZ={0.5} />}
            <group position={[0, 0, 0.015]} rotation={[0, 0, propCounterRot]}>
              <HeldProp2D prop={spec.prop} />
            </group>
          </group>

          {/* Head (z = +0.048) */}
          <group position={[headShift, 1.1, 0.048]} rotation={[0, 0, pose.headTiltZ + pose.lineOfAction * 0.35]} scale={[body.headScale, body.headScale / body.height, 1]}>
            <group scale={[bodySX, 1, 1]}>
            {/* Ears behind head; in profile the ear on the facing side is hidden */}
            {!(turnAbs > 0.5 && facingSign < 0) && <Flat2DPart w={0.14} h={0.2} r={0.07} color={skin} position={[-0.41, 0.42, -0.014]} />}
            {!(turnAbs > 0.5 && facingSign > 0) && <Flat2DPart w={0.14} h={0.2} r={0.07} color={skin} position={[0.41, 0.42, -0.014]} />}

            {/* Head silhouette (+ rim edge) */}
            <Flat2DPart w={0.82} h={0.88} r={0.36} color={rim.color} outline={false} castShadow={false} position={[rimX, 0.42, -0.012]} />
            <Flat2DPart w={0.82} h={0.88} r={0.36} color={skin} position={[0, 0.42, 0]} />

            {/* Hair / Headgear */}
            {hairStyle !== "bald" && (
              <group position={[0, 0.78, 0.028]}>
                {hairStyle === "crown" ? (
                  <Flat2DPart w={0.68} h={0.28} r={0.04} color="#FACC15" position={[0, 0.14, 0]} />
                ) : hairStyle === "helmet" ? (
                  <Flat2DPart w={0.92} h={0.44} r={0.22} color="#64748B" position={[0, 0.04, 0]} />
                ) : hairStyle === "cap" ? (
                  <>
                    <Flat2DPart w={0.86} h={0.32} r={0.16} color={outfit} position={[0, 0.04, 0]} />
                    <Flat2DPart w={0.48} h={0.1} r={0.04} color={outfit} position={[turn < -0.2 ? -0.32 : 0.32, -0.06, 0.016]} />
                  </>
                ) : hairStyle === "long" ? (
                  <>
                    <Flat2DPart w={0.94} h={0.9} r={0.26} color={hairColor} position={[0, -0.36, -0.085]} />
                    <Flat2DPart w={0.86} h={0.32} r={0.16} color={hairColor} position={[0, 0.02, 0]} />
                  </>
                ) : hairStyle === "slick" ? (
                  <Flat2DPart w={0.82} h={0.22} r={0.11} color={hairColor} position={[0, 0.04, 0]} />
                ) : (
                  <Flat2DPart w={0.86} h={0.34} r={0.18} color={hairColor} position={[0, 0.04, 0]} />
                )}
              </group>
            )}

            </group>

            <group position={[faceShift, 0, 0]}>
            {/* Eyes + specular catchlights */}
            {([-body.eyeSpacing, body.eyeSpacing] as const).map(ex => {
              const sclH = blink ? 0.03 : pose.eyeHeight + 0.03;
              const pupH = blink ? 0.022 : Math.max(0.04, pose.eyeHeight * 0.8);
              return (
                <group key={ex} position={[ex, 0.46, 0.018]}>
                  <Flat2DPart w={0.13} h={sclH} r={Math.min(0.065, sclH / 2)} color="#FFFFFF" castShadow={false} />
                  <Flat2DPart w={0.075} h={pupH} r={Math.min(0.0375, pupH / 2)} color={INK} outline={false} castShadow={false} position={[blink ? 0 : g.x, blink ? 0 : g.y, 0.004]} />
                  {!blink && pose.eyeHeight >= 0.08 && (
                    <Flat2DPart w={0.024} h={0.024} r={0.012} color="#FFFFFF" outline={false} castShadow={false} position={[g.x + 0.018, g.y + 0.02, 0.008]} />
                  )}
                </group>
              );
            })}

            {/* Subtle nose shadow */}
            <mesh position={[0, 0.34, 0.016]}>
              <circleGeometry args={[0.032, 12]} />
              <meshBasicMaterial color={INK} transparent opacity={0.18} />
            </mesh>

            {/* Brows */}
            <Flat2DPart w={0.18} h={0.045} r={0.02} color={hairColor} outline={false} castShadow={false} position={[-body.eyeSpacing, 0.6 + pose.browLiftY, 0.02]} rotationZ={-pose.browTilt} />
            <Flat2DPart w={0.18} h={0.045} r={0.02} color={hairColor} outline={false} castShadow={false} position={[body.eyeSpacing, 0.6 + pose.browLiftY, 0.02]} rotationZ={pose.browTilt} />

            {/* Eyewear */}
            {spec.eyewear && spec.eyewear !== "none" && (
              <group position={[0, 0.46, 0.034]}>
                <Flat2DPart w={0.24} h={0.18} r={spec.eyewear === "round" ? 0.09 : 0.03} color={spec.eyewear === "sunglasses" ? "#111827" : "#E0F2FE"} castShadow={false} position={[-0.17, 0, 0]} />
                <Flat2DPart w={0.24} h={0.18} r={spec.eyewear === "round" ? 0.09 : 0.03} color={spec.eyewear === "sunglasses" ? "#111827" : "#E0F2FE"} castShadow={false} position={[0.17, 0, 0]} />
                <Flat2DPart w={0.12} h={0.04} r={0.01} color={INK} outline={false} castShadow={false} position={[0, 0.02, 0.01]} />
              </group>
            )}

            {/* Facial Hair */}
            {spec.facialHair && spec.facialHair !== "none" && (
              <group position={[0, 0.28, 0.022]}>
                {spec.facialHair === "mustache" && (
                  <Flat2DPart w={0.3} h={0.08} r={0.04} color={hairColor} outline={false} castShadow={false} position={[0, 0.03, 0]} />
                )}
                {spec.facialHair === "goatee" && (
                  <Flat2DPart w={0.22} h={0.16} r={0.06} color={hairColor} outline={false} castShadow={false} position={[0, -0.1, 0]} />
                )}
                {spec.facialHair === "beard" && (
                  <Flat2DPart w={0.62} h={0.3} r={0.14} color={hairColor} outline={false} castShadow={false} position={[0, -0.06, -0.004]} />
                )}
              </group>
            )}

            {/* Expressive Curved / Rhubarb Mouth */}
            <CurvedMouth2D mood={pose.mouthMood} w={pose.mouthWidth} h={pose.mouthHeight} open={pose.mouthOpen} />
            </group>
            <FaceFx3D fx={state.fx} frame={frame} />
          </group>
        </group>
      </group>
    </group>
    </ShadingContext.Provider>
  );
};
