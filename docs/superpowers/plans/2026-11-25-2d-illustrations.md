# 2D Story Illustrations & Modular Characters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the agent and Remotion render pipeline so every scene renders full-canvas, Moobly TV / Infographics Show–style animated 2D SVG illustrations and modular 2D human characters, dropping the corner mascot completely while staying 100% free, local, and deterministic.

**Architecture:** Extend `ScriptJsonSchema` (v1, backward-compatible) with optional `illustration`, `characters`, and `metadata.heroSceneId`. Add a pure SVG validator/scoper (`src/script/svg.ts`), wire asset loading into `validate.ts` and `video.ts`/`plan.ts`, render inline layered SVGs (`remotion/Illustration.tsx`) + modular 2D human characters (`remotion/characters/`) full-canvas in `Short.tsx`/`Thumbnail.tsx` with illustration-first template overlays, and add the `.claude/agents/illustrator.md` role to `/make-video`.

**Tech Stack:** TypeScript (`tsx`), Zod, Vitest, Remotion (`@remotion/renderer`, `@remotion/bundler`, `@remotion/layout-utils`), React SVG.

**Spec:** `docs/superpowers/specs/2026-11-25-2d-illustrations-design.md`

## Global Constraints

- 100% free and local; zero paid APIs, zero GPU image generation, zero AI during `npm run video`.
- Keep `script.json` at `version: 1`; `illustration`, `characters`, and `metadata.heroSceneId` are optional so legacy scripts and fixtures validate and render without modification.
- Channel/mascot identity comes only from `config/channel.json`; never hard-code channel name, mascot name, tagline, outro line, or catchphrases in prompts or code (`tests/agents/agent-files.test.ts` enforces this).
- Only `scriptwriter` may have `Bash` in its frontmatter `tools:`; `illustrator` has `tools: Read, Write`.
- `remotion/` only uses `import type` from `src/`; all timing and asset-loading decisions belong in `src/render/`, not in React components.
- Corner `<Mascot />` is removed completely from `Short.tsx` and `Thumbnail.tsx`.
- Run `npm test` and `npm run typecheck` before finishing.

## Review Focus

- **SVG path traversal (`illustration.file` like `../secret.svg` or `/etc/passwd`):** Rejected by `validateIllustrationPath` with a clear error message; never read outside `videos/<slug>/assets/`.
- **Unsafe SVG content (`<script>`, `onload=`, `<foreignObject>`, `href="https://..."`, `javascript:`):** Rejected by `validateSvg` and never embedded in `RenderPlan`.
- **SVG ID collisions across scenes (two scenes both defining `id="layer-main"` or `id="grad1"`):** `scopeSvgIds(svg, prefix)` namespaces all `id="..."`, `url(#...)`, and `href="#..."` references per scene so Remotion renders cleanly.
- **Legacy `script.json` without `illustration` or `characters`:** Passes `validate`, builds a valid `RenderPlan` with `illustration: undefined` / `characters: []`, and renders the fallback card layout without crashing.
- **Invalid or missing `metadata.heroSceneId`:** `buildPlan` falls back cleanly to the first body scene with an illustration (or hook scene, or `undefined` if none exist) so `Thumbnail.tsx` never crashes.

---

### Task 1: SVG Validation/Scoping (`src/script/svg.ts`) & Schema Extension (`src/script/scriptJson.ts`)

**Files:**
- Create: `src/script/svg.ts`
- Modify: `src/script/scriptJson.ts:1-32`
- Test: `tests/script/svg.test.ts`

