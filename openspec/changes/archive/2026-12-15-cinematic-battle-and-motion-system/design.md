# Design

## Context

See [proposal.md](./proposal.md) for motivation. This codebase splits planning (`src/` in Node) from browser-pure rendering (`remotion/` in React Three Fiber + Three.js), connected by `script.json` (`src/script/scriptJson.ts`) and `render/plan.json` (`src/render/plan.ts`). All rendering must remain 100% deterministic from `frame` / `worldFrame`, CPU-only friendly, and zero-network at render time. Pure math modules in `remotion/lib/` are shared between `remotion/` and `src/` (validator/plan) and unit-tested in Node via Vitest.

## Goals / Non-Goals

**Goals:**
- Deliver a realistic procedural 3D `EquineRig` for horses with optional warhorse tack (`saddle`, `bridle`, `bardingColor`).
- Support mounted 2D characters (`mount` on `CharacterSpec`) synchronized to a 3D horse's gallop bounce, pitch, and facing direction.
- Support archers (`draw_bow`, `loose_arrow`, `mounted_archery`) and deterministic 3D ballistic projectiles (`scene3d.projectiles` for arrows, bolts, bullets, cannonballs, spears) with trails and impact bursts.
- Support cinematic `follow-projectile` camera tracking and velocity-coupled runner follow-through inertia.
- Permanently fix side-view arm fusion/connection by enforcing far-arm behind-torso Z-ordering during side-view locomotion, far-limb depth shading, and refined side-view deltoid alignment.
- Enforce realistic battle cast density in `src/script/checks.ts` and `.claude/agents/scene-director.md`.
- Improve away-from-position / depth-retreat running kinematics with forward lean, heel-kick push-off, acceleration curves, and footstep dust.

**Non-Goals:**
- No external paid 3D asset stores, physics engines (Rapier/Cannon), or GPU-only compute shaders.
- No rigid-body ragdoll collision or cloth simulation; all motion stays analytical/kinematic and frame-order independent.
- No changes to existing narration/TTS pipelines or `videos/` folders.

## Decisions

### 1. Dedicated `EquineRig` in `remotion/three/Animals3D.tsx` + `remotion/lib/animal3d.ts`
- **Decision:** Branch `species === "horse"` out of the generic `QuadrupedRig` into a dedicated `EquineRig` component (reusing `Inked`, `SurfaceMaterial`, and `getOrganicTexture`), with:
  - Barrel chest, muscular hindquarters, and deep sloped shoulders (`lathe` / sculpted multi-capsule torso).
  - Tall arched muscular neck (`2-segment` curved neck rising at ~45°–55° with animated head-nod).
  - Elongated tapered equine head (flat forehead, sloped nasal bridge, sculpted jaw/cheekbones, flared nostrils, pointed forward-swiveling ears).
  - Dorsal flowing mane crest (multi-tuft ridged crest along the upper neck + forelock between ears, replacing the spherical lion-mane ruff!).
  - Slender 3-segment legs (muscular upper thigh/forearm, distinct knee/hock joint, thin cannon bone, fetlock, dark tapered hoof grounded cleanly at `y = 0`).
  - Flowing curved horsehair tail (`2–3` layered tapering locks with gallop sway).
  - Optional tack sub-group (`saddle`, `bridle`, `reins`, `bardingColor` cloth caparison) used automatically when mounted or when specified on `Animal3dSpec`.
- **Alternatives considered:** Importing an external `.glb` horse — rejected as primary path because procedural `EquineRig` guarantees exact ink outlines, PBR harmony, deterministic articulated gallop legs, and exact saddle anchor height for mounted 2D riders.

### 2. First-Class Cavalry via `CharacterSpec.mount`
- **Decision:** Add optional `mount: { species: "horse", color?: string, tack?: boolean, bardingColor?: string, saddleColor?: string }` to `CharacterSpecSchema` in `src/script/scriptJson.ts`.
  - Add pure helper `mountRiderTransform(horseKin, facingDir, scale)` in `remotion/lib/animal3d.ts` returning exact saddle `[x, y, z]`, vertical gallop bounce `dy`, and pitch `rotZ` so `Character2D3D` and `EquineRig` share one source of truth.
  - In `Scene3D.tsx`, when a character has `mount`, render `EquineRig` at the character's evaluated `[x, y, z]` and travel yaw, then render `Character2D3D` elevated by `saddleY + horseBounceY` with `isMounted = true` (legs bent in stirrup riding posture `ride_mount`, `cavalry_charge`, or `mounted_archery`, far leg tucked behind the horse's barrel via `hideFarLeg = true` in side view).
  - Deterministic per-id gallop phase offset (`hashId(id) * 6.28`) prevents robotic synchronized bobbing across cavalry formations.
