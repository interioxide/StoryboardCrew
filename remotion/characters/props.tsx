import React from "react";
import type { CharacterSpec } from "../../src/script/scriptJson.js";

const INK = "#1D1D1F";

/** Bold-outlined 2D hand prop anchored around (0, 0) for the character's right hand. */
export const CharacterProp: React.FC<{ prop: CharacterSpec["prop"] }> = ({ prop }) => {
  switch (prop) {
    case "briefcase":
      return (
        <g transform="translate(-32, -8)">
          <path d="M18,0 L18,-10 Q18,-16 24,-16 L40,-16 Q46,-16 46,-10 L46,0" fill="none" stroke={INK} strokeWidth={5} />
          <rect x={0} y={0} width={64} height={44} rx={8} fill="#7B4B2A" stroke={INK} strokeWidth={5} />
          <path d="M0,16 L64,16" stroke={INK} strokeWidth={4} />
          <rect x={26} y={12} width={12} height={10} rx={2} fill="#FFD84D" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "money":
      return (
        <g transform="translate(-30, -24) rotate(-10)">
          <rect x={0} y={8} width={62} height={34} rx={6} fill="#52C46B" stroke={INK} strokeWidth={5} />
          <rect x={6} y={0} width={62} height={34} rx={6} fill="#7CE089" stroke={INK} strokeWidth={5} />
          <circle cx={37} cy={17} r={10} fill="#369E4E" stroke={INK} strokeWidth={3} />
          <text x={37} y={23} textAnchor="middle" fontSize={18} fontWeight={900} fill="#FFF" fontFamily="sans-serif">$</text>
        </g>
      );
    case "chip":
      return (
        <g transform="translate(-26, -26)">
          {[10, 22, 34, 46].map(p => (
            <g key={p} stroke="#FFD84D" strokeWidth={4} strokeLinecap="round">
              <line x1={p} y1={-6} x2={p} y2={4} />
              <line x1={p} y1={52} x2={p} y2={62} />
              <line x1={-6} y1={p} x2={4} y2={p} />
              <line x1={52} y1={p} x2={62} y2={p} />
            </g>
          ))}
          <rect x={4} y={4} width={48} height={48} rx={8} fill="#2B313E" stroke={INK} strokeWidth={5} />
          <rect x={14} y={14} width={28} height={28} rx={4} fill="#76B900" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "document":
      return (
        <g transform="translate(-22, -32) rotate(6)">
          <rect x={0} y={0} width={46} height={58} rx={6} fill="#FFFFFF" stroke={INK} strokeWidth={5} />
          <line x1={10} y1={16} x2={36} y2={16} stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <line x1={10} y1={28} x2={36} y2={28} stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <line x1={10} y1={40} x2={26} y2={40} stroke="#FF6B4A" strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case "chart":
      return (
        <g transform="translate(-28, -32)">
          <rect x={0} y={0} width={58} height={46} rx={6} fill="#FFFFFF" stroke={INK} strokeWidth={5} />
          <rect x={10} y={24} width={9} height={14} fill="#7FD1FF" stroke={INK} strokeWidth={3} />
          <rect x={24} y={16} width={9} height={22} fill="#FFD84D" stroke={INK} strokeWidth={3} />
          <rect x={38} y={8} width={9} height={30} fill="#52C46B" stroke={INK} strokeWidth={3} />
        </g>
      );
    case "megaphone":
      return (
        <g transform="translate(-14, -22) rotate(-14)">
          <path d="M0,12 L40,-4 L40,36 L0,22 Z" fill="#FF6B4A" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
          <rect x={-8} y={10} width={14} height={14} rx={4} fill="#FFD84D" stroke={INK} strokeWidth={4} />
          <path d="M6,22 L10,38" stroke={INK} strokeWidth={6} strokeLinecap="round" />
        </g>
      );
    case "magnifying-glass":
      return (
        <g transform="translate(-22, -32)">
          <circle cx={22} cy={22} r={18} fill="#BFE6FF" stroke={INK} strokeWidth={5} />
          <path d="M14,16 Q18,12 24,14" stroke="#FFF" strokeWidth={4} fill="none" strokeLinecap="round" />
          <line x1={35} y1={35} x2={52} y2={52} stroke={INK} strokeWidth={7} strokeLinecap="round" />
        </g>
      );
    case "none":
    default:
      return null;
  }
};
