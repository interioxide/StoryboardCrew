import React, { useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { billboardYaw, evaluateActor3d } from "../lib/actor3d";
import { isBlinking } from "../lib/motion";

const INK = "#1D1D1F";
const OUTLINE_PAD = 0.045;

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
  const fillGeo = useMemo(() => new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r)), [w, h, r]);
  const inkGeo = useMemo(
    () => (outline ? new THREE.ShapeGeometry(makeRoundedRectShape(w + OUTLINE_PAD * 2, h + OUTLINE_PAD * 2, r + OUTLINE_PAD)) : null),
    [w, h, r, outline],
  );
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {inkGeo && (
        <mesh geometry={inkGeo} position={[0, 0, -0.004]} castShadow={castShadow}>
          <meshStandardMaterial color={INK} roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
      )}
      <mesh geometry={fillGeo} castShadow={castShadow}>
        <meshStandardMaterial color={color} roughness={0.78} metalness={0.02} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const HeldProp2D: React.FC<{ prop: CharacterSpec["prop"] }> = ({ prop }) => {
  if (prop === "none") return null;
  if (prop === "briefcase") {
    return (
      <group position={[0.18, -0.22, 0.03]}>
        <Flat2DPart w={0.44} h={0.32} r={0.05} color="#7C4A22" />
        <Flat2DPart w={0.18} h={0.08} r={0.03} color="#D4A373" position={[0, 0.18, -0.002]} />
      </group>
    );
  }
  if (prop === "money") {
    return (
      <group position={[0.16, -0.1, 0.03]} rotation={[0, 0, -0.2]}>
        <Flat2DPart w={0.38} h={0.22} r={0.03} color="#22C55E" />
        <Flat2DPart w={0.1} h={0.23} r={0.01} color="#FACC15" outline={false} position={[0, 0, 0.004]} />
      </group>
    );
  }
  if (prop === "document" || prop === "chart") {
    return (
      <group position={[0.16, -0.08, 0.03]} rotation={[0, 0, 0.15]}>
        <Flat2DPart w={0.34} h={0.44} r={0.03} color="#F7F4EC" />
        <Flat2DPart w={0.22} h={0.04} r={0.01} color={prop === "chart" ? "#2563EB" : "#94A3B8"} outline={false} position={[0, 0.08, 0.004]} />
        <Flat2DPart w={0.18} h={0.04} r={0.01} color={prop === "chart" ? "#EF4444" : "#94A3B8"} outline={false} position={[-0.02, -0.02, 0.004]} />
      </group>
    );
  }
  if (prop === "gavel") {
    return (
      <group position={[0.18, 0.05, 0.03]} rotation={[0, 0, -0.5]}>
        <Flat2DPart w={0.08} h={0.42} r={0.02} color="#8D5524" />
        <Flat2DPart w={0.3} h={0.14} r={0.03} color="#5C3A21" position={[0, 0.18, 0.005]} />
      </group>
    );
  }
  if (prop === "megaphone") {
    return (
      <group position={[0.24, 0.02, 0.03]}>
        <Flat2DPart w={0.36} h={0.22} r={0.04} color="#EF4444" />
        <Flat2DPart w={0.12} h={0.24} r={0.03} color="#F7F4EC" position={[0.16, 0, 0.005]} />
      </group>
    );
  }
  if (prop === "magnifying-glass") {
    return (
      <group position={[0.2, 0.04, 0.03]}>
        <Flat2DPart w={0.07} h={0.28} r={0.02} color="#475569" position={[0, -0.14, 0]} />
        <Flat2DPart w={0.28} h={0.28} r={0.14} color="#BAE6FD" position={[0, 0.08, 0.005]} />
      </group>
    );
  }
  if (prop === "chip") {
    return (
      <group position={[0.16, -0.05, 0.03]}>
        <Flat2DPart w={0.28} h={0.28} r={0.04} color="#1E293B" />
        <Flat2DPart w={0.14} h={0.14} r={0.02} color="#76B900" outline={false} position={[0, 0, 0.004]} />
      </group>
    );
  }
  return (
    <group position={[0.18, 0.12, 0.03]}>
      <Flat2DPart w={0.06} h={0.44} r={0.02} color="#78716C" position={[0, -0.1, 0]} />
      <Flat2DPart w={0.46} h={0.26} r={0.04} color="#FEF08A" position={[0, 0.16, 0.005]} />
    </group>
  );
};

export type Character2D3DProps = {
  spec: CharacterSpec;
  frame: number;
  sceneFrame: number;
  durationFrames: number;
  fps: number;
  revealAt: number;
  talking?: boolean;
  mouthShape?: string;
};

