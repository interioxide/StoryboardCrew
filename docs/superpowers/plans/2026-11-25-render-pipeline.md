# Render Pipeline (`npm run video`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run video videos/<slug>/script.json` turns a validated script into `<slug>.mp4` (1080×1920, 30 fps, ≤ 60 s), `thumbnail.png` and `upload.txt`, offline, on CPU.

**Architecture:** A Node CLI runs six steps (check → voice → timings → plan → render → finish). Everything that decides timing is a pure function producing `plan.json`; Remotion components only draw what the plan says. Kokoro (existing `kokoro-js` setup) makes one WAV per scene, FFmpeg trims and converts, whisper.cpp (via `@remotion/install-whisper-cpp`) times words, and the script's words are aligned to whisper's.

**Tech Stack:** Node 24, TypeScript via `tsx`, zod v4, vitest v5, `kokoro-js`, FFmpeg/ffprobe, Remotion 4.0.547 (`remotion`, `@remotion/cli`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/install-whisper-cpp`, `@remotion/layout-utils`, all pinned to the **same exact version**), React 19, `@fontsource/nunito`.

**Spec:** `docs/superpowers/specs/2026-11-25-render-pipeline-design.md`

## Global Constraints

- Video: 1080×1920, 30 fps, H.264 + AAC; dimensions/fps defined once in `src/render/format.ts` (`FORMAT = { width: 1080, height: 1920, fps: 30 }`).
- 60 s is a hard limit: `durationFrames ≤ 1800`.
- Tails: body 0.25 s, hook 0.15 s, outro 0.8 s; floors: body/hook 0.08 s, outro 0.3 s; then zero; refuse only if trimmed audio alone > 60 s.
- Silence trim: about −45 dB, keep ~40 ms at each end.
- whisper.cpp model `base.en`, installed under `.cache/whisper/`; 16 kHz mono WAV input.
- Kokoro: reuse `createKokoroSynthesizer` from `src/tts/synthesize.ts` unchanged (model `onnx-community/Kokoro-82M-v1.0-ONNX`, q8, cpu).
- Loudness: −14 LUFS integrated, −1 dBTP, AAC 192k.
- Exit codes for `npm run video`: 0 rendered · 1 render/output check failed (incl. narration > 60 s) · 2 tool unavailable (Kokoro, ffmpeg/ffprobe, whisper.cpp, Remotion browser) · 3 bad input (validation, config, undrawable pose, templateProps, missing file).
- CLI conventions: `src/cli/<name>.ts` exports `main(argv, deps): Promise<number> | number`; entry uses `process.exitCode`, **never `process.exit()`** (onnxruntime crash).
- No network at render time after setup; no music shipped; no API keys.
- `remotion/` code never value-imports from `src/` (only `import type`); values shared both ways live in `remotion/` files with no imports (e.g. `remotion/mascot/poses.ts`), which `src/` may import.
- Generated outputs under `videos/` are not committed.

## Review Focus

1. Narration with punctuation the TTS skips: apostrophes (`NVIDIA's`), quotes (`"exactly the wrong technology"`), ellipses (`dollars...`), hyphens (`twenty-five`): captions keep the display text and still align. → Task 2 test `keeps punctuation and aligns quoted/ellipsis words`.
2. Very short scenes (one or two words, ~0.5 s audio): duration ≥ 1 frame, reveal frames inside the scene, a caption page exists. → Task 3 test `very short scene still has frames, reveals and a page`.
3. Whisper returns nothing usable for a scene (empty, only `[BLANK_AUDIO]`): words spread evenly over the audio, warning printed, no crash. → Task 5 test `blank whisper output falls back to even spread`.
4. Cache correctness: changing only style/music reuses voice+timings; changing `voice.speed` or a scene's narration re-synthesizes exactly that scope. → Task 4 test `voice cache keys` and Task 8 test `second run skips voice and timings`.
5. Long template text (a 70-char title, long bullets) must not overflow the frame. → Task 6 test `fitFontSize shrinks to min then wraps`.

---

### Task 1: Style config, strict templateProps, validate integration

**Files:**
- Create: `src/config/style.ts`, `src/render/templateProps.ts`, `remotion/mascot/poses.ts`, `src/render/format.ts`
- Modify: `src/config/channel.ts` (add `style`), `src/script/checks.ts` (templateProps check), `config/templates.json` (propsHint), `tests/fixtures/video-ok/script.json` (fill the two `{}` props), `.claude/agents/scene-director.md` (props sizes)
- Test: `tests/config/style.test.ts`, `tests/render/templateProps.test.ts`, `tests/script/checks.test.ts` (add cases)

**Interfaces:**
- Produces:
  - `StyleSchema`, `type Style = { palette: string[]; mascotColor: string; textColor: string; textOutline: string; musicVolume: number; sfxVolume: number }`; `ChannelConfig["style"]` is always populated (defaults applied).
  - `DEFAULT_STYLE` with the spec's values: palette `["#FFD84D","#7FD1FF","#FF9EC7","#9EE493","#FFB86B","#C7A6FF"]`, mascotColor `#FF6B4A`, textColor `#FFFFFF`, textOutline `#1D1D1F`, musicVolume `0.12`, sfxVolume `0.5`.
  - `TEMPLATE_PROPS: Record<TemplateName, z.ZodType>` and `checkTemplateProps(template: string, props: unknown): string[]` returning messages like `templateProps.bullets: Too small: expected array to have >=2 items`.
  - `DRAWABLE_POSES = ["idle","talking","pointing","surprised"] as const` in `remotion/mascot/poses.ts` (no imports).
  - `FORMAT` in `src/render/format.ts`.

- [ ] **Step 1: Write failing tests**

```ts
// tests/config/style.test.ts
test("missing style gets every default", () => {
  expect(ChannelSchema.parse(baseChannel()).style).toEqual(DEFAULT_STYLE);
});
test("partial style keeps given fields and defaults the rest", () => {
  const s = ChannelSchema.parse({ ...baseChannel(), style: { musicVolume: 0 } }).style;
  expect(s.musicVolume).toBe(0); expect(s.palette).toEqual(DEFAULT_STYLE.palette);
});
test.each([
  [{ palette: [] }, "style.palette"], [{ mascotColor: "red" }, "style.mascotColor"],
  [{ sfxVolume: 1.5 }, "style.sfxVolume"],
])("rejects bad style %j", (style, path) => {
  expect(() => readJsonWithString({ ...baseChannel(), style })).toThrow(path);
});
```
(`baseChannel()` = the parsed contents of `config/channel.json` without `style`; use the existing ConfigError path formatting via `readJsonWith` on a temp file.)

```ts
// tests/render/templateProps.test.ts
test("every template in templates.json has a schema", () => {
  for (const t of loadTemplates().templates) expect(TEMPLATE_PROPS).toHaveProperty(t.name);
});
test("valid props pass", () => {
  expect(checkTemplateProps("stat-pop", { value: "$5T", label: "NVIDIA, 2025" })).toEqual([]);
  expect(checkTemplateProps("timeline", { events: [{ date: "1993", label: "Founded" }, { date: "1996", label: "Layoffs" }] })).toEqual([]);
});
test("bullets need 2..4", () => {
  expect(checkTemplateProps("character-bullets", { bullets: ["one"] })[0]).toMatch(/^templateProps\.bullets: /);
});
test("empty props on title-card name the missing key", () => {
  expect(checkTemplateProps("title-card", {})[0]).toMatch(/^templateProps\.title: /);
});
test("timeline needs 2..5 events", () => {
  expect(checkTemplateProps("timeline", { events: [{ date: "1", label: "a" }] })).not.toEqual([]);
});
```

```ts
// tests/script/checks.test.ts (add)
test("bad templateProps are reported per scene", () => {
  const json = fixtureJson(); json.scenes[2].templateProps = { bullets: ["only one"] };
  expect(checkScriptJson(json, ctx())).toContainEqual(expect.stringMatching(/^scene s3: templateProps\.bullets: /));
});
test("the fixture script.json still passes", () => {
  expect(checkScriptJson(fixtureJson(), ctx())).toEqual([]);
});
```

- [ ] **Step 2: Run, verify they fail**

Run: `npx vitest run tests/config/style.test.ts tests/render/templateProps.test.ts tests/script/checks.test.ts`
Expected: FAIL (modules missing; fixture fails the new check once added).

- [ ] **Step 3: Implement**

- `src/config/style.ts`: hex regex `/^#[0-9A-Fa-f]{6}$/`, volumes `z.number().min(0).max(1)`, palette `.min(1)`; each field `.default(...)`. In `ChannelSchema` use `style: StyleSchema.prefault({})` (zod v4: `.default({})` would skip inner defaults).
- `src/render/templateProps.ts`: one `z.object` per template, `.strict()` is **not** used (extra keys allowed); strings `z.string().trim().min(1)`; `bullets: z.array(str).min(2).max(4)`; `events: z.array(z.object({date: str, label: str})).min(2).max(5)`. Message format: `templateProps.<path joined by .>: <issue.message>`; unknown template → `[]` (the existing unknown-template check already reports it).
- `checks.ts`: for each scene with a known template, push `scene <id>: <msg>` for each `checkTemplateProps` message.
- `config/templates.json` propsHint: `"bullets": "string[] (2-4)"`, `"events": "{date,label}[] (2-5)"`, others unchanged.
- Fixture: s1 `{"text":"Why did London's great fire spread so fast?"}`, s5 `{"text":"Follow for one more fact tomorrow."}`.
- `scene-director.md`: in the "Complete templateProps" bullet add "`bullets` needs 2–4 items and `events` 2–5; `npm run validate` rejects anything else." Keep `tests/agents/agent-files.test.ts` passing.

- [ ] **Step 4: Run all tests**

Run: `npm test && npx tsc -p .`
Expected: all pass, tsc clean. `npm run -s validate -- videos/nvidia/script.json` still prints `OK` (its props are valid).

- [ ] **Step 5: Commit**

```bash
git add src/config src/render remotion/mascot/poses.ts src/script/checks.ts config/templates.json tests .claude/agents/scene-director.md
git commit -m "feat: style config and strict templateProps"
```

---

### Task 2: Word alignment and caption paging (pure)

**Files:**
- Create: `src/render/numbers.ts`, `src/render/align.ts`, `src/render/captions.ts`, `src/render/types.ts`
- Test: `tests/render/numbers.test.ts`, `tests/render/align.test.ts`, `tests/render/captions.test.ts`

**Interfaces:**
- Produces (in `types.ts`): `type WordTiming = { text: string; startMs: number; endMs: number }`; `type CaptionPage = { startMs: number; endMs: number; words: WordTiming[] }`.
- `numberToWords(token: string): string[]`: `"2025"` → `["twenty","twenty","five"]` (4-digit 1100–2099 not ending 00–09 read year-style; `"2005"` → `["two","thousand","five"]`), `"40,000"` → `["forty","thousand"]`, `"$5"` → `["five","dollars"]`, `"15%"` → `["fifteen","percent"]`, non-numeric → `[]`.
- `normalizeTokens(word: string): string[]`: lowercase, strip punctuation/quotes, split hyphens (`"twenty-five"` → `["twenty","five"]`, `"NVIDIA's"` → `["nvidia's"]` → keep apostrophe-s as part of word: `["nvidias"]`), digits via `numberToWords`.
- `alignWords(narration: string, whisper: WordTiming[], audioMs: number): { words: WordTiming[]; matchRatio: number }`: one output per whitespace-separated narration word, `text` exactly as written.
- `paginate(words: WordTiming[], sceneEndMs: number, maxWords = 3): CaptionPage[]`.

Alignment algorithm (the part tests don't fully determine):
1. Script side: each display word → its normalized tokens; remember token→display-word index.
2. Whisper side: each whisper word → normalized tokens; split the whisper word's `[start,end]` evenly across its tokens.
3. Levenshtein DP over the two token lists (equal = 0, substitute = 1, insert/delete = 1); backtrace to pairs.
4. Script tokens paired (equal or substituted) take their whisper token's time; unpaired script tokens get times interpolated evenly between the previous paired end and the next paired start (0 and `audioMs` at the edges).
5. Display word time = min start / max end of its tokens; then force monotonic (`start ≥ previous end`) and clamp to `[0, audioMs]`.
6. `matchRatio` = equal pairs / script tokens.

- [ ] **Step 1: Write failing tests**

```ts
test("exact match copies timings", () => {
  const w = [wt("that",0,200), wt("reject",200,600), wt("was",600,800), wt("nvidia",800,1300)];
  const r = alignWords("That reject was NVIDIA!", w, 1400);
  expect(r.words.map(x => x.text)).toEqual(["That","reject","was","NVIDIA!"]);
  expect(r.words[3]).toEqual({ text: "NVIDIA!", startMs: 800, endMs: 1300 }); expect(r.matchRatio).toBe(1);
});
test("whisper misspelling 'in video' still lands NVIDIA on that span", () => {
  const r = alignWords("That was NVIDIA today", [wt("that",0,200), wt("was",200,400), wt("in",400,600), wt("video",600,900), wt("today",900,1200)], 1300);
  expect(r.words[2].startMs).toBe(400); expect(r.words[2].endMs).toBeGreaterThanOrEqual(600);
  expect(r.words[3]).toMatchObject({ startMs: 900, endMs: 1200 });
});
test("whisper digits '2025' match 'twenty twenty-five'", () => {
  const r = alignWords("In twenty twenty-five, it", [wt("in",0,100), wt("2025",100,900), wt("it",900,1000)], 1100);
  expect(r.words[1].startMs).toBe(100); expect(r.words[2].endMs).toBe(900); expect(r.matchRatio).toBe(1);
});
test("unmatched words are interpolated and timings are monotonic", () => {
  const r = alignWords("one two three four", [wt("one",0,200), wt("four",800,1000)], 1000);
  expect(r.words[1].startMs).toBeGreaterThanOrEqual(200); expect(r.words[2].endMs).toBeLessThanOrEqual(800);
  for (let i = 1; i < 4; i++) expect(r.words[i].startMs).toBeGreaterThanOrEqual(r.words[i-1].endMs);
});
test("keeps punctuation and aligns quoted/ellipsis words", () => {
  const r = alignWords(`called it "exactly wrong" dollars... from NVIDIA's`, [wt("called",0,1),wt("it",1,2),wt("exactly",2,3),wt("wrong",3,4),wt("dollars",4,5),wt("from",5,6),wt("nvidia's",6,7)], 8);
  expect(r.words.map(x => x.text)).toEqual(["called","it",`"exactly`,`wrong"`,"dollars...","from","NVIDIA's"]);
  expect(r.matchRatio).toBe(1);
});
// numbers.test.ts: the numberToWords examples above, plus "1666" → ["sixteen","sixty","six"], "13,200" → ["thirteen","thousand","two","hundred"].
// captions.test.ts:
test("pages hold up to 3 words and break after sentence punctuation", () => {
  const p = paginate(words("That reject was NVIDIA! In twenty"), 5000);
  expect(p.map(x => x.words.map(w => w.text).join(" "))).toEqual(["That reject was", "NVIDIA!", "In twenty"]);
});
test("a page lasts until the next page starts; the last until scene end", () => {
  const p = paginate(words("a b c d"), 5000);
  expect(p[0].endMs).toBe(p[1].startMs); expect(p.at(-1)!.endMs).toBe(5000);
});
```
(`wt(text,s,e)` and `words(str)` are tiny test helpers; `words` gives each word 300 ms.)

- [ ] **Step 2: Run, verify fail** — `npx vitest run tests/render` → FAIL, modules missing.
- [ ] **Step 3: Implement** the four modules as specified.
- [ ] **Step 4: Run** `npx vitest run tests/render && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(render): align script words to whisper timings; caption pages"`

