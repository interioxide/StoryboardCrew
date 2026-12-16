# Design: Cinematic Battle Physics, Opposing Armies, and Movie-Like Cinematography

## Architecture Overview

All physics geometry and collision math live in browser-pure TypeScript modules under `remotion/lib/` so **both** the Remotion/Three.js renderer (`remotion/three/`) and the Node script validator (`src/script/checks.ts`) share a **single source of truth** (zero drift between validation and rendering).

## 1. 3D Solid Exclusion Volumes & Deck-Boundary Physics (`remotion/lib/worldPlacement.ts` + `vehicleScale.ts`)

### Data Model
Add a `SolidVolume` type to `remotion/lib/worldPlacement.ts`:
```ts
export type SolidVolume = {
  /** World-space center of the solid superstructure box. */
  x: number;
  z: number;
  rotY: number;
  /** Local-space bounding box relative to vessel origin (scaled by prop.scale). */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  label: string;
};
```

### Permanent Vessel Superstructures
In `worldZonesFor(scene3d)` (using `prop.x`, `baseY`, `prop.z`, `prop.rotY`, `prop.scale`):
- **`turtle-ship`** (`roofEnclosed: true` in `VEHICLE_SCALE_TABLE`):
  - **No open walkable central deck** (`deckHalfX: 0, deckHalfZ: 0`) because the arched spiked wooden roof is a permanent, fixed, non-walkable structural cover over the enclosed gunners and rowers.
  - Registers a `SolidVolume` covering the entire permanent sloped carapace (`minX: -7.2, maxX: 7.2, minY: baseY + 1.8, maxY: baseY + 4.7, minZ: -3.0, maxZ: 3.0`, label `"turtle-ship permanent roof"`).
  - Any character or `crowd` member whose `(x, y, z)` falls inside this volume (or whose foot sits over it) fails validation immediately.
- **`atakebune`**:
  - Registers its open walkable forward deck (`x = +4.8..+8.6`) and aft deck, plus `boarding: "gangplank"` ramp when set.
  - Registers a `SolidVolume` for the solid *yagura* castle deckhouse (`minX: -6.2, maxX: 4.6, minY: baseY + 2.1, maxY: baseY + 5.6, minZ: -2.3, maxZ: 2.3`, label `"atakebune castle"`).
- **`panokseon`**:
  - Registers its wide open walkable upper fighting deck (`deckHalfX: 8.6, deckHalfZ: 2.85`, shrunk slightly inward from the outer gunwale bulwarks so characters never overhang the edge).
  - Registers a `SolidVolume` for the aft roofed *jangdae* command pavilion (`minX: -7.8, maxX: -4.2, minY: baseY + 2.4, maxY: baseY + 5.9, minZ: -2.0, maxZ: 2.0`, label `"panokseon command pavilion"`).

### Validation & Render-Time Safety
- **`solidVolumeAt(zones, x, y, z, charHeight = 1.75)`**: Transforms `(x, z)` into each `SolidVolume`'s local frame (`-rotY`) and checks whether `[y, y + charHeight]` overlaps `[minY, maxY]`. Called in `checkScriptJson` for every character AND every computed `crowd` member position `(wx, wy, wz)`.
- **Strict Deck-Boundary Check**: For every character and every `crowd` member over a water zone (`zones.isPointInWater(x, z)`), `deckSupportAt(zones, x, z)` MUST return a valid `deckY` (covering rotated ship decks + gangplanks). If `undefined`, `checkScriptJson` hard-fails with an overhang/open-water physics error.
- **Render-Time Grounding**: `Crowd3D` already receives `zones.decks` from `Scene3D`; we also ensure `stageCast` / `Scene3D` seats deck characters cleanly at `deckY` without pushing them off walkable decks.

## 2. Tapered Hull-Anchored Oar Geometry (`remotion/three/Watercraft3D.tsx`)

Instead of offsetting oar midpoints by a constant outboard shift (`hullZ + 0.78`), compute the oar shaft from two exact endpoints:
- **Inboard pivot (inside hull wall):** `zIn = side * Math.max(0.2, hullZ - 0.45)`, `yIn = deckY - 0.28`
- **Outboard water entry point:** `zOut = side * (hullZ + 2.55)`, `yOut = -0.35`
- **Midpoint & length:** `midZ = (zIn + zOut) / 2`, `midY = (yIn + yOut) / 2`, `len = Math.hypot(zOut - zIn, yOut - yIn)`, `rotX = side * Math.atan2(Math.abs(zOut - zIn), yIn - yOut)`

This mathematically guarantees that **every oar at every longitudinal station `ox`** (even narrow tapered bow/stern stations) penetrates `0.45u` inside the hull wall with zero air gap.

