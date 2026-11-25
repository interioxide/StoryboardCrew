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

function renderFace(expression: CharacterSpec["expression"], blink: boolean) {
  const browY = expression === "surprised" ? 72 : expression === "angry" ? 80 : expression === "worried" ? 76 : 77;
  const eyeRy = blink ? 2 : expression === "surprised" ? 9 : 7;
  return (
    <g>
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
      <ellipse cx={95} cy={92} rx={6} ry={eyeRy} fill={INK} />
      <ellipse cx={125} cy={92} rx={6} ry={eyeRy} fill={INK} />
      {!blink && (
        <>
          <circle cx={93} cy={89} r={2} fill="#FFF" />
          <circle cx={123} cy={89} r={2} fill="#FFF" />
        </>
      )}
      {/* Mouth */}
      {expression === "happy" && (
        <path d="M96,112 Q110,126 124,112" stroke={INK} strokeWidth={5} fill="#FFF" strokeLinecap="round" />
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

  // Arm paths & right-hand anchor for props
  const arms: Record<CharacterSpec["action"], { left: string; right: string; hand: [number, number] }> = {
    standing: { left: "M64,172 Q46,216 54,252", right: "M156,172 Q174,216 166,252", hand: [166, 252] },
    pointing: { left: "M64,172 Q46,216 54,252", right: "M156,168 Q186,144 206,118", hand: [206, 118] },
    presenting: { left: "M64,172 Q36,158 22,134", right: "M156,172 Q184,158 198,134", hand: [198, 134] },
    celebrating: { left: "M64,166 Q32,124 24,84", right: "M156,166 Q188,124 196,84", hand: [196, 84] },
    thinking: { left: "M64,172 Q46,216 54,252", right: "M156,172 Q168,148 134,126", hand: [134, 126] },
    holding: { left: "M64,172 Q46,216 54,252", right: "M156,172 Q186,192 184,218", hand: [184, 218] },
  };
  const arm = arms[spec.action];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: enter,
        transform: `translateY(${(1 - enter) * 60 + bob}px) scale(${0.86 + 0.14 * enter})`,
      }}
    >
      <svg width={size} height={size * 1.28} viewBox="0 0 220 282" style={{ overflow: "visible" }}>
        {/* Ground shadow */}
        <ellipse cx={110} cy={272} rx={64} ry={10} fill="rgba(0,0,0,0.22)" />

        {/* Back/left arm */}
        <path d={arm.left} stroke={outfit} strokeWidth={24} strokeLinecap="round" fill="none" />
        <path d={arm.left} stroke={INK} strokeWidth={34} strokeLinecap="round" fill="none" opacity={0} />
        <path d={arm.left} stroke={INK} strokeWidth={28} strokeLinecap="round" fill="none" />
        <path d={arm.left} stroke={outfit} strokeWidth={18} strokeLinecap="round" fill="none" />

        {/* Torso / Outfit */}
        <path
          d="M58,162 Q62,146 84,144 L136,144 Q158,146 162,162 L170,266 L50,266 Z"
          fill={outfit}
          stroke={INK}
          strokeWidth={6}
          strokeLinejoin="round"
        />
        {/* 2-tone cel shading on torso */}
        <path d="M134,146 L160,162 L166,262 L134,262 Z" fill="rgba(0,0,0,0.14)" />

        {/* Role-specific outfit accents */}
        {(spec.role === "executive" || spec.role === "leader") && (
          <>
            <path d="M96,144 L110,186 L124,144 Z" fill="#FFFFFF" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <path d="M107,156 L113,156 L116,204 L110,214 L104,204 Z" fill={accent} stroke={INK} strokeWidth={3} />
          </>
        )}
        {spec.role === "founder" && (
          <>
            <path d="M96,144 L110,174 L124,144" fill="#16181D" stroke={INK} strokeWidth={4} />
            <line x1={110} y1={174} x2={110} y2={264} stroke="#9CA3AF" strokeWidth={4} />
          </>
        )}
        {spec.role === "scientist" && (
          <>
            <path d="M95,144 L110,192 L125,144 Z" fill={accent} stroke={INK} strokeWidth={4} />
            <rect x={126} y={196} width={22} height={24} rx={4} fill="#E5E7EB" stroke={INK} strokeWidth={3} />
          </>
        )}
        {spec.role === "worker" && (
          <rect x={126} y={182} width={22} height={28} rx={4} fill={accent} stroke={INK} strokeWidth={4} />
        )}

        {/* Neck */}
        <rect x={97} y={128} width={26} height={22} rx={8} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Ears */}
        <circle cx={66} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />
        <circle cx={154} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Head */}
        <rect x={68} y={46} width={84} height={92} rx={38} fill={skin} stroke={INK} strokeWidth={6} />
        {/* Head shading */}
        <path d="M132,52 Q150,62 150,96 Q150,126 130,134 Q142,114 140,86 Q138,64 132,52 Z" fill="rgba(0,0,0,0.08)" />

        {/* Hair / Helmet */}
        {spec.role === "soldier" ? (
          <path d="M62,78 C62,32 158,32 158,78 Z" fill={accent} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        ) : (
          <path
            d="M66,82 C64,34 156,34 154,82 C144,62 126,56 110,58 C92,56 76,64 66,82 Z"
            fill={hair}
            stroke={INK}
            strokeWidth={6}
            strokeLinejoin="round"
          />
        )}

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
