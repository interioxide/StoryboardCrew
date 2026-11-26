import React from "react";
import { useVideoConfig } from "remotion";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import { characterEntrance } from "../lib/illustration";
import { isBlinking } from "../lib/motion";
import { FONT } from "../theme";
import { CharacterProp } from "./props";

const INK = "#1D1D1F";

const ROLE_DEFAULTS: Record<CharacterSpec["role"], { skin: string; hair: string; outfit: string; accent: string }> = {
  founder: { skin: "#F3C39B", hair: "#2B2D34", outfit: "#23262E", accent: "#4A5162" },
  executive: { skin: "#F0C5A2", hair: "#3B3E47", outfit: "#2C3E66", accent: "#D94A4A" },
  worker: { skin: "#E5B28A", hair: "#4E342E", outfit: "#4A8FE7", accent: "#FFD84D" },
  scientist: { skin: "#F5CBA7", hair: "#6B7280", outfit: "#F5F7FA", accent: "#38BDF8" },
  soldier: { skin: "#E2B18C", hair: "#3A312A", outfit: "#4B644A", accent: "#2F402E" },
  leader: { skin: "#F1C29B", hair: "#4B4F58", outfit: "#3B2F63", accent: "#F5C542" },
  citizen: { skin: "#DDA67E", hair: "#2E2421", outfit: "#E76F51", accent: "#F4A261" },
  narrator: { skin: "#F2C6A0", hair: "#3E2723", outfit: "#2A9D8F", accent: "#E9C46A" },
};