## 3. Opposing & Allied Army Density Validator (`src/script/checks.ts`)

In `checkScriptJson`, for every `scene3d` where `isBattleScene(s)` or `Boolean(s.scene3d.battlefield)`:
- Skip if `s.scene3d.shot === "CU" || s.scene3d.shot === "ECU"`.
- Count factions across `characters` (`allyChars`, `enemyChars`) and `scene3d.crowd` (`allyCrowds`, `enemyCrowds`):
  - Require `allyCrowds >= 1` AND `enemyCrowds >= 1` (hard error if either side lacks a crowd formation).
  - Require `allyChars + enemyChars >= 2` and at least 1 named character on each active side when both sides are in foreground range (`battlefield` or close engagement), or at least 1 opposing named combatant when enemy ships/lines are visible.
- Require combat kinematics when `s.scene3d.battlefield` is set:
  - `(s.scene3d.vfx?.length ?? 0) >= 1`
  - `(s.scene3d.projectiles?.length ?? 0) >= 1` (unless opposing characters are performing close melee actions `sword_swing` / `charge` within `6u`).

## 4. Movie-Like Cinematography & Lighting Arc Gate (`src/script/checks.ts`)

- **Flat Broadside Streak Check:** Track consecutive outdoor `scene3d` body scenes whose opening camera AND all mid-scene `shots[].camera` belong exclusively to `FLAT_BROADSIDE_CAMERAS = new Set(["dolly-in", "dolly-out", "low-angle-push", "pull-back-reveal", "follow-actor", "static"])`. If a streak reaches `>= 3`, emit a blocking error listing the scene IDs and recommending `raking-bow`, `diagonal-sweep`, `deck-tracking`, `orbit-left`, `arc-push`, `over-the-shoulder`, or `whip-push-in`.
- **Lighting Mood Arc Check:** For `presentation === "cinematic"` scripts with `>= 6` `scene3d` body scenes, collect `new Set(bodyScenes3d.map(s => s.scene3d.lighting))`. If `size < 2`, emit a blocking error requiring at least 2 distinct lighting moods across the story arc.

## 5. Agent Role Updates & Sync

Update `.claude/agents/{scene-director,art-director,visual-auditor,scene-reviewer}.md` with:
- Dual-faction army density rule (both ally & enemy combatants + crowds on battle beats).
- Permanent fixed-roof physics rule (`turtle-ship` carapace is non-walkable; stage boarders on adjacent `atakebune` deck + `boarding: "gangplank"`).
- Movie-like cinematography & lighting-arc checklists.
- 16-way character facing values (`front-front-right`, `right-front-right`, etc.) for subtle diagonal blocking and smooth orbiting camera turns.
Run `npm run sync-agents` so `.agents/agents/` and `.codex/agents/` stay in lockstep.

## 6. 16-Way Character Direction System (`remotion/lib/actor3d.ts`, `Character2D3D.tsx`, `ProfileParts.tsx`)

### Canonical 16-Direction Ring (`22.5°` = `π/8` per sector)
Expand `CHARACTER_FACINGS` in `src/script/scriptJson.ts` and `ActorFacing` in `remotion/lib/actor3d.ts` to the 16-point clockwise ring:
`["front", "front-front-right", "front-right", "right-front-right", "right", "right-back-right", "back-right", "back-back-right", "back", "back-back-left", "back-left", "left-back-left", "left", "left-front-left", "front-left", "front-front-left"]`.

### Helper Updates in `remotion/lib/actor3d.ts`
- `facingToWorldYaw(facing)`: maps each of the 16 directions to `k * (Math.PI / 8)` (`k ∈ [-7..8]`).
- `worldYawToFacing(yaw)`: quantizes any continuous horizontal yaw angle into the nearest of the 16 sectors (`Math.round(yaw / (Math.PI / 8))`).
- `facingHorizontalSign(facing)`: returns `-1` for all 7 left-leaning directions (`*left*`), `+1` for all 7 right-leaning directions (`*right*`), and `0` for `front` / `back`.
- `facingStepDelta(from, to)` & `viewWhileTurning`: steps along the shortest path around the 16-sector ring (`stepCount <= 8`) so turns and 3D camera orbits transition in smooth `22.5°` increments.
- `facingVisualYawDeg(facing)`: returns exact angle `0 | 22.5 | 45 | 67.5 | 90 | 112.5 | 135 | 157.5 | 180` + `sideSign (-1 | 0 | 1)` so `Character2D3D.tsx` and `ProfileParts.tsx` apply smooth parametric torso width, facial feature X-shift (`sin(θ)`), ear/cheek visibility, and limb depth offsets across all 16 directions without duplicating art assets.