---

### Task 3: Render plan (pure)

**Files:**
- Create: `src/render/plan.ts`, `src/render/music.ts`, `src/render/errors.ts`
- Modify: `src/render/types.ts`
- Test: `tests/render/plan.test.ts`, `tests/render/music.test.ts`

**Interfaces:**
- Consumes: `WordTiming`, `CaptionPage`, `paginate` (Task 2); `Style`, `FORMAT` (Task 1); `Scene`, `ScriptJson` (`src/script/scriptJson.ts`).
- Produces (types.ts):
  ```ts
  type SfxName = "pop" | "whoosh" | "blip";
  type ScenePlan = { id: string; role: "hook"|"body"|"outro"; template: string; pose: string;
    templateProps: Record<string, unknown>; bgColor: string; startFrame: number; durationFrames: number;
    audioSrc: string;            // path inside the public dir, e.g. "voice/s1.wav"
    audioFrames: number;         // frames of trimmed voice
    words: WordTiming[]; pages: CaptionPage[];   // ms relative to scene start
    revealFrames: number[] };    // relative to scene start; [main] or one per bullet/event
  type RenderPlan = { width: number; height: number; fps: number; durationFrames: number;
    scenes: ScenePlan[]; sfx: { name: SfxName; frame: number }[];
    music: { src: string; volume: number } | null; sfxVolume: number;
    style: Style; thumbnailText: string; tightenedPercent: number };
  type SceneAudio = { id: string; audioSeconds: number; words: WordTiming[] };
  ```
