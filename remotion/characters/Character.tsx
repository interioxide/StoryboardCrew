import React from "react";
import { useVideoConfig } from "remotion";
import type { CharacterSpec } from "../../src/script/scriptJson.js";
import type { MouthShape } from "../../src/render/types.js";
import { evaluateAliveLayer } from "../lib/alive";
import { characterEntrance } from "../lib/illustration";
import { DEFAULT_STYLE_BIBLE } from "../lib/styleBible";
import { FONT } from "../theme";
import { CharacterProp } from "./props";

const INK = DEFAULT_STYLE_BIBLE.character.palette.line;
const OFF_WHITE = DEFAULT_STYLE_BIBLE.character.palette.off_white;

const ROLE_DEFAULTS: Record<CharacterSpec["role"], { skin: string; hair: string; outfit: string; accent: string }> = {
  founder: { skin: "#F3C39B", hair: "#2B2D34", outfit: "#23262E", accent: "#4A5162" },
  executive: { skin: "#F0C5A2", hair: "#3B3E47", outfit: "#2C3E66", accent: "#D94A4A" },
  worker: { skin: "#E5B28A", hair: "#4E342E", outfit: "#4A8FE7", accent: "#FFD84D" },
  scientist: { skin: "#F5CBA7", hair: "#6B7280", outfit: "#F5F7FA", accent: "#38BDF8" },
  soldier: { skin: "#E2B18C", hair: "#3A312A", outfit: "#4B644A", accent: "#2F402E" },
  leader: { skin: "#F1C29B", hair: "#4B4F58", outfit: "#3B2F63", accent: "#F5C542" },
  citizen: { skin: "#DDA67E", hair: "#2E2421", outfit: "#E76F51", accent: "#F4A261" },
  narrator: {
    skin: "#F2C6A0",
    hair: "#3E2723",
    outfit: DEFAULT_STYLE_BIBLE.character.palette.main,
    accent: DEFAULT_STYLE_BIBLE.character.palette.secondary,
  },
};

