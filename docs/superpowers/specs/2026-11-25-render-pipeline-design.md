# Render Pipeline Design: `npm run video`

Date: 2026-11-25
Builds on: `docs/superpowers/specs/2026-11-25-agent-team-design.md` (the agent team, done)
Scope: the deterministic pipeline that turns a validated `videos/<slug>/script.json` into an upload-ready Short, a thumbnail and the upload text.

## Intent

The agent team ends with `videos/<slug>/script.json` and the line `Run: npm run video videos/<slug>/script.json`. That command doesn't exist yet. This design builds it: **a script file goes in and a finished MP4 comes out** (the brief's goal), with no AI at render time, using only free local tools on the owner's Mac (Apple M1, CPU only).

The channel is aiming for monetization, and the brief warns that templated, mass-produced uploads risk rejection. The render can't fix a weak script, but it must not *look* cheap: the owner picked a bright, bouncy style with word-by-word captions, a mascot that moves, and sound design. The captions have to land on the spoken words, which is why approach 1 below was chosen.

## Goals

1. `npm run video videos/<slug>/script.json` writes, into `videos/<slug>/`:
   - `<slug>.mp4`: 1080×1920, 30 fps, H.264 + AAC, voice + captions + animated mascot + SFX + music.
   - `thumbnail.png`: 1080×1920, mascot (surprised pose) + `metadata.thumbnailText`, same style.
   - `upload.txt`: title, description (with its Sources list) and hashtags, ready to paste.
