# Tasks

## 1. Schema, Era Checks & Documentation

- [x] 1.1 Extend `CrowdSchema` in `src/script/scriptJson.ts` with optional behaviors (`sit`, `stroll`, `panic`), optional `props` (`"none" | "auto" | "signs" | "flags" | "phones" | "umbrellas" | "torches"`), and optional `lookAt` (`[x, z]`), keeping all existing crowd specs backwards-compatible; verify with unit tests in `tests/script/` that legacy and extended crowd specs parse cleanly.
- [x] 1.2 Add an era anachronism check in `src/script/checks.ts` blocking `props: "phones"` on crowds in pre-modern eras (`ancient`, `medieval`, `renaissance`, `early-modern`, `vintage`); verify with unit tests in `tests/script/` confirming rejection in historical eras and acceptance in modern/futuristic eras.
- [x] 1.3 Update `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and `README.md` (where crowd features are referenced) to document the upgraded crowd system, new behaviors, `props`, and `lookAt`, and verify all documented paths and fields match `src/script/scriptJson.ts`.

## 2. Pure Crowd Traits, Facial State & Kinematics (`remotion/lib/crowd3d.ts`)

- [x] 2.1 Create `remotion/lib/crowd3d.ts` (browser- and Node-pure) with deterministic member trait generation (`crowdMemberTraits`): era-aware wardrobe silhouettes (outerwear/jacket/vest/apron/shawl, sleeve style `long`/`short`/`rolled`, skirt vs. trousers, collar/neckwear, footwear), diverse hairstyles (`parted`, `wavy`, `curly`, `bob`, `bangs`, `ponytail`, `bun`, `long`, `bald`), facial hair (mustache/beard), era-matched headwear (headscarf, hood, beret, wide-brim hat, fedora, visored cap), eyeglasses (modern/vintage only), and handheld prop assignment; verify determinism and era filtering with unit tests in `tests/remotion/crowd3d.test.ts`.
- [x] 2.2 Implement `evaluateCrowdMember` in `remotion/lib/crowd3d.ts` for two-segment leg kinematics (hip → knee → ankle with anatomical backward knee bend and foot pitch), two-segment arm kinematics across all behaviors (`watch`, `cheer`, `dance`, `protest`, `march`, `sit`, `stroll`, `panic`), torso-vs-shoulder yaw twist, breathing expansion, deterministic eye blinking, expressive brow/mouth states, and focal `lookAt` head yaw clamped to `±0.65 rad`; verify joint continuity, knee flexion, blink windows, and `lookAt` clamping in `tests/remotion/crowd3d.test.ts`.

## 3. Sculpted PBR/Toon Instanced Crowd Renderer (`remotion/three/Crowd3D.tsx`)

- [x] 3.1 Replace raw cylinder/box/sphere primitives in `remotion/three/Crowd3D.tsx` with cached sculpted procedural `LatheGeometry` and contoured instanced meshes for torso, outerwear/lapels/apron, pleated skirt, 2-segment legs (thigh + calf) and rounded shoes, contoured head with nose and ears, sclera + iris/pupil blinking eyes, angled brows, expressive mouth, glasses, expanded hair/headwear parts, and handheld crowd props (`signs`, `flags`, `phones`, `umbrellas`, `torches`).
- [x] 3.2 Wire `useRenderStyle().shadingMode` in `remotion/three/Crowd3D.tsx` so `"pbr"` mode renders physically-based cloth (with sheen), matte skin, specular hair, and leather/shoe materials (keeping base `color="#FFFFFF"` on colored `InstancedMesh` materials), while `"toon"` mode retains 3-band `MeshToonMaterial`; verify `Crowd3D` renders cleanly via `npm run typecheck` and `tests/remotion/crowd3d.test.ts`.
- [x] 3.3 Update `remotion/three/Scene3D.tsx` if needed to forward any scene context (such as `era`) cleanly to `Crowd3D`, preserving `CROWD_CHARACTER_SCALE`, `worldFrame` slow-motion support, and `cheerAtPct` timing; verify with `npm run typecheck`.

## 4. Agent Role Sync & Full Verification

- [x] 4.1 Update `.claude/agents/scene-director.md` with the new crowd behaviors (`sit`, `stroll`, `panic`), `props`, and `lookAt` guidance, then run `npm run sync-agents` and verify `tests/agents/agent-files.test.ts` passes.
- [x] 4.2 Run `npm run typecheck` and `npm test` and confirm all unit tests and type checks pass with zero errors.
