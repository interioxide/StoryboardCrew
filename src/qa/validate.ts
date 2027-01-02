import { glowFlashes } from "../../remotion/lib/finish.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { StyleBible } from "../config/styleBibleTypes.js";
import { formatStyle, safeZonePixels } from "../config/styleBible.js";
import { soundFiles } from "../../remotion/lib/world/sounds.js";
import { worldSoundPath } from "../render/worldSfx.js";
import { checkAssetsLicensed, loadLicenseLedger, type LicenseEntry } from "../assets/licenses.js";
import { detectFrozenRanges, detectSilenceGaps, frozenPct, measureLoudness, probe, type LoudnessStats, type Probe } from "../render/finish.js";
import type { Run } from "../render/ffmpeg.js";
import type { RenderPlan } from "../render/types.js";
import type { ScriptJson } from "../script/scriptJson.js";
import { parseTaggedNarration } from "../script/tags.js";
import { EN_OPEN, expandNumbersForTts } from "../render/numbers.js";
import { maxFlashesInAnySecond } from "../../remotion/lib/camera.js";

export type QaCheck = {
  category: string;
  name: string;
  status: "PASS" | "WARN" | "FAIL";
  detail: string;
};

export type QaReport = {
  passed: boolean;
  slug: string;
  videoPath: string;
  checks: QaCheck[];
  claims: { sceneId: string; claim: string; sources: string[] }[];
};

function relativeLuminance(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  const chan = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0]! + 0.7152 * chan[1]! + 0.0722 * chan[2]!;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export type QaInputs = {
  slug: string;
  videoPath: string;
  styleBible: StyleBible;
  probe: Probe;
  loudness: LoudnessStats | null;
  silenceGaps: { start: number; end: number; duration: number }[];
  plan: RenderPlan;
  script: ScriptJson;
  ledger: LicenseEntry[];
  uploadTxt?: string;
  /** Frozen-picture ranges from ffmpeg freezedetect (seconds); omitted = not measured. */
  frozenRanges?: { start: number; end: number; duration: number }[];
  /** Whisper's transcript per scene id (render/timings.json `heard`); omitted = not measured. */
  heard?: Record<string, string>;
};

