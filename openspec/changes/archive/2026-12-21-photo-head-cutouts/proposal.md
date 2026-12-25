# Proposal

## Why

Documentary Shorts about real historical or public figures can benefit from a recognizable collage / photo-cutout look (real cropped faces on our animated 2D bodies) as an optional creative style alongside the default illustrated look. Currently, characters can only render procedural 2D faces, and `fetch-refs` photos are strictly reference-only and never cropped or attachable to the character rig.

## What Changes

- Add an opt-in **Photo heads** choice in `/make-video` (documentary mode only; default `off` = illustrated 2D heads) and a matching `--photo-heads` flag in `npm run new-video` that writes `PhotoHeads: on` to `brief.md`.
- Add real-photo verification and an expanded allowlist of reliable photo sources in `fetch-refs` (adding international government domains, national/war/heritage archives like `iwm.org.uk`, `bundesarchiv.de`, `dp.la`, `filipinaslibrary.org.ph`, `picryl.com`, `openverse.org`, major public/news broadcasters and Philippine news outlets, science/academic institutions, and sports/arts bodies) while rejecting paintings, drawings, illustrations, statues, SVGs, low-res thumbnails, and AI-generated art.
- Add a pure-Node, free, CPU-only prep CLI (`npm run cut-heads -- videos/<channel>/<slug>`) that segments each real person's face + hair silhouette (removing background, neck, and clothing) using local ONNX face parsing + `sharp`, saves transparent RGBA PNGs to `videos/<channel>/<slug>/heads/<id>.png`, and records anchor/aspect/source metadata in `heads/manifest.json`.
- Extend `CharacterAppearanceSchema` in `src/script/scriptJson.ts` with an optional `photoHead` object (`src`, `scale`, `offsetX`, `offsetY`, `flipX`, `outline`, `anchorY`) and validate it in `src/script/checks.ts` (local file existence, PNG format, no remote URLs, licensing check for shared `assets/images/`).
- Add render-time asset staging (`stagePhotoHeads` in `src/render/photoHeadAssets.ts`) for both `npm run video` and `npm run check-scenes`, copying video-local `heads/*.png` into `publicDir/heads/` so Remotion loads them offline via `staticFile(...)`.
- Update `remotion/three/Character2D3D.tsx` to render the cropped photo-head plane on the head bone (inheriting nods, tilts, speech bobbing, and left/right flips; suppressing procedural face/hair/ears while keeping headwear and face FX; and falling back to the illustrated back-of-head when facing fully away).
- Update agent roles (`researcher`, `art-director`, `scene-director`, `visual-auditor`, `scene-reviewer`), `.agents/skills/make-video/SKILL.md`, and docs (`docs/SCRIPT_SYNTAX.md`, `docs/CHARACTER_BIBLE.md`, `docs/ARCHITECTURE.md`, `README.md`), then run `npm run sync-agents`.

**Existing videos:** Existing videos will **not** render differently. `PhotoHeads` defaults to `off`, and `appearance.photoHead` is optional; any script without `photoHead` renders identically to today.

## Capabilities

### New Capabilities
- `character-photo-head-cutouts`: End-to-end opt-in support for real-life photo-head cutouts on 2D articulated characters — including `/make-video` selection, real-photo verification, automated face-and-hair silhouette cropping (`cut-heads`), script schema & validation, offline render staging, and Three.js character head rendering.

### Modified Capabilities
<!-- None: existing illustrated character specs remain unchanged when photoHead is omitted. -->

## Impact

- **CLI & Prep:** `src/cli/new-video.ts`, `src/cli/fetch-refs.ts`, new `src/cli/cut-heads.ts`, `package.json` (`cut-heads` script, direct `sharp` dependency).
- **Schema & Validation:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `src/render/types.ts`, `src/render/plan.ts`.
- **Render Staging & Three.js:** new `src/render/photoHeadAssets.ts`, `src/cli/video.ts`, `src/cli/check-scenes.ts`, `remotion/three/Character2D3D.tsx`.
- **Agent Workflow & Docs:** `.agents/skills/make-video/SKILL.md`, `.claude/agents/{researcher,art-director,scene-director,visual-auditor,scene-reviewer}.md` (+ `npm run sync-agents`), `README.md`, `docs/{ARCHITECTURE,SCRIPT_SYNTAX,CHARACTER_BIBLE}.md`.
- **No paid APIs or render-time network calls:** Face-parsing ONNX model downloads once into `.cache/` at prep time (`cut-heads`), matching Whisper/Kokoro caching; rendering is 100% offline and CPU-friendly.