- **Alternatives considered:** Manually pairing a separate `animals[]` horse with a `characters[]` rider — rejected because choreography, obstacle avoidance, and camera `followTarget` would easily desync.

### 3. Deterministic Ballistic Projectile System (`remotion/lib/projectiles.ts` + `remotion/three/Projectiles3D.tsx`)
- **Decision:** Add optional `projectiles: z.array(ProjectileSpecSchema).max(16)` to `Scene3dSchema`:
  - Each entry supports single shot or volley (`id`, `kind: "arrow" | "bolt" | "bullet" | "cannonball" | "spear"`, `from: [x,y,z]`, `to: [x,y,z]`, `arcHeight`, `atWord` / `atPct`, `durationPct`, `count` (1–24), `spread`, `color`, `trailColor`, `impactVfx: "dust" | "sparks" | "explosion" | "stick" | "none"`).
  - `src/render/plan.ts` resolves `atWord` → `atPct` deterministically (keeping all timing in `plan.ts`).
  - `evaluateProjectile(spec, scenePct, index)` in `remotion/lib/projectiles.ts` computes exact position `P(t) = lerp(from, to, t) + [0, 4 * arcHeight * t * (1 - t), 0]`, instantaneous tangent velocity `V(t) = dP/dt`, yaw/pitch quaternion, trail points `[P(t - k*dt)]`, and impact state (`t >= 1`).
  - `Projectiles3D.tsx` renders crisp stylized 3D arrows (wooden shaft, steel arrowhead, fletching), bullets (brass slug + bright tracer ribbon), cannonballs (dark iron sphere + billowing smoke trail), and spears, plus impact stick/burst VFX.
  - Era gate in `src/script/era.ts`: `bullet` requires `industrial+`, `cannonball` requires `colonial+` (or `medieval+` for early black-powder), while `arrow`/`bolt`/`spear` are valid in all eras.
  - SFX in `src/render/sfx.ts`: auto-schedule bow twang / arrow whoosh / gunshot / cannon boom at projectile launch `atPct`.

### 4. Cinematic `follow-projectile` Camera & Runner Follow-Through (`remotion/lib/camera3d.ts` & `sceneCamera.ts`)
- **Decision:**
  - Add `"follow-projectile"` to `Camera3dSchema` and optional `followProjectile?: string` to `Scene3dSchema` and `CameraShotSchema`.
  - In `sceneCamera.ts`, when `sh.camera === "follow-projectile"` (or `sh.followProjectile` is set), look up the projectile by `id` in `scene3d.projectiles` and evaluate `evaluateProjectile(spec, scenePct, 0)` (lead projectile of a volley):
    - Place the camera offset laterally and slightly behind the velocity tangent (`pos = P(t) - normalize(V(t)) * trailDist + sideOffset + [0, liftY, 0]`) looking slightly ahead along `P(t + lookAheadDt)`, with gentle speed banking and smooth settle onto `to` for `t >= 1`.
    - If projectile is not yet launched (`t < 0`), hold smoothly near `from` anticipating launch; if id is missing, fall back cleanly to default scene framing.
  - For runner follow-through on `follow-actor` / `chase-actor` / `side-track`: extend `dampedTargetPos` in `sceneCamera.ts` with a multi-tap trailing inertial kernel (e.g., 5 deterministic sample taps back in time) plus subtle speed-proportional dolly pull-back when `speed > 1.8 u/s`, so when a runner accelerates away or stops abruptly, the camera glides with cinematic momentum and feathers to rest.

