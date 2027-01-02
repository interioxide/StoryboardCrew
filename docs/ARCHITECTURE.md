# Architecture

How the code fits together, and where to change things. For how to *use* the project, see [`README.md`](../README.md).

## The big picture

The project has two halves. **AI roles** plan a video and write files. **Plain code** turns those files into an MP4. No AI runs during a render.

```mermaid
flowchart LR
  subgraph plan ["Planning (AI roles)"]
    R[research.md] --> S[script.md] --> B[style-bible.md] --> J[script.json]
  end
  J --> V{validate}
  C["channels/&lt;id&gt;/"] --> V
  V --> VO[voice] --> T[word timings] --> P[plan.json]
  subgraph render ["Rendering (code in src/ and remotion/)"]
    VO
    T
    P --> M[Remotion + Three.js] --> F[FFmpeg]
  end
  F --> O["MP4, thumbnail, upload.txt"] --> Q{qa}
```

Two files hold everything together:

| File | What it is | Defined in |
|---|---|---|
| `script.json` | What the video **should** show. Written by AI roles; times are word numbers (`atWord`) or scene fractions (`atPct`) | `src/script/scriptJson.ts` (Zod schema) |
| `render/plan.json` | What the renderer **will** draw. Made by code; scenes have exact frames | `RenderPlan` in `src/render/types.ts` |

## Folders

| Folder | Job | Runs in |
|---|---|---|
| `src/cli/` | One file per `npm run` command. Start reading here | Node |
| `src/script/` | The `script.json` schema, `script.md` parser and every `validate` rule | Node |
| `src/config/` | Loads channels, style bibles and templates | Node |
| `src/tts/` | Voice engines (Kokoro, Edge TTS, ElevenLabs) and pronunciation | Node |
| `src/render/` | The render steps: voice, timings, plan, sound effects, FFmpeg | Node |
| `src/qa/` | Checks on the finished video | Node |
| `src/agents/` | Builds the Antigravity and Codex copies of the roles | Node |
| `remotion/` | Draws every frame | Browser |
| `remotion/lib/` | The maths behind the drawing: poses, cameras, layout, transitions | Browser, and some files in Node |
| `remotion/three/` | The 3D drawing itself | Browser |

### The boundary between `src/` and `remotion/`

- **`remotion/` may only `import type` from `src/`.** It runs in a browser, where Node code can't load.
- **`src/` may import from `remotion/lib/`,** so checks and rendering share one set of maths. For example, `validate` predicts furniture overlaps with the same `remotion/lib/dressing.ts` the renderer uses.
- So the `remotion/lib/` files that `src/` uses (`actor3d`, `camera`, `camera3d`, `cashStack`, `docReveal`, `dressing`, `geoMap`, `ik2d`, `motionClip`, `poses`, `rigContinuity`, `shoutout`) must stay free of React and browser code.

## How a video renders

`npm run video` runs `src/cli/video.ts`, which goes through six steps:

| Step | What happens | Main file |
|---|---|---|
| 1. check | The same rules as `npm run validate` | `src/cli/validate.ts`, `src/script/checks.ts` |
| 2. voice | One recording per scene, reused while the text and voice are unchanged | `src/render/voice.ts` |
| 3. timings | whisper.cpp finds when each word is spoken | `src/render/timings.ts`, `src/render/align.ts` |
| 4. plan | Turns words into frames; sets scene lengths, captions, sound effects and music | `src/render/plan.ts` |
| 5. render | Remotion draws the plan (its temporary bundle comes from `src/render/tempBundle.ts`, which deletes it afterwards) | `src/render/remotion.ts` → `remotion/Root.tsx` |
| 6. finish | Loudness, output checks and `upload.txt` | `src/render/finish.ts` |

**All timing decisions belong in step 4,** never in the drawing code.

`npm run check-scenes` is the quick version: it estimates word timings without recording a voice, then draws still pictures of each scene.

## How a frame is drawn

`remotion/Short.tsx` places each scene on the timeline. A scene draws **one** of three pictures:

| The scene has | Drawn by |
|---|---|
| `scene3d` (most scenes) | `remotion/three/Scene3D.tsx` |
| `geoMap` | `remotion/maps/GeoMap.tsx`, or `remotion/maps/Globe3D.tsx` when `renderer: "globe3d"` |
| neither | a template from `remotion/templates/` with 2D characters |

Captions, the logo, transitions and film grain go on top.

A script with a top-level `world` is different: `Short.tsx` draws one `remotion/three/world/WorldView.tsx` under all the scenes, and the scenes add only captions and the logo.

### Inside a 3D scene

For every frame, `Scene3D.tsx`:

1. **Lays out the set:** separates overlapping furniture (`remotion/lib/dressing.ts`) and puts items on tabletops.
2. **Places the characters:** works out where each one is (`evaluateActor3d`) and keeps them out of solid objects (`remotion/lib/obstacles3d.ts`). Someone who sits in the scene keeps their place at that seat (`seatPlaceOf` in `stageCast.ts`): when they stand up they step in front of it, and their own chair and desk don't push them away. `carry.seat` keeps that across a cut.
3. **Aims the camera:** picks the current shot (`activeShot`) and works out its position (`camera3dPose`), both in `remotion/lib/camera3d.ts`. `sceneCamera` in `remotion/lib/sceneCamera.ts` puts them together, so any scene can ask for another scene's camera.
4. **Draws the world:** environment, props, set pieces, animals, dressing, lights, crowd and effects.
5. **Draws the characters:** `remotion/three/Character2D3D.tsx`, posed by `evaluateActorPose`. `viewWhileTurning` resolves continuous 360° camera-relative 16-way directions (`22.5°` increments from `front` through `back` and mirrored left counterparts) from world heading vs `billboardYaw` (or screen-locked when `facingMode: "screen"`), with continuous torso/face/limb perspective scaling, receding-feature scale-out, smooth limb depth ordering, camera-pitch vertical face parallax (`cameraPitchParallaxY`), and vertex-matched head silhouette morphing (`morphHeadOutline` in `remotion/lib/profileShapes.ts`, rendered by `remotion/three/ProfileParts.tsx`); sculpted per-`eyeShape` eyes, `noseShape` front/continuous-yaw 3/4 noses, organic viseme mouths, curved torso folds, sculpted Bézier hands (`front`/`three-quarter`/`side`/`back`), and view-specific barefoot silhouettes live in `remotion/lib/anatomyShapes.ts`, `Character2D3D.tsx`, and `CharacterAppearanceLayers.tsx`. With `characterStyle: "3d"` it draws `remotion/three/people/Person3D.tsx` instead: `lib/people/fromScript.ts` turns the same character and its state into a stance and a face, `figure.ts`, `hair.ts` and `wardrobe/` make the body and clothes once, `drape.ts` hangs skirts each frame, and `skin.ts` and `cloth.ts` draw the surfaces. The camera stands nearer to 3D people (`NEARER_3D` in `sceneCamera.ts`).
6. **Finishes the picture:** focus blur, bloom, colour grade, callouts and vignette.