/** Native Three.js flat articulated 2D character rig with Y-axis billboarding, 3D choreography, and cast shadows. */
export const Character2D3D: React.FC<Character2D3DProps> = ({
  spec, frame, sceneFrame, durationFrames, fps, revealAt, talking = false, mouthShape,
}) => {
  const { camera } = useThree();
  const state = evaluateActor3d(spec, sceneFrame, durationFrames, fps);
  const base = ROLE_COLORS[spec.role];
  const skin = spec.palette?.skin ?? base.skin;
  const hairColor = spec.palette?.hair ?? base.hair;
  const outfit = spec.palette?.outfit ?? base.outfit;

  // Entrance pop-in
  const enterProgress = Math.max(0, Math.min(1, (sceneFrame - revealAt) / Math.max(1, fps * 0.28)));
  const enterScale = enterProgress < 1
    ? 0.2 + 0.8 * (1 - Math.pow(1 - enterProgress, 3))
    : 1;

  const breath = Math.sin(frame * 0.08) * 0.02;
  const strideSwing = state.moveMode === "stand" ? 0 : Math.sin(state.stridePhase) * (state.moveMode === "sprint" ? 0.55 : 0.35);

  const isRaisedRight = state.action === "pointing" || state.action === "point_up" || state.action === "celebrating" || state.action === "celebrate" || state.action === "presenting";
  const isRaisedBoth = state.action === "celebrating" || state.action === "celebrate" || state.action === "shocked" || state.action === "gasp";
  const armLRot = isRaisedBoth ? -2.2 + Math.sin(frame * 0.25) * 0.18 : -strideSwing * 0.9 - 0.14;
  const armRRot = isRaisedRight || isRaisedBoth ? 2.1 + Math.sin(frame * 0.25) * 0.18 : strideSwing * 0.9 + 0.14;

  const headNod = talking ? Math.sin(frame * 0.45) * 0.06 : Math.sin(frame * 0.06) * 0.02;
  const blink = isBlinking(frame);
  const mouthOpen = talking || (mouthShape !== undefined && mouthShape !== "X")
    ? 0.05 + Math.abs(Math.sin(frame * 0.65)) * 0.07
    : state.expression === "surprised" || state.expression === "shocked" || state.expression === "mind_blown"
      ? 0.09
      : 0.025;

  const browTilt = state.expression === "angry" || state.expression === "determined"
    ? 0.28
    : state.expression === "worried" || state.expression === "sad" || state.expression === "scared"
      ? -0.24
      : 0;

  const yaw = billboardYaw(
    [camera.position.x, camera.position.y, camera.position.z],
    [state.x, state.y, state.z],
  );
  const flipX = state.facing === "left" ? -1 : 1;
  const hairStyle = spec.hair ?? (spec.costume === "crown" ? "crown" : spec.costume === "helmet" ? "helmet" : "short");

  return (
    <group position={[state.x, 0, state.z]}>
      {/* Grounded contact shadow disc */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <circleGeometry args={[0.72 * enterScale, 24]} />
        <meshBasicMaterial color="#0F172A" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* Y-axis billboarded 2D articulated rig */}
      <group position={[0, state.y, 0]} rotation={[0, yaw, 0]} scale={[enterScale * flipX, enterScale * (1 + breath), enterScale]}>
        {/* Legs */}
        <group position={[-0.2, 0.92, -0.01]} rotation={[0, 0, strideSwing]}>
          <Flat2DPart w={0.18} h={0.86} r={0.07} color="#1F2937" position={[0, -0.4, 0]} />
          <Flat2DPart w={0.26} h={0.14} r={0.06} color="#111827" position={[0.04, -0.84, 0.005]} />
        </group>
        <group position={[0.2, 0.92, -0.01]} rotation={[0, 0, -strideSwing]}>
          <Flat2DPart w={0.18} h={0.86} r={0.07} color="#1F2937" position={[0, -0.4, 0]} />
          <Flat2DPart w={0.26} h={0.14} r={0.06} color="#111827" position={[0.04, -0.84, 0.005]} />
        </group>

        {/* Left Arm (behind torso) */}
        <group position={[-0.46, 1.72, -0.02]} rotation={[0, 0, armLRot]}>
          <Flat2DPart w={0.18} h={0.72} r={0.08} color={outfit} position={[0, -0.32, 0]} />
          <Flat2DPart w={0.18} h={0.18} r={0.09} color={skin} position={[0, -0.7, 0.004]} />
        </group>

        {/* Torso */}
        <group position={[0, 1.42, 0]}>
          <Flat2DPart w={0.88} h={1.06} r={0.22} color={outfit} />
          {(spec.costume === "suit" || spec.role === "executive" || spec.role === "leader") && (
            <>
              <Flat2DPart w={0.22} h={0.42} r={0.04} color="#F7F4EC" outline={false} position={[0, 0.24, 0.006]} />
              <Flat2DPart w={0.09} h={0.44} r={0.02} color="#DC2626" outline={false} position={[0, 0.16, 0.01]} />
            </>
          )}
          {spec.costume === "uniform" && (
            <Flat2DPart w={0.16} h={0.96} r={0.03} color="#FACC15" outline={false} position={[0.06, 0, 0.008]} rotationZ={-0.38} />
          )}
          {/* Neck */}
          <Flat2DPart w={0.24} h={0.22} r={0.06} color={skin} position={[0, 0.56, 0.004]} />
        </group>

        {/* Right Arm (in front of torso + held prop) */}
        <group position={[0.46, 1.72, 0.02]} rotation={[0, 0, armRRot]}>
          <Flat2DPart w={0.18} h={0.72} r={0.08} color={outfit} position={[0, -0.32, 0]} />
          <Flat2DPart w={0.18} h={0.18} r={0.09} color={skin} position={[0, -0.7, 0.004]} />
          <group position={[0, -0.7, 0.01]}>
            <HeldProp2D prop={spec.prop} />
          </group>
        </group>

        {/* Head */}
        <group position={[0, 2.02, 0.025]} rotation={[0, 0, headNod]}>
          <Flat2DPart w={0.82} h={0.88} r={0.34} color={skin} position={[0, 0.42, 0]} />

          {/* Hair / Headgear */}
          {hairStyle !== "bald" && (
            <group position={[0, 0.78, 0.01]}>
              {hairStyle === "crown" ? (
                <Flat2DPart w={0.68} h={0.28} r={0.04} color="#FACC15" position={[0, 0.14, 0]} />
              ) : hairStyle === "helmet" ? (
                <Flat2DPart w={0.92} h={0.44} r={0.22} color="#64748B" position={[0, 0.04, 0]} />
              ) : hairStyle === "cap" ? (
                <>
                  <Flat2DPart w={0.86} h={0.32} r={0.16} color={outfit} position={[0, 0.04, 0]} />
                  <Flat2DPart w={0.48} h={0.1} r={0.04} color={outfit} position={[0.32, -0.06, 0.004]} />
                </>
              ) : hairStyle === "long" ? (
                <>
                  <Flat2DPart w={0.94} h={0.9} r={0.26} color={hairColor} position={[0, -0.36, -0.02]} />
                  <Flat2DPart w={0.86} h={0.32} r={0.16} color={hairColor} position={[0, 0.02, 0]} />
                </>
              ) : hairStyle === "slick" ? (
                <Flat2DPart w={0.82} h={0.22} r={0.11} color={hairColor} position={[0, 0.04, 0]} />
              ) : (
                <Flat2DPart w={0.86} h={0.34} r={0.18} color={hairColor} position={[0, 0.04, 0]} />
              )}
            </group>
          )}

          {/* Eyes */}
          <Flat2DPart w={0.11} h={blink ? 0.025 : 0.12} r={0.05} color={INK} outline={false} castShadow={false} position={[-0.16, 0.46, 0.015]} />
          <Flat2DPart w={0.11} h={blink ? 0.025 : 0.12} r={0.05} color={INK} outline={false} castShadow={false} position={[0.16, 0.46, 0.015]} />

          {/* Brows */}
          <Flat2DPart w={0.18} h={0.045} r={0.02} color={hairColor} outline={false} castShadow={false} position={[-0.16, 0.6, 0.016]} rotationZ={-browTilt} />
          <Flat2DPart w={0.18} h={0.045} r={0.02} color={hairColor} outline={false} castShadow={false} position={[0.16, 0.6, 0.016]} rotationZ={browTilt} />

          {/* Eyewear */}
          {spec.eyewear && spec.eyewear !== "none" && (
            <group position={[0, 0.46, 0.02]}>
              <Flat2DPart w={0.24} h={0.18} r={spec.eyewear === "round" ? 0.09 : 0.03} color={spec.eyewear === "sunglasses" ? "#111827" : "#E0F2FE"} castShadow={false} position={[-0.17, 0, 0]} />
              <Flat2DPart w={0.24} h={0.18} r={spec.eyewear === "round" ? 0.09 : 0.03} color={spec.eyewear === "sunglasses" ? "#111827" : "#E0F2FE"} castShadow={false} position={[0.17, 0, 0]} />
              <Flat2DPart w={0.12} h={0.04} r={0.01} color={INK} outline={false} castShadow={false} position={[0, 0.02, 0.002]} />
            </group>
          )}

          {/* Facial Hair */}
          {spec.facialHair && spec.facialHair !== "none" && (
            <group position={[0, 0.28, 0.018]}>
              {spec.facialHair === "mustache" && (
                <Flat2DPart w={0.3} h={0.08} r={0.04} color={hairColor} outline={false} castShadow={false} position={[0, 0.03, 0]} />
              )}
              {spec.facialHair === "goatee" && (
                <Flat2DPart w={0.22} h={0.16} r={0.06} color={hairColor} outline={false} castShadow={false} position={[0, -0.1, 0]} />
              )}
              {spec.facialHair === "beard" && (
                <Flat2DPart w={0.62} h={0.3} r={0.14} color={hairColor} outline={false} castShadow={false} position={[0, -0.06, -0.002]} />
              )}
            </group>
          )}

          {/* Mouth */}
          <Flat2DPart
            w={mouthOpen > 0.06 ? 0.16 : 0.22}
            h={mouthOpen}
            r={0.04}
            color={mouthOpen > 0.05 ? "#7F1D1D" : INK}
            outline={false}
            castShadow={false}
            position={[0, 0.22, 0.022]}
          />
        </group>
      </group>
    </group>
  );
};
