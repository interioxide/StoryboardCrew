# Proposal

## Why

Historical battle and action scenes currently fall short of cinematic war-film standards: the procedural 3D `horse` shares a lion-mane quadruped rig that reads like a dog/lion up close, mounted cavalry and archer arrow volleys have no first-class engine support, battle scenes can validate with only 2–3 characters in an empty field, the 3D camera cannot track fast-moving projectiles (arrows, bullets, cannonballs), side-view characters suffer from near and far arms visually fusing together on the chest during locomotion (as observed when `bothArmsFront` keeps the far arm at `z > 0` while walking/running), and characters running away from a position lack depth-perspective run physics and cinematic camera follow-through.

## What Changes

- **Realistic Equine Illustration (`animal-illustrations`):** Add a dedicated anatomical `EquineRig` in `remotion/three/Animals3D.tsx` for `species: "horse"` featuring an arched muscular neck, dorsal flowing mane and forelock (replacing the spherical lion-mane ruff), elongated sloped equine head with sculpted jaw/muzzle/nostrils/ears, slender jointed legs with knees/hocks/fetlocks/dark hooves, flowing horsehair tail, and optional warhorse tack (`saddle`, `bridle`, `barding`).
- **First-Class Cavalry Support (`cavalry-and-mounted-combat`):** Add `mount` support on `CharacterSpec` (e.g., `mount: { species: "horse", color, tack, barding, behavior }`) so 2D articulated characters ride synchronized 3D `EquineRig` horses with grounded saddle seating, gallop vertical/pitch coupling, stirrup/reins alignment, and mounted combat actions (`ride_mount`, `cavalry_charge`, `mounted_archery`), plus mounted cavalry formation support.
- **Battle Scene Density Rules (`battle-scene-density`):** Add deterministic battle/war scene detection and density checks in `src/script/checks.ts` (and matching authoring guidance in `.claude/agents/scene-director.md` + `npm run sync-agents`) so battle/war scenes must include realistic multi-character staging (foreground 2D combatants plus opposing `scene3d.crowd` formations rather than sparse 1-on-1 duels).
- **Archers & Ballistic Projectiles (`archers-and-projectiles`):** Add archer draw/release actions (`draw_bow`, `loose_arrow`, `archer_volley`) and a deterministic 3D ballistic projectile system (`scene3d.projectiles` in `src/script/scriptJson.ts`, `remotion/lib/projectiles.ts`, `remotion/three/Projectiles3D.tsx`) supporting arrows, crossbow bolts, bullets, cannonballs, and thrown spears with parabolic trajectories, velocity-aligned rotation, ribbon/streak trails, and impact bursts.
- **Projectile-Tracking Camera & Runner Follow-Through (`cinematic-camera-physics`):** Add a `follow-projectile` camera mode and `followProjectile` shot field so the camera can ride alongside or behind flying arrows, bullets, or cannonballs (like war action cinema), plus enhanced runner follow-through with inertial lag, speed-coupled lead/zoom, and damped settle when characters sprint away from a position.
- **Side-View Arm & Body Separation Fix (`character-side-views`):** Fix the bug where near and far arms visually merge/connect in side profile by enforcing far-arm behind-torso Z-layering (`z < 0`) during side-view locomotion (`walk`/`sprint`), applying subtle far-arm depth shading so overlapping limbs remain distinct, and refining side-view shoulder socket and body alignment.
- **Realistic Away-Running Animation (`character-locomotion-and-timing`):** Add realistic running kinematics when characters move away from their starting position or along the depth axis (forward torso lean, dynamic heel-kick push-off, perspective-scaled back/diagonal run cycle, and footstep dust puffs).

## Capabilities

### New Capabilities
- `cavalry-and-mounted-combat`: Mounted 2D characters riding synchronized 3D `EquineRig` horses with saddle/reins/stirrup seating, gallop physics coupling, mounted combat actions, and cavalry formations.
- `archers-and-projectiles`: Archer draw-and-loose character choreography and deterministic 3D ballistic projectiles (arrows, bolts, bullets, cannonballs, spears) with parabolic arcs, trails, volleys, and impacts.
- `battle-scene-density`: Automated validation and storyboard rules requiring battle/war scenes to stage realistic multi-character armies (foreground 2D combatants + opposing background `crowd` formations).

### Modified Capabilities
- `animal-illustrations`: Dedicated anatomical `EquineRig` for `horse` replacing the generic lion-mane quadruped rig.
- `character-side-views`: Side-view arm Z-separation during locomotion, far-limb depth shading, and refined side-view shoulder/torso alignment so near and far arms never visually fuse.
- `character-locomotion-and-timing`: Realistic away-from-position / depth-retreat running animation with forward lean, heel-kick push-off, acceleration curves, and footstep dust.
- `cinematic-camera-physics`: Ballistic projectile camera tracking (`follow-projectile` / `followProjectile`) and velocity-coupled runner follow-through inertia and settle.

## Impact

- **Existing videos:** Yes — existing videos that include `species: "horse"` will render with the upgraded anatomical `EquineRig`, and existing videos with side-view walking/running characters (especially those triggering two-handed actions while moving) will render with cleaner near/far arm separation and shading. All new schema fields (`mount`, `projectiles`, `followProjectile`, `follow-projectile`, archer actions) are strictly additive and optional, so existing `script.json` files remain 100% valid.
- **Code areas:** `src/script/scriptJson.ts`, `src/script/checks.ts`, `src/script/era.ts`, `src/render/sfx.ts`, `remotion/lib/animal3d.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/storyActions.ts`, `remotion/lib/projectiles.ts` (new), `remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`, `remotion/three/Animals3D.tsx`, `remotion/three/Character2D3D.tsx`, `remotion/three/Projectiles3D.tsx` (new), `remotion/three/Scene3D.tsx`, `.claude/agents/scene-director.md` (+ `npm run sync-agents`), `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`, and unit tests in `tests/`.
- **Constraints:** 100% free/OSS, CPU-only deterministic Three.js/Remotion rendering (zero AI or network calls at render time; frame-order independent).