function renderHair(role: CharacterSpec["role"], hair: string, accent: string, costume?: CharacterSpec["costume"]) {
  if (costume === "helmet" || role === "soldier") {
    return (
      <g id="hair_front">
        <path d="M60,78 C60,30 160,30 160,78 Z" fill={costume === "helmet" ? "#B88A38" : accent} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        <path d="M62,74 L158,74" stroke={INK} strokeWidth={5} />
        <path d="M96,36 C104,14 116,14 124,36 Z" fill="#C43B3B" stroke={INK} strokeWidth={4} />
      </g>
    );
  }
  const baseHair = (() => {
    switch (role) {
      case "founder":
        return (
          <path
            d="M65,84 C62,38 112,24 152,48 C158,58 157,74 154,84 C144,64 126,56 106,58 C88,59 75,68 65,84 Z"
            fill={hair} stroke={INK} strokeWidth={6} strokeLinejoin="round"
          />
        );
      case "executive":
      case "leader":
        return (
          <g>
            <path d="M66,82 C64,34 156,34 154,82 C144,60 124,54 96,58 C80,60 72,68 66,82 Z" fill={hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
            <path d="M90,46 Q94,54 96,58" stroke="rgba(255,255,255,0.35)" strokeWidth={4} fill="none" strokeLinecap="round" />
          </g>
        );
      case "scientist":
        return (
          <path
            d="M64,84 C58,52 78,28 102,38 C116,24 142,32 150,52 C158,62 158,74 154,84 C142,64 124,58 110,60 C92,58 76,66 64,84 Z"
            fill={hair} stroke={INK} strokeWidth={6} strokeLinejoin="round"
          />
        );
      default:
        return (
          <path d="M66,82 C64,34 156,34 154,82 C144,62 126,56 110,58 C92,56 76,64 66,82 Z" fill={hair} stroke={INK} strokeWidth={6} strokeLinejoin="round" />
        );
    }
  })();

  return (
    <g id="hair_front">
      {baseHair}
      {costume === "crown" && (
        <path d="M74,48 L70,20 L92,34 L110,16 L128,34 L150,20 L146,48 Z" fill="#F2C14E" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      )}
      {costume === "explorer_hat" && (
        <g>
          <ellipse cx={110} cy={48} rx={62} ry={12} fill="#C6A677" stroke={INK} strokeWidth={5} />
          <path d="M74,46 C76,18 144,18 146,46 Z" fill="#D4B88B" stroke={INK} strokeWidth={5} />
        </g>
      )}
    </g>
  );
}

function renderMouthShape(shape: MouthShape | undefined, expression: CharacterSpec["expression"]) {
  // A grinning speaker keeps the teeth: open syllables part the jaw (dark gap between the rows).
  if (expression === "grin" && shape && shape !== "X" && shape !== "A") {
    const gap = shape === "D" ? 7 : shape === "C" || shape === "E" ? 5 : 3;
    return (
      <g>
        <path d={`M91,109 Q110,114 129,109 Q125,${133 + gap} 110,${133 + gap} Q95,${133 + gap} 91,109 Z`} fill="#5E1A1A" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
        <path d="M92,110 Q110,115 128,110 Q126,117 110,119 Q94,117 92,110 Z" fill={OFF_WHITE} />
        <path d={`M96,${123 + gap} Q110,${119 + gap} 124,${123 + gap} Q120,${131 + gap} 110,${131 + gap} Q100,${131 + gap} 96,${123 + gap} Z`} fill={OFF_WHITE} />
        <path d="M87,106 Q86,110 88,113 M133,106 Q134,110 132,113" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (shape && shape !== "X") {
    switch (shape) {
      case "A":
        return <path d="M98,116 L122,116" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
      case "B":
        return <rect x={96} y={111} width={28} height={9} rx={4} fill={OFF_WHITE} stroke={INK} strokeWidth={4} />;
      case "C":
        return <path d="M95,112 Q110,126 125,112 Z" fill="#8C2636" stroke={INK} strokeWidth={4} strokeLinejoin="round" />;
      case "D":
        return <ellipse cx={110} cy={116} rx={12} ry={11} fill="#8C2636" stroke={INK} strokeWidth={4} />;
      case "E":
        return <ellipse cx={110} cy={116} rx={8} ry={9} fill="#8C2636" stroke={INK} strokeWidth={4} />;
      case "F":
        return (
          <g>
            <path d="M96,113 L124,113 L120,119 L100,119 Z" fill={OFF_WHITE} stroke={INK} strokeWidth={3.5} />
            <path d="M97,120 Q110,124 123,120" stroke={INK} strokeWidth={4} fill="none" strokeLinecap="round" />
          </g>
        );
      case "G":
        return <circle cx={110} cy={116} r={7} fill="#8C2636" stroke={INK} strokeWidth={4} />;
      case "H":
        return <path d="M96,113 Q110,124 124,113 L122,119 Q110,126 98,119 Z" fill="#8C2636" stroke={INK} strokeWidth={4} />;
    }
  }

  switch (expression) {
    case "grin":
      // Clean expressive cartoon grin: uniform bold-ink D-smile, soft upper-lip shade, subtle bite seam, 3 light tooth hints, tucked dimples.
      return (
        <g>
          <path d="M91,109 Q110,114 129,109 Q125,133 110,133 Q95,133 91,109 Z" fill={OFF_WHITE} stroke={INK} strokeWidth={4.5} strokeLinejoin="round" />
          <path d="M93,111.5 Q110,116 127,111.5" stroke="#EAE2D3" strokeWidth={2.8} fill="none" strokeLinecap="round" />
          <path d="M95,121 Q110,126 125,121" stroke="#4A4540" strokeWidth={1.9} fill="none" strokeLinecap="round" />
          <path d="M103,114 L103,121.5 M110,115 L110,122.5 M117,114 L117,121.5" stroke="#D2C9B8" strokeWidth={1.3} strokeLinecap="round" />
          <path d="M88.5,107 Q87.5,110 89,112.5 M131.5,107 Q132.5,110 131,112.5" stroke={INK} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </g>
      );
    case "happy":
    case "laughing":
    case "excited":
      return <path d="M94,111 Q110,129 126,111 Z" stroke={INK} strokeWidth={5} fill={OFF_WHITE} strokeLinejoin="round" />;
    case "smug":
      return <path d="M98,117 Q112,122 126,111" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case "surprised":
    case "shocked":
    case "mind_blown":
      return <ellipse cx={110} cy={116} rx={9} ry={11} fill={INK} />;
    case "worried":
    case "scared":
    case "sad":
      return <path d="M97,121 Q110,111 123,121" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case "angry":
    case "disgusted":
      return <path d="M95,120 Q110,114 125,118" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
    case "deadpan":
    case "suspicious":
    case "sleepy":
      return <path d="M98,117 L122,117" stroke={INK} strokeWidth={5} strokeLinecap="round" />;
    default:
      return <path d="M99,116 Q110,121 121,116" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />;
  }
}

function renderFxOverlay(fx: CharacterSpec["fx"] | undefined) {
  switch (fx) {
    case "sweat_drop":
      return <path d="M158,64 C166,76 166,86 158,86 C150,86 150,76 158,64 Z" fill="#67C8FF" stroke={INK} strokeWidth={3.5} />;
    case "anger_vein":
      return (
        <g stroke="#E63946" strokeWidth={4} fill="none" strokeLinecap="round">
          <path d="M142,58 Q148,64 142,70" />
          <path d="M156,58 Q150,64 156,70" />
        </g>
      );
    case "question_mark":
      return <text x={162} y={56} fontFamily={FONT} fontWeight={900} fontSize={36} fill="#FFE14D" stroke={INK} strokeWidth={3}>?</text>;
    case "exclamation":
      return <text x={162} y={56} fontFamily={FONT} fontWeight={900} fontSize={38} fill="#FF6B4A" stroke={INK} strokeWidth={3}>!</text>;
    case "lightbulb":
      return (
        <g transform="translate(166,38)">
          <circle cx={0} cy={0} r={14} fill="#FFE14D" stroke={INK} strokeWidth={3.5} />
          <rect x={-6} y={13} width={12} height={7} rx={2} fill="#94A3B8" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "sparkles":
      return (
        <g fill="#FFE14D" stroke={INK} strokeWidth={2.5}>
          <path d="M164,34 L168,44 L178,48 L168,52 L164,62 L160,52 L150,48 L160,44 Z" />
          <path d="M52,44 L55,50 L61,53 L55,56 L52,62 L49,56 L43,53 L49,50 Z" />
        </g>
      );
    case "shock_lines":
      return (
        <g fill="#FDE047" stroke={INK} strokeWidth={3} strokeLinejoin="round">
          <polygon points="56,54 36,36 44,30" />
          <polygon points="82,36 72,12 82,10" />
          <polygon points="110,30 105,6 115,6" />
          <polygon points="138,36 138,10 148,12" />
          <polygon points="164,54 176,30 184,36" />
        </g>
      );
    case "gloom_lines":
      return (
        <g stroke="#475569" strokeWidth={4} strokeLinecap="round" opacity={0.75}>
          <line x1={148} y1={32} x2={148} y2={56} />
          <line x1={158} y1={36} x2={158} y2={62} />
          <line x1={168} y1={32} x2={168} y2={58} />
        </g>
      );
    case "tears":
      return (
        <g fill="#67C8FF" stroke={INK} strokeWidth={2.5}>
          <ellipse cx={86} cy={104} rx={4} ry={6} />
          <ellipse cx={134} cy={104} rx={4} ry={6} />
        </g>
      );
    case "blush":
      return (
        <g fill="rgba(255,107,107,0.42)">
          <ellipse cx={82} cy={106} rx={11} ry={6} />
          <ellipse cx={138} cy={106} rx={11} ry={6} />
        </g>
      );
    default:
      return null;
  }
}

function renderFace(
  expression: CharacterSpec["expression"],
  blinkAmount: number,
  dartX: number,
  dartY: number,
  mouthShape?: MouthShape,
  facialHair?: CharacterSpec["facialHair"],
  hairColor = "#2A2420",
  skinColor = "#F2C6A0",
) {
  const closed = blinkAmount > 0.65;
  const browY = expression === "surprised" || expression === "shocked" || expression === "mind_blown"
    ? 71
    : expression === "angry" || expression === "suspicious"
      ? 80
      : expression === "worried" || expression === "sad" || expression === "scared"
        ? 76
        : 77;
  const eyeRy = closed ? 1.8 : expression === "surprised" || expression === "shocked" || expression === "mind_blown" ? 9 : expression === "sleepy" || expression === "deadpan" ? 4.5 : 7;

  return (
    <g>
      <ellipse cx={82} cy={106} rx={8} ry={4.5} fill="rgba(235,105,95,0.22)" />
      <ellipse cx={138} cy={106} rx={8} ry={4.5} fill="rgba(235,105,95,0.22)" />
      {expression === "angry" || expression === "disgusted" ? (
        <>
          <path d="M84,76 L104,83" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <path d="M136,76 L116,83" stroke={INK} strokeWidth={5} strokeLinecap="round" />
        </>
      ) : expression === "worried" || expression === "scared" || expression === "sad" ? (
        <>
          <path d="M84,82 Q94,74 104,76" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M116,76 Q126,74 136,82" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      ) : expression === "curious" || expression === "smug" ? (
        <>
          <path d="M84,78 Q94,75 104,78" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M116,74 Q126,68 136,74" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={`M84,${browY} Q94,${browY - 4} 104,${browY}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d={`M116,${browY} Q126,${browY - 4} 136,${browY}`} stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      )}

      {/* Eyes with sclera + darting pupils (X X when dead) */}
      {expression === "dead" ? (
        <>
          <path d="M88,85 L102,99 M102,85 L88,99" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M118,85 L132,99 M132,85 L118,99" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      ) : expression === "grin" ? (
        <>
          {/* Happy squint: open eyes with cheeks pushing the lower lids up */}
          <ellipse cx={95} cy={92} rx={8} ry={6.5} fill={OFF_WHITE} stroke={INK} strokeWidth={3} />
          <ellipse cx={125} cy={92} rx={8} ry={6.5} fill={OFF_WHITE} stroke={INK} strokeWidth={3} />
          <circle cx={95 + dartX} cy={91 + dartY} r={4} fill={INK} />
          <circle cx={125 + dartX} cy={91 + dartY} r={4} fill={INK} />
          <path d="M86,99 Q95,90 104,99 L104,101 L86,101 Z" fill={skinColor} />
          <path d="M116,99 Q125,90 134,99 L134,101 L116,101 Z" fill={skinColor} />
          <path d="M87,98.5 Q95,91 103,98.5" stroke={INK} strokeWidth={3.2} fill="none" strokeLinecap="round" />
          <path d="M117,98.5 Q125,91 133,98.5" stroke={INK} strokeWidth={3.2} fill="none" strokeLinecap="round" />
          <ellipse cx={89} cy={104} rx={5.5} ry={3.2} fill="#E89286" opacity={0.34} />
          <ellipse cx={131} cy={104} rx={5.5} ry={3.2} fill="#E89286" opacity={0.34} />
        </>
      ) : expression === "laughing" ? (
        <>
          <path d="M88,92 Q95,84 102,92" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
          <path d="M118,92 Q125,84 132,92" stroke={INK} strokeWidth={5} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx={95} cy={92} rx={8} ry={closed ? 1.8 : Math.max(5.5, eyeRy)} fill={OFF_WHITE} stroke={INK} strokeWidth={3} />
          <ellipse cx={125} cy={92} rx={8} ry={closed ? 1.8 : Math.max(5.5, eyeRy)} fill={OFF_WHITE} stroke={INK} strokeWidth={3} />
          {!closed && (
            <>
              <circle cx={95 + dartX} cy={92 + dartY} r={expression === "shocked" || expression === "scared" ? 3.2 : 4.5} fill={INK} />
              <circle cx={125 + dartX} cy={92 + dartY} r={expression === "shocked" || expression === "scared" ? 3.2 : 4.5} fill={INK} />
              <circle cx={93.5 + dartX} cy={89.5 + dartY} r={1.8} fill={OFF_WHITE} />
              <circle cx={123.5 + dartX} cy={89.5 + dartY} r={1.8} fill={OFF_WHITE} />
            </>
          )}
        </>
      )}

      {/* Illustrated facial hair (rendered behind mouth with thin cheek/mustache lines) */}
      {facialHair === "beard" && (
        <g>
          <path
            d="M68,108 C68,136 86,154 110,154 C134,154 152,136 152,108 L145,108 C143,124 132,133 110,133 C88,133 77,124 75,108 Z"
            fill={hairColor}
            stroke={INK}
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <path d="M95,112 Q110,105 125,112 Q110,117 95,112 Z" fill={hairColor} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M96,136 L96,147 M110,137 L110,149 M124,136 L124,147" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      )}
      {facialHair === "goatee" && (
        <g>
          <path d="M94,122 Q110,150 126,122 Z" fill={hairColor} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <path d="M95,112 Q110,105 125,112 Q110,117 95,112 Z" fill={hairColor} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        </g>
      )}
      {facialHair === "mustache" && (
        <g>
          {/* Two parted lobes, full under the nose and tapering to slightly upturned tips */}
          <path d="M109,107 Q104,104 99,106 Q93,108 88,112 Q86,113 85,111 Q85,116 90,116 Q97,117 103,114 Q107,113 109,111 Z" fill={hairColor} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M111,107 Q116,104 121,106 Q127,108 132,112 Q134,113 135,111 Q135,116 130,116 Q123,117 117,114 Q113,113 111,111 Z" fill={hairColor} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M104,108 L102,112 M98,109 L96,113 M116,108 L118,112 M122,109 L124,113" stroke={INK} strokeOpacity={0.45} strokeWidth={1} strokeLinecap="round" />
        </g>
      )}

      {/* Mouth swap (Preston Blair A-H+X or expression fallback) */}
      <g id="mouth">{renderMouthShape(mouthShape, expression)}</g>
    </g>
  );
}

export type CharacterProps = {
  spec: CharacterSpec;
  frame: number;
  sceneFrame: number;
  enterAt: number;
  size?: number;
  mouthShape?: MouthShape;
  headAccentBob?: number;
  frozen?: boolean;
};

/** Modular flat-2D puppet-swap character rigged to config/rig.json + alive layer. */
export const Character: React.FC<CharacterProps> = ({
  spec, frame, sceneFrame, enterAt, size = 340, mouthShape, headAccentBob = 0, frozen = false,
}) => {
  const { fps } = useVideoConfig();
  const base = ROLE_DEFAULTS[spec.role];
  const skin = spec.palette?.skin ?? base.skin;
  const hair = spec.palette?.hair ?? base.hair;
  const outfit = spec.palette?.outfit ?? base.outfit;
  const accent = base.accent;

  const enter = characterEntrance(sceneFrame, enterAt, fps);
  const seed = spec.position === "left" ? 17 : spec.position === "right" ? 37 : 101;
  const alive = evaluateAliveLayer(frame, fps, DEFAULT_STYLE_BIBLE.alive_layer, { seed, frozen });
  const gesture = frozen ? 0 : Math.sin(frame / 6) * 4 + headAccentBob * 5;

  const arms: Record<string, { left: string; leftHand: [number, number]; right: string; hand: [number, number] }> = {
    standing: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q174,216 166,252", hand: [166, 252] },
    pointing: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,168 Q186,144 206,118", hand: [206, 118] },
    point_object: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,168 Q188,154 212,138", hand: [212, 138] },
    point_viewer: { left: "M64,172 Q44,202 58,226", leftHand: [58, 226], right: "M156,170 Q176,164 196,154", hand: [196, 154] },
    point_up: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,166 Q180,126 184,86", hand: [184, 86] },
    presenting: { left: "M64,172 Q36,158 22,134", leftHand: [22, 134], right: "M156,172 Q184,158 198,134", hand: [198, 134] },
    present: { left: "M64,172 Q36,158 22,134", leftHand: [22, 134], right: "M156,172 Q184,158 198,134", hand: [198, 134] },
    celebrating: { left: "M64,166 Q32,124 24,84", leftHand: [24, 84], right: "M156,166 Q188,124 196,84", hand: [196, 84] },
    celebrate: { left: "M64,166 Q32,124 24,84", leftHand: [24, 84], right: "M156,166 Q188,124 196,84", hand: [196, 84] },
    thinking: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q168,148 134,126", hand: [134, 126] },
    think_chin: { left: "M64,172 Q76,212 104,212", leftHand: [104, 212], right: "M156,172 Q168,148 134,126", hand: [134, 126] },
    facepalm: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q166,124 124,96", hand: [124, 96] },
    shrug: { left: "M64,172 Q36,182 26,150", leftHand: [26, 150], right: "M156,172 Q184,182 194,150", hand: [194, 150] },
    arms_crossed: { left: "M64,172 Q84,202 138,196", leftHand: [138, 196], right: "M156,172 Q136,208 82,202", hand: [82, 202] },
    whisper: { left: "M64,172 Q72,144 96,122", leftHand: [96, 122], right: "M156,172 Q174,216 166,252", hand: [166, 252] },
    gasp: { left: "M64,168 Q34,142 62,110", leftHand: [62, 110], right: "M156,168 Q186,142 158,110", hand: [158, 110] },
    holding: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q186,192 184,218", hand: [184, 218] },
    hold_prop: { left: "M64,172 Q46,216 54,252", leftHand: [54, 252], right: "M156,172 Q186,184 192,206", hand: [192, 206] },
    count_fingers: { left: "M64,172 Q42,192 34,168", leftHand: [34, 168], right: "M156,172 Q184,158 188,128", hand: [188, 128] },
    lean: { left: "M64,172 Q44,202 58,226", leftHand: [58, 226], right: "M156,172 Q180,196 184,234", hand: [184, 234] },
    running: { left: "M64,170 Q32,190 22,158", leftHand: [22, 158], right: "M156,170 Q192,160 202,194", hand: [202, 194] },
    run_panic: { left: "M64,164 Q26,140 16,104", leftHand: [16, 104], right: "M156,170 Q194,160 206,198", hand: [206, 198] },
    pulling: { left: "M64,172 Q90,188 118,182", leftHand: [118, 182], right: "M156,172 Q194,178 214,176", hand: [214, 176] },
    falling: { left: "M64,164 Q24,132 18,96", leftHand: [18, 96], right: "M156,164 Q196,132 204,96", hand: [204, 96] },
    collapse: { left: "M64,180 Q44,232 52,262", leftHand: [52, 262], right: "M156,180 Q176,232 168,262", hand: [168, 262] },
    sneak: { left: "M64,174 Q42,188 30,174", leftHand: [30, 174], right: "M156,174 Q182,194 192,212", hand: [192, 212] },
    peek_from_edge: { left: "M64,172 Q36,188 26,184", leftHand: [26, 184], right: "M156,166 Q188,136 196,102", hand: [196, 102] },
    shocked: { left: "M64,168 Q34,142 60,110", leftHand: [60, 110], right: "M156,168 Q186,142 160,110", hand: [160, 110] },
  };
  const arm = arms[spec.action] ?? arms.standing!;
  const actionTilt =
    spec.action === "running" || spec.action === "run_panic"
      ? 10 + Math.sin(frame / 4) * 4
      : spec.action === "pulling" || spec.action === "collapse"
        ? -14 + Math.sin(frame / 5) * 3
        : spec.action === "falling"
          ? -22 + Math.sin(frame / 3) * 6
          : spec.action === "lean" || spec.action === "sneak" || spec.action === "peek_from_edge"
            ? 10
            : spec.action === "shocked" || spec.action === "gasp"
              ? Math.sin(frame / 2.5) * 3
              : 0;
  const costume = spec.costume;
  const headOffsetX = spec.headAngle === "head_34L" ? -6 : spec.headAngle === "head_34R" ? 6 : 0;
  const flipScaleX = spec.flipX ? -1 : 1;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        opacity: enter,
        transform: `translate(${alive.holdDriftX}px, ${(1 - enter) * 60 + alive.holdDriftY - headAccentBob * 6}px) rotate(${actionTilt.toFixed(2)}deg) scaleX(${(flipScaleX * alive.breathScaleX * (0.86 + 0.14 * enter)).toFixed(4)}) scaleY(${(alive.breathScaleY * (0.86 + 0.14 * enter)).toFixed(4)})`,
      }}
    >
      <svg width={size} height={size * 1.28} viewBox="0 0 220 282" style={{ overflow: "visible" }}>
        <ellipse cx={110} cy={272} rx={68} ry={10} fill="rgba(0,0,0,0.22)" />

        {/* Secondary chain (scarf tail / cape accent with 2-3 frame follow-through lag) */}
        <g id="secondary_chain" style={{ transformBox: "view-box", transform: `rotate(${alive.secondaryLagDeg.toFixed(2)}deg)`, transformOrigin: "110px 146px" }}>
          <path d="M126,144 Q158,162 174,202 Q152,208 134,186 Z" fill={accent} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        </g>

        {/* Left arm + hand */}
        <path d={arm.left} stroke={INK} strokeWidth={28} strokeLinecap="round" fill="none" />
        <path d={arm.left} stroke={outfit} strokeWidth={18} strokeLinecap="round" fill="none" />
        <circle cx={arm.leftHand[0]} cy={arm.leftHand[1]} r={11} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Torso / Outfit */}
        <path
          d="M54,170 C54,148 74,142 90,142 L130,142 C146,142 166,148 166,170 L172,266 L48,266 Z"
          fill={outfit} stroke={INK} strokeWidth={6} strokeLinejoin="round"
        />
        <path d="M134,144 C150,146 164,154 166,172 L170,262 L134,262 Z" fill="rgba(0,0,0,0.16)" />
        <path d="M58,172 C60,156 72,148 84,146 L76,262 L52,262 Z" fill="rgba(255,255,255,0.08)" />

        {(spec.role === "executive" || spec.role === "leader" || costume === "suit") && (
          <>
            <path d="M94,142 L110,188 L126,142 Z" fill={OFF_WHITE} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
            <path d="M107,156 L113,156 L116,208 L110,218 L104,208 Z" fill={accent} stroke={INK} strokeWidth={3} />
          </>
        )}
        {costume === "toga" && (
          <path d="M74,144 L154,258 L134,264 L58,154 Z" fill="#F5C542" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        )}
        {(costume === "armor" || costume === "helmet") && (
          <path d="M68,152 L152,152 L146,232 L110,248 L74,232 Z" fill="#94A3B8" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        )}
        {(costume === "labcoat" || spec.role === "scientist") && (
          <>
            <path d="M95,142 L110,192 L125,142 Z" fill={accent} stroke={INK} strokeWidth={4} />
            <rect x={126} y={196} width={22} height={24} rx={4} fill="#E5E7EB" stroke={INK} strokeWidth={3} />
          </>
        )}

        {/* Neck */}
        <rect x={97} y={128} width={26} height={22} rx={8} fill={skin} stroke={INK} strokeWidth={5} />

        {/* Head group with micro tilt + emphasis accent bob + angle offset */}
        <g
          id="head"
          style={{
            transformBox: "view-box",
            transform: `translate(${headOffsetX}px, ${(-Math.min(2, headAccentBob * 2)).toFixed(2)}px) rotate(${(alive.microHeadTiltDeg + headAccentBob * 4).toFixed(2)}deg)`,
            transformOrigin: "110px 128px",
          }}
        >
          <circle cx={66} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />
          <circle cx={154} cy={96} r={10} fill={skin} stroke={INK} strokeWidth={5} />
          <rect x={68} y={46} width={84} height={92} rx={38} fill={skin} stroke={INK} strokeWidth={6} />
          <path d="M132,52 Q150,62 150,96 Q150,126 130,134 Q142,114 140,86 Q138,64 132,52 Z" fill="rgba(0,0,0,0.09)" />
          {renderHair(spec.role, hair, accent, costume)}
          {(spec.role === "scientist" || costume === "labcoat") && (
            <g fill="rgba(255,255,255,0.45)" stroke={INK} strokeWidth={4}>
              <circle cx={95} cy={92} r={13} />
              <circle cx={125} cy={92} r={13} />
              <line x1={108} y1={92} x2={112} y2={92} />
            </g>
          )}
          {renderFace(spec.expression, alive.blinkAmount, alive.eyeDartX, alive.eyeDartY, mouthShape, spec.facialHair, hair, skin)}
          {renderFxOverlay(spec.fx)}
        </g>

        {/* Right arm + held prop */}
        <g style={{ transformBox: "view-box", transform: `rotate(${gesture.toFixed(2)}deg)`, transformOrigin: "156px 172px" }}>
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
            backgroundColor: INK,
            color: OFF_WHITE,
            fontFamily: FONT,
            fontWeight: 900,
            fontSize: 30,
            letterSpacing: 0.5,
            border: `4px solid ${OFF_WHITE}`,
            boxShadow: "0 6px 0 rgba(0,0,0,0.28)",
          }}
        >
          {spec.label}
        </div>
      )}
    </div>
  );
};
