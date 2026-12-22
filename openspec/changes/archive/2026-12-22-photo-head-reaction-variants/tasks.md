# Tasks

## 1. Sourcing and cropping

- [x] 1.1 Add a shared variant list and an ID parser that recognises `<id>_<variant>` only when `<id>` is also listed; verify with unit tests covering `jane_doe_happy`, `jane_doe_young` and an unpaired `john_left`
- [x] 1.2 Update `src/cli/fetch-refs.ts` to record `person` and `variant` in `refs/manifest.json`, skip duplicate URLs, and exit zero when only variants fail; verify in `tests/script/fetch-refs.test.ts`
- [x] 1.3 Update `src/cli/cut-heads.ts` to carry `person` and `variant` into `heads/manifest.json`, skip variants without a usable main photo, and exit zero when only variants fail; verify in `tests/cli/cut-heads.test.ts`
- [x] 1.4 Document variant entries and exit behaviour in the `fetch-refs` and `cut-heads` rows of `README.md`, and correct its "never put in the video" wording for photo-head videos; verify the text matches the CLI output

## 2. Script, validation and staging

- [x] 2.1 Add the strict `variants` map to `PhotoHeadSchema` in `src/script/scriptJson.ts`; verify tests accept valid variants and reject unknown names
- [x] 2.2 Extend `photoHeadErrors` in `src/script/checks.ts` to check each variant and name it in errors; verify tests for remote, non-PNG, missing and unlicensed files
- [x] 2.3 Extend `stagePhotoHeads` and the `photoHeadMeta` types in `src/render/types.ts`, `Scene3D.tsx` and `Character2D3D.tsx` with variant metadata; verify in `tests/render/photoHeadAssets.test.ts` that variants are copied, `src` is rewritten and a main-only plan is unchanged
- [x] 2.4 Document `variants` in `docs/SCRIPT_SYNTAX.md` with an example; verify the example parses against the schema

## 3. Renderer

- [x] 3.1 Add the pure photo-selection function (expression, then angle, then main; swap at `headBlend` 0.5; angle mirroring) to `remotion/lib/photoHead.ts`; verify in `tests/remotion/photoHead.test.ts` for every expression, both directions, missing variants and the frames either side of the swap
- [x] 3.2 Update `PhotoHead2D` to preload every photo under one `delayRender`, read the current texture from the cache and fall back to the main photo on failure; verify by rendering a single still just after a swap from a cold start and comparing it with the same frame of a full render
- [x] 3.3 Wire selection into `Character2D3D.tsx`, keeping headwear, symbols and back view unchanged; verify stills of front, side and back views, plus an unchanged still for a character without `variants`
- [x] 3.4 Update `docs/CHARACTER_BIBLE.md` (expression mapping and fallback order) and the photo-head row in `docs/ARCHITECTURE.md`; verify `tests/agents/architecture-doc.test.ts` passes

## 4. Agent workflow

- [x] 4.1 Update `.claude/agents/researcher.md` to look for variants of main people from the same period, never using generated or retouched photos; verify its example lines parse with the task 1.1 parser
- [x] 4.2 Update `.claude/agents/art-director.md` and `scene-director.md` to use only variants in `heads/manifest.json`, repeat them in every matching scene, and avoid implying an undocumented reaction to a real event; verify the example matches the schema
- [x] 4.3 Update `.claude/agents/visual-auditor.md` and `scene-reviewer.md` to compare each wired variant with the main photo for identity, age, expression and crop; verify both name the files to open
- [x] 4.4 Update `.agents/skills/make-video/SKILL.md` (the hand-edited workflow file) so variant failures don't trigger another researcher pass; verify the exit-code instructions match tasks 1.2 and 1.3
- [x] 4.5 Run `npm run sync-agents`; verify `tests/agents/` passes

## 5. Final verification

- [x] 5.1 Render a short local test with one person who has at least two variants, and check each swap frame by frame for blanks, size jumps and neck gaps; do not commit the test video or photos
- [x] 5.2 Run `npm run typecheck` and `npm test`; verify both pass
