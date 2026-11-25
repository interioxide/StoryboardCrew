import type { RenderPlan } from "../src/render/types.js";

/** Default props so Studio opens without a plan (no audio). */
export const SAMPLE_PLAN: RenderPlan = {
  width: 1080, height: 1920, fps: 30, durationFrames: 180, tightenedPercent: 0,
  sfx: [], music: null, sfxVolume: 0, thumbnailText: "$15M vs $5 Trillion",
  style: { palette: ["#FFD84D", "#7FD1FF"], mascotColor: "#FF6B4A", textColor: "#FFFFFF", textOutline: "#1D1D1F", musicVolume: 0, sfxVolume: 0 },
  scenes: [
    {
      id: "s1", role: "hook", template: "did-you-know", pose: "surprised", templateProps: { text: "Why did Sega save its own reject?" },
      bgColor: "#FFD84D", startFrame: 0, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [], characters: [],
      words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Why", startMs: 0, endMs: 400 }, { text: "did", startMs: 400, endMs: 700 }, { text: "Sega", startMs: 700, endMs: 1200 }] }],
    },
    {
      id: "s2", role: "body", template: "stat-pop", pose: "pointing", templateProps: { value: "$5T", label: "NVIDIA, 2025" },
      bgColor: "#7FD1FF", startFrame: 90, durationFrames: 90, audioSrc: "", audioFrames: 80, revealFrames: [3], mouth: [], characters: [],
      words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }],
      pages: [{ startMs: 0, endMs: 3000, words: [{ text: "Five", startMs: 0, endMs: 500 }, { text: "trillion!", startMs: 500, endMs: 1200 }] }],
    },
  ],
};
