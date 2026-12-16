# Proposal: Cinematic Battle Physics, Opposing Armies, and Movie-Like Cinematography

## Why

Visual inspection of rendered naval and historical battle scenes exposed four systemic gaps across the 3D renderer, script validator, and agent pipeline:
1. **3D solid-volume & deck-edge physics gaps:** Characters staged on covered warships clipped waist-deep through permanent sloped roofs (such as the Joseon *Geobukseon* turtle ship's fixed spiked carapace) or hung off tapered hull edges over open water, while oars near tapered bow/stern stations detached slightly from the hull wall.
2. **One-sided battle staging:** Battle scenes often staged only the protagonist's faction while omitting opposing 2D combatants and enemy `crowd` armies/crews on enemy vessels or battle lines.
3. **Permanent historical structure modeling:** Covered warships like the `turtle-ship` have a permanent, fixed, sloped top deck over gunners and rowers (never a removable roof), requiring explicit solid exclusion volumes so staging and validation never treat the sloped carapace as a flat walkable floor.
4. **Lack of automated movie-like cinematography enforcement:** Scripts could repeat flat 90° broadside cameras, omit battle VFX/projectiles, or hold a single flat lighting mood across dramatic multi-beat stories without failing validation.

## What Changes

- **Opposing & Allied Army Density (`battle-scene-density`):** Require every non-`CU`/`ECU` battle scene to stage BOTH `"ally"` and `"enemy"` factions with named foreground 2D combatants and at least one `scene3d.crowd` formation per active side (e.g., allied crews and opposing enemy crews/armies), plus active combat VFX and ballistic `projectiles`.
- **3D Solid-Volume & Deck-Edge Physics (`world-placement-logic`):** Model 3D solid exclusion volumes for permanent ship superstructures (`turtle-ship` fixed sloped roof, `atakebune` *yagura* castle, `panokseon` *jangdae* pavilion) and strict rotated walkable deck footprints. Hard-fail in `npm run validate` when any character or crowd intersects a solid roof/superstructure volume or overhangs past a ship's walkable deck over open water (outside an explicit `boarding: "gangplank"`), backed by deterministic render-time deck clamping.
- **Permanent Covered Hull & Tapered Oar Geometry (`watercraft-illustrations`):** Lock `turtle-ship` as a permanent fixed sloped-roof vessel (non-walkable spiked carapace over enclosed deck, never removable) and compute per-station oar root offsets from exact `sampleHullBeam` depth so every oar pierces flush into the hull wall even toward tapered bow/stern ends.
- **Movie-Like Cinematography & Depiction Gate (`cinema-shot-grammar-and-pacing`):** Add hard-fail validator checks blocking 3+ consecutive flat broadside-only cameras without 3/4 diagonal/raking/orbit/tracking variety, blocking battle scenes missing VFX or ballistic projectiles, and blocking multi-beat dramatic videos with zero lighting mood arc—paired with updated rules in `.claude/agents/` (synced via `npm run sync-agents`).
- **16-Way 2D Character Directions (`character-eight-way-directions`):** Upgrade articulated 2D characters from 8-way (45° octants) to full **16-way** (22.5° half-octant) directional facing (`front`, `front-front-right`, `front-right`, `right-front-right`, `right`, `right-back-right`, `back-right`, `back-back-right`, `back`, `back-back-left`, `back-left`, `left-back-left`, `left`, `left-front-left`, `front-left`, `front-front-left`) with smooth parametric torso/face/limb perspective scaling so sweeping 3/4 and orbiting cameras rotate around characters with zero 45° popping.

## Capabilities

### New Capabilities
<!-- None — all changes extend existing canonical capabilities cleanly. -->

### Modified Capabilities
- `battle-scene-density`: Require both `"ally"` and `"enemy"` foreground combatants and `crowd` formations on non-`CU`/`ECU` battle scenes, plus active battle VFX and ballistic projectiles.
- `world-placement-logic`: Add 3D solid exclusion volumes for permanent ship roofs/superstructures and strict rotated deck-boundary physics checks (hard-fail in `npm run validate` + render-time safety grounding).
- `watercraft-illustrations`: Define the `turtle-ship` fixed permanent sloped roof volume (never removable) and exact hull-anchored oar geometry across tapered bow/stern stations.
- `cinema-shot-grammar-and-pacing`: Add hard-fail movie-like cinematography and lighting-arc validation rules and codify opposing-army, physics, and 3/4 camera standards in agent roles.
- `character-eight-way-directions`: Expand canonical 2D character facing from 8-way (45° octants) to 16-way (22.5° sectors) across schema, camera-relative view selection, turn transitions, travel auto-facing, and parametric 2D profile rendering.

## Impact

- **Affected code:** `src/script/scriptJson.ts`, `remotion/lib/actor3d.ts`, `remotion/lib/profileShapes.ts`, `remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`, `remotion/lib/vehicleScale.ts`, `remotion/lib/worldPlacement.ts`, `remotion/three/Watercraft3D.tsx`, `remotion/three/Crowd3D.tsx`, `remotion/three/Scene3D.tsx`, `src/script/checks.ts`, `tests/script/historical-realism.test.ts`, `tests/remotion/vehicle-scale.test.ts`, `tests/remotion/eight-way-directions.test.ts`, `.claude/agents/{scene-director,art-director,visual-auditor,scene-reviewer}.md` (and synced copies).
- **Existing videos:** Existing rendered videos are untouched unless re-rendered. Re-rendering an existing `script.json` with `turtle-ship`/`panokseon`/`atakebune` props will display tighter hull-anchored oars and properly deck-seated crowds; scripts that violate the new hard-fail physics, opposing-army, or cinematography rules will require scene updates before passing `npm run validate`.
- **Constraints:** 100% free, open-source, CPU-only, deterministic frame math, zero network calls at render time (per `AGENTS.md`).