function renderHair(role: CharacterSpec["role"], hair: string, accent: string) {
  switch (role) {
    case "soldier":
      return (
        <g>
          <path d="M60,78 C60,30 160,30 160,78 Z" fill={accent} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
          <path d="M62,74 L158,74" stroke={INK} strokeWidth={5} />
          <rect x={96} y={48} width={28} height={14} rx={4} fill="#FFD84D" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "founder":
      // Swept-back modern hair
      return (
        <path
          d="M65,84 C62,38 112,24 152,48 C158,58 157,74 154,84 C144,64 126,56 106,58 C88,59 75,68 65,84 Z"
          fill={hair}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      );
    case "executive":
    case "leader":
      // Crisp side-parted hair
      return (
        <g>
          <path
            d="M66,82 C64,34 156,34 154,82 C144,60 124,54 96,58 C80,60 72,68 66,82 Z"
            fill={hair}
            stroke={INK}
            strokeWidth={6}
            strokeLinejoin="round"
          />
          <path d="M90,46 Q94,54 96,58" stroke="rgba(255,255,255,0.35)" strokeWidth={4} fill="none" strokeLinecap="round" />
        </g>
      );
    case "scientist":
      // Lively ruffled tuft
      return (
        <path
          d="M64,84 C58,52 78,28 102,38 C116,24 142,32 150,52 C158,62 158,74 154,84 C142,64 124,58 110,60 C92,58 76,66 64,84 Z"
          fill={hair}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      );
    default:
      // Clean rounded casual hair
      return (
        <path
          d="M66,82 C64,34 156,34 154,82 C144,62 126,56 110,58 C92,56 76,64 66,82 Z"
          fill={hair}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
      );
  }
}

function renderFace(expression: CharacterSpec["expression"], blink: boolean) {
  const browY = expression === "surprised" ? 72 : expression === "angry" ? 80 : expression === "worried" ? 76 : 77;
  const eyeRy = blink ? 2 : expression === "surprised" ? 9 : 7;
  return (
    <g>
      {/* Subtle cheek warmth */}
      <ellipse cx={82} cy={106} rx={8} ry={4.5} fill="rgba(235,105,95,0.22)" />
      <ellipse cx={138} cy={106} rx={8} ry={4.5} fill="rgba(235,105,95,0.22)" />
      {/* Eyebrows */}
      {expression === "angry" ? (
        <>
          <path d="M84,76 L104,83" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <path d="M136,76 L116,83" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </>
      ) : expression === "worried" ? (
        <>
          <path d="M84,82 Q94,74 104,76" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M116,76 Q126,74 136,82" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={`M84,${browY} Q94,${browY - 4} 104,${browY}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d={`M116,${browY} Q126,${browY - 4} 136,${browY}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      )}
      {/* Eyes */}
      <ellipse cx={95} cy={92} rx={6.2} ry={eyeRy} fill={INK} />
      <ellipse cx={125} cy={92} rx={6.2} ry={eyeRy} fill={INK} />
      {!blink && (
        <>
          <circle cx={93} cy={89} r={2.2} fill="#FFF" />
          <circle cx={123} cy={89} r={2.2} fill="#FFF" />
        </>
      )}
      {/* Mouth */}
      {expression === "happy" && (
        <path d="M96,112 Q110,127 124,112 Z" stroke={INK} strokeWidth={5} fill="#FFF" strokeLinejoin="round" />
      )}
      {expression === "surprised" && (
        <ellipse cx={110} cy={116} rx={9} ry={11} fill={INK} />
      )}
      {expression === "worried" && (
        <path d="M97,120 Q110,111 123,120" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
      {expression === "angry" && (
        <path d="M96,119 L124,116" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      )}
      {expression === "determined" && (
        <path d="M98,116 Q110,120 124,114" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
      {expression === "neutral" && (
        <path d="M99,116 Q110,121 121,116" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

export type CharacterProps = {
  spec: CharacterSpec;
  frame: number;
  sceneFrame: number;
  enterAt: number;
  size?: number;
};

/** Modular flat-2D Infographics-Show / Moobly-style human character with bold ink outlines. */
export const Character: React.FC<CharacterProps> = ({ spec, frame, sceneFrame, enterAt, size = 340 }) => {
  const { fps } = useVideoConfig();
  const base = ROLE_DEFAULTS[spec.role];
  const skin = spec.palette?.skin ?? base.skin;
  const hair = spec.palette?.hair ?? base.hair;
  const outfit = spec.palette?.outfit ?? base.outfit;
  const accent = base.accent;

  const enter = characterEntrance(sceneFrame, enterAt, fps);
  const bob = Math.sin(frame / 11) * 3.5;
  const blink = isBlinking(frame + (spec.position === "left" ? 17 : spec.position === "right" ? 37 : 0));
  const gesture = Math.sin(frame / 6) * 4;

  // Arm paths & hand anchors (including dynamic action poses for escalation/tragedy storytelling)
  const arms: Record<CharacterSpec["action"], { left: string; leftHand: [number, number]; right: string; hand: [number, number] }> = {
    standing: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q174,216 166,252", hand: [166, 252] },
    pointing: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,168 Q186,144 206,118", hand: [206, 118] },
    presenting: { left: "M64,172 Q36,158 22,134", leftHand: [22, 134], right: "M156,172 Q184,158 198,134", hand: [198, 134] },
    celebrating: { left: "M64,166 Q32,124 24,84", leftHand: [24, 84], right: "M156,166 Q188,124 196,84", hand: [196, 84] },
    thinking: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q168,148 134,126", hand: [134, 126] },
    holding: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q186,192 184,218", hand: [184, 218] },
    running: { left: "M64,170 Q32,190 22,158", leftHand: [22, 158], right: "M156,170 Q192,160 202,194", hand: [202, 194] },
    pulling: { left: "M64,172 Q90,188 118,182", leftHand: [118, 182], right: "M156,172 Q194,178 214,176", hand: [214, 176] },
    falling: { left: "M64,164 Q24,132 18,96", leftHand: [18, 96], right: "M156,164 Q196,132 204,96", hand: [204, 96] },
    shocked: { left: "M64,168 Q34,142 60,110", leftHand: [60, 110], right: "M156,168 Q186,142 160,110", hand: [160, 110] },
  };
  const arm = arms[spec.action];
  const actionTilt =
    spec.action === "running"
      ? 9 + Math.sin(frame / 4) * 4
      : spec.action === "pulling"
        ? -14 + Math.sin(frame / 5) * 3
        : spec.action === "falling"
          ? -22 + Math.sin(frame / 3) * 6
          : spec.action === "shocked"
            ? Math.sin(frame / 2.5) * 3
            : 0;
  const costume = spec.costume;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 60 + bob}px) rotate(${actionTilt.toFixed(2)}deg) scale(${0.86 + 0.14 * enter})`,
      }}
    >
      <svg width={size} height={size * 1.28} viewBox="0 0 220 282" style={{ overflow: "visible" }}>
        {/* Ground shadow */}
        <ellipse cx={110} cy={272} rx={68} ry={10} fill="rgba(0,0,0,0.22)" />

        {/* Back/left arm + hand */}
        <path d={arm.left} stroke={INK} strokeWidth={28} strokeLinecap="round" fill="none" />
        <path d={arm.left} stroke={outfit} strokeWidth={18} strokeLinecap="round" fill="none" />
        <circle cx={arm.leftHand[0]} cy={arm.leftHand[1]} r={11} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Torso / Outfit with rounded shoulders */}
        <path
          d="M54,170 C54,148 74,142 90,142 L130,142 C146,142 166,148 166,170 L172,266 L48,266 Z"
          fill={outfit}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
        {/* 2-tone cel shading + highlight on torso */}
        <path d="M134,144 C150,146 164,154 166,172 L170,262 L134,262 Z" fill="rgba(0,0,0,0.16)" />
        <path d="M58,172 C60,156 72,148 84,146 L76,262 L52,262 Z" fill="rgba(255,255,255,0.08)" />

        {/* Role-specific outfit accents */}
        {(spec.role === "executive" || spec.role === "leader") && (
          <>
            <path d="M94,142 L110,188 L126,142 Z" fill="#FFFFFF" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <path d="M107,156 L113,156 L116,208 L110,218 L104,208 Z" fill={accent} stroke={INK} strokeWidth={3} />
            <path d="M84,142 L98,184 L82,190 Z" fill="rgba(0,0,0,0.18)" />
            <path d="M136,142 L122,184 L138,190 Z" fill="rgba(0,0,0,0.18)" />
          </>
        )}
        {spec.role === "founder" && (
          <>
            <path d="M92,142 L110,178 L128,142" fill="#14161B" stroke={INK} strokeWidth={4} />
            <path d="M82,144 L96,172 L84,178 Z" fill={accent} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <path d="M138,144 L124,172 L136,178 Z" fill={accent} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <line x1={110} y1={178} x2={110} y2={264} stroke="#9CA3AF" strokeWidth={4} />
          </>
        )}
        {spec.role === "scientist" && (
          <>
            <path d="M95,142 L110,192 L125,142 Z" fill={accent} stroke={INK} strokeWidth={4} />
            <rect x={126} y={196} width={22} height={24} rx={4} fill="#E5E7EB" stroke={INK} strokeWidth={3} />
          </>
        )}
        {spec.role === "worker" && !costume && (
          <>
            <path d="M96,142 L110,164 L124,142" fill="#FFFFFF" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <rect x={126} y={182} width={22} height={28} rx={4} fill={accent} stroke={INK} strokeWidth={4} />
          </>
        )}
        {/* Story-driven costume overrides (mirrors 3D Blender costumes) */}
        {costume === "toga" && (
          <path d="M74,144 L154,258 L134,264 L58,154 Z" fill="#F5C542" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        )}
        {costume === "armor" && (
          <path d="M68,152 L152,152 L146,232 L110,248 L74,232 Z" fill="#94A3B8" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        )}
        {costume === "labcoat" && (
          <>
            <path d="M95,142 L110,192 L125,142 Z" fill={accent} stroke={INK} strokeWidth={4} />
            <rect x={126} y={196} width={22} height={24} rx={4} fill="#E5E7EB" stroke={INK} strokeWidth={3} />
          </>
        )}
        {(spec.action === "running" || spec.action === "pulling" || spec.action === "falling") && (
          <g stroke={INK} strokeWidth={5} strokeLinecap="round" opacity={0.55}>
            <line x1={12} y1={130} x2={38} y2={130} />
            <line x1={4} y1={165} x2={34} y2={165} />
            <line x1={14} y1={202} x2={40} y2={202} />
          </g>
        )}

        {/* Neck */}
        <rect x={97} y={128} width={26} height={22} rx={8} fill={skin} stroke={INK} strokeWidth={5} />
        <path d="M99,134 Q110,141 121,134" stroke="rgba(0,0,0,0.15)" strokeWidth={4} fill="none" />

        {/* Ears */}
        <circle cx={66} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />
        <circle cx={154} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Head */}
        <rect x={68} y={46} width={84} height={92} rx={38} fill={skin} stroke={INK} strokeWidth={6} />
        {/* Head shading */}
        <path d="M132,52 Q150,62 150,96 Q150,126 130,134 Q142,114 140,86 Q138,64 132,52 Z" fill="rgba(0,0,0,0.09)" />

        {/* Role-specific hair or helmet */}
        {renderHair(spec.role, hair, accent)}

        {/* Scientist glasses */}
        {spec.role === "scientist" && (
          <g fill="rgba(255,255,255,0.45)" stroke={INK} strokeWidth={4}>
            <circle cx={95} cy={92} r={13} />
            <circle cx={125} cy={92} r={13} />
            <line x1={108} y1={92} x2={112} y2={92} />
          </g>
        )}

        {/* Face */}
        {renderFace(spec.expression, blink)}

        {/* Right arm + held prop */}
        <g style={{ transform: `rotate(${gesture.toFixed(2)}deg)`, transformOrigin: "156px 172px" }}>
          <path d={arm.right} stroke={INK} strokeWidth={28} strokeLinecap="round" fill="none" />
          <path d={arm.right} stroke={outfit} strokeWidth={18} strokeLinecap="round" fill="none" />
          <circle cx={arm.hand[0]} cy={arm.hand[1]} r={12} fill={skin} stroke={INK} strokeWidth={5} />
          <g transform={`translate(${arm.hand[0]}, ${arm.hand[1]})`}>
            <CharacterProp prop={spec.prop} />
          </g>
        </g>
      </svg>

      {spec.label && (
        <div
          style={{
            marginTop: -8,
            padding: "6px 20px",
            borderRadius: 999,
            backgroundColor: "#1D1D1F",
            color: "#FFFFFF",
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 30,
            letterSpacing: 0.5,
            border: "4px solid #FFFFFF",
            boxShadow: "0 6px 0 rgba(0,0,0,0.28)",
          }}
        >
          {spec.label}
        </div>
      )}
    </div>
  );
};