/** Tagalog month names and year words as Whisper spells them when a voice localizes an English date. */
const LOCALIZED_DATE_RE =
  /\b(enn?ero|pebrero|marso|mars|abril|mayo|hunyo|hulyo|agosto|set[iy]embre|o[ck]tubre|n[ou]b[iy]embre|dis[iy]embre|lib[ou][t']?|dalawang\s+libo)\b/i;

/** Scenes whose narration has a month date but whose voice said it in Tagalog ("Marso dalawang libo..."). */
export function localizedDateScenes(script: ScriptJson, heard: Record<string, string>): string[] {
  return script.scenes
    .filter(s => heard[s.id] !== undefined)
    .filter(s => expandNumbersForTts(parseTaggedNarration(s.narration).spokenText, { markEnglishDates: true }).includes(EN_OPEN))
    .filter(s => LOCALIZED_DATE_RE.test(heard[s.id]!))
    .map(s => s.id);
}

/** Pure deterministic QA evaluator (fully unit-testable without spawning FFmpeg). */
export function evaluateQa(inp: QaInputs): QaReport {
  const { styleBible: b, probe: p, loudness, silenceGaps, plan, script, ledger } = inp;
  const checks: QaCheck[] = [];
  // Targets for the plan's format (plans rendered before formats existed are 9:16).
  const format = plan.format ?? "short-9x16";
  const wide = format === "landscape-16x9";
  const fs = formatStyle(b, format);

  // 1. Format
  const resOk = p.width === fs.canvas.width && p.height === fs.canvas.height;
  checks.push({
    category: "Format",
    name: "Resolution",
    status: resOk ? "PASS" : "FAIL",
    detail: `${p.width}×${p.height} (target ${fs.canvas.width}×${fs.canvas.height})`,
  });
  const fpsOk = p.fps === undefined || Math.abs(p.fps - b.canvas.short_fps_export) < 0.5 || Math.abs(p.fps - b.canvas.fps) < 0.5;
  checks.push({
    category: "Format",
    name: "Frame Rate & Codec",
    status: fpsOk && (!p.videoCodec || p.videoCodec === "h264") ? "PASS" : "FAIL",
    detail: `fps=${p.fps ?? plan.fps}, codec=${p.videoCodec ?? "h264"}`,
  });
  if (wide && !script.targetDurationSeconds) {
    // 16:9 has no Shorts 60 s cap; validate requires targetDurationSeconds, so this is an old or hand-made script.
    checks.push({ category: "Format", name: "Duration", status: "WARN", detail: `${p.durationSeconds.toFixed(1)}s (no targetDurationSeconds; 16:9 has no default cap)` });
  } else {
    const hardCap = script.targetDurationSeconds ?? 60;
    // The Shorts length preset applies to 9:16 only; a 16:9 video is judged against its own target.
    const [minS, maxS] = wide || (script.targetDurationSeconds && script.targetDurationSeconds !== 60)
      ? [Math.round(hardCap * 0.65), hardCap]
      : b.pacing.short_target_s;
    const durStatus = p.durationSeconds > hardCap
      ? "FAIL"
      : p.durationSeconds >= minS && p.durationSeconds <= maxS
        ? "PASS"
        : "WARN";
    checks.push({
      category: "Format",
      name: "Duration",
      status: durStatus,
      detail: `${p.durationSeconds.toFixed(1)}s (target ${minS}–${maxS}s, hard cap ${hardCap}s)`,
    });
  }

  // 2. Audio loudness & silence gaps
  if (loudness) {
    const lufsDelta = Math.abs(loudness.integratedLufs - b.audio.integrated_lufs);
    checks.push({
      category: "Audio",
      name: "Integrated LUFS",
      status: lufsDelta <= 1.0 ? "PASS" : "FAIL",
      detail: `${loudness.integratedLufs.toFixed(2)} LUFS (target ${b.audio.integrated_lufs} ±1)`,
    });
    checks.push({
      category: "Audio",
      name: "True Peak",
      status: loudness.truePeakDbtp <= b.audio.true_peak_dbtp + 0.1 ? "PASS" : "FAIL",
      detail: `${loudness.truePeakDbtp.toFixed(2)} dBTP (limit ≤ ${b.audio.true_peak_dbtp} dBTP)`,
    });
  } else {
    checks.push({ category: "Audio", name: "Loudness Analysis", status: "WARN", detail: "Could not parse FFmpeg loudnorm stats" });
  }

  const anyTaggedPause = script.scenes.some(s => parseTaggedNarration(s.narration).hasPause);
  const internalGaps = silenceGaps.filter(g => g.start > 0.2 && g.end < Math.max(0, p.durationSeconds - 0.35) && g.duration > b.audio.max_silence_gap_s + 0.05);
  checks.push({
    category: "Audio",
    name: "Silence Gaps",
    status: internalGaps.length === 0 || anyTaggedPause ? "PASS" : "WARN",
    detail: internalGaps.length === 0
      ? `No internal gaps > ${b.audio.max_silence_gap_s}s`
      : `${internalGaps.length} gap(s) > ${b.audio.max_silence_gap_s}s${anyTaggedPause ? " ([pause] tagged)" : ""}`,
  });

  // 3. Pacing: visual change cadence, frame-1 hook motion, re-hook in 40–55% window
  const maxVisualStretchS = b.pacing.visual_change_every_s[1];
  const visualChangeFrames: number[] = [0];
  for (const sc of plan.scenes) {
    visualChangeFrames.push(sc.startFrame);
    for (const rf of sc.revealFrames) visualChangeFrames.push(sc.startFrame + rf);
    for (const pg of sc.pages) visualChangeFrames.push(sc.startFrame + Math.round((pg.startMs / 1000) * plan.fps));
  }
  visualChangeFrames.push(plan.durationFrames);
  const sortedChanges = [...new Set(visualChangeFrames)].sort((a, b2) => a - b2);
  let longestGapS = 0;
  for (let i = 1; i < sortedChanges.length; i++) {
    longestGapS = Math.max(longestGapS, (sortedChanges[i]! - sortedChanges[i - 1]!) / plan.fps);
  }
  checks.push({
    category: "Pacing",
    name: "Visual Change Cadence",
    status: longestGapS <= maxVisualStretchS + 0.5 ? "PASS" : "FAIL",
    detail: `Longest stretch without visual change: ${longestGapS.toFixed(2)}s (limit ≤ ${maxVisualStretchS}s)`,
  });

  if (inp.frozenRanges) {
    // The outro card is meant to hold still. Engineering scenes move slowly on purpose, to stay on what is being
    // narrated. Neither counts.
    const excluded = plan.scenes
      .filter(sc => sc.role === "outro" || sc.scene3d?.machine || sc.scene3d?.model)
      .map((sc): [number, number] => [sc.startFrame / plan.fps, (sc.startFrame + sc.durationFrames) / plan.fps]);
    const pct = frozenPct(inp.frozenRanges, p.durationSeconds, excluded);
    const limit = b.pacing.max_static_frame_pct ?? 5;
    checks.push({
      category: "Pacing",
      name: "Never-Still Frame",
      status: pct <= limit ? "PASS" : "FAIL",
      detail: `${pct.toFixed(1)}% of story frames frozen (limit ≤ ${limit}%)`,
    });
  }

  if (plan.world?.draft) checks.push({
    category: "Pacing",
    name: "Finished Picture",
    status: "FAIL",
    detail: "This video is a draft: its world is drawn in plain stand-in shapes. It is for checking story and camera, not for publishing. Take `draft` out of `world` to finish it",
  });

  const hookScene = plan.scenes[0];
  const hookHasFrame1Motion = Boolean(
    hookScene && (
      plan.world ||
      (hookScene.camera && hookScene.camera.move !== "static") ||
      (hookScene.scene3d && hookScene.scene3d.camera !== "static") ||
      hookScene.geoMap ||
      // Its camera and water are always moving; Never-Still Frame measures that in the finished picture.
      hookScene.scene3d?.toilet ||
      hookScene.characters.length > 0
    ),
  );
  checks.push({
    category: "Pacing",
    name: "Frame-1 Hook Motion",
    status: hookHasFrame1Motion ? "PASS" : "FAIL",
    detail: hookHasFrame1Motion ? "Motion active from scene 1" : "Scene 1 lacks camera, illustration, or character motion",
  });

  const [reLo, reHi] = b.pacing.rehook_at_pct;
  const rehookStart = (plan.durationFrames * reLo) / 100;
  const rehookEnd = (plan.durationFrames * reHi) / 100;
  const hasRehook = plan.scenes.some(sc => {
    const mid = sc.startFrame + sc.durationFrames * 0.5;
    const inWindow = (sc.startFrame >= rehookStart && sc.startFrame <= rehookEnd) || (mid >= rehookStart && mid <= rehookEnd);
    return inWindow && (sc.rehook || sc.role === "body");
  });
  checks.push({
    category: "Pacing",
    name: "Mid-Video Re-Hook",
    status: hasRehook ? "PASS" : "WARN",
    detail: hasRehook ? `Scene beat/re-hook lands within ${reLo}–${reHi}% window` : `No scene change found in ${reLo}–${reHi}% window`,
  });

  // 4. Static character check
  const staticViolations = plan.scenes.filter(
    sc => sc.characters.length > 0 && sc.frozen && !parseTaggedNarration(script.scenes.find(x => x.id === sc.id)?.narration ?? "").hasFreeze && sc.durationFrames / plan.fps > b.alive_layer.max_static_s,
  );
  checks.push({
    category: "Motion",
    name: "Character Alive / Moving Holds",
    status: staticViolations.length === 0 ? "PASS" : "FAIL",
    detail: staticViolations.length === 0
      ? `Alive layer active (max static ≤ ${b.alive_layer.max_static_s}s unless [freeze])`
      : `Static characters without [freeze] in: ${staticViolations.map(s => s.id).join(", ")}`,
  });

  // 5. Safe zones
  const H = fs.canvas.height;
  const sz = wide
    ? { top: Math.round(H * fs.safe_zones.top), bottom: Math.round(H * (1 - fs.safe_zones.bottom)) }
    : safeZonePixels(b);
  const capTop = Math.round(H * fs.captions.position_y_pct);
  const capSafeOk = capTop >= sz.top && capTop < sz.bottom;
  checks.push({
    category: "Safe Zones",
    name: "Caption & UI Clearance",
    status: capSafeOk ? "PASS" : "FAIL",
    detail: `Captions y=${capTop}px within safe band [${sz.top}..${sz.bottom}]px, right margin ${Math.round(fs.safe_zones.right * 100)}%`,
  });

  // 6. Captions max words + contrast
  const maxWordsObserved = Math.max(0, ...plan.scenes.flatMap(s => s.pages.map(pg => pg.words.length)));
  const cr = contrastRatio(b.captions.text_color, b.captions.stroke_color);
  checks.push({
    category: "Captions",
    name: "Max Words & Contrast",
    status: maxWordsObserved <= b.captions.max_words_on_screen && cr >= b.accessibility.min_caption_contrast_ratio ? "PASS" : "FAIL",
    detail: `Max ${maxWordsObserved} words/screen (limit ≤ ${b.captions.max_words_on_screen}), contrast ${cr}:1 (min ${b.accessibility.min_caption_contrast_ratio}:1)`,
  });

  // 7. Accessibility: flash frequency
  const flashFrames: number[] = [];
  for (const sc of plan.scenes) {
    if (sc.fx?.includes("impact_flash")) flashFrames.push(sc.startFrame + (sc.revealFrames[0] ?? 0));
    if (plan.finish === "cinematic") flashFrames.push(...glowFlashes({ ...sc, vfx: sc.scene3d?.vfx }));
  }
  const peakFlashes = maxFlashesInAnySecond(flashFrames, plan.fps);
  checks.push({
    category: "Accessibility",
    name: "Flash Frequency",
    status: peakFlashes <= b.accessibility.max_flashes_per_second ? "PASS" : "FAIL",
    detail: `${peakFlashes} flash(es)/sec (limit ≤ ${b.accessibility.max_flashes_per_second}/sec)`,
  });

  // 8. Licensing
  const referencedAssets: string[] = ["@fontsource/poppins", ".cache/sfx/pop.wav"];
  referencedAssets.push(...soundFiles([...(plan.sfx ?? []), ...(plan.loops ?? [])]).map(f => worldSoundPath(f)));
  if (plan.music) referencedAssets.push(`assets/${plan.music.src}`);
  if (script.scenes.some(s => (s.characters?.length ?? 0) > 0)) referencedAssets.push("config/rig.json");
  for (const s of script.scenes) {
    if (s.cutout?.src) referencedAssets.push(s.cutout.src);
    if (typeof s.templateProps.src === "string" && s.templateProps.src) referencedAssets.push(s.templateProps.src);
  }
  const licErrs = checkAssetsLicensed(referencedAssets, ledger);
  const hasAttributions = !inp.uploadTxt || inp.uploadTxt.includes("Attributions:") || inp.uploadTxt.includes("Sources:");
  checks.push({
    category: "Licensing",
    name: "Asset Ledger & Attributions",
    status: licErrs.length === 0 && hasAttributions ? "PASS" : "FAIL",
    detail: licErrs.length === 0 ? `${referencedAssets.length} asset(s) verified in assets/LICENSES.csv` : licErrs.join("; "),
  });

  // 8b. Dates the voice localized (a Tagalog voice reading "March 2025" as "Marso dalawang libo...")
  if (inp.heard) {
    const dated = script.scenes.filter(s =>
      inp.heard![s.id] !== undefined &&
      expandNumbersForTts(parseTaggedNarration(s.narration).spokenText, { markEnglishDates: true }).includes(EN_OPEN));
    if (dated.length) {
      const bad = localizedDateScenes(script, inp.heard);
      checks.push({
        category: "Audio",
        name: "Dates Spoken in English",
        status: bad.length ? "WARN" : "PASS",
        detail: bad.length
          ? `${bad.join(", ")}: the voice seems to say the date in Tagalog (heard: "${bad.map(id => inp.heard![id]).join(" / ").slice(0, 200)}"); re-voice these scenes`
          : `${dated.length} scene(s) with dates; months and years heard in English`,
      });
    }
  }

  // 9. Script words/sec + factual claims list
  const totalWords = script.scenes.reduce((n, s) => n + parseTaggedNarration(s.narration).words.length, 0);
  const wps = p.durationSeconds > 0 ? totalWords / p.durationSeconds : 0;
  const [wpsMin, wpsMax] = b.pacing.words_per_second;
  checks.push({
    category: "Script",
    name: "Speaking Rate (WPS)",
    status: wps >= wpsMin - 0.5 && wps <= wpsMax + 0.6 ? "PASS" : "WARN",
    detail: `${wps.toFixed(2)} words/sec (${totalWords} words / ${p.durationSeconds.toFixed(1)}s; target ${wpsMin}–${wpsMax} wps)`,
  });

  const claims = script.scenes
    .filter(s => s.role === "body")
    .map(s => ({
      sceneId: s.id,
      claim: parseTaggedNarration(s.narration).spokenText,
      sources: s.sources ?? [],
    }));

  const passed = checks.every(c => c.status !== "FAIL");
  return { passed, slug: inp.slug, videoPath: inp.videoPath, checks, claims };
}

export function formatQaReportMarkdown(r: QaReport): string {
  const lines: string[] = [
    `# QA Report: ${r.slug}`,
    "",
    `- **Overall Status:** ${r.passed ? "PASS" : "FAIL"}`,
    `- **Video:** \`${r.videoPath}\``,
    "",
    "## Automated Gate Results",
    "",
    "| Category | Check | Status | Details |",
    "|---|---|---|---|",
    ...r.checks.map(c => `| ${c.category} | ${c.name} | **${c.status}** | ${c.detail} |`),
    "",
    "## Factual Claims to Verify",
    "",
    ...r.claims.map(cl => `- **${cl.sceneId}:** ${cl.claim}\n  - Sources: ${cl.sources.length ? cl.sources.join(", ") : "_MISSING SOURCE_"}`),
    "",
  ];
  return lines.join("\n");
}

/** Runs full post-render QA on a video directory or MP4 file and writes qa_report.md. */
export async function runQaGate(
  run: Run,
  targetPath: string,
  styleBible: StyleBible,
  ledgerPath = "assets/LICENSES.csv",
): Promise<{ report: QaReport; reportPaths: string[] }> {
  const isMp4 = targetPath.endsWith(".mp4");
  const videoDir = isMp4 ? dirname(targetPath) : targetPath;
  const scriptPath = join(videoDir, "script.json");
  const planPath = join(videoDir, "render", "plan.json");
  const script = JSON.parse(readFileSync(scriptPath, "utf8")) as ScriptJson;
  const plan = JSON.parse(readFileSync(planPath, "utf8")) as RenderPlan;

  const defaultMp4 = join(videoDir, `${script.slug}.mp4`);
  const videoPath = isMp4 ? targetPath : existsSync(defaultMp4) ? defaultMp4 : join(videoDir, `${script.slug}.mp4`);
  if (!existsSync(videoPath)) throw new Error(`Rendered MP4 not found at ${videoPath}`);

  const [p, loudness, silenceGaps, frozenRanges] = await Promise.all([
    probe(run, videoPath),
    measureLoudness(run, videoPath, styleBible.audio.integrated_lufs, styleBible.audio.true_peak_dbtp),
    detectSilenceGaps(run, videoPath, styleBible.audio.max_silence_gap_s + 0.05),
    detectFrozenRanges(run, videoPath),
  ]);
  const uploadPath = join(videoDir, "upload.txt");
  const uploadTxt = existsSync(uploadPath) ? readFileSync(uploadPath, "utf8") : undefined;
  const ledger = loadLicenseLedger(ledgerPath);
  const timingsPath = join(videoDir, "render", "timings.json");
  const heard = existsSync(timingsPath)
    ? Object.fromEntries(Object.entries(JSON.parse(readFileSync(timingsPath, "utf8")) as Record<string, { heard?: string }>)
        .filter(([, t]) => typeof t.heard === "string").map(([id, t]) => [id, t.heard!]))
    : undefined;

  const report = evaluateQa({
    slug: script.slug || basename(videoDir),
    videoPath,
    styleBible,
    probe: p,
    loudness,
    silenceGaps,
    plan,
    script,
    ledger,
    uploadTxt,
    frozenRanges,
    ...(heard ? { heard } : {}),
  });

  const md = formatQaReportMarkdown(report);
  const inVideoDir = join(videoDir, "qa_report.md");
  const inOutDir = join("out", report.slug, "qa_report.md");
  writeFileSync(inVideoDir, md);
  mkdirSync(dirname(inOutDir), { recursive: true });
  writeFileSync(inOutDir, md);
  return { report, reportPaths: [inVideoDir, inOutDir] };
}