- `errors.ts`: `ToolUnavailableError` (exit 2), `RenderInputError` (exit 3), `RenderFailedError` (exit 1), `NarrationTooLongError extends RenderFailedError`.
- `buildPlan(script: ScriptJson, style: Style, audio: SceneAudio[], musicSrc: string | null): RenderPlan` — throws `NarrationTooLongError` (message: `narration is X.X s after trimming; over the 60 s Shorts limit. Shorten the script (re-approve)`).
- `fitTails(audioSeconds: number[], roles: Role[]): { tails: number[]; tightenedPercent: number }` (exported for tests).
- `pickMusic(files: string[], slug: string, pinned: string | null): string | null` — filters to `.mp3/.wav/.m4a` (case-insensitive), sorts, returns `pinned` if it is still in the list, else `files[sha1(slug) mod n]`, else `null`.

Decisions the tests pin:
- Scene frames = `ceil((audioSeconds + tail) * 30)`, minimum 1; `startFrame` cumulative.
- `fitTails`: full tails fit → `tightenedPercent 0`. Else find the largest factor `f ∈ [0,1]` in 0.01 steps with `tail_i = max(floor_i, full_i * f)` fitting ≤ 1800; `tightenedPercent = round((1-f)*100)`. If even floors don't fit, all tails 0, `tightenedPercent 100`. If that doesn't fit, throw.
- `revealFrames`: main element at frame 3; for `character-bullets`/`timeline` with n items: item k at `3 + round(k * (audioFrames - 3) / n)`, each clamped to `durationFrames - 1`.
- SFX: `whoosh` at each scene's `startFrame` except scene 0; `pop` at `startFrame + revealFrames[0]` for every template except `character-bullets`/`timeline`, which get one `blip` per reveal frame.
- `bgColor = style.palette[i % palette.length]`; `music = musicSrc && style.musicVolume > 0 ? { src, volume: style.musicVolume } : null`; `thumbnailText = metadata.thumbnailText`.

