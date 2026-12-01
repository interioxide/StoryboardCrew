import type { RenderPlan } from "../src/render/types.js";

/** Default props so Studio opens without a plan (no audio). */
export const SAMPLE_PLAN: RenderPlan = {
  format: "short-9x16",
  layout: {
    orientation: "portrait",
    headline: { top: 220, left: 60, width: 960, height: 220 },
    stage: { top: 280, left: 0, width: 1080, height: 1060 },
    content: { top: 260, left: 80, width: 920, height: 660 },
    mascot: { left: 690, top: 840, size: 330 },
    captions: { top: 1330, left: 60, right: 140, height: 260 },
    scrim: false,
  },
  width: 1080, height: 1920, fps: 30, durationFrames: 180, tightenedPercent: 0,
  sfx: [], music: null, sfxVolume: 0, thumbnailText: "$15M vs $5 Trillion",
  heroScene3d: {
    bgColor: "#7FD1FF",
    scene3d: {
      ground: { kind: "asphalt", color: "#64748B" },
      backdrop: "skyline",
      lighting: "golden",
      camera: "dolly-in",
      props: [{ type: "tower", x: -3.2, z: -4, scale: 1.2, color: "#76B900" }],
      setPieces: [],
    },
    characters: [{ id: "hero", role: "founder", label: "Founder", expression: "determined", action: "pointing", prop: "chip", position: "center" }],
  },
  style: { palette: ["#FFD84D", "#7FD1FF"], mascotColor: "#FF6B4A", textColor: "#FFFFFF", textOutline: "#1D1D1F", musicVolume: 0, sfxVolume: 0 },
  scenes: [
    {
      id: "s1", role: "hook", template: "did-you-know", pose: "surprised", templateProps: { text: "Why did Sega save its own reject?" },
      bgColor: "#FFD84D", startFrame: 0, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [],
      scene3d: { ground: { kind: "tile", color: "#CBD5E1" }, enclosure: { type: "room", wallColor: "#E2E8F0", windows: "tall", archStyle: "none", ceiling: "none" }, lighting: "day", camera: "dolly-in", props: [{ type: "desk", x: 0, z: -2, scale: 1 }], setPieces: [] },
      characters: [{ id: "exec", role: "executive", label: "Sega Exec", expression: "surprised", action: "holding", prop: "money", position: "center" }],
      words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }] }],
    },
    {
      id: "s2", role: "body", template: "stat-pop", pose: "pointing", templateProps: { value: "$5T", label: "NVIDIA, 2025" },
      bgColor: "#7FD1FF", startFrame: 90, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [],
      scene3d: { ground: { kind: "asphalt", color: "#64748B" }, backdrop: "skyline", lighting: "golden", camera: "follow-actor", followTarget: "hero", props: [{ type: "tower", x: -3.2, z: -4, scale: 1.2, color: "#76B900" }], setPieces: [] },
      characters: [{ id: "hero", role: "founder", label: "Founder", expression: "determined", action: "pointing", prop: "chip", position: "left", choreography: [{ atPct: 0, x: -2.2, z: 2.2, mode: "stand" }, { atPct: 1, x: 1.8, z: 1.2, mode: "walk" }] }],
      words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }] }],
    },
  ],
};
