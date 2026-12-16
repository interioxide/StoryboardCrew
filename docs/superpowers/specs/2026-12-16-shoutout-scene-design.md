# Shoutout Scene Design

## Intent & Why
Allow the creator to include a dedicated, spoken **shoutout scene** showcasing a user-provided screenshot of a social media profile (e.g., a viewer, commenter, or supporter) using the same festive visual atmosphere as the channel outro, without channel branding clutter or captions.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Support an optional `## Shoutout` narration section in `script.md` and a first-class `role: "shoutout"` scene with `template: "shoutout"` in `script.json`.
  - Render the exact outro background (`OutroBackdrop` dark vignette + warm spotlight + `OutroVfxLayer` rotating rays, sparkles, drifting motes) with the provided profile screenshot centered cleanly in a framed card, supporting both `9:16` and `16:9`.
  - Voice the shoutout script normally via TTS while hiding captions, scrims, watermark, channel logo, Follow button, and Like/Share/Bell badges.
  - Stage the provided screenshot image automatically from `videos/<channel>/<slug>/` during `npm run video` and `npm run check-scenes`.
  - Enforce **manual via prompt only** across all AI agent instructions so shoutouts are never auto-inserted.
- **Non-Goals:**
  - Fetching profile screenshots or avatars from the internet at render time (must stay 100% offline/local).
  - Auto-generating shoutouts or adding a channel-level "always include shoutout" config.
- **Anti-Goals:**
  - Showing channel logo, Follow pill, Like/Share/Bell row, or captions on a shoutout scene.
  - Breaking existing `captions-only` / `cinematic` mode or failing validation because a shoutout lacks `scene3d`, `geoMap`, or documentary `Sources:`.

## Constraints
- Free & open-source, offline-only rendering (Remotion + local files in `publicDir`).
- `remotion/` may only `import type` from `src/`.
- Deterministic frame-based animation (no `Math.random()`).
- Update docs (`docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`) and run `npm run sync-agents` + `npm test` + `npm run typecheck`.

## Approaches Considered
1. **First-class `role: "shoutout"` + `shoutout` template + optional `## Shoutout` in `script.md` (Chosen):**
   - Cleanly separates shoutouts from story beats; mirrors `outro` behavior across `scriptMd.ts`, `scriptJson.ts`, `checks.ts`, and `Short.tsx` without special-casing `body` scenes everywhere.
2. **Keep `role: "body"` + `shoutout` template + `Cta: shoutout` beat marker:**
   - Smaller `scriptMd.ts` diff and easier mid-video placement in `script.md`, but mixes shoutouts into story beats and scatters `role === "outro" || template === "shoutout"` checks across the codebase.

## Decided Design
- **Script (`src/script/scriptMd.ts`):**
  - Parse optional `## Shoutout` section into `ParsedScript.shoutout: string | null`.
  - Include `shoutout` in `narrationHash` and total word count / speech measurement when present; no `Sources:` line required.
- **Schema & Template (`src/script/scriptJson.ts`, `config/templates.json`, `src/render/templateProps.ts`):**
  - Add `"shoutout"` to `SceneSchema.role`: `z.enum(["hook", "body", "shoutout", "outro"])`.
  - Register `"shoutout"` template with `templateProps: { image?: string, images?: string[], title?: string }` (at least one of `image` or non-empty `images` required; each entry is a filename/path relative to `videos/<channel>/<slug>/`, e.g. `"shoutout-1.png"`).
- **Renderer (`remotion/templates/CallToAction.tsx`, `remotion/templates/Shoutout.tsx`, `remotion/templates/index.ts`, `remotion/Short.tsx`):**
  - Export `OutroBackdrop`, `OutroVfxLayer`, `OutlinedText`, and `Colors` from `CallToAction.tsx`.
  - Create `Shoutout.tsx` rendering `OutroBackdrop` + `OutroVfxLayer` + a spring-animated framed card displaying `<Img src={staticFile(...)} />` (`objectFit: "contain"`, responsive sizing for `9:16` and `16:9`), cycling sequentially across `images` evenly over the scene's duration (with a fresh pop-in on each screenshot), plus an optional `OutlinedText` heading if `templateProps.title` is set. No logo, no Follow button, no SocialActionRow.
  - In `Short.tsx`, treat `scene.role === "shoutout"` like `outro`: always render the template (even in `cinematic` / `captionsOnly` mode) and omit captions, caption scrim, headline scrim, on-screen overlays, and watermark.
- **Staging (`src/cli/video.ts`, `src/cli/check-scenes.ts`):**
  - Before rendering, find any scene with `template === "shoutout"` (or `role === "shoutout"`), resolve each `image` / `images[]` entry against the video folder `videos/<channel>/<slug>/` (falling back to absolute path if given), copy each into `<publicDir>/shoutouts/<safeName>`, and set the staged static paths on the plan's `scene.templateProps` so `staticFile(...)` loads them cleanly.
- **Validation (`src/script/checks.ts`):**
  - Exempt `role: "shoutout"` from requiring `scene3d` or `geoMap`, from documentary `Sources:` / `sourceCredit` checks, and from `outro` last-scene constraints.
  - Verify `role: "shoutout"` uses `template: "shoutout"` (and `templateProps.image` is present).
- **AI Roles & Docs (`.claude/agents/`, `docs/`):**
  - Document in `scriptwriter.md`, `script-auditor.md`, `scene-director.md`, `scene-reviewer.md`, and `visual-auditor.md` that shoutout scenes are **strictly manual via prompt only** (only added when the owner explicitly asks for a shoutout and supplies the profile screenshot image).
  - Run `npm run sync-agents` and update `docs/SCRIPT_SYNTAX.md` and `docs/ARCHITECTURE.md`.

## Left to the Builder
- Exact card border/shadow/radius styling, subtle pop-in spring curve, and responsive max-width/max-height bounds for portrait vs landscape screenshots.
- Unit tests covering `parseScriptMd`, `checkScriptJson`, `templateProps`, and image staging helper.