- [ ] **Step 1: Write failing tests**

```ts
test("full tails when they fit", () => {
  const r = fitTails([2, 5, 5, 2], ["hook","body","body","outro"]);
  expect(r).toEqual({ tails: [0.15, 0.25, 0.25, 0.8], tightenedPercent: 0 });
});
test("NVIDIA-like 57 s over 11 scenes tightens to fit 1800 frames", () => {
  const audio = Array(11).fill(57 / 11), roles = ["hook", ...Array(9).fill("body"), "outro"];
  const r = fitTails(audio, roles);
  expect(r.tightenedPercent).toBeGreaterThan(0); expect(r.tightenedPercent).toBeLessThan(100);
  expect(totalFrames(audio, r.tails)).toBeLessThanOrEqual(1800);
});
test("floors, then zero tails", () => {
  const audio = Array(11).fill(59.5 / 11), roles = ["hook", ...Array(9).fill("body"), "outro"];
  expect(fitTails(audio, roles).tightenedPercent).toBe(100);
});
test("refuses only when trimmed audio alone is over 60 s", () => {
  expect(() => fitTails([30, 30.5], ["hook","outro"])).toThrow(/narration is 60\.5 s after trimming/);
});
test("plan: frames, colors, whoosh/pop cues", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  expect(p.scenes[0].startFrame).toBe(0);
  expect(p.scenes[1].startFrame).toBe(p.scenes[0].durationFrames);
  expect(p.scenes[1].bgColor).toBe(DEFAULT_STYLE.palette[1]);
  expect(p.sfx.filter(s => s.name === "whoosh").map(s => s.frame)).toEqual(p.scenes.slice(1).map(s => s.startFrame));
  expect(p.durationFrames).toBe(p.scenes.reduce((n, s) => n + s.durationFrames, 0));
  expect(p.music).toBeNull();
});
test("bullets get one reveal and one blip each", () => {
  const p = buildPlan(fixtureScript(), DEFAULT_STYLE, fixtureAudio(), null);
  const s3 = p.scenes.find(s => s.id === "s3")!;            // character-bullets, 2 bullets
  expect(s3.revealFrames).toHaveLength(2);
  expect(p.sfx.filter(x => x.name === "blip")).toHaveLength(2);
});
test("very short scene still has frames, reveals and a page", () => {
  const audio = fixtureAudio(); audio[4] = { id: "s5", audioSeconds: 0.4, words: [w("Follow",0,400)] };
  const s = buildPlan(fixtureScript(), DEFAULT_STYLE, audio, null).scenes[4];
  expect(s.durationFrames).toBeGreaterThanOrEqual(1);
  expect(Math.max(...s.revealFrames)).toBeLessThan(s.durationFrames);
  expect(s.pages.length).toBeGreaterThan(0);
});
test("musicVolume 0 means no music", () => {
  expect(buildPlan(fixtureScript(), { ...DEFAULT_STYLE, musicVolume: 0 }, fixtureAudio(), "music/a.mp3").music).toBeNull();
});
// music.test.ts
test("ignores non-audio files and picks deterministically", () => {
  const files = ["b.mp3", "README.md", "a track.WAV", ".DS_Store"];
  expect(pickMusic(files, "nvidia", null)).toBe(pickMusic([...files].reverse(), "nvidia", null));
  expect(["b.mp3", "a track.WAV"]).toContain(pickMusic(files, "nvidia", null));
});
test("pinned pick wins while it still exists", () => {
  expect(pickMusic(["a.mp3", "b.mp3", "c.mp3"], "nvidia", "c.mp3")).toBe("c.mp3");
  expect(pickMusic(["a.mp3"], "nvidia", "gone.mp3")).toBe("a.mp3");
});
test("no tracks → null", () => expect(pickMusic(["README.md"], "x", null)).toBeNull());
```
(`fixtureScript()` = `tests/fixtures/video-ok/script.json`; `fixtureAudio()` = 5 scenes of 3 s with words from `alignWords` on even spreads; `totalFrames` = test helper.)

- [ ] **Step 2: Run, verify fail** — `npx vitest run tests/render/plan.test.ts tests/render/music.test.ts`.
- [ ] **Step 3: Implement** `plan.ts` and `music.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/render && npx tsc -p .` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(render): pure render plan with 60 s fit, cues and music pick"`

---

### Task 4: Audio steps: FFmpeg helpers, voice cache with silence trim, SFX

**Files:**
- Create: `src/render/ffmpeg.ts`, `src/render/voice.ts`, `src/render/sfx.ts`
- Test: `tests/render/voice.test.ts`, `tests/render/sfx.test.ts`, `tests/render/audio.e2e.test.ts` (gated `RENDER_E2E=1`)

**Interfaces:**
- Consumes: error classes (`src/render/errors.ts`, Task 3); `Synthesizer`, `createKokoroSynthesizer`, `TtsUnavailableError` (`src/tts/synthesize.ts`); `wavSeconds` (`src/tts/duration.ts`).
- Produces:
  - `type Run = (cmd: string, args: string[]) => Promise<{ code: number; stderr: string }>`; `runCommand: Run` (spawn, no shell); a missing binary (ENOENT) → `ToolUnavailableError("ffmpeg not found …")`.
  - `trimSilence(run, inWav, outWav)`: filter `silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse`.
  - `to16kMono(run, inWav, outWav)`: `-ar 16000 -ac 1 -c:a pcm_s16le`.
  - `voiceKey(voice: ChannelConfig["voice"], narration: string): string` = sha1 of `voice.id|voice.speed|MODEL_ID|narration` (export `MODEL_ID` from `synthesize.ts`).
  - `synthesizeScenes(scenes: Scene[], opts: { dir: string /* render dir */; voice; synth: Synthesizer; run: Run; seconds: (wav: string) => Promise<number>; force: boolean; log }): Promise<{ id: string; wav: string /* trimmed, in <dir>/public/voice/<id>.wav */; wav16k: string; audioSeconds: number; key: string; reused: boolean }[]>`. Raw Kokoro output goes to `<dir>/voice-raw/<id>.wav`; cache index `<dir>/voice-index.json` `{ [id]: key }`.
  - `ensureSfx(run, cacheDir = ".cache/sfx", overrideDir = "assets/sfx"): Promise<Record<SfxName, string>>` — uses `assets/sfx/<name>.wav` if present, else generates once into `.cache/sfx/<name>.wav` via lavfi (pop: ~880 Hz sine 0.12 s with fast fade-out; whoosh: pink `anoisesrc` 0.4 s, band-limited, fade in/out; blip: ~1320 Hz sine 0.06 s).

