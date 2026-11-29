import type { RenderPlan } from "../src/render/types.js";

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200">
  <g id="s2-layer-bg">
    <circle cx="540" cy="480" r="320" fill="rgba(255,255,255,0.28)" stroke="#1D1D1F" stroke-width="6" stroke-dasharray="20 14"/>
  </g>
  <g id="s2-layer-main">
    <rect x="340" y="280" width="400" height="400" rx="44" fill="#2B313E" stroke="#1D1D1F" stroke-width="8"/>
    <rect x="410" y="350" width="260" height="260" rx="20" fill="#76B900" stroke="#1D1D1F" stroke-width="6"/>
  </g>
  <g id="s2-layer-accent-1">
    <polygon points="220,380 280,260 340,380" fill="#FFD84D" stroke="#1D1D1F" stroke-width="7"/>
  </g>
  <g id="s2-layer-arrows">
    <path d="M220,580 Q540,760 860,540" fill="none" stroke="#1D1D1F" stroke-width="8" stroke-dasharray="16 12" stroke-linecap="round"/>
  </g>
</svg>`;

/** Default props so Studio opens without a plan (no audio). */
export const SAMPLE_PLAN: RenderPlan = {
  format: "short-9x16",
  // Must mirror LAYOUT_9x16 in src/render/layout.ts (remotion cannot import it at runtime).
  layout: {
    orientation: "portrait",
    headline: { top: 220, left: 60, width: 960, height: 220 },
    stage: { top: 280, left: 0, width: 1080, height: 1060 },
    content: { top: 260, left: 80, width: 920, height: 660 },
    mascot: { left: 690, top: 840, size: 330 },
    captions: { top: 1330, left: 60, right: 140, height: 260 },
    scrim: false,
  },
  width: 1080, height: 1920, fps: 30, durationFrames: 180, visualMode: "2d", tightenedPercent: 0,
  sfx: [], music: null, sfxVolume: 0, thumbnailText: "$15M vs $5 Trillion",
  heroIllustration: { svg: SAMPLE_SVG, bgColor: "#7FD1FF" },
  style: { palette: ["#FFD84D", "#7FD1FF"], mascotColor: "#FF6B4A", textColor: "#FFFFFF", textOutline: "#1D1D1F", musicVolume: 0, sfxVolume: 0 },
  scenes: [
    {
      id: "s1", role: "hook", template: "did-you-know", pose: "surprised", templateProps: { text: "Why did Sega save its own reject?" },
      bgColor: "#FFD84D", startFrame: 0, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [],
      characters: [{ role: "executive", label: "Sega Exec", expression: "surprised", action: "holding", prop: "money", position: "center" }],
      words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }] }],
    },
    {
      id: "s2", role: "body", template: "stat-pop", pose: "pointing", templateProps: { value: "$5T", label: "NVIDIA, 2025" },
      bgColor: "#7FD1FF", startFrame: 90, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [],
      illustration: { svg: SAMPLE_SVG, motion: "zoom-in" },
      characters: [{ role: "founder", label: "Founder", expression: "determined", action: "pointing", prop: "chip", position: "left" }],
      words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }] }],
    },
  ],
};
