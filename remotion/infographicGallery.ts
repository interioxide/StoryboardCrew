/**
 * InfographicGallery: every infographic template (with sample props) as a scene in a captions-only
 * plan, for visual review in Studio and still renders (`npx remotion still InfographicGallery --frame=N`).
 * No audio, no network: words are synthetic so word-synced reveals still land.
 */
import type { CaptionPage, RenderPlan, ScenePlan, WordTiming } from "../src/render/types.js";
import { DEFAULT_STYLE_BIBLE } from "./lib/styleBible.ts";

export const GALLERY_SCENE_FRAMES = 150;

/** Sample props for each infographic template (also used by `npm run bench:infographics`). */
export const GALLERY_SCENES: { template: string; props: Record<string, unknown>; text: string; credit?: string }[] = [
  { template: "data-chart", text: "Rice prices climbed for four straight years before falling back", credit: "Source: FAO, 2024",
    props: { title: "Rice price per kilo", chartType: "bar", unit: "$", labels: ["2020", "2021", "2022", "2023", "2024"], series: [{ name: "Price", values: [0.9, 1.1, 1.4, 1.9, 1.6] }], highlight: { index: 3, note: "Peak", atWord: 9 } } },
  { template: "data-chart", text: "Two cities grew at very different speeds", credit: "Source: UN, 2024",
    props: { title: "City population (millions)", chartType: "area", labels: ["1980", "1990", "2000", "2010", "2020"], series: [{ name: "Manila", values: [6, 8, 10, 12, 14] }, { name: "Cebu", values: [1.2, 1.6, 2.1, 2.6, 3] }] } },
  { template: "data-chart", text: "Most of the budget goes to just three things", credit: "Source: DBM, 2024",
    props: { title: "Where the money goes", chartType: "donut", unit: "B", labels: ["Schools", "Roads", "Health", "Other"], series: [{ name: "Budget", values: [40, 25, 20, 15] }], highlight: { index: 0, note: "Biggest" } } },
  { template: "data-chart", text: "Each year more of it came from abroad", credit: "Source: PSA, 2024",
    props: { title: "Rice supply (M tons)", chartType: "stacked-bar", labels: ["2021", "2022", "2023"], series: [{ name: "Local", values: [12, 12.5, 12] }, { name: "Imported", values: [2.5, 3.5, 4.5] }] } },
  { template: "pictogram", text: "Only one in every hundred people made it", credit: "Source: WHO, 2023",
    props: { label: "Out of 100 people", total: 100, count: 1, icon: "person", valueText: "1 in 100", countLabel: "Survived", highlightCount: 9, highlightLabel: "Injured", highlightAtWord: 6 } },
  { template: "size_comparison", text: "Seven out of ten homes have no clean water", credit: "Source: UNICEF, 2023",
    props: { label: "Homes without clean water", value: 70, suffix: "%", count: 7, total: 10, icon: "house" } },
  { template: "gauge", text: "The dam is already seventy two percent full", credit: "Source: PAGASA, 2024",
    props: { label: "Dam water level", value: 72, max: 100, unit: "%", style: "ring", bands: [{ to: 60 }, { to: 85 }, { to: 100 }] } },
  { template: "ranking-race", text: "In thirty years the order flipped completely", credit: "Source: World Bank, 2024",
    props: { title: "Rice exports (M tons)", steps: ["1990", "2005", "2020"], unit: "M", items: [{ name: "Thailand", values: [4, 7.5, 5.7] }, { name: "Vietnam", values: [1.6, 5.2, 6.2] }, { name: "India", values: [0.5, 4.5, 14.6] }, { name: "USA", values: [2.4, 3.3, 2.8] }] } },
  { template: "process-flow", text: "Seed goes in, the field floods, and months later it's harvested",
    props: { title: "How rice is grown", steps: [{ label: "Plant seeds", icon: "plant" }, { label: "Flood the field", icon: "drop" }, { label: "Wait 4 months", icon: "calendar" }, { label: "Harvest", icon: "grain" }] } },
  { template: "stat-pop", text: "The deal was worth five point two trillion dollars", credit: "Source: Reuters, 2025",
    props: { value: "$5.2T", label: "Market value, 2025" } },
  { template: "timeline", text: "It started in nineteen sixty five and ended in two thousand",
    props: { events: [{ date: "1965", label: "First test" }, { date: "1972", label: "Shut down" }, { date: "1986", label: "Reopened" }, { date: "2000", label: "Closed for good" }] } },
  { template: "comparison-split", text: "One costs fifteen million, the other five trillion",
    props: { left: "$15M startup", right: "$5T company" } },
  { template: "then-vs-now", text: "Back then it took a week, now it takes a second",
    props: { left: "A week by ship", right: "One second online" } },
  { template: "myth_vs_fact", text: "People think it's a desert, but it is mostly ice",
    props: { myth: "Antarctica is a desert of sand", fact: "It's a desert of ice" } },
  { template: "did-you-know", text: "Did you know octopuses have three hearts",
    props: { text: "Octopuses have three hearts" } },
  { template: "map-pin", text: "It all began in a small town called Vigan",
    props: { place: "Vigan, Philippines" } },
];

