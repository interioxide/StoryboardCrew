# Tasks

## 1. Side-View Arm & Body Separation Fix

- [x] 1.1 Update `profileLayout` in `remotion/lib/actor3d.ts` so full side-view locomotion (`isSide && (moveMode === "walk" || moveMode === "sprint")`) always places the far arm behind the torso (`z < 0`) even when an action is in `FRONT_OF_CHEST_TWO_HAND_ACTIONS` (preserving stationary two-handed actions and `ride_moto`), and verify via `npx vitest run tests/remotion/side-views.test.ts tests/remotion/character2d3d.test.ts`.
- [x] 1.2 Add subtle far-limb depth shading (`shadeHex` darkening on the far arm and far leg in `profile.isSide`) in `remotion/three/Character2D3D.tsx` and keep closed shoulder-cap outlines (`!profile.isSide` on `blendShoulder`) so matching-color near and far sleeves never visually fuse, verifying with unit tests in `tests/remotion/side-views.test.ts`.

## 2. Realistic Anatomical Horse (`EquineRig`)

- [x] 2.1 Add equine gait and saddle anchor kinematics (`equineGaitKinematics` and `mountRiderTransform`) in `remotion/lib/animal3d.ts` covering asymmetric gallop leg phases, torso pitch, arched neck/head nod, and saddle height/bounce, and verify with unit tests in `tests/remotion/animal3d.test.ts`.
- [x] 2.2 Implement dedicated `EquineRig` in `remotion/three/Animals3D.tsx` for `species: "horse"` (tall arched muscular neck, dorsal flowing horsehair mane and forelock replacing the spherical lion ruff, elongated sloped equine head/jaw/muzzle/nostrils/ears, slender 3-segment hoofed legs grounded at `y = 0`, flowing horsehair tail, and optional `saddle`/`bridle`/`bardingColor` tack), and verify via `npx vitest run tests/remotion/animals.test.ts tests/remotion/animal3d.test.ts`.

## 3. Cavalry & Mounted Combat Support

- [x] 3.1 Extend `CharacterSpecSchema` and `ActorActionSchema` in `src/script/scriptJson.ts` with optional `mount` (`species: "horse"`, `color`, `tack`, `bardingColor`, `saddleColor`) and mounted actions (`cavalry_charge`, `mounted_archery`), and add corresponding mounted pose kinematics in `remotion/lib/actor3d.ts` and `remotion/lib/storyActions.ts`, verifying schema and pose tests in `tests/script/scene3d.test.ts` and `tests/remotion/story-actions.test.ts`.
- [x] 3.2 Render mounted `EquineRig` + seated 2D `Character2D3D` rider in `remotion/three/Scene3D.tsx` with synchronized saddle bounce, gallop pitch, per-id phase offset across cavalry formations, and far-leg tucking (`hideFarLeg`), and verify via `npm run typecheck` and `npx vitest run tests/remotion/character2d3d.test.ts`.

## 4. Archers & 3D Ballistic Projectiles

- [x] 4.1 Add `draw_bow` and `loose_arrow` actions to `ActorActionSchema` (`src/script/scriptJson.ts`) and `STORY_ACTIONS` (`remotion/lib/storyActions.ts`) with bow-draw anticipation and release recoil, and add `ProjectileSpecSchema` (`scene3d.projectiles` supporting `arrow`, `bolt`, `bullet`, `cannonball`, `spear`, volleys, `atWord`/`atPct`, `arcHeight`, `spread`, `trailColor`, `impactVfx`) plus era rules in `src/script/era.ts`, verifying with tests in `tests/script/scene3d.test.ts` and `tests/remotion/story-actions.test.ts`.
- [x] 4.2 Create pure ballistic solver `remotion/lib/projectiles.ts` (`evaluateProjectile` parabolic position, tangent velocity/orientation, trail samples, volley stagger/spread, and impact state), resolve `atWord` → `atPct` in `src/render/plan.ts`, and auto-schedule launch SFX in `src/render/sfx.ts`, verifying with unit tests in `tests/remotion/projectiles.test.ts`.
- [x] 4.3 Create `remotion/three/Projectiles3D.tsx` and mount it in `remotion/three/Scene3D.tsx` to render velocity-aligned 3D arrows, bolts, bullets, cannonballs, spears, ribbon/smoke trails, and impact stick/burst VFX, verifying with `npm run typecheck`.

## 5. Cinematic Projectile Camera & Runner Follow-Through

- [x] 5.1 Add `"follow-projectile"` to `Camera3dSchema` and optional `followProjectile` to `Scene3dSchema` / `CameraShotSchema` (`src/script/scriptJson.ts`), implement projectile camera trajectory evaluation in `remotion/lib/camera3d.ts` and `remotion/lib/sceneCamera.ts` (including safe fallback when id is missing or pre-launch), and verify with unit tests in `tests/remotion/camera3d.test.ts`.
- [x] 5.2 Enhance runner camera follow-through in `remotion/lib/sceneCamera.ts` (`dampedTargetPos` multi-tap trailing inertia + speed-coupled dolly pull-back and smooth stop-settle), and verify frame-order determinism with unit tests in `tests/remotion/cinematic-dna.test.ts`.

## 6. Realistic Away-Running Animation

- [x] 6.1 Enhance sprint and away-running kinematics in `remotion/lib/actor3d.ts` (waypoint acceleration ramp-in and deceleration settle, speed-proportional forward torso lean, high trailing heel-kick knee flexion, and automatic `back`-facing depth-retreat running when primary travel is along `-Z`), verifying with unit tests in `tests/remotion/motion.test.ts` and `tests/remotion/side-views.test.ts`.
- [x] 6.2 Add deterministic footstep dust puffs at foot-strike frames for sprinting/charging characters and galloping cavalry in `remotion/three/Scene3D.tsx` / `remotion/three/Character2D3D.tsx`, verifying with `npm run typecheck`.

## 7. Battle Scene Density Rules, Docs & Agent Sync

- [x] 7.1 Add `isBattleScene` detection and battle cast density warnings (minimum 3 foreground 2D combatants + at least one background `scene3d.crowd` formation on non-`CU`/`ECU` battle scenes) in `src/script/checks.ts`, and verify with unit tests in `tests/script/checks.test.ts`.
- [x] 7.2 Document the new cavalry (`mount`), archer actions, `projectiles`, `follow-projectile` camera mode, and battle density rules in `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, `README.md`, and `.claude/agents/scene-director.md`, then run `npm run sync-agents` and verify `npx vitest run tests/agents/`.

## 8. Final Integration Verification

- [x] 8.1 Run `npm run typecheck` and `npm test` and confirm all unit tests, schema checks, and agent sync checks pass with zero errors.
