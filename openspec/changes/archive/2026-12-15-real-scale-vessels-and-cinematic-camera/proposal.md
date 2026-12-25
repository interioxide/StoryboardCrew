# Proposal

## Why

Large procedural watercraft, land vehicles, and aircraft currently render at miniature toy proportions relative to ~1.8 m characters (e.g., historic ships at 4.5 units long vs. ~18–24 m in real life; airliners at 4.4 units wingspan vs. ~30+ m; buses at 4.3 units long vs. ~12 m). Because ships were too small to hold characters and props on deck, scene scripts fell back to hacking flat square `rounded-box` `setPieces` as fake ship decks, breaking visual realism. Furthermore, when vessels or aircraft are scaled to true monumental proportions, fixed-distance character cameras either clip into hulls or fail to convey the scale cinematically.

## What Changes

- **Real-life vehicle, watercraft, and aircraft scale table:** Establish a single pure-TS real-world dimension registry (`1 world unit ≈ 1 meter`, anchored to human height `~1.8u`) for all procedural watercraft (`wooden-skiff`, `fishing-boat`, `ship` historic galleon/carrack and modern cargo, `warship`), land vehicles (`car`, `motorcycle`, `jeepney`, `bus`, `tank`, `train`), and aircraft (`helicopter`, `fighter-jet`, `airplane`), upgrading their 3D geometry so every vessel/vehicle has authentic proportions and playable curved decks.
- **No more square box boat/ship platforms:** Upgrade historic and modern `ship` hulls in `Watercraft3D.tsx` to real-scale playable curved decks (pointed beakhead/bow, curved tumblehome sides, waist deck with gunwales, raised forecastle/sterncastle, shrouds, billowing sails) large enough to stage multiple characters and deck props directly on board. Add a validator guardrail in `src/script/checks.ts` that rejects/warns on box-built watercraft `setPieces` (e.g. `setPieces` whose name indicates a hull/deck/boat/ship composed only of `box`/`rounded-box` primitives) with a fix hint pointing to real watercraft props or `"boat-hull"` geometry.
- **Scale-aware cinematic 3D camera:** Extend `remotion/lib/camera3d.ts` and `remotion/lib/sceneCamera.ts` so scenes containing monumental real-scale vessels, aircraft, or vehicles (`bounding radius ≥ 5u`) automatically adapt camera distance, elevation, angle, and FOV:
  - **Vessel establishing shots** (`ESTAB` shot size or `WIDE` / `drone-reveal` / `hero-reveal` with no close `followTarget`): pull back and tilt to a cinematic low-angle or sweeping three-quarter hero perspective that frames the full monumental silhouette (masts, wings, hull) cleanly inside portrait (`9:16`) and landscape (`16:9`) viewports.
  - **On-board character shots** (`CU` / `MS` or `followTarget` on a character standing on a ship deck): keep the camera positioned safely outside hull gunwales/masts at deck-rail eye level so characters stay large and readable while the curved hull, rigging, and ocean horizon frame the background.
- **Updated placement & boarding footprints:** Sync `DECK_SPECS` and boarding gangplank/ladder dimensions in `remotion/lib/worldPlacement.ts` with the new real-life-scale ship and boat dimensions.
- **Agent role & docs updates:** Update `.claude/agents/scene-director.md`, `.claude/agents/visual-auditor.md`, and `docs/ARCHITECTURE.md` (plus `npm run sync-agents`) so future scenes never build square box boat decks and leverage real-scale vessels and cinematic `ESTAB`/scale-aware framing.

### Render Impact on Existing Videos
- **Yes — existing videos will render differently** wherever they place procedural `ship`, `warship`, `fishing-boat`, `airplane`, `fighter-jet`, `helicopter`, `train`, `bus`, `jeepney`, `tank`, or `car` props: those vessels and vehicles will now render at realistic real-life scale relative to characters, and `WIDE`/`drone-reveal` shots featuring monumental vessels will automatically pull back to a cinematic establishing angle so the full vessel fits cleanly in frame. Existing scenes that built manual `rounded-box` boat decks will surface a validator warning encouraging migration to the real-scale `"ship"` prop or `"boat-hull"` shape.

## Capabilities

### New Capabilities
- `real-scale-vehicles-and-vessels`: Single-source real-world scale registry (`1u ≈ 1m`) and real-proportion 3D geometry for all procedural boats, ships, land vehicles, and aircraft, with playable curved ship decks and no square box platforms.
- `scale-aware-cinematic-camera`: Automatic and explicit (`ESTAB` shot / `frameScale`) cinematic 3D camera adaptation for monumental vessels, aircraft, and large vehicles, preventing hull clipping while balancing monumental scale with on-board character readability.

### Modified Capabilities
- `world-placement-logic`: Update watercraft `DECK_SPECS` and boarding ramp footprints to match real-life ship/boat dimensions, and add a validation check flagging square box-built watercraft `setPieces`.

## Impact

- **Core 3D geometry & scale:** `remotion/lib/vehicleScale.ts` (new pure-TS scale registry), `remotion/three/Watercraft3D.tsx`, `remotion/three/ExtraProps3D.tsx`, `remotion/three/Vehicles3D.tsx`, `remotion/lib/geo/hull.ts`.
- **Camera & framing:** `src/script/scriptJson.ts` (add `"ESTAB"` shot & optional `frameScale`), `remotion/lib/camera3d.ts`, `remotion/lib/sceneCamera.ts`.
- **Placement & validation:** `remotion/lib/worldPlacement.ts`, `remotion/lib/obstacles3d.ts`, `src/script/checks.ts`.
- **Docs & agents:** `.claude/agents/scene-director.md`, `.claude/agents/visual-auditor.md`, `docs/ARCHITECTURE.md`, plus synced copies via `npm run sync-agents`.
- **Tests:** `tests/remotion/hull.test.ts`, `tests/remotion/camera.test.ts`, `tests/remotion/world-placement.test.ts`, `tests/remotion/vehicles.test.ts`, `tests/script/checks.test.ts`.
