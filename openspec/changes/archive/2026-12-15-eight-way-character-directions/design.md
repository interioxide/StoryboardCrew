# Design

## Context

See `proposal.md` for motivation and scope.

Currently, 2D characters render in 3D scenes via `Character2D3D.tsx` inside a Y-axis cylindrical billboard (`billboardYaw(camPos, charPos)`). Facing is restricted to a 4-value enum (`"front" | "left" | "right" | "back"`) in `src/script/scriptJson.ts` and a 4-mode layout (`"front" | "three-quarter" | "side" | "back"`) in `remotion/lib/actor3d.ts`. Three-quarter and side views are inferred implicitly from `facing` + `moveMode`, `back-three-quarter` does not exist, and `Character2D3D.tsx` never combines the character's world orientation with the 3D camera's azimuth.

Hard constraints (see `AGENTS.md`):
- Free & open-source, CPU-only, zero render-time network calls.
- `remotion/lib/` modules imported by `src/` (`actor3d.ts`, `sceneCamera.ts`, `camera3d.ts`) must remain free of React and browser globals.
- Every frame must be computed purely from the frame number (Remotion renders frames out of order).

## Goals / Non-Goals

**Goals:**
- Represent all 8 compass directions (`front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`) uniformly across schema, actor evaluation, carry-over, camera framing, and 2D-in-3D rendering.
- Resolve the visible 1-of-8 view automatically from the 3D camera azimuth relative to the character's world heading (`facingMode: "world"`, default), with a `"screen"` override to lock facing to the billboard plane.
- Deliver full procedural `back-three-quarter` (`back-left` / `back-right`) art (head, ear, hair, eyewear/headwear, torso, limbs, footwear, clothing, accessories, held props) using the same right-drawn + horizontal-mirror convention as `side` and `three-quarter`.
- Smoothly ease turns around the full 360° circle without snapping across octants, purely from the frame number.

**Non-Goals:**
- External raster sprite-sheet / atlas loading (PNG/JSON sprite packs) — characters remain procedural articulated rigs in `Character2D3D.tsx`.
- Vertical pitch sprites (top-down / bottom-up character art) — billboard yaw remains cylindrical on the Y axis.
- Replacing 3D instanced crowds (`Crowd3D.tsx`) or 3D animals (`Animals3D.tsx`).

## Decisions

### 1. Zero-dependency pure TypeScript + existing `three`
We do not add a third-party sprite library. The directional math (8-sector quantization, circular shortest-arc averaging, world-to-camera azimuth delta) is ~80 lines of pure TypeScript in `remotion/lib/actor3d.ts`, and all new `back-three-quarter` silhouettes use the existing `CatmullRomCurve3` / `ShapeGeometry` pipeline in `remotion/lib/profileShapes.ts` and `remotion/three/ProfileParts.tsx`.
- *Alternative considered:* External 2D sprite/billboard library (e.g., `three-spritetext` / PixiJS / custom shader atlas). Rejected because our characters are articulated multi-part procedural rigs with live expressions, limb kinematics, and dynamic clothing layers rather than static bitmap frames.

