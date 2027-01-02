# Tasks

## 1. Brief Option & Reference Real-Photo Verification

- [x] 1.1 Add `--photo-heads` flag to `src/cli/new-video.ts` so `brief.md` records `PhotoHeads: on` when enabled (omitted by default and disallowed/ignored with `--fiction`), and add `readBriefPhotoHeads` helper in `src/script/checks.ts`; verify with unit tests in `tests/cli/new-video.test.ts`
- [x] 1.2 Extend `src/cli/fetch-refs.ts` to expand `RELIABLE_OG_SUFFIXES` (international government/intergovernmental domains, national/war/Philippine heritage archives, PD photo repositories like `picryl.com`/`openverse.org`, major global & Philippine news/broadcasters, science/academia, and sports/cultural bodies), read `brief.md` (`PhotoHeads: on` or `--photo-mode`), query Wikimedia Commons `imageinfo` (`extmetadata` + `categories`) for Commons/Wikipedia/Wikidata sources to reject paintings, drawings, illustrations, engravings, sculptures, SVGs, animated GIFs, and AI-generated categories, and write `refs/manifest.json` with source URL, source tier, MIME type, license, and credit; verify with mocked-fetch unit tests in `tests/cli/fetch-refs.test.ts`

## 2. Face-and-Hair Silhouette Cropping CLI (`cut-heads`)

- [x] 2.1 Add `sharp` (and `@huggingface/transformers` if not direct) to `package.json` dependencies and register the `"cut-heads": "tsx src/cli/cut-heads.ts"` script; verify `npm run typecheck` resolves imports cleanly
- [x] 2.2 Implement `src/assets/photoHeadCrop.ts` with pure, testable mask-processing helpers (keep face+ears+eyewear+hair classes, exclude background/neck/cloth, largest-connected-component filter, morphological close + 1.5 px alpha feather, optional crisp `#1D1D1F` cutout outline, tight alpha trim, max 512 px resize, chin/neck `anchorY` computation, and photographic variance + minimum-resolution/face-coverage rejection); verify with synthetic buffer unit tests in `tests/assets/photoHeadCrop.test.ts`
- [x] 2.3 Implement `src/cli/cut-heads.ts` to run CPU-only ONNX `Xenova/face-parsing` (cached in `.cache/hf/`, with wide-portrait face-box pre-pass when face area < 12%) over `videos/<channel>/<slug>/refs/`, write transparent RGBA PNGs to `heads/<id>.png` and metadata (`width`, `height`, `anchorY`, `sourceUrl`, `license`) to `heads/manifest.json`, and exit non-zero on missing/unusable faces; verify with mocked-segmenter CLI tests in `tests/cli/cut-heads.test.ts`

## 3. Script Schema, Validation & Offline Render Staging

- [x] 3.1 Add optional `photoHead` (`src`, `scale`, `offsetX`, `offsetY`, `flipX`, `outline`, `anchorY`) to `CharacterAppearanceSchema` in `src/script/scriptJson.ts` and propagate resolved `photoHeadMeta` (`width`, `height`, `anchorY`) in `src/render/types.ts` and `src/render/plan.ts`; verify schema parsing and defaults in `tests/script/scriptJson.test.ts`
- [x] 3.2 Add validation rules in `src/script/checks.ts` rejecting remote `http(s)://` URLs, non-`.png` paths, missing local files for `appearance.photoHead.src`, and unlicensed `assets/images/` paths missing from `assets/LICENSES.csv`; verify with unit tests in `tests/script/checks.test.ts`
- [x] 3.3 Implement `stagePhotoHeads` in `src/render/photoHeadAssets.ts` (mirroring `src/render/shoutoutAssets.ts`) to copy referenced photo heads into `<publicDir>/heads/`, hydrate `photoHeadMeta` from `heads/manifest.json` or PNG header dimensions, and rewrite `photoHead.src` for `staticFile(...)`, and wire it into both `src/cli/video.ts` and `src/cli/check-scenes.ts`; verify with unit tests in `tests/render/photoHeadAssets.test.ts`

## 4. Three.js Photo-Head Renderer

- [x] 4.1 Add pure layout/sizing math for photo-head aspect ratio, chin/neck pivot alignment, flip direction, and explicit Z-layering constants (`PHOTO_HEAD_Z < HEADWEAR_Z < FACE_FX_Z`, ensuring reaction symbols like `exclamation`, `question_mark`, `lightbulb`, `sparkles`, `sweat`, etc. always sit as the top overlay) in `remotion/lib/photoHead.ts` (browser-pure, no React); verify with unit tests in `tests/remotion/photoHead.test.ts`
- [x] 4.2 Implement `PhotoHead2D` in `remotion/three/Character2D3D.tsx` (using Remotion `delayRender`/`continueRender` with `THREE.TextureLoader` + `staticFile`, `SRGBColorSpace`, `transparent`, `alphaTest: 0.05`) inside the head bone `<group>` at `PHOTO_HEAD_Z` so front/3/4/side views render the photo cutout (suppressing procedural face/hair/ears/eyewear while keeping `DynamicHeadwearLayer` in front of the photo head and `FaceFx3D` reaction symbols strictly on top of both), and `back` view falls back to the procedural back-of-head + hair; verify with `npm run typecheck` and `tests/remotion/` tests

## 5. `/make-video` Workflow, Agent Roles & Documentation

- [x] 5.1 Update `.agents/skills/make-video/SKILL.md` to add the interactive **Photo heads** question in step 0 (documentary only, default illustrated), pass `--photo-heads` to `new-video`, run `npm run -s cut-heads -- videos/<channel>/<slug>` after `fetch-refs` when `PhotoHeads: on`, and handle `--resume` when `refs/` exists without `heads/`; verify skill structure against `tests/agents/agent-files.test.ts`
- [x] 5.2 Update `.claude/agents/researcher.md`, `.claude/agents/art-director.md`, `.claude/agents/scene-director.md`, `.claude/agents/visual-auditor.md`, and `.claude/agents/scene-reviewer.md` to support `PhotoHeads: on` (real-photo sourcing, pre-photography `none` handling, `heads/<id>.png` mapping with back-of-head hair/skin fallback, `appearance.photoHead` wiring, and photo-authenticity/crop audits), then run `npm run sync-agents`; verify with `tests/agents/agent-files.test.ts`
- [x] 5.3 Update `README.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`, and `docs/CHARACTER_BIBLE.md` to document `--photo-heads`, `npm run cut-heads`, `appearance.photoHead`, and the real-photo verification rules; verify doc links and `tests/agents/` pass

## 6. Final Verification

- [x] 6.1 Run `npm run typecheck` and `npm test` and confirm all checks pass with zero regressions on existing illustrated character tests