function wordsOf(text: string, frames: number): WordTiming[] {
  const parts = text.split(/\s+/).filter(Boolean);
  const span = (frames / 30) * 1000 * 0.8;
  return parts.map((t, i) => ({ text: t, startMs: Math.round((i * span) / parts.length), endMs: Math.round(((i + 1) * span) / parts.length) }));
}

function pagesOf(words: WordTiming[]): CaptionPage[] {
  const pages: CaptionPage[] = [];
  for (let i = 0; i < words.length; i += 3) {
    const w = words.slice(i, i + 3);
    pages.push({ startMs: w[0]!.startMs, endMs: w.at(-1)!.endMs, words: w });
  }
  return pages;
}

export function galleryPlan(format: "short-9x16" | "landscape-16x9"): RenderPlan {
  const wide = format === "landscape-16x9";
  const scenes: ScenePlan[] = GALLERY_SCENES.map((g, i) => {
    const words = wordsOf(g.text, GALLERY_SCENE_FRAMES);
    return {
      id: `g${i + 1}`, role: "body", template: g.template, pose: "neutral", templateProps: g.props, bgColor: "#1E2A33",
      startFrame: i * GALLERY_SCENE_FRAMES, durationFrames: GALLERY_SCENE_FRAMES, audioSrc: "", audioFrames: Math.round(GALLERY_SCENE_FRAMES * 0.8),
      words, pages: pagesOf(words), revealFrames: [3], mouth: [], characters: [],
      ...(g.credit ? { sourceCredit: g.credit } : {}),
    };
  });
  return {
    format,
    layout: wide
      ? { orientation: "landscape", headline: { top: 60, left: 77, width: 1766, height: 160 }, stage: { top: 0, left: 0, width: 1920, height: 1080 }, content: { top: 54, left: 77, width: 1766, height: 745 }, captions: { top: 864, left: 77, right: 77, height: 130 }, scrim: true }
      : { orientation: "portrait", headline: { top: 220, left: 60, width: 960, height: 220 }, stage: { top: 280, left: 0, width: 1080, height: 1060 }, content: { top: 260, left: 80, width: 920, height: 660 }, captions: { top: 1330, left: 60, right: 140, height: 260 }, scrim: false },
    width: wide ? 1920 : 1080, height: wide ? 1080 : 1920, fps: 30,
    durationFrames: scenes.length * GALLERY_SCENE_FRAMES, tightenedPercent: 0,
    presentation: "cinematic", captionsOnly: true, styleBible: DEFAULT_STYLE_BIBLE,
    sfx: [], music: null, sfxVolume: 0, thumbnailText: "Infographics", hideWatermark: true,
    style: { palette: ["#1E2A33"], textColor: "#FFFFFF", textOutline: "#1D1D1F", musicVolume: 0, sfxVolume: 0 },
    scenes,
  };
}