### 3D people

Scripts with `"characterStyle": "3d"` draw `remotion/three/people/Person3D.tsx` instead of `Character2D3D.tsx`. Both start from the same `evaluateActor3d` state, so a script means the same in either style. For each person and frame:

1. **Where they are:** `placePeople` in `remotion/lib/people/stage.ts` puts partners within reach of each other, sitters on their seat, sleepers on their bed and riders on their saddle.
2. **Where their feet land:** `tracksOf` (same file) follows their way through the scene, and `steps.ts` plans every footfall on the ground, so a planted foot never slides.
3. **What they do:** `playing` in `fromScript.ts` blends the actions in `remotion/lib/people/actions/`, then adds the gesture, `motionSegments`, `handTargets`, things held or handed over, and looking (eyes, then head, then chest). The result is a stance: where hips, hands and feet should be.
4. **The pose:** `poseRig` in `rig.ts` turns the stance into bones within what joints can do. `hold.ts` finds palms and places on the body to touch.
5. **What is drawn:** `PersonFigure.ts` moves the body, face (`face.ts`) and clothes; `drape.ts` hangs skirts and shirt tails; `ActionProps.ts` and `Carried.ts` add things in the hands; `effects.ts` places the signs of feeling clear of hair and hats.

Everything in `remotion/lib/people/` is free of React, so tests can call it directly.

**Clothes** are in `remotion/lib/people/wardrobe/`. `items.ts` lists every item a script can name, with its slot, form, material, years and regions. `dress.ts` makes the clothes, `footwear.ts`, `headwear.ts` and `eyewear.ts` the rest, all from the parts in `cut.ts` and `outfits.ts`. Straps that carry a bag come from `webbing.ts`: they run from the bag round the body and back, over cloth or bare skin. Each garment is grown from the wearer's own body (`fit.ts`), so it fits any build and age. Skirts, robes and other hanging cloth are worked out again for each frame (`drape.ts`) from the pose alone. `src/people/dressCast.ts` adds clothes of the right time and place to people the script leaves without them, and `src/script/wardrobeRules.ts` checks years and regions.

**Crowds:** `crowdOf` in `remotion/lib/people/crowd.ts` decides who is in a block, what they wear and hold, and what each does when. `crowdSize.ts` sets how many people there are and how finely they are drawn. `makeBody` in `remotion/three/people/CrowdBody.ts` turns a few real `PersonFigure`s per block into bodies with fewer points (`simple.ts`). That takes seconds, so `stagePeople` (`src/people/crowds.ts`) does it once before a render and every browser tab reads the files; in the Studio the page makes them itself. `CrowdFigure.ts` lets each body take every member's pose in turn and draws a whole block as one mesh. So a new garment, action or held item works in crowds too.

**Held items:** `remotion/lib/people/held.ts` says how each one is carried and `remotion/three/people/Held.ts` builds it.
- **Fingers:** `grasp.ts` closes each finger until it touches a handle of a given radius (`ROUND` for held items, `FISTS` for what an action brings). `gripOf` in `hold.ts` is the middle of that handle.
- **Things for two hands** (guitar, violin, flute, trumpet, drum, musket): `PLACES` puts the thing on the body, and the hands go to where it is played or held. Left-handed people get it mirrored.
- **Action props:** `remotion/three/people/ActionProps.ts`. In an action, use `holding(mark, off, radius, thumb, fingers)`: `off` is the middle of the handle, and the handle runs out of the thumb's side.
- `tests/people/grips.test.ts` sends rays out of each fist to check that the handle is in it, for a man, a woman and a child, right- and left-handed.

**To add a clothing or held item for 3D people:**