- [ ] **Step 1: Write failing tests**

```ts
test("voice cache keys", () => {
  const v = { engine: "kokoro", id: "af_heart", speed: 1 } as const;
  expect(voiceKey(v, "Hi.")).toBe(voiceKey(v, "Hi."));
  expect(voiceKey(v, "Hi.")).not.toBe(voiceKey({ ...v, speed: 1.1 }, "Hi."));
  expect(voiceKey(v, "Hi.")).not.toBe(voiceKey(v, "Hi!"));
});
test("second run reuses unchanged scenes and re-synthesizes changed ones", async () => {
  const synth = fakeSynth(); const dir = tmp();
  await synthesizeScenes(scenes(["A.", "B."]), opts(dir, synth));
  const r = await synthesizeScenes(scenes(["A.", "B changed."]), opts(dir, synth));
  expect(r.map(x => x.reused)).toEqual([true, false]); expect(synth.calls).toEqual(["A.", "B.", "B changed."]);
});
test("force re-synthesizes everything", async () => { /* same, force: true → reused all false */ });
test("trimSilence and to16kMono pass the exact filters", async () => {
  const run = recordingRun(); await trimSilence(run, "a.wav", "b.wav");
  expect(run.calls[0].args.join(" ")).toContain("silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.04,areverse");
});
test("missing ffmpeg is a ToolUnavailableError", async () => {
  await expect(trimSilence(enoentRun, "a", "b")).rejects.toBeInstanceOf(ToolUnavailableError);
});
test("TtsUnavailableError becomes ToolUnavailableError", async () => { /* synth throws → rejects ToolUnavailableError /Kokoro unavailable/ */ });
test("override sfx file wins over generated", async () => { /* assets dir with pop.wav → returned path is the override; run not called for pop */ });
// audio.e2e.test.ts (RENDER_E2E=1): real Kokoro + ffmpeg on "Why did London burn?": trimmed seconds < raw seconds, > 1.0; 16k file sample rate 16000 via ffprobe; ensureSfx makes 3 non-empty WAVs.
```
(`fakeSynth` writes a short valid WAV by copying a tiny fixture `tests/fixtures/tiny.wav` (generate once with ffmpeg in a `beforeAll` if absent, or commit a 0.2 s silent WAV force-added past `*.wav` in `.gitignore`); `fake run` copies input to output.)

- [ ] **Step 2: Run, verify fail.** `npx vitest run tests/render/voice.test.ts tests/render/sfx.test.ts`
- [ ] **Step 3: Implement** the four modules.
- [ ] **Step 4: Run** `npx vitest run tests/render && npx tsc -p . && RENDER_E2E=1 npx vitest run tests/render/audio.e2e.test.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(render): cached per-scene voice with silence trim; generated SFX"`

---

### Task 5: whisper.cpp timings and render setup

**Files:**
- Create: `src/render/whisper.ts`, `src/render/timings.ts`, `src/cli/setup-render.ts`
- Modify: `package.json` (deps pinned to `4.0.547`: `@remotion/install-whisper-cpp`, plus the rest of the Remotion stack, React 19, `@types/react`, `@fontsource/nunito`; script `"setup-render": "tsx src/cli/setup-render.ts"`)
- Test: `tests/render/timings.test.ts`, `tests/render/whisper.e2e.test.ts` (gated)

**Interfaces:**
- Consumes: `alignWords` (Task 2), `voiceKey` result (`key`) and `wav16k` (Task 4), error classes (Task 3).
- Produces:
  - `WHISPER = { dir: ".cache/whisper", version: "1.5.5", model: "base.en" }`.
  - `ensureWhisper(log): Promise<void>` — `installWhisperCpp({ to: dir, version })` + `downloadWhisperModel({ model, folder: dir })`; any failure → `ToolUnavailableError("whisper.cpp setup failed: … (needs Xcode command line tools: xcode-select --install)")`.
  - `type Transcribe = (wav16k: string) => Promise<WordTiming[]>`; `whisperTranscribe: Transcribe` — `transcribe({ inputPath, whisperPath: dir, whisperCppVersion: version, model, tokenLevelTimestamps: true })` → `toCaptions({ whisperCppOutput })` → `tokensToWords`.
  - `tokensToWords(captions: { text: string; startMs: number; endMs: number }[]): WordTiming[]` — a caption whose text starts with a space (or the first one) starts a new word; others append to the previous word and extend its `endMs`; drop bracketed tokens (`[BLANK_AUDIO]`, `[_TT_…]`, `[Music]`) and empty words; trim text.
  - `sceneTimings(items: { id, narration, wav16k, audioSeconds, key }[], opts: { dir; transcribe: Transcribe; force; log }): Promise<SceneAudio[]>` — cache `<dir>/timings.json` `{ [id]: { key: key + "|" + WHISPER.model, words, matchRatio } }`; warns `timings for <id> are approximate` when `matchRatio < 0.6`.
  - `setup-render` CLI: runs `ensureWhisper`, `ensureBrowser()` from `@remotion/renderer`, `ensureSfx`; prints each step; exit 0 / 2.

- [ ] **Step 1: Write failing tests**

