# Design

## Context

See `proposal.md` for motivation. Today:
- Human characters stand `~1.8u` tall (`1 world unit ≈ 1 meter`).
- `remotion/three/Watercraft3D.tsx` renders historic `ship` at `4.5u × 1.56u`, modern cargo `ship` at `4.0u × 1.38u`, `warship` at `4.9u × 1.16u`, `fishing-boat` at `3.4u × 1.18u`, and `wooden-skiff` at `3.1u × 1.05u`.
- `remotion/three/ExtraProps3D.tsx` and `remotion/three/Vehicles3D.tsx` render `airplane` at `4.4u` wingspan, `fighter-jet` at `3.2u`, `bus` at `4.3u`, `train` at `~5u`, `tank` at `~3.4u`, and `sedan` at `~3.8u`.
- `remotion/lib/worldPlacement.ts` hardcodes `DECK_SPECS` to those miniature footprints, forcing scenes with characters on a ship to build flat `rounded-box` `setPieces` as fake ship decks.
- `remotion/lib/camera3d.ts` and `remotion/lib/sceneCamera.ts` compute shot distances assuming human-sized subjects (`~2–4u` span), with fixed `SHOT_ADJUST` multipliers (`ECU`, `CU`, `MS`, `WIDE`).

Constraint from `AGENTS.md`: `remotion/lib/` modules imported by `src/` must stay pure TypeScript (no React, no Three.js runtime imports), and all rendering must remain CPU-only and frame-deterministic.

## Goals / Non-Goals

**Goals:**
- Provide a single pure-TS real-life dimension registry (`remotion/lib/vehicleScale.ts`) shared across 3D renderers, deck/boarding placement, obstacle footprints, and camera framing.
- Upgrade procedural ships, boats, land vehicles, and aircraft to authentic human-relative scale (`1u ≈ 1m`), with wide playable curved ship decks and human-scale gunwales/railings/masts.
- Automatically frame monumental vessels/vehicles cinematically (establishing low-angle / three-quarter / aerial pull-backs) while keeping on-board character shots intimate, readable, and clear of hull walls/masts.
- Prevent future scenes from building square `box`/`rounded-box` boat/ship platforms via a validator warning and updated agent instructions.

**Non-Goals:**
- Replacing procedural geometry with external `.glb` downloads or paid assets.
- Changing non-vehicle props (trees, furniture, small hand props) or 2D character height (`~1.8u`).
- Adding interactive runtime physics or non-deterministic camera smoothing.

## Decisions

### 1. Single Pure-TS Real-Life Scale Registry (`remotion/lib/vehicleScale.ts`)
Define canonical dimensions (`length`, `width`, `height`, `deckY`, `deckLength`, `deckWidth`, `boundingRadius`, `monumental: boolean`) for every procedural watercraft, land vehicle, and aircraft:

| Prop / Dressing | Real-Scale Dimensions (`L × W × H` in `u ≈ m`) | Monumental (`R ≥ 5u`) | Notes |
|---|---|---|---|
| `wooden-skiff` | `3.8 × 1.25 × 0.52` | No | Hollow curved cockpit for 1–2 characters |
| `fishing-boat` | `6.8 × 2.10 × 0.88` | No | Hollow sampan/banca with cabin canopy |
| `ship` (historic galleon/carrack) | `16.5 × 5.20 × 3.80` (hull) / `11.5` (masts) | Yes | Wide playable waist deck (`10.5 × 4.4`), raised forecastle & sterncastle, `~1.0u` gunwales |
| `ship` (modern cargo) | `20.0 × 5.60 × 3.20` (hull) / `8.5` (bridge) | Yes | Container bays + bridge superstructure |
| `warship` | `22.0 × 4.60 × 2.80` (hull) / `9.0` (mast) | Yes | Playable fore/aft deck + turret & radar mast |
| `motorcycle` | `2.1 × 0.82 × 1.15` | No | True 1:1 rider scale |
| `car` (sedan) | `4.6 × 1.85 × 1.45` | No | True 1:1 street scale |
| `jeepney` | `6.4 × 2.05 × 2.30` | No | Classic PH jeepney proportions |
| `tank` | `7.6 × 3.40 × 2.55` | No | Main battle tank proportions |
| `bus` | `11.0 × 2.55 × 3.05` | Yes | Full city transit bus |
| `train` | `16.0 × 3.05 × 3.50` | Yes | Passenger railcar / bullet nose |
| `helicopter` | `10.5 × 2.40 × 3.20` (rotor `9.5`) | Yes | Utility/rescue helicopter |
| `fighter-jet` | `13.5 × 9.60 × 3.60` | Yes | Swept-wing jet fighter |
| `airplane` | `24.0 × 22.0 × 6.80` | Yes | Narrow-body commercial airliner |

*Alternative considered:* Scaling existing meshes uniformly with `<group scale={3.5}>`. Rejected for ships because uniform scaling makes gunwales, deck planks, cannons, and railings 3.5× too thick and waist-high rails become 3.5m walls. Instead, `Watercraft3D.tsx` authors the real-scale curved hull directly with human-scale gunwales (`~0.95u` above deck), deck planking, shrouds, and gangplanks, while simpler sculpted land/air vehicles scale their base geometry cleanly with tuned trim thickness.