### 5. Side-View Arm & Body Separation Fix (`remotion/lib/actor3d.ts` & `remotion/three/Character2D3D.tsx`)
- **Decision:** Address the exact root cause visible in the reference screenshot (`young_liu_shan` walking right while triggering `beg_plead`):
  - **Root cause:** `FRONT_OF_CHEST_TWO_HAND_ACTIONS` (`bothArmsFront = true`) forced the far arm to `z = +0.062` (IN FRONT of the torso) even while `moveMode` was `"walk"` or `"sprint"` in full side view (`isSide = true`). While walking/running, the arms swing in opposite directions across the same shoulder X, causing the two identical-color sleeves to cross directly on top of the front chest and fuse visually into one connected shape.
  - **Fix 1 (Locomotion Z-separation):** In `profileLayout` (`remotion/lib/actor3d.ts`), when `isSide === true` and `moveMode === "walk" || moveMode === "sprint"`, ALWAYS place the far arm behind the torso (`farArmZ = -0.055`), even if the current/blending action is in `FRONT_OF_CHEST_TWO_HAND_ACTIONS`. Keep `bothArmsFront` active only when stationary (`moveMode === "stand"`) or in `three-quarter` view (and for `ride_moto` where both hands grip handlebars ahead of the torso).
  - **Fix 2 (Far-limb depth shading):** In `Character2D3D.tsx`, when `profile.isSide` is true, darken the far arm's sleeve & hand color by ~12% (`shadeHex(color, 0.88)`) and the far leg by ~10% (`shadeHex(trouserColor, 0.90)`). This classic 2D animation depth-cue guarantees that even when near and far arms cross in silhouette, they never visually merge into one connected mass.
  - **Fix 3 (Stationary two-hand side offset):** When `isSide === true` and `moveMode === "stand"` with `bothArmsFront === true`, separate `leftArmZ` (`0.078`) and `rightArmZ` (`0.056`) cleanly and keep `blendShoulder = false` on side-view arms so each sleeve has a crisp closed ink outline.

### 6. Realistic Away-Running Animation (`remotion/lib/actor3d.ts` & `remotion/three/Character2D3D.tsx`)
- **Decision:**
  - Enhance `evaluateActor3d` / `evaluateActorPose` for `moveMode === "sprint"` (and `charge` / `run_panic`):
    - Add smooth acceleration ramp-in (first 0.25s) and deceleration settle (final 0.2s) along choreography legs so runners push off and brake naturally instead of snapping to constant velocity.
    - Increase dynamic forward torso lean (`0.14–0.22 rad` in travel direction) and trailing heel-kick knee flexion (`kneeFlex` peak) proportional to instantaneous speed.
    - When primary travel velocity is along `-Z` (`|dz| > |dx| * 1.2` and `dz < 0`, running away from the camera), auto-select `facing: "back"` (unless explicitly overridden) and render rhythmic back-view running kinematics (alternating heel-kick lifts, torso lean/bob, pumping elbows visible beside the torso).
    - Emit deterministic footstep dust puff particles beneath foot-strike positions during `sprint` / `charge` / `run_panic` / `cavalry_charge`.

### 7. Battle Scene Density Rules (`src/script/checks.ts` & `.claude/agents/scene-director.md`)
- **Decision:** Add `isBattleScene(scene)` in `src/script/checks.ts` (checks for combat actions, `projectiles`, or mounted `cavalry_charge` / soldier weapon clashes). For non-close-up (`shot !== "CU" && shot !== "ECU"`) battle scenes, emit a `warn scene:` if `characters.length < 3` or `!(scene3d.crowd && scene3d.crowd.length > 0)`. Document the battle staging standard (foreground combatants + cavalry + opposing `crowd` formations + `projectiles`) in `.claude/agents/scene-director.md` and run `npm run sync-agents`.

## Risks / Trade-offs

- **CPU render cost of extra 2D characters + 3D projectiles + `EquineRig`:** Keep `EquineRig` low-poly (10–14 segments per curved mesh, shared geometries/textures via `useMemo`) and cap `projectiles` at 16 specs / 24 instances per volley using lightweight merged or instanced meshes so CPU-only Remotion renders stay fast.
- **Existing tests asserting `bothArmsFront` in side view:** `tests/remotion/character2d3d.test.ts` line 419 tests `resolveCharacterProfileLayout(facing, "walk", "clap")` expecting both arms `z > 0`. Update that test to reflect the new rule (stationary `stand` + `clap` / `ride_moto` keeps both arms visible; walking/sprinting side view keeps the far arm behind the torso so arms never fuse).
- **Backward compatibility:** All new schema fields (`mount`, `projectiles`, `followProjectile`, `follow-projectile`, new actions) are optional; existing `script.json` files continue to validate without edits.