```ts
test("tokens merge into words and markers are dropped", () => {
  expect(tokensToWords([c(" NV",0,100), c("IDIA",100,300), c(" [BLANK_AUDIO]",300,400), c(" was",400,500)]))
    .toEqual([{ text: "NVIDIA", startMs: 0, endMs: 300 }, { text: "was", startMs: 400, endMs: 500 }]);
});
test("blank whisper output falls back to even spread", async () => {
  const logs: string[] = [];
  const [s] = await sceneTimings([item("one two three four", 2.0)], opts({ transcribe: async () => [], log: (m) => logs.push(m) }));
  expect(s.words.map(w => w.text)).toEqual(["one","two","three","four"]);
  expect(s.words[0].startMs).toBe(0); expect(s.words[3].endMs).toBe(2000);
  expect(logs.join("\n")).toMatch(/timings for s1 are approximate/);
});
test("cached timings are reused when the key matches", async () => { /* transcribe called once across two runs; force → twice */ });
// whisper.e2e.test.ts (RENDER_E2E=1): ensureWhisper, then transcribe a Kokoro 16k WAV of "Why did London burn?" → alignWords matchRatio ≥ 0.75 and words monotonic.
```

- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Install deps** (`npm install --save-exact remotion@4.0.547 @remotion/cli@4.0.547 @remotion/bundler@4.0.547 @remotion/renderer@4.0.547 @remotion/install-whisper-cpp@4.0.547 @remotion/layout-utils@4.0.547 react@19 react-dom@19 @fontsource/nunito` and `-D @types/react@19`; use `--cache /tmp/npm-cache` if `~/.npm` gives EACCES) and implement.
- [ ] **Step 4: Run** `npx vitest run tests/render && npx tsc -p . && npm run setup-render && RENDER_E2E=1 npx vitest run tests/render/whisper.e2e.test.ts` → PASS; setup prints the three steps and exits 0.
- [ ] **Step 5: Commit** `git commit -m "feat(render): whisper.cpp word timings and setup-render"`

---

### Task 6: Remotion project: theme, mascot, captions, templates, compositions

**Files:**
- Create: `remotion/tsconfig.json` (`moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict`, `noEmit`, include `.`), `remotion/index.ts`, `remotion/Root.tsx`, `remotion/Short.tsx`, `remotion/Thumbnail.tsx`, `remotion/theme.ts`, `remotion/lib/motion.ts`, `remotion/lib/fit.ts`, `remotion/mascot/Mascot.tsx`, `remotion/captions/Captions.tsx`, `remotion/Background.tsx`, `remotion/templates/{TitleCard,CharacterBullets,ComparisonSplit,StatPop,CallToAction,Timeline,MapPin,DidYouKnow,ThenVsNow}.tsx`, `remotion/templates/index.ts`
- Modify: root `tsconfig.json` (exclude `remotion/**/*.tsx`, keep `remotion/lib` and `remotion/mascot/poses.ts` includable), `package.json` script `"typecheck": "tsc -p . && tsc -p remotion"`
- Test: `tests/remotion/motion.test.ts`, `tests/remotion/fit.test.ts`, `tests/remotion/stills.e2e.test.ts` (gated)

**Interfaces:**
- Consumes: `RenderPlan`, `ScenePlan` (`import type` from `../src/render/types.js`), `DRAWABLE_POSES`.
- Produces:
  - Compositions in `Root.tsx`: `"Short"` (props `RenderPlan`, `calculateMetadata` returns `durationInFrames: props.durationFrames`, `width/height/fps` from props) and `"Thumbnail"` (still, same props, 1080×1920).
  - Template registry `TEMPLATES: Record<string, React.FC<{ scene: ScenePlan; frame: number; plan: RenderPlan }>>` keyed by template name.
  - `remotion/lib/motion.ts` (import-free):
    - `isBlinking(frame: number): boolean` — blink 4 frames at intervals of `75 + ((k * 37) % 46)` frames (2.5–4 s at 30 fps), deterministic.
    - `isTalking(msInScene: number, words: WordTiming-like[]): boolean` — inside any word's `[startMs, endMs]`.
    - `mouthOpen(frame: number, talking: boolean): number` — 0..1, ~8 Hz when talking, 0 otherwise.
    - `duckedVolume(frame, base, speakingFrames: [start,end][]): number` — `base * 0.4` while speaking, 6-frame linear ramps.
  - `remotion/lib/fit.ts` (import-free): `fitFontSize(measure: (size: number) => number, maxWidth: number, maxSize: number, minSize: number): { size: number; wrap: boolean }` — largest size whose measured width fits; if none ≥ `minSize`, `{ size: minSize, wrap: true }`. Templates call it with `measureText` from `@remotion/layout-utils`.