### 2. Playable Curved Ship Decks & Synced `DECK_SPECS`
- `Watercraft3D.tsx` uses `getBoatHullGeometry()` from `remotion/lib/geo/hull.ts` at real scale (`length: 16.5, beam: 5.2, height: 3.8` for historic galleon/carrack) with a recessed playable waist deck (`deckY` ~`2.1u` above waterline) bounded by `~0.95u` curved bulwarks/gunwales, open waist gangway openings for boarding, raised forecastle (`x > 5.0`) and sterncastle (`x < -4.5`), twin/triple masts spaced clear of the central character staging zone (`x ∈ [-3.5, +4.0], z ∈ [-1.8, +1.8]`), and billows/shrouds.
- `remotion/lib/worldPlacement.ts` imports `VEHICLE_SCALE` so `DECK_SPECS`, gangplank length/slope, and boarding ladder heights automatically stay in exact sync with the 3D hull geometry.

### 3. Scale-Aware Cinematic 3D Camera (`camera3d.ts`, `sceneCamera.ts`, `scriptJson.ts`)
- Extend `Scene3dSpec.shot` (and `shots[].shot`) with `"ESTAB"` (monumental establishing shot) and add optional `frameScale?: "auto" | "vessel" | "characters"` (default `"auto"`).
- Add a pure helper `findHeroMonumentalProp(scene3d)` in `remotion/lib/sceneCamera.ts`: identifies the primary monumental prop (`boundingRadius * scale >= 5.0`) that is in the active staging zone (not a distant horizon background prop `|z| > 18` when foreground characters exist at `z ≈ 0`).
- **Vessel framing mode** (triggers when `shot === "ESTAB"`, `frameScale === "vessel"`, or `frameScale === "auto"` on `WIDE` / `drone-reveal` / `hero-reveal` / `orbit-left` / `orbit-right` with no character `followTarget` and a foreground monumental prop):
  - Computes the vessel's world-space bounding sphere `(center, R)`.
  - Solves minimum camera distance for both horizontal and vertical viewport fit:
    `dist = max(R / tan(vFov/2), R / tan(hFov/2)) * 1.18`
    so tall masts (`9:16` portrait) and wide hulls/wings (`16:9` landscape) both fit cleanly with breathing room.
  - Selects a cinematic low-angle three-quarter hero vantage (elevation `~0.28 * R` to `0.55 * R`, azimuth `~32°–42°` off bow/nose) for `ESTAB`/`hero-reveal`/`low-angle-push`, or sweeping elevated arc (`elevation ~0.85 * R`) for `drone-reveal`.
- **On-board character framing mode** (triggers when `shot` is `CU`/`ECU`/`MS`, `followTarget` names a character, or `frameScale === "characters"`):
  - Keeps standard intimate human framing centered on the character(s).
  - Applies a deterministic **hull-clearance guard**: checks if the computed camera position falls inside a supporting ship's hull box or within `0.8u` of a mast/gunwale wall, and if so lifts camera `y` above the gunwale rail (`deckY + 1.55`) or shifts camera `z` outside the open beam so the sightline to the character is unobstructed.
- **Dynamic fog & shadow frustum scaling (`Scene3D.tsx`):** When a scene contains a monumental vessel (`maxRadius >= 5u`), expand directional light shadow frustum (`±max(14, R * 1.6)`) and fog far plane (`max(65, dist * 2.4)`) so distant bows, tails, and masts stay crisp and properly shadowed instead of fading into fog or clipping shadows.

### 4. Box-Platform Watercraft Validator Guardrail (`src/script/checks.ts`)
- In `checkScriptJson`, inspect each `scene3d.setPieces` entry: if its `name` matches `/\b(hull|deck|boat|ship|canoe|skiff|raft|carrack|galleon|vessel)\b|_(hull|deck|boat|ship|canoe|skiff)/i` AND none of its parts use `"boat-hull"` AND all structural parts are `"box"` or `"rounded-box"` (ignoring minor cylinders/ropes), emit a `warn scene:` diagnostic instructing the author to replace the box platform with a real-scale `"ship"` / `"wooden-skiff"` prop or `"boat-hull"` part.

## Risks / Trade-offs

- **[Risk] Distant background ships hijacking foreground character cameras** → Mitigation: `findHeroMonumentalProp` ignores monumental props placed far in the background (`distance from character centroid > 12u` or `z < -12` when characters are staged near `z ≈ 0`), and never overrides explicit character `followTarget` or `CU`/`MS` shots.
- **[Risk] Existing scenes with a `ship` prop placed near `z = -8` overlapping shoreline or foreground props** → Mitigation: Keep `prop.scale` multiplicative so background distant ships can still be scaled down if desired, and keep `worldPlacement.ts` shoreline checks centered on the vessel's actual waterline keel.
- **[Risk] Larger camera distances clipping shadows or washing out ships in horizon fog** → Mitigation: Dynamically widen Three.js `fog.far`, `camera.far`, and directional light shadow frustum in `Scene3D.tsx` based on the scene's maximum vessel bounding radius.
- **[Risk] CPU render cost from larger ship meshes** → Mitigation: Keep hull lofting at the same low-poly smooth segment counts (`16 × 10` stations, cached per dimension signature in `getBoatHullGeometry`) so triangle count stays unchanged and CPU render speed stays fast.