**Interfaces:**
- Produces in `src/script/svg.ts`:
  - `validateIllustrationPath(relPath: string): string | null` (returns error string or `null` if valid; must match `^assets/[a-z0-9._-]+\.svg$` with no `..`)
  - `validateSvg(svg: string): string[]` (checks `<svg` root, `viewBox`, and forbids `<script`, `<foreignObject`, `\son[a-z]+\s*=`, `javascript:`, and `https?://` in `href`/`xlink:href`/`src`)
  - `scopeSvgIds(svg: string, prefix: string): string` (rewrites `id="X"`, `url(#X)`, `href="#X"`, `xlink:href="#X"` to `id="${prefix}-X"`, etc., so each scene's inline SVG is isolated)
- Produces in `src/script/scriptJson.ts`:
  - `CharacterSpecSchema`, `CharacterSpec`
  - `IllustrationSpecSchema`, `IllustrationSpec`
  - Extended `SceneSchema` (adds optional `illustration` and `characters`, max 3) and `ScriptJsonSchema` (`metadata.heroSceneId?: string`)

- [ ] **Step 1: Write failing tests in `tests/script/svg.test.ts`**

Test cases:
- `validateIllustrationPath` accepts `"assets/s2.svg"` and `"assets/s10-hero.svg"`, rejects `"../evil.svg"`, `"/abs/a.svg"`, `"assets/sub/a.svg"`, `"assets/a.png"`.
- `validateSvg` accepts a clean `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1200"><g id="layer-main"><rect width="10" height="10"/></g></svg>`.
- `validateSvg` rejects missing `<svg>`, missing `viewBox`, `<script>alert(1)</script>`, `<rect onload="x()"/>`, `<foreignObject></foreignObject>`, `<image href="https://evil.com/x.png"/>`, and `href="javascript:alert(1)"`.
- `scopeSvgIds` prefixes `id="layer-main"`, `id="grad1"`, `fill="url(#grad1)"`, and `href="#grad1"` with `"s2"` → `id="s2-layer-main"`, `fill="url(#s2-grad1)"`, `href="#s2-grad1"`.
- `ScriptJsonSchema` parses both legacy fixture (`tests/fixtures/video-ok/script.json`) and a scene with `illustration` + `characters` + `metadata.heroSceneId`, and rejects >3 characters or invalid hex palette.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/script/svg.test.ts`
Expected: FAIL (module `src/script/svg.ts` not found).

- [ ] **Step 3: Implement `src/script/svg.ts` and extend `src/script/scriptJson.ts`**

Implement `validateIllustrationPath`, `validateSvg`, and `scopeSvgIds` in `src/script/svg.ts`.
Add `CharacterSpecSchema`, `IllustrationSpecSchema`, optional `illustration`/`characters` on `SceneSchema`, and optional `heroSceneId` on `metadata` in `src/script/scriptJson.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/script/svg.test.ts tests/script/checks.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/script/svg.ts src/script/scriptJson.ts tests/script/svg.test.ts
git commit -m "feat: add SVG validator/scoper and extend script.json schema for illustrations and characters"
```

---

### Task 2: Asset Validation in `checks.ts` & `validate.ts`

**Files:**
- Modify: `src/script/checks.ts:60-120`
- Modify: `src/cli/validate.ts:19-33`
- Test: `tests/script/checks.test.ts`

**Interfaces:**
- Consumes: `validateIllustrationPath`, `validateSvg` from `src/script/svg.ts`
- Produces:
  - `checkScriptJson(j, ctx)` with optional `readAsset?: (relPath: string) => string | null` in `ctx`
  - Error line prefixes: `illustration (scene <id>): ...` so `SKILL.md` can route them deterministically to the `illustrator` agent

- [ ] **Step 1: Write failing tests in `tests/script/checks.test.ts`**

Add tests for `checkScriptJson`:
- Valid `illustration: { file: "assets/s2.svg", alt: "microchip" }` with `readAsset` returning valid SVG → 0 errors.
- Invalid path (`../evil.svg`) → error containing `illustration (scene s2):`.
- Missing file (`readAsset` returns `null`) → error `illustration (scene s2): missing file assets/s2.svg`.
- Unsafe SVG (`<script>`) → error containing `illustration (scene s2):`.
- Legacy script without `illustration` or `characters` → 0 errors.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/script/checks.test.ts`
Expected: FAIL on new illustration validation tests.

- [ ] **Step 3: Update `src/script/checks.ts` and `src/cli/validate.ts`**

In `checkScriptJson`, for each scene with `s.illustration`:
- Check `validateIllustrationPath(s.illustration.file)` and push `illustration (scene ${s.id}): ...`.
- If path is valid and `ctx.readAsset` is provided, read it; if `null`, push `illustration (scene ${s.id}): missing file ${s.illustration.file}`; else run `validateSvg(svg)` and push each error prefixed with `illustration (scene ${s.id}): `.
In `validateScriptJsonFile` (`src/cli/validate.ts`), pass `readAsset: rel => existsSync(join(dir, rel)) ? readFileSync(join(dir, rel), "utf8") : null`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/script/checks.test.ts tests/script/validate-cli.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/script/checks.ts src/cli/validate.ts tests/script/checks.test.ts
git commit -m "feat: validate scene illustration SVG files and safety in validate CLI"
```

---

### Task 3: Render Plan Asset & Character Plumbing (`src/render/types.ts`, `src/render/plan.ts`, `src/cli/video.ts`)

**Files:**
- Modify: `src/render/types.ts:1-47`
- Modify: `src/render/plan.ts:43-88`
- Modify: `src/cli/video.ts:65-122`
- Test: `tests/render/plan.test.ts`

**Interfaces:**
- Consumes: `CharacterSpec` from `src/script/scriptJson.ts`; `scopeSvgIds`, `validateIllustrationPath`, `validateSvg` from `src/script/svg.ts`
- Produces:
  - `SceneIllustrationPlan = { svg: string; motion: "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "none" }`
  - `ScenePlan` gains `illustration?: SceneIllustrationPlan` and `characters: CharacterSpec[]`
  - `RenderPlan` gains `heroIllustration?: { svg: string; bgColor: string }`
  - `buildPlan(script, style, audio, musicSrc, assets?: Record<string, string>): RenderPlan` (optional 5th param `assets` mapping `scene.id -> rawSvg` keeps all existing callers working)

- [ ] **Step 1: Write failing tests in `tests/render/plan.test.ts`**

Add tests for `buildPlan`:
- Passes scoped SVG (`scopeSvgIds`) into `scene.illustration.svg` and preserves `motion` and `characters`.
- Picks `heroIllustration` from `metadata.heroSceneId` when present and illustrated.
- Falls back to the first illustrated body scene (then hook scene) when `heroSceneId` is omitted or invalid.
- Legacy script with no `assets` produces `characters: []`, `illustration: undefined`, `heroIllustration: undefined`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/render/plan.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `src/render/types.ts`, `src/render/plan.ts`, and `src/cli/video.ts`**

- Add `SceneIllustrationPlan`, `characters`, and `heroIllustration` to `src/render/types.ts` (re-exporting or importing `type CharacterSpec` from `../script/scriptJson.js`).
- In `src/render/plan.ts`, accept optional `assets: Record<string, string> = {}`, scope each scene's SVG via `scopeSvgIds(rawSvg, s.id)`, attach `characters: s.characters ?? []`, and compute `heroIllustration`.
- In `src/cli/video.ts`, load each scene's `s.illustration.file` from `join(dir, s.illustration.file)` into `assets` and pass it to `buildPlan`. (Also remove the hard failure on `DRAWABLE_POSES` only if needed — keep existing pose validation intact for backward compatibility so `video-cli.test.ts` stays green.)

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/render/plan.test.ts tests/render/video-cli.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/render/types.ts src/render/plan.ts src/cli/video.ts tests/render/plan.test.ts
git commit -m "feat: plumb scoped scene SVG illustrations and characters into RenderPlan"
```

---

### Task 4: Layered SVG Animator (`remotion/Illustration.tsx`) + Modular 2D Human Characters (`remotion/characters/`)

**Files:**
- Create: `remotion/Illustration.tsx`
- Create: `remotion/characters/Character.tsx`
- Create: `remotion/characters/CharacterCast.tsx`
- Create: `remotion/characters/props.tsx`
- Test: `tests/remotion/illustration.test.ts`

**Interfaces:**
- Consumes: `SceneIllustrationPlan` from `../src/render/types.js`, `CharacterSpec` from `../src/script/scriptJson.js`, `isBlinking` from `./lib/motion`
- Produces:
  - `export function cameraTransform(motion, progress): { scale: number; translateX: number }` (pure helper, unit-tested)
  - `export function layerAnimationCss(sceneId: string, frame: number, fps: number, revealAt: number): string` (pure helper generating deterministic CSS rules for `#${sceneId}-layer-main`, `#${sceneId}-layer-accent-1`, `#${sceneId}-layer-accent-2`, `#${sceneId}-layer-arrows`)
  - `<Illustration sceneId={string} svg={string} motion={...} revealAt={number} />`
  - `<Character spec={CharacterSpec} frame={number} enterAt={number} size={number} />`
  - `<CharacterCast characters={CharacterSpec[]} frame={number} revealAt={number} />`

- [ ] **Step 1: Write failing tests in `tests/remotion/illustration.test.ts`**

Test pure helpers:
- `cameraTransform("zoom-in", 0)` → `scale: 1`, `cameraTransform("zoom-in", 1)` → `scale > 1.05`.
- `cameraTransform("zoom-out", 0)` → `scale > 1.05`, `cameraTransform("zoom-out", 1)` → `scale: 1`.
- `cameraTransform("pan-left", 1)` → negative `translateX`; `"pan-right"` → positive `translateX`; `"none"` → `scale: 1, translateX: 0`.
- `layerAnimationCss("s2", 0, 30, 3)` hides `#s2-layer-main` (`opacity: 0`) before `revealAt`, and at frame 25 sets `opacity` near `1` and animates `#s2-layer-arrows` `stroke-dashoffset`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/remotion/illustration.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `remotion/Illustration.tsx` and `remotion/characters/{props.tsx,Character.tsx,CharacterCast.tsx}`**

- `Illustration.tsx`: renders a `<style>{layerAnimationCss(...)}</style>` + full-stage `<div dangerouslySetInnerHTML={{ __html: svg }} />` wrapped in the smooth camera transform container (`width: 1080, height: 1200`, centered in the stage).
- `props.tsx`: bold-ink (`#1D1D1F`, `strokeWidth: 5`) flat-2D SVG props (`briefcase`, `money`, `chip`, `document`, `chart`, `megaphone`, `magnifying-glass`).
- `Character.tsx`: Moobly TV / Infographics Show–style 2D cartoon human with bold `#1D1D1F` outlines, 2-tone cel shading, role-specific outfit/hair (`founder` dark leather jacket, `executive` suit & tie, `worker` collared shirt + lanyard, `scientist` lab coat + glasses, `soldier` helmet + tactical vest, `leader` formal blazer + lapel pin, `citizen` hoodie, `narrator` sweater), 6 expressive faces, 6 arm poses, blinking, gentle breathing bob, and crisp optional `label` badge.
- `CharacterCast.tsx`: lays out 1–3 characters across `left` / `center` / `right` foreground slots with staggered spring entrances.

- [ ] **Step 4: Run tests and typecheck**

Run: `npx vitest run tests/remotion/illustration.test.ts && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add remotion/Illustration.tsx remotion/characters/ tests/remotion/illustration.test.ts
git commit -m "feat: add layered SVG Illustration animator and modular 2D human CharacterCast"
```

---

### Task 5: Full-Canvas Stage, Drop Corner Mascot, Illustration-First Templates & Hero Thumbnail

**Files:**
- Modify: `remotion/theme.ts:21-26`
- Modify: `remotion/Short.tsx:1-37`
- Modify: `remotion/Thumbnail.tsx:1-19`
- Modify: `remotion/templates/common.tsx:40-54`
- Modify: `remotion/templates/TitleCard.tsx`, `StatPop.tsx`, `DidYouKnow.tsx`, `CharacterBullets.tsx`, `Split.tsx`, `Timeline.tsx`, `MapPin.tsx`, `CallToAction.tsx`
- Modify: `remotion/sample.ts` (add a sample illustration + character so `npm run video -- --preview` and still tests exercise the new path)

**Interfaces:**
- Consumes: `<Illustration />` from `./Illustration`, `<CharacterCast />` from `./characters/CharacterCast`
- Produces: Full-canvas `Short` and `Thumbnail` with zero corner `<Mascot />`, and illustration-aware templates that switch to compact kinetic overlays when `scene.illustration || scene.characters.length > 0` (and keep card fallback when neither is present).

- [ ] **Step 1: Update `remotion/theme.ts`, `remotion/Short.tsx`, and `remotion/Thumbnail.tsx`**

- `theme.ts`: update `LAYOUT` with `headline` (`top: 90, left: 60, width: 960, height: 220`), `stage` (`top: 220, left: 0, width: 1080, height: 1120`), `content` (preserved for fallback), and `captions` (`top: 1330, left: 60, right: 140, height: 260`).
- `Short.tsx`: remove `<Mascot />` completely. Inside `SceneView`, render `<Background />`, then `<Illustration />` (when `scene.illustration` is present), then `<CharacterCast />` (when `scene.characters?.length`), then `<Template />`, then `<Captions />`.
- `Thumbnail.tsx`: remove `<Mascot />` completely. Render `<Background />`, then full-canvas `<Illustration />` if `plan.heroIllustration` exists + top dark vignette gradient scrim (`linear-gradient(180deg, rgba(15,18,28,0.82) 0%, rgba(15,18,28,0.35) 38%, rgba(15,18,28,0) 65%)`), then bold white outlined `plan.thumbnailText` across the top third (Moobly TV style).

- [ ] **Step 2: Upgrade `remotion/templates/common.tsx` and the 8 template files for illustration-first overlays**

- Add `hasVisual(scene)` helper and `<TopHeadline />` (bold white outlined text in `LAYOUT.headline` with subtle dark pill/scrim) in `common.tsx`.
- Update each template (`TitleCard`, `StatPop`, `DidYouKnow`, `CharacterBullets`, `Split` (`ComparisonSplit`/`ThenVsNow`), `Timeline`, `MapPin`, `CallToAction`):
  - When `hasVisual(scene)` is true: render sleek, compact kinetic overlays (top headline, floating stat badge, side-by-side corner labels + VS badge, compact top/bottom timeline rail, clean place banner, compact FOLLOW pill) so the full-canvas 2D illustration and 2D characters remain unobstructed.
  - When `hasVisual(scene)` is false: preserve the existing card layout for legacy scripts.

- [ ] **Step 3: Run tests and typecheck**

Run: `npm test && npm run typecheck`
Expected: PASS (all unit tests green, zero TS errors).

- [ ] **Step 4: Commit**

```bash
git add remotion/
git commit -m "feat: drop corner mascot and upgrade Remotion to full-canvas illustration-first layout"
```

---

### Task 6: `illustrator` Agent + Coordinator, Prompts, `AGENTS.md` & Contract Tests

**Files:**
- Create: `.claude/agents/illustrator.md`
- Modify: `.claude/agents/scene-director.md`
- Modify: `.claude/agents/publisher.md`
- Modify: `.agents/skills/make-video/SKILL.md`
- Modify: `AGENTS.md`
- Modify: `tests/agents/agent-files.test.ts`

**Interfaces:**
- Consumes: SVG contract (`viewBox="0 0 1080 1200"`, named layers `layer-bg`, `layer-main`, `layer-accent-1`, `layer-accent-2`, `layer-arrows`, safety rules) and `CharacterSpecSchema` / `IllustrationSpecSchema` from Task 1.
- Produces: Complete 5-agent `/make-video` pipeline (`researcher` → `scriptwriter` → owner approval → `scene-director` → `illustrator` → `publisher` → `validate`) with full contract test coverage.

- [ ] **Step 1: Add failing contract tests in `tests/agents/agent-files.test.ts`**

- Add `"illustrator"` to `agents` and `expectedTools` (`["Read", "Write"]`).
- Verify `illustrator.md` documents `viewBox="0 0 1080 1200"`, `layer-main`, `assets/`, and SVG safety rules (no `<script>`, no external URLs).
- Verify `SKILL.md` references `.claude/agents/illustrator.md` and routes `illustration` errors to `illustrator`.

- [ ] **Step 2: Run agent tests to verify they fail**

Run: `npx vitest run tests/agents/agent-files.test.ts`
Expected: FAIL (missing `.claude/agents/illustrator.md`).

- [ ] **Step 3: Create `.claude/agents/illustrator.md` and update `scene-director.md`, `publisher.md`, `SKILL.md`, and `AGENTS.md`**

- `illustrator.md`: full Moobly TV / Infographics Show flat-2D SVG authoring guide (bold `#1D1D1F` 6–8px outlines, 2-tone cel shading, accurate real-world silhouettes/maps/diagrams, named animation layers `layer-bg` / `layer-main` / `layer-accent-1` / `layer-accent-2` / `layer-arrows`, strict SVG safety, zero hard-coded channel identity).
- `scene-director.md`: add concise rules for populating `illustration` (`file: "assets/<id>.svg"`, vivid `alt` brief, `motion`) on every body/hook scene and `characters` (0–3 cast members with role/expression/action/prop/position/label when people are part of the beat).
- `publisher.md`: add `heroSceneId` to `metadata` pointing to the strongest visual scene for the thumbnail.
- `SKILL.md` & `AGENTS.md`: wire step `4b / 5. Illustrate` (`illustrator`), update `--resume` detection (missing `assets/*.svg` → `illustrator`), and route `illustration` validation lines to `illustrator`.

- [ ] **Step 4: Run full test suite & typecheck**

Run: `npm test && npm run typecheck`
Expected: All unit tests PASS, zero typecheck errors.

- [ ] **Step 5: Commit**

```bash
git add .claude/agents/ .agents/skills/make-video/SKILL.md AGENTS.md tests/agents/agent-files.test.ts
git commit -m "feat: add illustrator agent and update make-video pipeline for 2D illustrations and characters"
```