### 2. Right-handed world-yaw convention & camera-relative octant math
Using Three.js's existing `billboardYaw(camPos, charPos) = atan2(camPos.x - charPos.x, camPos.z - charPos.z)` (where camera on `+Z` looking at origin has `camYaw = 0`):
- Map each of the 8 facings to a world heading yaw (`facingToYaw`, direction the character's chest points in world XZ):
  - `front`: `0` (`0°`)
  - `front-right`: `+π/4` (`+45°`)
  - `right`: `+π/2` (`+90°`)
  - `back-right`: `+3π/4` (`+135°`)
  - `back`: `π` (`180°`)
  - `back-left`: `-3π/4` (`-135°`)
  - `left`: `-π/2` (`-90°`)
  - `front-left`: `-π/4` (`-45°`)
- Compute camera-relative facing angle: `relYaw = wrapPi(charWorldYaw - camYaw)`.
  - Example check: Character faces `front` (`0`). Camera orbits to `+X` (`camYaw = +π/2`, looking toward `-X`, so camera-right is `-Z` and `+Z` is camera-left). `relYaw = -π/2` → `left`. Camera at `-X` (`camYaw = -π/2`) → `relYaw = +π/2` → `right`. Camera at `-Z` (`camYaw = π`) → `relYaw = π` → `back`.
- Quantize `relYaw` into 8 equal 45° octants (`Math.round(relYaw / (π/4))` wrapped to `[-3..4]`) via `yawToFacing(relYaw)`.
- When `spec.facingMode === "screen"`, skip subtracting `camYaw` and use `charWorldYaw` directly as the screen-plane facing.
- *Alternative considered:* Opt-in `facingMode: "world"` defaulting to `"screen"`. Rejected per owner decision so orbiting/angled 3D cameras automatically look 3D-consistent out of the box, with `"screen"` available as an explicit override.

### 3. Five procedural profile modes + horizontal mirroring
Extend `CharacterProfileMode` and `ClothingView` from 4 modes to 5:
- `"front"` (`front`)
- `"three-quarter"` (`front-left` mirrored, `front-right` canonical; also standing cardinal `left`/`right` when not performing a side-view locomotion/work action, preserving existing standing-conversation expressiveness)
- `"side"` (`left` mirrored, `right` canonical — locomotion, mounted riding, side-view actions, and camera-relative side angles)
- `"back-three-quarter"` (`back-left` mirrored, `back-right` canonical — new)
- `"back"` (`back`)

For `back-three-quarter` (canonical `back-right`, `dir = +1`, mirrored via `flip = -1` for `back-left`):
- **Head (`HEAD_OUTLINES["back-three-quarter"]`):** Rounded rear cranium angled slightly toward `+X` with a subtle far-cheek edge, no eyes/nose/mouth/facial-hair, trailing near ear positioned on the back-left of the skull (`-X`), and rear hair/hat contours wrapping over the crown and nape.
- **Torso & clothing (`torsoScaleX ≈ 0.82`):** Uses `back` rear garment details (hoodie hood, blazer center-back vent, kimono obi bow, apron tie, scarf wrap, bahag rear flap, rear trouser pockets) with horizontal anchor offset shifted slightly toward the rear spine (`-0.08 * dir`), no front lapels/buttons/belt buckle.
- **Limbs & props:** Near arm (`leftArm` when `back-right`) layers in front (`z > 0`) with dorsal hand art (`forceBackHands: true`); far arm layers behind torso (`z < 0`); held props sit behind the torso (`heldPropBehindTorso: true`) for the far hand and at side-rear clearance for the near hand; feet point slightly away/sideways (`footDir = dir`).

### 4. Circular 360° turn easing (frame-deterministic)
Replace the 1D scalar `turnTarget` (`[-0.85, +0.85]`) in `evaluateActor3d` with a 2D unit-vector box filter over the last `TURN_EASE_FRAMES` frames:
- Sum `(cos(yaw_k), sin(yaw_k))` across `k = 0 .. TURN_EASE_FRAMES - 1` from `evaluateActor3dCore(spec, max(0, frame - k), ...)`.
- If the vector sum magnitude is near zero (exact 180° opposite flip), apply a deterministic clockwise tie-breaker (`+ε` perpendicular offset) so a `front` → `back` turn always passes smoothly through `front-right` → `right` → `back-right` → `back` instead of stalling or snapping.
- Store `facingYaw` (smoothed world heading in radians) on `Actor3dState` alongside `facing` (discrete 8-way target). At render time, `viewWhileTurning` subtracts `camYaw` (when `facingMode !== "screen"`) from `facingYaw` and quantizes to the active 1-of-8 view, naturally handling both character turns and camera orbits in one unified formula.

### 5. Diagonal auto-facing and 3D scene/camera integration
- **Choreography & `keepGoing` (`remotion/lib/actor3d.ts`):** Replace the 4-way `Math.abs(dz) > Math.abs(dx) * 1.3` heuristic with `yawToFacing(Math.atan2(dx, dz))` whenever `Math.hypot(dx, dz) > 0.08`.
- **Horizontal sign helper (`facingHorizontalDir(facing)`):** Returns `-1` for `front-left`/`left`/`back-left`, `+1` for `front-right`/`right`/`back-right`, `0` for `front`/`back`. Reused by `sceneCamera.ts` (`facingSign` for looking-room framing), `Scene3D.tsx` (partner reach, mount yaw, sprint dust), and `Character2D3D.tsx` (rim lighting, tool grip, clap/kneel/lying direction).
- **Mounted riders (`Scene3D.tsx`):** `mountRiderTransform` uses continuous `horseYaw` aligned with the 8-way travel/facing direction (`facingToYaw`), while keeping rider-leg depth clearance consistent.

## Risks / Trade-offs

- **[Risk] Existing orbiting-camera scenes change visually when characters auto-rotate** → Mitigation: Document clearly in `proposal.md`, `SCRIPT_SYNTAX.md`, and `scene-director.md`; provide `facingMode: "screen"` on `CharacterSpecSchema` so any character needing screen-locked presentation can opt out with one field.
- **[Risk] Standing cardinal `left`/`right` vs camera-relative `left`/`right` ambiguity** → Mitigation: Distinguish explicit/standing 3/4 (`front-left`/`front-right`) from true 90° side (`left`/`right`) cleanly: when a character is stationary with `facing: "left" | "right"` and viewed from head-on (`camYaw ≈ 0`), preserve the existing `character-side-views` standing 3/4 behavior unless `moveMode`/action requires side profile; when viewed at ~90° via camera orbit (`|camYaw|` near `90°`), render full `side` profile so an orbiting camera sees a true 360° turnaround (`front` → `front-right` → `right` → `back-right` → `back` → `back-left` → `left` → `front-left`).
- **[Risk] `CharacterAppearanceLayers.tsx` has many garment/hair/headwear branches expecting 4 views** → Mitigation: Map `back-three-quarter` cleanly through a shared `ClothingView` helper (`isRearView(view)`) so every garment automatically gets valid rear rendering first, then refine spine shift and silhouette width in `TorsoFit` / `lowerGarmentScale` / `beltBuckleWidth`.
- **[Risk] Lying/sleeping actions expect side profile** → Mitigation: Keep existing `isLyingAction` override (`Character2D3D.tsx`) taking precedence over camera-relative 8-way switching so horizontal bodies never flip upside-down during crane/orbit shots.

## Migration Plan

1. No breaking schema changes: all existing 4-way `facing` values (`"front"`, `"left"`, `"right"`, `"back"`) remain valid members of the expanded 8-way enum, and `facingMode` is optional with default `"world"`.
2. Rollback is straightforward: revert the commit(s); no persisted database or asset format migrations are required.