1. Add its name to the schema in `src/script/scriptJson.ts` and its row to `items.ts` (if the 2D style can't draw it, `only3d` names the nearest item that it can).
2. Make it in the file for its slot, or in `held.ts` and `Held.ts`. `tests/people/wardrobe.test.ts` and the type check name what is missing. For a held item, also give its handle radius in `ROUND`. The `fits-*` and `pokes-*` tests check the fit on different bodies and poses.
3. Run `npm run item-table` to refresh the table in `docs/SCRIPT_SYNTAX.md`, and add the source for its years to `docs/HISTORICAL_ATTIRE_GUIDE.md`.

**To add an action for 3D people:**

1. Add its name to `ActorActionSchema` in `src/script/scriptJson.ts`, and its 2D pose in `remotion/lib/actor3d.ts`. `tests/people/actions.test.ts` now fails and names it.
2. Add an entry with that name to the family it belongs to in `remotion/lib/people/actions/`: `standing.ts`, `moving.ts`, `seated.ts`, `story.ts`, `fighting.ts` or `pairs.ts`. `core.ts` explains the parts: start from `idle(c)`, place hands with `on("chin", ...)` for a place on the body or `arm([...])` for a direction, and ease in with `into`. Work everything out from `c.e`, the seconds since it began.
3. If it needs a new thing in the hand, add the name to `PropKind` in `core.ts` and build it in `remotion/three/people/ActionProps.ts`. An action for two people also needs `gap`, how far apart they stand.
4. Run `npx vitest run tests/people`. It checks that the action differs from every other one, keeps hands out of bodies for three builds, stays within joint limits and never jumps.

### Two rules for drawing code

- **Work everything out from the frame number.** Remotion can draw frames in any order, so never use `Math.random()`, the clock or values remembered from an earlier frame. For variety, use a hash of an id, as `actorPersonality` does.
- **Use the right clock.** `worldFrame` slows down in slow motion (people, props, animals). `sceneFrame` doesn't (the camera).

### Living worlds

One 3D place lasts the whole video (`world` in `script.json`). `planWorld` turns words into frames, and `worldAt(plan, frame)` works out the whole world for one frame by applying every event begun so far, in order. A finished event stays applied, which is why changes last. `cameraPath` is one smooth curve through every camera stop.

| Part | File |
|---|---|
| Names of kinds, actions and views | `remotion/lib/world/actions.ts` |
| What each action does | `apply` in `remotion/lib/world/state.ts`; ground in `terrain.ts` |
| A described place (`land`): its ground, layers and surroundings | `remotion/lib/world/land.ts`; waves in `waves.ts`, shaking in `shake.ts`; its rules in `src/script/landChecks.ts` |
| Camera: where a stop stands, the curve, stops nobody wrote | `remotion/lib/world/views.ts`, `path.ts`, `autoStops.ts`; `worldLens` in `src/script/worldChecks.ts` gives checks and planning the same lens as the render, for 9:16 and 16:9 |
| People: steps, jobs, carrying | `remotion/lib/world/people.ts` puts them together from `gait.ts` (where feet land, by distance), `jobs.ts` (hands and tools) and `limbs.ts` (the body, by two-bone reach) |
| 3D people in a world | `src/people/crew.ts` decides who each person is and what they wear; `remotion/lib/world/react.ts` has reactions and the clock of a job that waits for one; `remotion/lib/people/working.ts` turns what the world says (feet, tool, load, feeling) into a stance; `remotion/three/people/CrewMember.tsx` draws it. Videos without 3D characters keep `Worker.tsx` |
| Drawing | `remotion/three/world/` (`Things.tsx`, `Worker.tsx`, `Ground.tsx`); `WorldView.tsx` picks the plain draft or the finished look |
| Finished look | `remotion/three/world/real/` (river places: `Land.tsx`, `River.tsx`; described places: `Terrain.tsx`, `Waters.tsx`, `Around.tsx`, `Homes.tsx`; both: plants, sky, vehicles, solid things, rain, dust and spray), `finish.tsx` (surfaces), `remotion/lib/world/look.ts` (daylight, foam, which drawing each kind gets) |
| Sounds | which and when: `remotion/lib/world/sounds.ts`; how each is made: `src/render/worldSfx.ts`; played in `remotion/Short.tsx` |
| Schema, rules and timing | `src/script/worldSchema.ts`, `src/script/worldChecks.ts`, `src/render/planWorld.ts` |
| Stills for the review sheet, and the thumbnail's moment and camera | `remotion/lib/world/review.ts` |
| Which places are offered | `remotion/lib/world/places.ts` |
| Script chain (`Turn:`) and caption meanings | `oneTakeWarnings` in `src/script/checks.ts`, `src/script/tags.ts` |
| Colours, usual times, view angles, sound levels | `world:` in `channels/<id>/style_bible.yaml` |

### Engineering scenes

A scene with `scene3d.machine` skips the character world: `Scene3D.tsx` hands it to `remotion/three/engineering/EngineScene.tsx`.

The stage is shared and the thing on it is a *subject*. `SubjectScene.tsx` does everything any subject needs (stage, camera, cuts, exploded view, spotlight, characters, overlay). A subject supplies its shapes, bounds, motion and where labels attach, through the contract in `subject.ts`; the four-stroke engine is `engineSubject.tsx`, and `EngineScene.tsx` only joins the two. Shared planning is `subjectPlanner` in `planMachine.ts`, and shared validation is `subjectErrors` in `engineeringChecks.ts`.

| Piece | File |
|---|---|
| Fact sheet and its rules | `src/script/machineSheet.ts`, `src/script/engineeringChecks.ts` |
| Turning the sheet into render data | `src/render/planMachine.ts` |
| Motion, shapes, exploded view, gas, heat, arrows, label placement | `remotion/lib/engineering/` (pure, unit-tested) |
| Model parts, assembly, states (pure, unit-tested) | `remotion/lib/model/` (`registry.ts`; electrical: `electric.ts`, `circuit.ts` with `circuitParts.ts`, `gridParts.ts`, `batteryParts.ts`, `computerParts.ts`) |
| Structures (frames, cables, forces) | `remotion/lib/model/{frame,suspension,structure,civilParts,buildingParts,sway,damParts,dam,damSection,tbmParts,tbm,terrainParts,terrain,volcanoParts,volcano,tsunamiParts,tsunami,waterParts,water}.ts` (map arrival lines: `src/geo/travelTime.ts`), `remotion/three/engineering/ForceArrows.tsx` |
| Ready-made models (rewrite `docs/MODEL_CATALOG.md` with `npm run model-catalogue`) | `config/model-library/` |
| A gravity dam cut open, filling the frame (`model.section`) | `remotion/three/engineering/DamSection.tsx`, its landscape and weather in `DamLandscape.tsx`, its foam, spray and pipe pictures in `sectionTextures.ts`; its geometry in `remotion/lib/model/damSection.ts` |
| The four-stroke engine: its shapes, camera flights, motorcycle, and the workshop round it | `remotion/lib/engineering/geometry.ts`, `engineCamera.ts`, `motorcycleShape.ts`, `remotion/three/engineering/MotorcycleShell.tsx`, `WorkshopStage.tsx` |
| What the dam and river cutaways share: surfaces and shaders, solids, camera flights | `remotion/three/engineering/cutawayMaterials.ts`, `cutaway.tsx`, `remotion/lib/model/cutawayCamera.ts` |
| A bridge pier being built in a river, cut open (`model.works`) | `remotion/three/engineering/PierSection.tsx`, its river and banks in `PierLandscape.tsx`; its geometry in `remotion/lib/model/pierSection.ts` |
| A stratovolcano in its landscape, whole or cut open (`model.volcano`) | `remotion/three/engineering/VolcanoView.tsx`, its surfaces and shaders in `volcanoMaterials.ts`; its land, layers, lava path and named places in `remotion/lib/model/volcanoSection.ts`, ash and steam in `volcanoAsh.ts`, and its aimed camera in `volcanoCamera.ts`, which reaches the stage through `Subject.camera` |
| An aerial shell at its launch site, cut open, climbing and bursting (`model.fireworks`) | `remotion/three/engineering/FireworksView.tsx`, its surfaces, trails, smoke and glow in `fireworksMaterials.ts`; its sizes, events, flight, named places and aimed camera in `remotion/lib/model/fireworksSite.ts`, star motion and the flash limit in `fireworksBurst.ts`, smoke and flame in `fireworksSmoke.ts`, its parts in `fireworksParts.ts`. The aiming shared with the volcano is in `aim.ts`; launch and burst sounds are placed in `src/render/plan.ts` |
| The cutaway flush toilet (`scene3d.toilet`; not a model, it needs no fact sheet) | `remotion/three/toilet/ToiletView.tsx`, its solids in `shapes.ts`, surfaces and shaders in `materials.ts`, glass and pail in `Pourers.tsx`, arrows in `Marks.tsx`; its outline, stages and camera in `remotion/lib/toilet/`; its rules in `src/script/toiletChecks.ts`; its sounds in `TOILET_SOUNDS` in `src/render/plan.ts` |
| Current dots, lamp light, ions | `remotion/three/engineering/CurrentMarkers.tsx`, `CellMarkers.tsx` |
| Stage, materials, cuts, post effects | `remotion/three/engineering/` |
| Notes, labels and drawn lines (HTML over the 3D) | `remotion/three/engineering/Overlay.tsx`, `overlayContent.ts` |
| Look | `engineering:` in `channels/<id>/style_bible.yaml` |
| On-screen wording and units | `engineeringNotes`, `units` in `channel.json` |

### The realistic look

- **Houses:** `remotion/lib/realisticHouse.ts` builds the shapes (one function for each style in `DRAW`), `remotion/three/realistic/House.tsx` draws their surfaces. To add a style, add it there and to `SET_PIECE_OBJECTS`, `HOUSE_STYLES` and `RECIPES`, then to the lists in `docs/SCRIPT_SYNTAX.md` and the scene and art director roles. `tests/fixtures/realistic-houses` shows them all.
- **Rooms and furniture:** `remotion/lib/realisticRoom.ts` cuts the walls, windows, trim and ceiling; `Room.tsx` adds the view outside and the light that comes in, a second shadow light held back by an unseen wall with the same openings. `remotion/lib/realisticFurniture.ts` builds the furniture at the sizes in `DRESSING_FOOTPRINT`, and `Furniture.tsx` draws it. Soft and turned shapes are in `realisticShapes.ts`; surfaces are shared with the houses in `House.tsx`. The TV, clock, fan and chandelier are in `realisticFixtures.ts` and `Fixtures.tsx`; cactuses and rocks in `realisticDesert.ts` and `Desert.tsx`. `tests/fixtures/realistic-interiors` shows them.
- **Vehicles:** `remotion/lib/realisticVehicles.ts` builds each one with its nose to +x, at the sizes in `VEHICLE_SPECS` and `VEHICLE_SCALE_TABLE`; `realisticBody.ts` has the curved skins, windows, lamps and wheels they share, and `Vehicles.tsx` draws them. `realisticAircraft.ts` builds the airplane, fighter jet and helicopter from `hull` and `foil` (wings, fins and blades); rotors are built apart so they can turn. `realisticTrain.ts` builds the train and its track; `Scene3D` passes the `tracks` to `Environment3D`, which keeps grass and trees off them. Lamps switch on when `dark` is set in the render style. `realisticShips.ts` builds the boats and ships on the hull shapes of `geo/hull.ts`, carried on below y = 0 so they sit in the sea while decks stay at `deckY`; `buildFoam` draws the waterline from `waterY` in the render style, and `Ships.tsx` draws them with their gangplank or ladder. `realisticCabins.ts` builds the five vehicle interiors (walls with real openings, listed in `CABIN`, and a ceiling apart); `Cabins.tsx` draws them, passes the scenery of `Outside` (`Room.tsx`) by the windows, and lets the sun in through `CABIN`'s openings only. `realisticMachines.ts` builds the tank, rocket (with its launch mount, and `ENGINES` for the flames) and satellite; `Machines.tsx` draws them. `GlbModelProp` draws the simple car, bus and ship library models as these (`REBUILT` in `Props3D.tsx`). Parked cars in high shots use the light `far` car. A ridden motorcycle is placed over its set piece parts by `motorcycleFit` (`rideFit.ts`) and drawn by `RiddenMotorcycle`, with wheels built apart so they roll. `tests/fixtures/realistic-vehicles`, `realistic-ships`, `realistic-cabins` and `realistic-machines` show them.
- **City, space and small items:** `realisticCity.ts` builds a whole city from the plan of `aerialLayout.ts` as two merged pieces (near and far), and the `building` and `tower` props; keep the plan object the same between frames (`communityPlan` in `Environments.tsx`), as the shapes are cached for it. `realisticSpace.ts` builds the spaceship and space station, `realisticSmall.ts` the flowers, signs, streetlight and other small dressing. `City.tsx`, `Space.tsx` and `Small.tsx` draw them. `tests/fixtures/realistic-rest` shows them, with a ridden motorcycle.
- **Planets, sun, black hole, comet, nebula:** `Cosmos.tsx` draws them with shaders of their own that all read one tiling noise volume; `lib/cosmos.ts` makes that volume, the cratered rock and the list of cities lit at night. The black hole and nebula are followed ray by ray through a ball and take the depth of its middle, so people pass in front or behind. `tests/fixtures/realistic-cosmos` shows them.
- **The universe at large:** `DeepSpace3D.tsx` draws the galaxy, galaxy field, horizon and CMB spheres, the balloon universe, the observable universe cut open (distances in `UNIVERSE_GLY`), cosmic web and light wave, for both looks. Fields and the web are one small camera-facing card per point; `lib/cosmos.ts` places the points and holds each prop's radius (`COSMIC_RADIUS`), which the camera uses to frame it.

`look` on a video (`script.json` → `RenderPlan.look` → `RenderStyleContext`) switches the drawing, never the script's words.

| What | Where |
|---|---|
| Surfaces: grain, wear and shine added to the lit materials | `remotion/three/realistic/surface.ts`; which kind gets which pattern in `remotion/lib/realisticSurface.ts` |
| Every other lit object in a scene | `remotion/three/realistic/RealisticEverything.tsx` dresses it on its own; a new object needs nothing, as long as it uses `SurfaceMaterial` or `meshStandardMaterial`. Unlit `meshBasicMaterial` is for lamps, screens, eyes and lines; `tests/remotion/realistic-coverage.test.ts` counts them |
| Sky, ground, grass and trees; sea and rivers; weather | `Outdoors.tsx`, `Sea.tsx`, `Weather.tsx` in `remotion/three/realistic/` |
| Light and sky colours for each `lighting` mood | `remotion/lib/realisticLight.ts` |
| Smoke, fire, sparks and the other `vfx` kinds | `Effects.tsx`, `particles.tsx`. A new `vfx.kind` needs an entry in `EFFECT`, or in `DRAWN` to stay as it is |
| Camera of models and of full realistic views | `src/script/modelCamera.ts` (choice), `remotion/lib/model/stageCamera.ts` (moves round the stage) |

**The cinematic finish** is a layer over the realistic look, for videos that record `"finish": "cinematic"`. `finishOf(plan)` in `remotion/lib/styleBible.ts` turns the video's choice into settings; without them every drawing stays as it was.

| Part | Where |
| --- | --- |
| Settings, film grades and which effects count as flashes (pure) | `remotion/lib/finish.ts`; checked in `src/config/styleBibleTypes.ts` |
| The chain: mirror, scene with its depth, crevice shade, glow and light in the air, depth of field, tone, grade | `remotion/three/finish/FinishFx.tsx`, used by `Scene3D.tsx`, `world/WorldView.tsx` and covers. Full views use its passes in `engineering/EngineeringPost.tsx` |
| What gives off light | `remotion/three/finish/lights.ts` |
| Reflections | `remotion/lib/mirror.ts` picks the one level surface that fills most of the picture (pure); `remotion/three/finish/mirror.ts` draws the scene mirrored in it, before the scene itself. `Sea.tsx`, `RealisticGround` in `Outdoors.tsx`, `River.tsx` and `Waters.tsx` read it |
| Beams and low-sun rays | `remotion/lib/beams.ts` shapes them and says how strong they are in each light (pure); `remotion/three/finish/beams.tsx` draws them. Put `<Beams>` beside a new lamp; `Sun` in `FinishFx.tsx` gives the rays |
| Surfaces | `remotion/three/realistic/surface.ts`: `GLSL` holds colour, bumps and shine for each pattern, and `RICH` adds rust and hollows for the finish. A hand-made material says what it is made of with `{...made("wood")}` from `remotion/three/realistic/made.ts`; a test fails without it. One-take things go through `remotion/three/world/finish.tsx` |
| Ground detail | `remotion/lib/groundDetail.ts` decides what lies where (pure): a new kind of ground needs one line in `LIES`, a new thing one entry in `BITS`, `BIT_SIZE` and the shapes of `remotion/three/GroundDetail.tsx`, and a colour in `ground_colours`. `remotion/lib/sceneGround.ts` keeps ordinary scenes clear; `remotion/lib/world/detail.ts` does it for one-take videos |
| Repeats | `remotion/three/Copies.tsx` draws one shape many times. `repeats` in `remotion/lib/dressing.ts` finds furniture that can share a draw, and `BuiltCopies` in `remotion/three/realistic/House.tsx` draws it |

Nothing glows because it is bright. A new lamp, flame or screen has to be marked: `userData={GLOWS}` or `userData={SCREEN}` on the mesh, `emissive` on a `SurfaceMaterial`, a `glow = ` pattern in `realistic/House.tsx`, or a `uLightOnly` uniform in a shader that also draws ordinary surfaces. Add it to the list in `tests/remotion/finish-grade.test.ts`.

A level surface mirrors the scene when its mesh carries `userData.mirror` (height, outline, strength) and its material `mirrorUniforms()` with `MIRROR_GLSL` in the shader. Give dry ground strength 0, so that it hides water under it. Rain, grass and dust stay out with `userData={UNMIRRORED}`.

**Building a full realistic view** for a new main subject (`volcano` and `fireworks` are the examples to follow):

1. Plan it as an OpenSpec change. Collect sourced sizes for the fact sheet.
2. Put the pure part in `remotion/lib/model/`: its sizes from the sheet, its events, its named places, and a camera aimed at them with `aim.ts`. Work every frame out from the time alone.
3. Draw it in `remotion/three/engineering/<Subject>View.tsx` with the shared shaders in `remotion/three/realistic/glsl.ts`, in one unbroken landscape with light from one direction.
4. Add its block to `ModelViewSchema` and `modelChecks.ts`, its default shots to `modelCamera.ts`, and its timing to `src/render/planModel.ts`.
5. Show the owner stills beside an approved view, and go on only after approval.
6. Name the block in `REALISTIC_VIEWS` (`src/script/modelLibrary.ts`) and in the library entry's `realisticView`, with nothing in it from a single video. Run `npm run model-catalogue`. Validation then asks for the view in every realistic video on that subject.
7. Add a benchmark fixture (limit 2×) and document the block in `docs/SCRIPT_SYNTAX.md`.

`npm run bench:engineering` compares its frame time with a normal scene (limit 2×). `npm run bench:look` compares the same scenes in both looks (limit 2×), then in both finishes (limit 1.5×), then with 2D and 3D characters (limit `people_3d.max_render_ratio`); add `-- looks`, `-- finishes` or `-- characters` for one part alone. `npm run ref:frames -- --check` confirms other scenes did not change; name fixtures after it to do only those.

## Where to change things

Most additions follow the same path: **add it to the schema → draw it → check it → tell the roles.** The last step is `.claude/agents/scene-director.md`, then `npm run sync-agents`. If a role doesn't know about something, it never gets used.

| To add or change | Schema, in `src/script/scriptJson.ts` | Then edit |
|---|---|---|
| Character action | `ActorActionSchema` | `postureForAction` in `remotion/lib/actor3d.ts`. Sitting actions also go in `SEATED_ACTIONS` there and in the two seated lists in `src/script/checks.ts` |
| Body & head gestures | `CharacterGestureSchema`, `ActorActionSchema` | `GESTURE_REGISTRY` in `remotion/lib/gestures.ts`, 6-step hand morphs in `remotion/lib/handPose.ts`, hand silhouettes & face parallax in `remotion/three/Character2D3D.tsx` |
| Limb IK, arm clips & joint limits | `motionSegments`, `handTargets`, `inkPath` in `CharacterSpecSchema` | `remotion/lib/ik2d.ts` (2-bone IK, also used by `reachRight`), `groundLocomotionLegs` & the gait ramp in `remotion/lib/actor3d.ts`, `remotion/lib/motionClip.ts` (eases, `kf`, arm poses, envelopes, hand targets), `remotion/lib/hoseLimb.ts` (continuous ink path), `remotion/three/Character2D3D.tsx`; `atWord` in `resolveReactionTimes` (`src/render/plan.ts`); snap warnings from `remotion/lib/rigContinuity.ts` in `src/script/checks.ts` |
| Story action (key poses, props, two-person moves) | `ActorActionSchema` | `STORY_ACTIONS` in `remotion/lib/storyActions.ts`; props & falling food residue (`eat_fruit`/`eat_kamayan`/`sit_eat`) in `remotion/three/StoryProps2D.tsx`; modern ones in `ACTION_MIN_ERA` in `src/script/era.ts` |
| Jump physics, footwear & 16-way monkey anatomy | `ActorChoreography3dBeatSchema` (`y`), `CharacterAppearanceSchema` | Takeoff crouch, parabolic jump arc & airborne leap pose in `remotion/lib/actor3d.ts`; automatic takeoff/landing dust clouds in `remotion/lib/jumpDust.ts` (`remotion/three/Scene3D.tsx`); exact ankle pivot, symmetric front stance, shin-aligned pitch & the articulated boot ankle (`footwearShaftRotZ`: boots/combat-boots/greaves draw a planted foot plus a separate shin-aligned shaft, `makeBootShaftShape` in `remotion/lib/anatomyShapes.ts`, so tall footwear never detaches from diagonal shins) in `remotion/lib/footwear.ts`; 16-way simian face/ear/nose transforms in `remotion/lib/monkeyFace.ts` (`remotion/three/Character2D3D.tsx`, `remotion/three/ProfileParts.tsx`) |
| Carry-over between scenes | `continues` in `CharacterSpecSchema` | `src/script/carryOver.ts` works out the state, clothes, place and travel for the plan and the checks, from where `stageCast` (`remotion/lib/stageCast.ts`) draws everyone as the last scene ends; `evaluateActor3dCore` in `remotion/lib/actor3d.ts` starts from it |
| Living world: thing kind, action or view | names in `remotion/lib/world/actions.ts`, fields in `src/script/worldSchema.ts` | `state.ts` or `views.ts` in `remotion/lib/world/`, `remotion/three/world/Things.tsx`, its finished drawing (`FINISHED` in `look.ts`, `real/`), its sound (`sounds.ts`), a usual time or angle in the style bible (`src/config/styleBibleTypes.ts`), the lists in `docs/SCRIPT_SYNTAX.md` |
| One shot through several places | `oneTake`, `PassageSchema` in `src/script/scriptJson.ts`; checks in `src/script/carryOver.ts` | `remotion/lib/passage.ts` (camera and masks, pure), `src/render/passages.ts` (timing, doorways), `remotion/fx/PassageVeil.tsx`, `remotion/Short.tsx` |
| One shot over two scenes | `continuesShot` in `SceneSchema` | `joinedPose` in `remotion/lib/sceneCamera.ts`; checks in `src/script/carryOver.ts` |
| Facial expression | `ActorExpressionSchema` | `faceFor` and `emotionPhysics` in `remotion/lib/actor3d.ts`; script tags in `src/script/tags.ts` and `config/expressions.yaml` |
| Face effect (sweat, tears) | `CharacterFxSchema` | 2D: `remotion/three/FaceFx3D.tsx`; 3D: `remotion/lib/people/effects.ts` and `remotion/three/people/skin.ts` |
| Clothing or held item | `CharacterAppearanceSchema` | 2D: `remotion/three/CharacterAppearanceLayers.tsx`; global 9-region historical attire validation in `src/script/attireRules.ts` (`docs/HISTORICAL_ATTIRE_GUIDE.md`); 3D: see "3D people" above |
| Photo-head cutout (opt-in real photo) | `PhotoHeadSchema` (`appearance.photoHead`) | `src/cli/new-video.ts` (`--photo-heads`), `src/cli/fetch-refs.ts` (expanded reliable hosts + Commons real-photo check + `refs/manifest.json`), `src/assets/photoHeadCrop.ts` & `src/cli/cut-heads.ts` (ONNX `Xenova/face-parsing` + `sharp` -> `heads/<id>.png` + `heads/manifest.json`), `src/render/photoHeadAssets.ts` (`stagePhotoHeads` in `video.ts`/`check-scenes.ts`), `photoHeadErrors` in `src/script/checks.ts`, `remotion/lib/photoHead.ts` (chin anchor & `PHOTO_HEAD_Z < PHOTO_HEAD_HEADWEAR_Z < FACE_FX_TOP_Z`), `remotion/three/PhotoHead2D.tsx` |
| Photo-head reactions (`photoHead.variants`) | `PhotoHeadSchema.variants`, names in `src/script/photoHeadVariants.ts` | `fetch-refs.ts` / `cut-heads.ts` (`<id>_<variant>` entries, never fatal), `photoHeadErrors`, `stagePhotoHeads` (`photoHeadMeta.<id>.variants`), `pickPhotoHead` in `remotion/lib/photoHead.ts` (expression, then angle, then main; swap from `expressionHeadBlend` in `actor3d.ts`), `remotion/three/PhotoHead2D.tsx` (loads the whole set before the first capture) |
| Style bible table of contents | generated block in `style-bible.md` | `src/cli/style-toc.ts` (`withToc`), run by `/make-video` steps 4a and 4c and `/visual-audit` |
| Prop | `Prop3dSchema` | `remotion/lib/vehicleScale.ts` (canonical real-life `1u ≈ 1m` scale table for ships, boats, `panokseon`, `turtle-ship`, `atakebune`, vehicles & aircraft), `remotion/lib/flags.ts` (pure star-grid, heraldic knot & cloth-wave math for `Flag3D.tsx`), `remotion/lib/flagClearance.ts` (3D flag-vs-sail/prop/character collision detection & render-time auto-clearance), `remotion/three/Props3D.tsx`, `remotion/three/Watercraft3D.tsx` (real-scale lofted 3D boats/ships including Joseon `panokseon`/`turtle-ship` & Sengoku `atakebune`, plus boarding gangplanks/ladders); its solid size in `PROP_FOOTPRINT` (`remotion/lib/obstacles3d.ts`); its habitat domain in `remotion/lib/worldPlacement.ts`; local `.glb` models in `assets/models/catalog.json` (`src/assets/modelCatalog.ts`) |
| Set-piece shape | `SET_PIECE_SHAPES`, `SetPieceSchema` (`attachTo`, `footrest`, `hollow`) | `remotion/three/SetPieces.tsx` (hollow `torusGeometry` `ring`, physics-aware `attachTo` character riding, bike rider legs and pedals in `remotion/lib/rideFit.ts`, `hollow` chambers skipped by `remotion/lib/obstacles3d.ts`), `remotion/three/SmallObjects3D.tsx` (foods, utensils, cookware & small tabletop props), `remotion/lib/smallObjects.ts`, `remotion/lib/setPieceGround.ts` (auto tabletop seating), `remotion/lib/portalDoors.ts` (animated hinged `portal-doors`), `remotion/lib/geo/chamfer.ts`, `remotion/lib/geo/latheProfiles.ts`, `remotion/lib/geo/organic.ts`, `remotion/lib/geo/hull.ts` (parametric lofted `boat-hull`), `remotion/lib/geo/uv.ts` |
| Furniture or dressing | `DRESSING_KINDS` | `remotion/three/dressing/index.tsx`, `remotion/lib/modelMatch.ts` (semantic `.glb` auto-upgrade); its size in `remotion/lib/dressing.ts` |
| Animal | `ANIMAL_SPECIES`, `ANIMAL_BEHAVIORS` | look in `remotion/three/Animals3D.tsx` (including dedicated `EquineRig` for horses & cavalry mounts), movement in `remotion/lib/animal3d.ts` |
| Ballistic projectiles | `ProjectileSpecSchema` (`scene3d.projectiles`) | math in `remotion/lib/projectiles.ts` (tip-first flight, ground planting, `landOn`), moving-target leading in `remotion/lib/projectileLead.ts` (applied in `Scene3D` staging), 3D arrows/bolts/bullets/cannonballs/spears in `remotion/three/Projectiles3D.tsx`, era rules in `src/script/era.ts`, `atWord` & SFX in `src/render/plan.ts`; archers aimed and timed to their volleys by `syncArchers` (`remotion/lib/archery.ts`, run in `stageCast`), with the upright drawn bow in `DynamicWeaponLayer` |
| Crowd behaviour & wardrobe | `CrowdSchema` (`CrowdWardrobeSchema`, `moveTo`) | traits, `evaluateCrowdOrigin` (`moveTo` travel + auto-heading), wardrobe resolution (`resolveCrowdMemberWardrobe`) in `remotion/lib/crowd3d.ts`, 2D articulated `Character2D3D` crowd formations in `remotion/three/Crowd3D.tsx`, 3D crowds in `remotion/lib/people/crowd.ts` and `remotion/three/people/CrowdFigure.ts`, era wardrobe checks in `src/script/era.ts` |
| Camera move | `Camera3dSchema` | the automatic choice for scenes without a camera in `src/script/autoCamera.ts` (run right after parsing, by every command), with the limits it shares with the checks in `src/script/cameraRules.ts`; `camera3dPose` & `blendCameraPoses` in `remotion/lib/camera3d.ts` (curved Bézier swoops, 3-octave angular handheld, `front-follow`/`orbit-follow`/`raking-bow`/`diagonal-sweep`/`deck-tracking`/`rack-focus`/`hero-reveal`/`dolly-arc-settle`/`whip-push-in`/`whip-pull-out`/`portal-push-through`/`focus-shift`/`follow-projectile`); `dampedTargetPos` (runner/flight follow-through), `focusProp` prop framing (aspect-aware), `focusTo` live resolution & `ACTOR_AWARE_CAMERAS` in `remotion/lib/sceneCamera.ts`; automatic word-triggered object zoom in `src/render/autoObjectZoom.ts` (`src/render/plan.ts`); `applyBattlefieldStandoff` in `remotion/lib/battlefield.ts`; its sound in `src/render/sfx.ts` |
| Science props (space, body, sea) | `SPACE_PROP_TYPES`, `BIO_PROP_TYPES`, `UNDERWATER_PROP_TYPES` | `remotion/three/SpaceProps3D.tsx`, `DeepSpace3D.tsx`, `BioProps3D.tsx`, `AnatomyProps3D.tsx`, `UnderwaterProps3D.tsx` (materials and motion), `cellShapes.ts`, `organShapes.ts`, `seaShapes.ts` (geometry), `spaceMaterials.ts` (surfaces), `scienceMaterials.tsx` (glow, ring, see-through skin), `remotion/lib/scienceShapes.ts` (noise, tubes, meshing, DNA, heartbeat) |
| World, ground, water or weather | `EnclosureModuleSchema`, `GroundModuleSchema`, `WeatherModuleSchema` | `remotion/three/Environments.tsx` (heightfield mountains/hills, mood-lit clouds, textured houses/roads, river embankments), `remotion/lib/noise.ts` (tileable fBm/ridged/Worley noise & normal maps), `remotion/lib/terrain3d.ts` (terrain/foliage/boulder/island geometry, `buildShrubData`), `remotion/three/Shrub3D.tsx` (the one realistic shrub used for wilderness undergrowth and the `bush` dressing), `remotion/three/textures.ts` & `remotion/three/materials.tsx` (PBR normal/roughness maps), `remotion/three/Water3D.tsx` & `remotion/three/waterTex.ts` (PBR ocean/river ripples & foam) |
| Lighting mood & shadows | `lighting`, `lightingWave` in `Scene3dSchema` | `remotion/lib/lighting.ts` (10 mood presets, `lightingWaveProgress`, PBR overrides, `cameraRelativeRimPos`, `keyDirectionFromAngles`, `shadowFrustumFor`), `remotion/lib/geo/vertexAo.ts` & `remotion/lib/geo/trim.ts`, `remotion/three/LightShafts3D.tsx` (`remotion/lib/lightShafts.ts`), `remotion/three/Environments.tsx` (mood-aware PMREM IBL & light rig), `remotion/three/PostFx.tsx` (opt-in `GTAOPass`) |
| Explosion, fire and other effects | `VFX_3D_KINDS` (`dust-cloud`, `ember-haze`, etc.) | `remotion/three/Vfx3D.tsx` |
| Readable document | `DocRevealSchema` | `remotion/lib/docReveal.ts` (timing), `remotion/lib/docTexture.ts` (the page), `remotion/three/Document3D.tsx` (3D) |
| Offline map (`geoMap`) | `GeoMapSpecSchema` | `remotion/lib/geoMap.ts` (globe/Mercator camera, tilt, `joinFrom`, factions, polygons, routes, widgets), `remotion/lib/geoMaritime.ts` (ocean-only sea-lane routing for `marker: "ship"`), `remotion/lib/geoPhysical.ts` (oceans/rivers), `remotion/lib/geoLakes.ts` (lakes, from `assets/maps/lakes-10m.json`), `src/render/plan.ts` (`geoMapTiming` + map SFX), `remotion/maps/GeoMap.tsx` (SVG map; also exports the shared pin, route, label and HUD glyphs), `remotion/Short.tsx` (picks the renderer; host PiP) |
| 3D globe map (`geoMap.renderer: "globe3d"`) | `GeoMapSpecSchema` (`renderer`, `paper-atlas` theme); errors in `src/script/checks.ts` and `shotJoinErrors` (`src/script/carryOver.ts`) | `remotion/lib/globe3d.ts` (lon/lat → 3D, camera pose, screen projection, graticule step, seeded noise, regional patch bounds), `remotion/maps/globe3dTextures.ts` (land, coast-distance, border, paper/relief and overlay-mask bakes), `remotion/maps/Globe3D.tsx` (ThreeCanvas globe + shaders + SVG overlays), `resolveGlobePalette` / `cameraGeoMapSpec` in `remotion/lib/geoMap.ts` |
| Scene transition & overlays | `transition`, `fx`, `crt` in `SceneSchema` | `ScenePlan` in `src/render/types.ts`, `remotion/lib/transitions.ts`, `remotion/fx/FxOverlay.tsx` (`comic_burst`, stepped `speed_lines`), `remotion/fx/CrtOverlay.tsx` (opt-in `crt_finish`), `remotion/lib/whiteboardSchedule.ts` & `remotion/templates/WhiteboardSketch.tsx`; if showy/emotional, `SHOWY_TRANSITIONS` / `EMOTIONAL_TRANSITIONS` in `src/script/checks.ts` |
| Rolling numeric ticker | `numberTickers` (`NumberTickerSpecSchema`) in `SceneSchema` | `remotion/lib/numberTicker.ts` (pure rolling-digit math), `src/render/plan.ts` (`atWord` → `startFrame` + same-position handoff + `"pop"` SFX), `remotion/components/NumberTicker.tsx` (`NumberTickerLayer` mounted in `remotion/Short.tsx`), `atWord` warning in `src/script/checks.ts` |
| Shoutout scene (manual via prompt only) | `role: "shoutout"`, `template: "shoutout"` | `remotion/lib/shoutout.ts` (sequential multi-screenshot timing), `remotion/templates/Shoutout.tsx` (reuses `OutroBackdrop` + `OutroVfxLayer` from `remotion/templates/CallToAction.tsx`, no logo/Follow/captions), `src/render/shoutoutAssets.ts` (auto-stages screenshots from `videos/<channel>/<slug>/` in `src/cli/video.ts` & `src/cli/check-scenes.ts`), `remotion/Short.tsx` |

Objects that only existed in some eras also need a rule in `src/script/era.ts`.

| To change | Edit |
|---|---|
| A `validate` rule | `src/script/checks.ts`: `checkScriptJson` blocks a render, `sceneWarnings` only warns |
| A QA check | `src/qa/validate.ts` |
| A colour, speed, size or volume | `channels/<id>/style_bible.yaml` |
| A new style setting | `src/config/styleBibleTypes.ts`, its fallback in `remotion/lib/styleBible.ts`, then each channel's `style_bible.yaml` |
| A template | `config/templates.json`, `remotion/templates/index.ts`, `src/render/templateProps.ts` |
| An infographic template or its motion | `config/templates.json` (`category: "infographic"`), `remotion/infographics/` (kit: `stage.tsx` frame and backdrop, `motion.ts`, `layout.ts` safe region and drift, `scale.ts` d3 axes, `draw.tsx` path draw/morph, `icons.tsx` + `config/infographic-icons.json`, pure `templateMath.ts`), `remotion/lib/infographicTimeline.ts` (element slots; resolved per scene in `src/render/plan.ts` as `infographicTiming`), `remotion/lib/templateGate.ts` (when a template draws: infographics always, others by overlay mode and presentation), `src/script/infographicChecks.ts`, `remotion/infographicGallery.ts`, style bible `infographics`; check speed with `npm run bench:infographics` |
| Names for groups of map regions | `config/map-regions.json`; borders in `assets/maps/admin1-10m.json`, rebuilt by `src/cli/fetch-map-data.ts` |
| A sound effect | `src/render/sfx.ts` and `src/render/types.ts` |
| A voice engine | `src/tts/synthesize.ts` and `src/config/channel.ts` |
| What an AI role does | `.claude/agents/<role>.md`, then `npm run sync-agents` |
| The order of the roles | `.agents/skills/make-video/SKILL.md` |

## What gets cached

| What | Where | Redone when |
|---|---|---|
| Voice recordings | `videos/<channel>/<slug>/render/` | the narration or voice changes, or with `--force` |
| Word timings | `render/timings.json` in the video's folder | the recording or narration changes, or with `--force` |
| Hook measurements | `.cache/measure.json` | the text or voice changes |
| whisper.cpp and sound effects | `.cache/` | deleted (run `npm run setup-render`) |

`render/plan.json` is rewritten on every render, so never edit it by hand.

## Tests

`tests/` mirrors the code folders. Most tests check the maths in `remotion/lib/` and the rules in `src/script/` without rendering, so `npm test` takes seconds. Real renders run only with `RENDER_E2E=1 npm test`, and real voices with `KOKORO_E2E=1 npm test`.

`tests/agents/` fails when a generated role copy is out of date, or when a file named in this document no longer exists.