Visual requirements (from the spec; shapes, curves and shades are the builder's):
- Scene: flat `bgColor`, 2–3 soft lighter circles drifting slowly; template content in the upper ~55%; mascot lower-right; captions in the lower third, entirely above the bottom 20% (y < 1536) and with ≥ 120 px right margin.
- Content enters with a spring (scale 0.6 → 1, slight overshoot) at its `revealFrames`.
- Captions: Nunito 900, `textColor` with `textOutline` stroke; the active word in a rounded `textOutline` pill with text in `bgColor`; a page pops in with a tiny scale bounce.
- Mascot: SVG blob in `mascotColor`, big eyes, simple arms, mouth from `mouthOpen`; the four poses; idle bob; spring between poses at scene changes. Interface `Mascot({ pose, talking, frame, color, size })` only.
- Audio in `Short`: `<Audio src={staticFile(scene.audioSrc)}>` in a `<Sequence from={startFrame}>`; SFX `<Audio>` per cue at `sfxVolume`; music looped over the whole video with `duckedVolume`.
- `map-pin`: stylized land blob + dropping pin + place label; `then-vs-now` labels THEN / NOW; `comparison-split` "vs" badge; `timeline` events at their reveal frames.
- Font loaded via `@fontsource/nunito/900.css`; block rendering until `document.fonts.ready` (`delayRender`/`continueRender`) so no frame uses a fallback font.
- `Thumbnail`: palette[0] background, soft shapes, `thumbnailText` huge (fit to width, ≤ 2 lines), mascot `surprised` large in the lower half.

- [ ] **Step 1: Write failing tests**

```ts
test("blinks are deterministic, 4 frames, 2.5–4 s apart", () => {
  const starts = blinkStarts(0, 900);                       // helper scanning isBlinking edges
  expect(starts).toEqual(blinkStarts(0, 900));
  for (let i = 1; i < starts.length; i++) { const d = starts[i] - starts[i-1]; expect(d).toBeGreaterThanOrEqual(75); expect(d).toBeLessThanOrEqual(120); }
});
test("mouth moves only while talking", () => {
  expect(mouthOpen(10, false)).toBe(0);
  expect(new Set([0,1,2,3,4].map(f => mouthOpen(f, true))).size).toBeGreaterThan(1);
});
test("isTalking follows word timings", () => {
  expect(isTalking(150, [{ text: "a", startMs: 100, endMs: 200 }])).toBe(true);
  expect(isTalking(250, [{ text: "a", startMs: 100, endMs: 200 }])).toBe(false);
});
test("music ducks to 40% while speaking with a ramp", () => {
  expect(duckedVolume(50, 0.1, [[40, 80]])).toBeCloseTo(0.04);
  expect(duckedVolume(10, 0.1, [[40, 80]])).toBeCloseTo(0.1);
  const mid = duckedVolume(37, 0.1, [[40, 80]]); expect(mid).toBeLessThan(0.1); expect(mid).toBeGreaterThan(0.04);
});
test("fitFontSize shrinks to min then wraps", () => {
  const m = (size: number) => size * 20;                    // 20 chars wide
  expect(fitFontSize(m, 2000, 140, 60)).toEqual({ size: 100, wrap: false });
  expect(fitFontSize(m, 1000, 140, 60)).toEqual({ size: 60, wrap: true });
});
// stills.e2e.test.ts (RENDER_E2E=1): bundle remotion/index.ts once with a public dir holding tiny voice WAVs; renderStill "Short" at a frame inside each of 9 scenes of a synthetic plan using each template once (and each pose at least once), plus "Thumbnail" with a 70-char thumbnailText; each PNG exists and is > 10 kB.
```

- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement** the Remotion project.
- [ ] **Step 4: Run** `npx vitest run tests/remotion && npm run typecheck && RENDER_E2E=1 npx vitest run tests/remotion/stills.e2e.test.ts` → PASS. Open two of the stills and look at them (Read the PNGs): the caption sits above the bottom 20%, text doesn't overflow, the mascot is drawn.
- [ ] **Step 5: Commit** `git commit -m "feat(remotion): bright-and-bouncy scenes, mascot, captions, thumbnail"`

---

### Task 7: Remotion render and finish (FFmpeg loudness, output checks, upload.txt)

**Files:**
- Create: `src/render/remotion.ts`, `src/render/finish.ts`
- Test: `tests/render/finish.test.ts`

**Interfaces:**
- Consumes: `RenderPlan` (Task 3), `Run` (Task 4), error classes (Task 3).
- Produces:
  - `renderVideo(plan: RenderPlan, opts: { publicDir: string; outMp4: string; outPng: string; log }): Promise<void>` — `bundle({ entryPoint: "remotion/index.ts", publicDir })`, `ensureBrowser()`, `selectComposition({ id: "Short", inputProps: plan })`, `renderMedia({ codec: "h264", outputLocation: outMp4, inputProps: plan, onProgress })` (log progress every 10%), `renderStill({ composition: Thumbnail, output: outPng, inputProps: plan })`. Browser download failure → `ToolUnavailableError`; other Remotion errors → `RenderFailedError`.
  - `loudnorm(run, inMp4, outMp4)`: `-af loudnorm=I=-14:TP=-1:LRA=11 -c:v copy -c:a aac -b:a 192k`.
  - `type Probe = { durationSeconds: number; width: number; height: number; videoStreams: number; audioStreams: number }`; `probe(run, mp4): Promise<Probe>` via `ffprobe -v error -show_streams -show_format -of json`.
  - `checkOutput(p: Probe): string[]` — errors for duration > 60.0, ≠ 1 video stream, ≠ 1 audio stream, size ≠ 1080×1920.
  - `uploadText(metadata: ScriptJson["metadata"]): string` — exact format below.

```
TITLE
<title>

DESCRIPTION
<description>

HASHTAGS
<hashtags joined by " ">
```
(ends with a single trailing newline)

- [ ] **Step 1: Write failing tests**

```ts
test("upload.txt format", () => {
  expect(uploadText({ title: "T", description: "D\n\nSources:\n- u", hashtags: ["#a", "#b"], thumbnailText: "x" }))
    .toBe("TITLE\nT\n\nDESCRIPTION\nD\n\nSources:\n- u\n\nHASHTAGS\n#a #b\n");
});
test("checkOutput flags each problem", () => {
  expect(checkOutput(ok())).toEqual([]);
  expect(checkOutput({ ...ok(), durationSeconds: 60.2 })[0]).toMatch(/60\.2 s/);
  expect(checkOutput({ ...ok(), audioStreams: 0 })[0]).toMatch(/audio/);
  expect(checkOutput({ ...ok(), width: 720 })[0]).toMatch(/1080×1920/);
});
test("probe parses ffprobe json", async () => { /* fake run returns canned ffprobe JSON → Probe */ });
test("loudnorm passes the exact filter and copies video", async () => {
  const run = recordingRun(); await loudnorm(run, "a.mp4", "b.mp4");
  const a = run.calls[0].args.join(" "); expect(a).toContain("loudnorm=I=-14:TP=-1:LRA=11"); expect(a).toContain("-c:v copy");
});
```

- [ ] **Step 2: Run, verify fail.** — **Step 3: Implement.** — **Step 4: Run** `npx vitest run tests/render && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(render): remotion render, loudness finish, output checks, upload.txt"`

---

### Task 8: `npm run video` CLI (orchestration, preview, exit codes)

**Files:**
- Create: `src/cli/video.ts`
- Modify: `src/cli/validate.ts` (extract `validateScriptJsonFile(path: string): string[]`, reused here; validate's behavior unchanged), `package.json` (`"video": "tsx src/cli/video.ts"`), `.gitignore` (`videos/*/render/`, `assets/music/*` except `README.md`)
- Test: `tests/render/video-cli.test.ts`, `tests/render/video.e2e.test.ts` (gated)

**Interfaces:**
- Consumes: everything above.
- Produces: `main(argv: string[], deps: VideoDeps): Promise<number>` with
  ```ts
  type VideoDeps = { log; err; channel: () => ChannelConfig; validate: (path: string) => string[];
    synth: (voice) => Synthesizer; run: Run; seconds: (wav: string) => Promise<number>;
    ensureWhisper: (log) => Promise<void>; transcribe: Transcribe;
    render: typeof renderVideo; studio: (plan: string, publicDir: string) => Promise<number>;
    listMusic: () => string[] };
  ```
  Usage: `npm run video -- videos/<slug>/script.json [--preview] [--force]`.

Flow and messages (`<dir>` = the script's folder, `<r>` = `<dir>/render`):
1. `check`: usage error → 3. `validate(path)` non-empty → print each line, then `script.json doesn't validate; fix it (npm run validate -- <path>) before rendering`, exit 3. Every scene pose must be in `DRAWABLE_POSES` and every `channel.mascot.poses` entry too, else `pose 'waving' isn't drawn by the mascot; drawable: idle, talking, pointing, surprised` → 3. `ConfigError` → 3.
2. `voice` → `synthesizeScenes` into `<r>`; log `voice: 11 scenes (9 reused)`.
3. `timings` → `ensureWhisper` then `sceneTimings`.
4. `plan` → `pickMusic(listMusic(), slug, read <r>/music.txt)`, write the pick to `<r>/music.txt`, copy the track to `<r>/public/music/`, `ensureSfx` and copy into `<r>/public/sfx/`, `buildPlan`, write `<r>/plan.json`; log `tightened pauses by N% to fit 60 s` when N > 0.
5. `--preview`: `studio(<r>/plan.json, <r>/public)` (spawns `npx remotion studio remotion/index.ts --props=<plan> --public-dir=<public>`), return its code. Else `render` → `<r>/video.mp4`, `<dir>/thumbnail.png`.
6. `finish` → `loudnorm` → `<dir>/<slug>.mp4`, `probe` + `checkOutput` (errors → 1), write `<dir>/upload.txt`, print summary: paths, `duration 57.9 s`, `scenes 11`, `music: <file>` or `music: none (add tracks to assets/music/)`.
Error mapping: `ToolUnavailableError` → 2, `RenderInputError`/`ConfigError` → 3, `RenderFailedError` → 1, anything else → 1 with its message. Entry: `process.exitCode = await main(...)`.

- [ ] **Step 1: Write failing tests** (all with fake deps writing tiny files; no network)

```ts
test("usage error is exit 3", async () => expect(await main([], deps())).toBe(3));
test("validation errors stop with exit 3 and are printed", async () => {
  const d = deps({ validate: () => ["scene s3: templateProps.bullets: Too small"] });
  expect(await main([fixturePath], d)).toBe(3); expect(d.out()).toMatch(/templateProps\.bullets/);
});
test("undrawable pose in channel.json is exit 3", async () => { /* channel poses include "waving" → 3, message lists drawable poses */ });
test("Kokoro unavailable is exit 2", async () => { /* synth throws TtsUnavailableError → 2 */ });
test("narration over 60 s is exit 1 before rendering", async () => { /* seconds → 31 s each for 2 scenes; render not called */ });
test("happy path writes mp4, thumbnail, upload.txt and prints summary", async () => {
  const d = deps(); expect(await main([fixturePath], d)).toBe(0);
  expect(existsSync(join(dir, "video-ok.mp4"))).toBe(true); expect(readFileSync(join(dir, "upload.txt"), "utf8")).toMatch(/^TITLE\n/);
  expect(d.out()).toMatch(/music: none \(add tracks to assets\/music\/\)/);
});
test("second run skips voice and timings", async () => {
  const d = deps(); await main([fixturePath], d); await main([fixturePath], d);
  expect(d.synthCalls()).toBe(5); expect(d.transcribeCalls()).toBe(5); expect(d.out()).toMatch(/5 reused/);
});
test("--preview opens studio and does not render", async () => { /* studio called with <r>/plan.json, render not called */ });
test("music pick is pinned across runs", async () => { /* run with ["a.mp3"], then ["0.mp3","a.mp3"] → music.txt still a.mp3 */ });
// video.e2e.test.ts (RENDER_E2E=1): copy tests/fixtures/video-ok to a temp dir, run real main → exit 0; probe: ≤ 60 s, 1080×1920, 1 audio stream; thumbnail.png > 10 kB; upload.txt matches metadata.
```
(The fixture runs in a temp copy of `tests/fixtures/video-ok/`; `deps()` builds fakes and records calls.)

- [ ] **Step 2: Run, verify fail.** — **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run typecheck && RENDER_E2E=1 npx vitest run tests/render/video.e2e.test.ts` → PASS. Then the real thing: `npm run video -- videos/nvidia/script.json` → exit 0; watch the MP4 at a few points (extract 3 frames with ffmpeg and Read them) and listen check by ffprobe that audio exists.
- [ ] **Step 5: Commit** `git commit -m "feat: npm run video"`

---

### Task 9: Docs and agent touch points

**Files:**
- Create: `assets/music/README.md`
- Modify: `README.md` (status line; new "Rendering" section; commands table; layout; troubleshooting; licenses incl. Remotion's terms and Nunito OFL), `AGENTS.md` (add `npm run video` and `npm run setup-render` to the commands rule; mention `remotion/` and `src/render/`), `.agents/skills/make-video/SKILL.md` and `.claude/agents/scene-director.md` only if wording now contradicts the stricter props (Task 1 already updated the director)
- Test: `tests/agents/agent-files.test.ts` (add: README mentions `npm run setup-render` and `assets/music/`; AGENTS.md lists `npm run video`)

README "Rendering" section must cover: one-time `npm run setup-render` (~300 MB: whisper.cpp + `base.en` + Remotion browser; needs Xcode command line tools), `npm run video -- videos/<slug>/script.json`, `--preview`, `--force`, the three outputs, the 60 s fitting behavior, music folder (monetization-safe tracks only, pick pinned in `render/music.txt`), SFX overrides in `assets/sfx/`, the `style` section with defaults, exit codes 0/1/2/3, and the Remotion license note (free for individuals and companies of up to 3 people).

- [ ] **Step 1: Write the failing doc tests.** — **Step 2: Run, verify fail.** — **Step 3: Write the docs.** — **Step 4: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `git commit -m "docs: rendering with npm run video"`