2. Captions are the script's own words (not a transcription), shown a few words at a time, with **each word highlighted while it is spoken**, timed from the real audio.
3. The mascot blinks, moves its mouth while words are being spoken, and springs into each scene's pose.
4. `npm run video -- --preview videos/<slug>/script.json` opens Remotion Studio on that video so the owner can scrub it before rendering.
5. Re-running after changing only style, music or templates skips the voice and timing steps (they're cached).
6. Each stage prints what it's doing, and every failure ends with a one-line, actionable message and a non-zero exit code.
7. Rebranding stays a one-file job: colors and volumes live in `config/channel.json` next to the voice and mascot.

## Non-goals

- Uploading. `upload.txt` is for pasting; posting stays manual (same as the agent team design).
- Long-form 16:9. Only `format: "short-9x16"`. The code shouldn't hard-code 1080×1920 in more than one place, so 16:9 can come later.
- Owner-drawn mascot art. The mascot is drawn in code now; swapping in art later must only replace the mascot component (see "Mascot").
- Real maps. `map-pin` draws a stylized pin card, not geography (see Templates).
- Editing narration. The render never changes `script.json`'s text; narration was frozen at approval.
- GPU, cloud rendering, Remotion Lambda.

## Anti-goals

- Captions that drift off the words, or that show whisper's misspellings ("Nvidia" → "in video").
- Any recurring cost, account or API key. Everything runs offline after one-time setup.
- Music that isn't safe to monetize being bundled with the repo. The repo ships no music.
- A render that silently produces a broken file (missing audio, a 0-second scene, a video over 60 s).
- Rendering a `script.json` that didn't pass `npm run validate`.

## Constraints

- macOS, Apple M1, CPU only. Node v24 (current), FFmpeg at `/opt/homebrew/bin/ffmpeg`, Python 3.14.
- Free tools only. Remotion 4.x (license: free for individuals and companies of up to 3 people, which covers a solo channel; noted in the README).
- Kokoro voice and settings come from `config/channel.json` and must match the `measure-hook` setup exactly (`kokoro-js`, model `onnx-community/Kokoro-82M-v1.0-ONNX`, dtype q8, cpu), so the measured hook length matches the video. Reuse `src/tts/synthesize.ts`.
- YouTube Shorts: ≤ 60 s total; YouTube's own buttons cover the bottom ~20% and the right edge, so captions and key text stay out of that area.
- The existing CLI conventions hold: `tsx` entry points in `src/cli/`, `main(argv, deps)` with injectable deps, `process.exitCode` (never `process.exit()`, because of the onnxruntime crash fixed earlier), zod for every file read.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **1. Remotion + whisper.cpp word timings** | Exact word highlighting; Remotion Studio preview for free; each template is one React component. Costs a one-time ~150 MB setup (whisper.cpp + model) and Remotion's license terms. | **Chosen by the owner** |
| 2. Remotion + estimated word timings (spread each scene's audio length across its words by length) | Less to install, faster; but highlights drift by a few tenths of a second inside a scene, worst around numbers ("twenty twenty-five"). Visible on word-by-word captions. | Rejected |
| 3. No Remotion: draw frames in code, stitch with FFmpeg | No license question; but every animation by hand, no preview, much more work for a worse result. | Rejected |

## What the owner decided

- Build `npm run video` now (the agent team is done).
- Mascot: drawn in code for now, replaceable later.
- Look: **A, "bright and bouncy"**: flat colorful blob mascot, a bright flat background per scene with soft shapes, bold white captions with a dark outline, the spoken word highlighted, template content popping in with a bounce. (Mockup: `.superpowers/brainstorm/*/content/look.html`.)
- Background music and sound effects: yes.
- The render also makes the thumbnail image.
- Outputs, preview and caching as played back (Goals 1, 4, 5): "good".
- Approach 1.
- 60 s stays a hard limit; the render trims Kokoro's clip silence and tightens the pauses between scenes to fit, and the agent team's 58 s budget is unchanged (chosen after the builder check showed full pauses push NVIDIA to ~59.7 s).

My calls (proposed during the conversation, not objected to; the owner can still change them):
- Colors and volumes go in a new `style` section of `config/channel.json`.
- SFX are generated with FFmpeg (no files to license); music comes from a folder the owner fills (`assets/music/`), with silence-plus-SFX if it's empty.
- Voice and timings are cached per video.
- Every template draws the mascot in the scene's own `pose`; no template overrides it (the scene-director chose it).
- Whisper's digits are expanded to words before alignment.

## The design

### Flow

```
npm run video videos/<slug>/script.json [--preview] [--force]
  1. check       load channel.json + templates.json; run the same checks as `npm run validate` on script.json
                 (needs videos/<slug>/script.md and research.md); stop on any error
  2. voice       Kokoro: one WAV per scene            → videos/<slug>/render/voice/<sceneId>.wav   (cached)
  3. timings     whisper.cpp on each scene WAV; align its words to the scene's narration words
                                                      → videos/<slug>/render/timings.json          (cached)
  4. plan        build the render plan: scene start/end frames, word timings, SFX cues, music pick
                                                      → videos/<slug>/render/plan.json
  5. render      Remotion renders composition "Short" from plan.json → render/video.mp4
                 Remotion renders still "Thumbnail"                  → thumbnail.png
  6. finish      FFmpeg: loudness-normalize the audio to −14 LUFS, copy video stream → <slug>.mp4
                 write upload.txt; check final duration ≤ 60 s; print the summary
```

`--preview` runs steps 1–4, then starts Remotion Studio with `plan.json` as the input props instead of rendering. `--force` ignores the caches.

### `script.json` input

Unchanged schema (`src/script/scriptJson.ts`). The render reads `scenes[]` in order: `id`, `role`, `narration`, `template`, `pose`, `onScreenText`, `templateProps`, plus `metadata`. It does **not** trust `hook.measuredSeconds` or `narrationSeconds` for timing; scene lengths come from the newly synthesized audio.

### Step 2: voice

- One WAV per scene via `createKokoroSynthesizer(channel.voice).toWav(scene.narration, path)`. One model load for all scenes.
- Cache key per scene: sha1 of `voice.id + voice.speed + MODEL_ID + narration`. Stored in `render/voice/index.json`; a scene is re-synthesized only if its key changed or the WAV is missing.
- **Trim silence:** after synthesis, FFmpeg trims leading and trailing silence from each scene WAV (`silenceremove`, threshold about −45 dB, keep ~40 ms at each end so words aren't clipped). The trimmed WAV is what the plan, whisper and Remotion use. This removes the per-clip padding that would otherwise repeat once per scene (11 times for NVIDIA vs 8 when the scriptwriter measured).
- Errors: `TtsUnavailableError` → exit 2 with "Kokoro unavailable: …" (same meaning as `measure-hook` exit 2).

### Step 3: timings (whisper.cpp)

- Tooling: `@remotion/install-whisper-cpp` (`installWhisperCpp`, `downloadWhisperModel`, `transcribe`). Installed to `.cache/whisper/` (gitignored already via `.cache/`). Model: `base.en` (English-only, ~150 MB, accurate enough for clean TTS audio on CPU).
- One-time setup command: `npm run setup-render` installs whisper.cpp + the model and Remotion's headless browser. `npm run video` runs the same setup lazily on first use, printing what it downloads.
- whisper.cpp needs 16 kHz mono WAV: convert each scene WAV with FFmpeg into `render/voice/<sceneId>.16k.wav` first.
- Transcribe with token-level timestamps; get whisper words with `[startMs, endMs]`.
- **Alignment (the important bit):** captions must show the script's words, not whisper's. Split `scene.narration` into display words (keep punctuation attached, e.g. `NVIDIA!`). Normalize both sides (lowercase, strip punctuation, and expand digits in whisper's output to words, so whisper's "2025" or "$5" can match the script's "twenty twenty-five" / "five dollars"; a whisper token that expands to several words matches a span of script words). Align the two word lists with a standard edit-distance alignment (Needleman–Wunsch or Levenshtein backtrace). Each script word takes the timing of its matched whisper word(s); where whisper merged or split words, distribute the matched span evenly; script words with no match get times interpolated between their neighbors. Result per word: `{ text, startMs, endMs }`, monotonic and inside the scene audio.
- Sanity check: if fewer than 60% of a scene's script words matched a whisper word, warn ("timings for s4 are approximate") but continue; don't fail the render over captions.
- Cache key per scene: the voice key + whisper model name. Stored in `timings.json` alongside the words.

### Step 4: plan

`plan.json` is the single input to Remotion (its props), and a pure function of `script.json + channel.json + templates.json + voice durations + timings + music folder listing`. That makes it unit-testable without rendering.

- **Scene timing:** scene audio starts at the scene start; each scene lasts its trimmed `audioSeconds` plus a tail: body scenes `0.25 s`, hook `0.15 s` (so it lands fast), outro `0.8 s`. Frames are rounded up at 30 fps.
- **60 s is a hard limit (owner's decision), and the render makes the video fit rather than asking for a shorter script:**
  1. Compute the total with the full tails. If it's ≤ 60.0 s (as frames: ≤ 1800), done.
  2. Otherwise scale every tail down by the same factor until the total fits, but never below a floor: body/hook `0.08 s`, outro `0.3 s`. Print "tightened pauses by N% to fit 60 s".
  3. If it still doesn't fit with all tails at the floor, set the tails to 0 and try once more.
  4. Only if the trimmed audio alone is over 60 s, stop with exit 1: "narration is X s after trimming; over the 60 s Shorts limit. Shorten the script (re-approve)". The scriptwriter's ≤ 58 s check makes this a should-never-happen guard.
  The agent team (limits, `measure-hook`, prompts) is unchanged.
- **Caption pages:** group each scene's words into pages of up to 3 words, breaking early at sentence punctuation; a page shows from its first word's start to its last word's end (or the next page's start).
- **Background color:** scene *i* uses `style.palette[i % palette.length]`.
- **SFX cues:** `whoosh` at every scene start except the first; `pop` when a template's main element appears (stat-pop value, comparison halves, title, did-you-know card); `blip` for each bullet in character-bullets and each timeline event.
- **Music pick:** list `assets/music/*.{mp3,wav,m4a}` sorted by name; pick index `sha1(slug) mod n`. The pick is written to `render/music.txt` and reused on later renders even if more tracks are added; delete the file to re-pick. No tracks → no music, and the summary says so.

### Step 5: Remotion

- **Location:** `remotion/` at the repo root: `index.ts` (registerRoot), `Root.tsx` (compositions), `Short.tsx`, `Thumbnail.tsx`, `templates/*.tsx` (one per template), `mascot/Mascot.tsx`, `captions/Captions.tsx`, `theme.ts`.
- **Rendering from Node:** `@remotion/bundler` `bundle()` then `@remotion/renderer` `selectComposition` / `renderMedia` / `renderStill`, with `plan.json` as `inputProps`. Composition duration comes from the plan (`calculateMetadata`). Audio files are passed as `staticFile`-reachable paths by copying or linking `render/` assets into the bundle's public dir (builder's call on the mechanism).
- **Audio in Remotion:** voice clips placed at scene starts; SFX at their cue frames; music looped under everything with volume `style.musicVolume`, ducked to 40% of that while any word is being spoken (smooth 6-frame ramps).
- **Concurrency:** let Remotion pick for the M1; a 60 s Short should render in a few minutes.

#### Look ("bright and bouncy")

- Each scene: flat background (`palette` color), two or three large soft circles in a lighter tint drifting slowly, template content in the upper ~55%, mascot lower-right, captions in the lower third above the bottom 20%.
- Template content enters with a spring (scale 0.6 → 1 with slight overshoot) and a `pop`.
- Font: one bundled open-license rounded font (e.g. Nunito or Baloo 2, OFL), bold. Bundled in `remotion/fonts/`, no network at render time.
- Captions: white, heavy weight, dark outline (`style.textOutline`); the word being spoken gets a rounded dark pill with text in the current scene color. Pages pop in with a tiny scale bounce.

#### Mascot (drawn in code)

- One React component, `Mascot({ pose, talking, color, frame })`, SVG only: rounded blob body in `style.mascotColor`, two big eyes, simple arms, mouth.
- Poses: `idle`, `talking`, `pointing`, `surprised`, which are exactly `channel.mascot.poses`. If `channel.json` lists a pose the component doesn't draw, step 1 fails with "pose 'waving' isn't drawn by the mascot; drawable: idle, talking, pointing, surprised".
- Motion: gentle idle bob always; blinks every 2.5–4 s (deterministic from frame number, not random); mouth opens and closes while any word is active (driven by the word timings, ~8 Hz); springs between poses at scene changes.
- **Swappable:** the mascot's interface is just those props. Replacing it with owner art later means replacing that one component (e.g. with SVGs per pose); nothing else changes.

#### Templates

Each template is one component that reads its own `templateProps`. This design tightens `templateProps` (the agent-team design left them loose for this design to decide). The schemas live in one place (`src/render/templateProps.ts`, zod) and are used by both the render (step 1) and `npm run validate` (so the scene-director gets told early).

| Template | `templateProps` | Shows |
|---|---|---|
| `title-card` | `{ title: string }` | big title text |
| `character-bullets` | `{ bullets: string[2..4] }` | bullets appear one by one, spread across the scene |
| `comparison-split` | `{ left: string, right: string }` | two halves, "vs" badge; left then right pop in |
| `stat-pop` | `{ value: string, label: string }` | huge value pops, label slides up |
| `call-to-action` | `{ text: string }` | closing card (mascot uses the scene's pose, like every template) |
| `timeline` | `{ events: {date: string, label: string}[2..5] }` | horizontal line, events appear in order |
| `map-pin` | `{ place: string }` | stylized land blob + dropping pin + place label (not a real map) |
| `did-you-know` | `{ text: string }` | question/fact card |
| `then-vs-now` | `{ left: string, right: string }` | like comparison-split, labeled THEN / NOW |

`onScreenText` from the scene-director is not drawn separately: the template props already carry the on-screen text, and showing both crowds a phone screen. (It stays in `script.json` as the scene-director's intent.)

Long text must not overflow: each template shrinks the font to fit its box (measure with `@remotion/layout-utils` `fitText` or equivalent), down to a minimum size; below that it wraps.

#### Thumbnail

`Thumbnail` composition, rendered with `renderStill`: palette color 0 background, soft shapes, `metadata.thumbnailText` huge (fit to width, max 2 lines), mascot `surprised` large in the lower half. 1080×1920 PNG. (Whether YouTube lets you upload a custom thumbnail for a Short depends on the app and account; the PNG is useful either way, as the frame for other platforms or to pick as cover.)

### Step 6: finish

- FFmpeg: `loudnorm` to −14 LUFS integrated, −1 dBTP, re-encode audio to AAC 192k, copy the video stream → `videos/<slug>/<slug>.mp4`.
- `ffprobe` the result: duration ≤ 60.0 s, has one video and one audio stream, 1080×1920. Any failure → exit 1 with what's wrong.
- `upload.txt`:
  ```
  TITLE
  <metadata.title>

  DESCRIPTION
  <metadata.description>

  HASHTAGS
  <metadata.hashtags joined by spaces>
  ```
- Summary printed at the end: output paths, duration, scene count, music track (or "no music: add tracks to assets/music/").

### Config: new `style` section in `config/channel.json`

Optional; every field has a default, so existing configs stay valid.

```jsonc
"style": {
  "palette": ["#FFD84D", "#7FD1FF", "#FF9EC7", "#9EE493", "#FFB86B", "#C7A6FF"], // scene backgrounds, in order
  "mascotColor": "#FF6B4A",
  "textColor": "#FFFFFF",
  "textOutline": "#1D1D1F",
  "musicVolume": 0.12,   // 0 turns music off
  "sfxVolume": 0.5       // 0 turns SFX off
}
```

Validated by zod with clear messages (hex colors, volumes 0–1, palette ≥ 1 color).

### Sound effects

Generated once by FFmpeg (lavfi sine/noise with envelopes) into `.cache/sfx/{pop,whoosh,blip}.wav` on first render; deterministic, no licensing. The README says how to replace them with your own files (`assets/sfx/<name>.wav` takes priority if present).

### Music

`assets/music/` is in the repo with a `README.md` saying: put tracks here; use music you're allowed to monetize (e.g. the YouTube Audio Library). Audio files in it are gitignored by default.

### Files and folders

```
remotion/                       compositions, templates, mascot, captions, theme, fonts
src/render/                     pipeline steps: voice.ts, timings.ts, align.ts, plan.ts, sfx.ts, finish.ts, templateProps.ts, style.ts
src/cli/video.ts                main(argv, deps); npm run video
src/cli/setup-render.ts         npm run setup-render
assets/music/README.md
videos/<slug>/render/           cache + intermediates (gitignored)
videos/<slug>/<slug>.mp4, thumbnail.png, upload.txt
```

### Exit codes (`npm run video`)

| Exit | Meaning |
|---|---|
| 0 | rendered |
| 1 | render or output check failed (FFmpeg, Remotion, duration > 60 s, broken output) |
| 2 | a tool is unavailable (Kokoro, ffprobe/ffmpeg, whisper.cpp install/download, Remotion browser) |
| 3 | bad input: `script.json` fails validation, bad config, undrawable pose, bad `templateProps`, missing file |

### Testing

- Unit (vitest, no network): alignment (exact match, whisper misspelling "in video" vs "NVIDIA", merged/split words, unmatched words interpolated, whisper digits "2025" vs script "twenty twenty-five"), caption paging, plan timing (tails, frame rounding, NVIDIA-like 56.5 s + 11 scenes fits under 1800 frames by tightening, tails at floor then zero, refusal only when trimmed audio alone > 60 s), SFX cue placement, music pick determinism and the pinned pick, `style` schema defaults and errors, `templateProps` schemas, cache-key invalidation, CLI exit codes with injected deps, `upload.txt` text.
- Remotion components: render a few stills with `renderStill` in an e2e test gated like Kokoro (`RENDER_E2E=1`), one per template, plus the mascot in each pose; check they render without error and the files are non-empty.
- E2E (gated, `RENDER_E2E=1`): render `videos/nvidia/` (or a small fixture) end to end; assert duration ≤ 60 s, streams, resolution, and that `upload.txt` matches metadata.
- `npm run validate` gains the `templateProps` check; the existing fixture must still pass (update the fixture's props if needed, and the scene-director prompt's description of props).

### Agent-team touch points

- `config/templates.json` `propsHint` updated to match the tightened schemas (the scene-director reads it).
- `npm run validate` reports bad `templateProps` as `scene s4: templateProps.bullets: …`, which the coordinator already routes to the scene-director (lines about `scene`).
- README: new "Rendering" section (setup, `npm run video`, preview, outputs, music folder, style config, exit codes, Remotion license note); AGENTS.md: add `npm run video` and `npm run setup-render` to the allowed commands list where relevant.

## Left to the builder

- Exact animation curves, shapes, shades and the mascot's drawing, within the look above and the mockup.
- How audio assets reach the Remotion bundle (public dir copy, symlink or served path).
- The font choice among open-license rounded fonts.
- Internal module boundaries inside `src/render/` beyond the list above.
