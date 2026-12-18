# Proposal

## Why

StoryboardCrew already renders 2D articulated characters inside true 3D Three.js environments with 2-bone IK, easing curves, and post-processing, but scenes can still feel repetitive when shots hold wide framing too long, transition via flat crossfades, or lack punchy camera/lighting reveals and 2D motion accents. Integrating the free, pure-code cinematic camera moves, 6-beat shot grammar, 3-second progression pacing check, 3D portal push-throughs, radial lighting waves, close-up eye-glance acting, comic/CRT overlays, and whiteboard stroke reveals gives directors significantly stronger visual retention while keeping the entire pipeline 100% free, open-source, and CPU-friendly.

**Impact on existing videos:** Existing videos will **not** render differently. Every new camera move, set-piece shape, lighting wave, eye-glance field, overlay/CRT flag, and template is strictly opt-in, and the new >3s static-dwell check emits a non-blocking warning only.

## What Changes

- **Accordion & Portal 3D Camera Moves**: Add `whip-push-in`, `whip-pull-out`, and `portal-push-through` to `Camera3dSchema` and `remotion/lib/camera3d.ts` with `easeOutBack` / `easeInOutCubic` curves, paired with automatic subtle `swish` Foley cues in `src/render/sfx.ts`.
- **6-Beat Cinema Shot Grammar & >3s Static-Hold Warning**: Document the 6-beat cinema framing rhythm (World-Before-Faces, Macro Prop Contact, Waist/Chest-Up MCU behind foreground occluders, OTS 2-shot, Anticipation → Action → ECU climax, Grand Pull-Back) in `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), and add a warning in `src/script/checks.ts` when a scene holds unchanged camera framing, actor action, and prop/lighting state longer than `alive_layer.max_static_s`.
- **Animated 3D Hinged Portal Doors**: Add `shape: "portal-doors"` to `SET_PIECE_SHAPES` and `remotion/three/SetPieces.tsx` with configurable `openAtPct` / `openDurationPct` timing so left and right 3D door leaves swing open smoothly for camera push-throughs.
- **Scene-Level Radial Lighting / Mood Wave**: Add an optional `lightingWave` spec on `Scene3dSchema` (`toMood`, `origin`, `atWord`/`atPct`, `durationSec`) that smoothly propagates a target lighting mood and radial glow wave outward from a 3D world origin.
- **Close-Up Eye-Glance Micro-Acting**: Add optional `eyeGlance` (target coordinates or directional offset + timing) on `CharacterSpecSchema` so close-up characters can deliberately glance toward props or speakers before acting/speaking, alongside crisp `~140ms` blinks.
- **Comic Motion FX, Opt-In Retro CRT Overlay & Whiteboard Stroke Template**:
  - Add `comic_burst` (12-ray expanding starburst) and 24fps-stepped dynamic `speed_lines` in `remotion/fx/FxOverlay.tsx`.
  - Add an opt-in retro CRT broadcast overlay (`render_flags.crt_finish` in `channels/<id>/style_bible.yaml` and per-scene `crt` toggle) with RGB chromatic shift, subtle scanlines, curved bezel, and 2-frame horizontal sync micro-twitch on cuts, composited beneath clean captions.
  - Add a deterministic SVG `stroke-dashoffset` `whiteboard-sketch` 2D template (`remotion/templates/`) for single-pen diagram/label reveals.

## Capabilities

### New Capabilities
- `cinematic-overlays-and-whiteboard`: Deterministic 2D comic motion FX (`comic_burst` and stepped `speed_lines`), opt-in retro CRT broadcast post-overlay (gated behind `render_flags`), and a single-pen stroke-by-stroke `whiteboard-sketch` 2D template.
- `cinema-shot-grammar-and-pacing`: 6-beat cinema shot-variety guidance for `scene-director` and a deterministic static-dwell warning in script validation when a scene remains visually unchanged beyond `alive_layer.max_static_s`.

### Modified Capabilities
- `cinematic-camera-physics`: Add `whip-push-in`, `whip-pull-out`, and `portal-push-through` 3D camera moves with `easeOutBack` / `easeInOutCubic` curves and automatic `swish` SFX cues.
- `cinematic-3d-lighting`: Add optional scene-level `lightingWave` radial mood/illumination propagation radiating from a 3D world origin.
- `character-facial-animation`: Add scriptable targeted `eyeGlance` pupil/eye offsets for deliberate close-up micro-acting alongside smooth blinks.
- `parametric-3d-shapes`: Add `shape: "portal-doors"` animated hinged double-door set piece in `SET_PIECE_SHAPES` and `SetPieces.tsx`.

## Impact

- **Schema & Checks**: `src/script/scriptJson.ts`, `src/script/checks.ts`, `src/config/styleBibleTypes.ts`, `remotion/lib/styleBible.ts`, `channels/<id>/style_bible.yaml`.
- **Render Plan & SFX**: `src/render/plan.ts`, `src/render/types.ts`, `src/render/sfx.ts`, `src/render/templateProps.ts`.
- **Remotion 3D & 2D Drawing**: `remotion/lib/camera3d.ts`, `remotion/lib/lighting.ts`, `remotion/lib/actor3d.ts`, `remotion/three/SetPieces.tsx`, `remotion/three/Environments.tsx`, `remotion/three/Vfx3D.tsx`, `remotion/three/Character2D3D.tsx`, `remotion/fx/FxOverlay.tsx`, `remotion/templates/WhiteboardSketch.tsx`, `remotion/templates/index.ts`, `remotion/Short.tsx`.
- **Roles & Docs**: `.claude/agents/scene-director.md` (plus `npm run sync-agents`), `README.md`, `docs/ARCHITECTURE.md`, `docs/SCRIPT_SYNTAX.md`, `config/templates.json`.
- **Tests**: Unit tests in `tests/` covering new camera math, portal door kinematics, lighting wave interpolation, eye-glance math, CRT/comic overlay determinism, whiteboard stroke schedule, static-dwell warning, and agent sync.
