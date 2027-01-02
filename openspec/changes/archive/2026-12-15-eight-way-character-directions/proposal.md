# Proposal

## Why

2D characters in 3D scenes currently only support 4-way facing (`front`, `left`, `right`, `back`) and only resolve their visual profile from the 2D screen plane, ignoring the 3D camera angle. As a result, characters cannot face or walk diagonally (`front-left`, `front-right`, `back-left`, `back-right`), lack back-three-quarter views entirely, and stay locked to a single flat view when a 3D camera orbits or cuts to an angled shot around them.

## What Changes

- Extend `CharacterFacingSchema` in `src/script/scriptJson.ts` (character initial `facing`, choreography waypoint `facing`, and reaction beat `facing`) from 4 directions to all 8 compass directions: `front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`.
- Add a `facingMode` option (`"world"` default vs `"screen"` override) on `CharacterSpecSchema` so 2D characters in 3D scenes automatically resolve which of the 8 directional views is visible based on the horizontal angle between the character's world-space heading and the active 3D camera position (classic HD-2D / 8-way billboard sprite behavior), while preserving a screen-locked escape hatch when needed.
- Add full procedural `back-three-quarter` (`back-left` / `back-right`) character geometry, limb layering, head/hair/ear/hat/footwear silhouettes, and clothing/accessory rendering in `Character2D3D`, `ProfileParts`, `profileShapes`, `clothing`, and `CharacterAppearanceLayers`, alongside explicit `front-left`/`front-right` (front 3/4) and `left`/`right` (pure side) views.
- Upgrade diagonal choreography, `keepGoing` carry-over, and 8-sector turn easing (`viewWhileTurning`) so characters moving or turning diagonally step cleanly through adjacent 8-way octants (deterministically from the frame number).
- Update 3D camera integration (`sceneCamera.ts` looking-room `facingSign`, `Scene3D.tsx` reach/sprint/mount/dust directions, and `Character2D3D` rim-lighting/gaze projection) to handle all 8 directions cleanly.
- Update `.claude/agents/scene-director.md` (and sync via `npm run sync-agents`) and `docs/` (`SCRIPT_SYNTAX.md`, `ARCHITECTURE.md`) to document the 8-way facing values and `facingMode`.

### Impact on Existing Videos
- **Front-facing and head-on camera scenes** (camera roughly on `+Z` facing `-Z` with cardinal `front`/`back`/`left`/`right` characters): render identically, except that diagonal choreography waypoints (`|dx|` and `|dz|` both significant) now face diagonally (`front-left`, `front-right`, `back-left`, `back-right`) instead of snapping to 4-way cardinal directions.
- **Orbiting or strongly angled 3D camera scenes** (`orbit`, `drone-orbit`, `dolly-arc-settle`, `hero-reveal`, `over-the-shoulder`, `side-track`): **will render differently** because characters now automatically switch through the 8 directional views as the camera moves around them (rather than staying permanently front-facing). Setting `facingMode: "screen"` restores screen-locked behavior for any character where that is desired.

## Capabilities

### New Capabilities
- `character-eight-way-directions`: 8-way directional facing (`front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`), procedural `back-three-quarter` rig geometry, diagonal movement and 8-sector turn transitions, and automatic 3D camera-relative view resolution with screen-locked override.

### Modified Capabilities
- `character-side-views`: Extend directional view requirements from 4-way screen-plane facing to 8-way facing (including explicit `front-left`/`front-right` and `back-left`/`back-right`), camera-relative view selection, and 8-octant turn transitions.
- `character-clothing-profiles`: Extend `ClothingView` and garment/belt/accessory profile rules to support `back-three-quarter` (`back-left` and `back-right`) views alongside `front`, `three-quarter`, `side`, and `back`.

## Impact

- **Schema & validation:** `src/script/scriptJson.ts`, `src/script/carryOver.ts`, `src/script/checks.ts`.
- **Pure math & layout (`remotion/lib/`, Node-safe):** `remotion/lib/actor3d.ts`, `remotion/lib/profileShapes.ts`, `remotion/lib/clothing.ts`, `remotion/lib/sceneCamera.ts`, `remotion/lib/camera3d.ts`.
- **3D/2D rendering (`remotion/three/`):** `remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`, `remotion/three/CharacterAppearanceLayers.tsx`, `remotion/three/Scene3D.tsx`.
- **Dependencies:** Zero paid or external runtime dependencies required; all 8-way angle math and procedural 2D shapes run in pure TypeScript + existing `three` (free/OSS, CPU-only, deterministic).
- **Agents & docs:** `.claude/agents/scene-director.md` (synced via `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and unit tests under `tests/remotion/` and `tests/script/`.
