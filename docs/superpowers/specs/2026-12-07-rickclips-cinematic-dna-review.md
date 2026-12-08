# Cinematic DNA Review: @RicksClips3000 (20 latest Shorts) vs our renders

**Date:** 2026-12-07 · **Purpose:** learn the animation, camera movement, camera transition, visual direction and acting DNA of the 20 latest Shorts on youtube.com/@RicksClips3000/shorts, compare it with what our pipeline produces today, and list what to fix or add.

> We copy the *craft* (camera, transitions, lighting, staging, acting), not the creator's characters, sets or brand.

## 0. How it was reviewed

- **Sample:** the 20 latest Shorts (55–78 s each, 30 fps), downloaded at 360p for analysis only and kept out of the repo.

| # | ID | Title | Views |
|---|---|---|---|
| 1 | uvpU0esVoKc | The Strangest Tree of World War I | 132K |
| 2 | NpRAk-5VKlo | Why Astronauts Can't Flush in Space | 1.1M |
| 3 | 7dGWuCeZ8Ic | The Prisoner Who Tunneled Into a Bank | 1.2M |
| 4 | R-mWVMM-LAs | Why Samurai Feared The Flying Thunder | 1.8M |
| 5 | aD73kaL_PtY | The Instinct That Makes You Crash | 13M |
| 6 | TRUkQ1wbV2E | How Mine Salting Worked | 7.6M |
| 7 | i4hYq1oSXTg | How One Cart Stopped an Entire Army | 10M |
| 8 | e9NoHjAXYIY | Why Drivers Started Filming The Road | 5.7M |
| 9 | QlDPMzGmYac | This Shape Saved Roller Coasters | 14M |
| 10 | HxqtHI62otM | The Pink Prison Cell Experiment | 11M |
| 11 | 7xS87iActkU | Why Perfect Railroads Don't Work | 33M |
| 12 | Mz72MuPgnGY | Why Sailors Carried Storm Oil | 17M |
| 13 | 5WMQhPObNqQ | How a Mirror Rigged a Horse Race | 5.8M |
| 14 | ZDy3xXA2iHk | The Town Built Around a Button | 3.9M |
| 15 | LC8hYwUZ-kU | Why the Second Draw Always Wins | 10M |
| 16 | t3OXkhlI6NQ | Every Memory Has a Price | 645K |
| 17 | DEe0iKH4KIw | He Could Spot Winning Tickets Just by Looking | 6.8M |
| 18 | GM9UKnZ6JFw | What the Grave Bell Really Meant | 14M |
| 19 | VKsamN3Fk4U | Why Cashiers Keep Winning The Lottery | 12M |
| 20 | 0m6G8pDtzNs | The Job Nobody Wants in Japan | 19M |

- **Measurements (all 20):** frame-to-frame change, share of static frames, and per-shot camera zoom and pan estimated by phase correlation every 3 frames.
- **By eye:**
  - 1 frame-per-second contact sheets for 9 videos (#1, 4, 5, 7, 8, 10, 13, 16, 20).
  - 4–5 frame-per-second strips of key segments (#4, 5, 6, 7, 20) to read transitions and acting.
- **Our sample:** `videos/kahit-ano-tl/recruited-filipino-to-become-soldier-for-russia` (87 s, 18 scenes, the latest render), measured with the same tools.
- **Limit:** automatic cut detection under-counts this channel badly, because most shot changes are short dissolves or camera moves, not hard cuts. Shot counts below come from counting by eye (#20 and #7, first 20 s each, at 4 fps).

## 1. Measured comparison

| Metric | Reference (20 Shorts) | Ours (latest render) | Gap |
|---|---|---|---|
| Median frame-to-frame change (0–255) | **5.4** (range 3.2–8.1) | **1.8** | Ours moves about 3× less. The frame looks slow and still. |
| Static frames (change < 0.5) | **2.4 %** median | **17.8 %** | Large. Our camera and characters hold still about 7× more often. |
| Camera zoom rate in moving shots | ≈ **1.9 %/s** average, up to 3 %/s | ≈ **1.0 %/s** | Ours pushes half as fast. |
| Shots that have a clear camera move | ≈ **67 %** | ≈ **43 %** | Medium |
| Shot length (by eye) | ≈ **1.5–2.5 s**, linked by moves | ≈ **2.1 s** median | Pace is fine. Linking and motion are the gap. |
| Hard cuts vs soft changes | Mostly **4–8 frame dissolves**, camera flights, push-throughs; few hard cuts | Hard cuts inside scenes; **16 of 17 scene changes** are `whip_swoop` or `sky_vault` | Ours repeats two showy transitions; theirs fit the meaning of each change. |
| Title cards and template overlays | **None.** Only 1–2-word captions; all information is inside the 3D world | Title card, bullets, stat-pop, did-you-know and timeline templates | Large difference in look |

## 2. DNA comparison tables

Gap scale: **None / Small / Medium / Large**.

### 2.1 Animation and look DNA

| Trait | Reference does | We do today | Gap | Improve or add |
|---|---|---|---|---|
| Render look | Stylized 3D with **realistic global light**: soft shadows, sky light, warm/cool bounce, painterly cloud skies | Flat toon shading with an ink outline; light changes little across a scene | **Large** | Add a "cinematic" lighting preset: hemisphere sky light, soft key shadow, warm/cool bounce, and per-scene color grading (a LUT-style tint, contrast, vignette). |
| Depth of field | Strong background blur on close-ups (#5 phone, #7 cart macro, #16 alley) | None | **Large** | Add depth-of-field post-processing tied to `followTarget` or `focusSetPiece`, strong on close-ups (ECU/CU) and off on wides. |
| Bloom and glow | Practicals bloom (lamps, neon "DON'T HIT THIS TREE" sign, campfire, headlights) | Practicals are lit, with no bloom | Medium | Add bloom post-processing driven by emissive materials. |
| Volumetric light and air | Light shafts, dust motes, fog depth (#6 mine, #16 alley, #4 tent) | Window god-ray only; fog color only | Medium | Add light-cone shafts on practicals, a floating dust-mote layer, and depth fog per mood. |
| Motion blur | On whips, fly-throughs and fast objects (#7 swoop to the castle) | 2D CSS blur only during transitions | Medium | Add per-frame camera motion blur in 3D, used during fast camera moves only. |
| Set density | Hundreds of objects; lived-in rooms; real-looking vehicles, roads, fields, towns | 3–8 procedural set pieces per scene, big empty floors (the dorm, DMW office) | **Large** | Require a minimum dressing count per shot; build kits by location type (office, barracks, street, port); add GLB vehicles and furniture. |
| Story signage | Large, readable in-world text that tells the story ("DAYS SINCE LAST CRASH 7", "CAREER DEVELOPMENT ROOM", "WE BUY SUMMERS", race odds board) | Sticky notes and signs, max 24 characters, rarely used | Medium | Raise the sign text limit; add billboard, door-plate, screen and board kinds; have the scene-director write one story sign per key location. |
| Crowds and scale | Armies, grandstands and offices with 50–300 characters (#7, #13) | Max 32 characters, usually 2–5 | Medium | Add an instanced, low-detail crowd layer (rows or blobs of simple bodies) for wides. |
| Physics and destruction | Cars flip, trees fall, money explodes, a tornado, a bullet in slow motion, paint pours | Particles, smoke, explosion, sparks, debris burst | Medium | Add rigid-body "tumble" keyframe presets (flip, fall, crash-into), a money-burst, a pour, and slow-motion time-scale on a punch word. |
| Cutaways and x-ray views | Cross-section below a trench (#1), tree opens to show an armored tube, a cart's rocket rack exploded | Exploded-view prop shot exists only as a camera idea | Medium | Add a `cutaway` set-piece mode (a section plane through a set) and an `explode` animation for parts. |
| Character style | Bean or stick bodies, big round white heads, ink faces | Similar cartoon bodies with 2D faces in 3D | Small | Keep ours. Make heads read bigger on close-ups (see acting). |

### 2.2 Camera movement DNA

| Trait | Reference does | We do today | Gap | Improve or add |
|---|---|---|---|---|
| Never-still frame | Camera drifts or pushes in about 97 % of frames | Static or near-static in 18 % of frames | **Large** | Add a mandatory 0.6–1 %/s drift to every shot ("no dead frame"), and a QA check for static frames over 5 %. |
| One continuous flight | The camera flies between subjects and places in one move: drill ECU → swoop over the wall → hill → army (#7); bomb rolls → follow → enemy camp → aerial city (#4) | Each scene is its own world, so the camera cannot travel between scenes | **Large** | Allow **multi-location scenes**: one world holding 2–3 sets along a path, and a `fly-between` camera that travels from set A to set B over a narration span. |
| Follow and tracking | Walk-and-talk through doors (#20), car tracking alongside (#5, #8), horse race side-track (#13) | `follow-actor`, `chase-actor` and `side-track` exist; characters rarely walk paths | Medium | Give characters `path` moves (walk A→B) more often, and pair them with follow cameras. |
| Push to ECU on the punch word | Face, eye, button, stopwatch and phone ECUs land on the stressed word | `atWord` shots exist; the ECU is used sometimes | Small | Rule: every beat's key noun gets an ECU or insert on that word. |
| POV | Windshield and dashboard (#5, #8), through door glass, through a monitor (#10) | `pov` preset exists, rarely used; no in-car rig | Medium | Add POV rigs (vehicle interior, through window, phone screen) and use them once or twice per video. |
| Foreground depth staging | Over-the-shoulder with the back of a head (#20), a character at the frame edge (#6) | `foreground-ots` exists; rarely used | Small | Rule: at least 2 shots per video with a foreground layer. |
| Low ground cam and worm's-eye | Grass-level skims, looking up at characters (#7, #1) | `ground-skim` and `low-angle-push`; eye level 1.7 | Small | Use them more in outdoor beats. |
| Aerial reveal | Aerial pull-backs to the map, town or country (#4, #10, #14) | `drone-reveal` and `pull-back-reveal` exist; the world ends close to the camera | Medium | Extend world bounds; add a "map-like" far terrain for aerial pull-outs. |
| Push speed | ≈ 2 %/s steady, faster on payoff | ≈ 1 %/s | Small | Raise default push speed in `channels/<id>/style_bible.yaml` (camera block). |

### 2.3 Camera transition DNA

| Trait | Reference does | We do today | Gap | Improve or add |
|---|---|---|---|---|
| Default change | **Quick dissolve, 4–8 frames** (ghosted frames throughout #10, #13, #20) | Hard cut inside scenes; `whip_swoop` or `sky_vault` between scenes | Medium | Make the default scene change a 5-frame quick dissolve; keep hard cuts for impacts. |
| Camera-carried transition | The camera keeps moving across the change: swoop, fly-over or pan-down from a clock to a character (#7, #20) | A transition is an overlay effect, not camera motion | **Large** | Comes with the multi-location scenes above; also add a "motion-matched" cut (the outgoing pan continues as the incoming pan). |
| Push-through | Into the face → into the eye → windshield POV (#5); through a wall or tree into its inside (#1) | `zoom_through` and `window-push-through` exist | Small | Use it at chapter or perspective changes, once per video. |
| Iris or circle wipe | Circle frame for a race replay or flashback (#13) | `iris` exists | Small | Use it only for flashback or memory beats. |
| Match cut | The same prop repeats across places (FIRE button #20; tree in every shot #1) | `match_cut` exists; props rarely recur | Medium | Art-director rule: one recurring hero prop; the scene-director match-cuts on it. |
| Variety rule | Transition chosen by meaning; few showy ones | 16 showy soft transitions per video (validator warns) | Medium | Cap `whip_swoop` and `sky_vault` at 2 per video; default to a quick dissolve. |

### 2.4 Visual direction (storytelling)

| Trait | Reference does | We do today | Gap | Improve or add |
|---|---|---|---|---|
| Show the word | Each spoken noun is on screen as it is said ("clock" → clock, "inbox" → empty inbox screen, "stopwatch" → stopwatch) | Scene-level matching; some nouns not shown (the scene review found 11 of 18 FIX) | **Large** | Scene-director rule: key nouns per beat each get an insert or ECU at `atWord`; scene-reviewer checks it. |
| Information inside the world | Numbers and facts appear on in-world objects: speed sign "15", race odds board, ledger "SOLD", happiness gauge | Template cards over the 3D scene (stat-pop, bullets, title card) | **Large** | Add diegetic info props: sign, board, screen, document, gauge or counter driven by `templateProps`; make "in-world" the default and overlays optional. |
| Inserts | Phone UI, ledger pages and price tags as full-frame inserts (#16, #20) | None | **Large** | Add an `insert` shot kind: a full-frame 3D screen, paper or object with text, 0.6–1.2 s. |
| Color script | One strong palette per story and per location (pink cell vs blue hall; night-blue alley vs warm shop) | Palette locked per video; lighting presets | Small | Keep it; add per-shot grade shifts for emotional turns. |
| Hero and recurring cast | One hero in every beat; recurring side characters react | Hero varies; background extras | Small | Keep the hero on screen in most shots; give side characters reaction beats. |
| Composition | Subject large (head 25–60 % of frame), center-weighted for 9:16 | Characters often 30–50 % of frame height in mid shots | Small | Use more CU and MCU on emotional words. |
| Captions | 1–2 words, center, white heavy font | ≤ 3 words | Small | Owner kept current captions (2026-12-06). No change unless asked. |

### 2.5 Character action, emotion and reaction

| Trait | Reference does | We do today | Gap | Improve or add |
|---|---|---|---|---|
| Extreme expression changes per word | Gritted-teeth grin, smug half-lidded eyes, eyes glowing red with rage, dark-shadow evil smile, a sweat drop, tears | 24 expressions plus face effects (sweat, flush, rage glow); changes per scene, sometimes per word | Medium | Require 2–3 expression changes per scene at `atWord`; add "evil grin in shadow" and a stronger rage (glowing eyes plus red light on the face). |
| Dialogue lip-sync | Characters speak quoted lines with mouth shapes; listeners react | One speaker lip-syncs the narration | Medium | Lip-sync the quoted speaker during quotes, and add a listener reaction (nod, shock) on the next word. |
| Physical comedy | Thrown, dragged, flipped in a car, spinning chair, feet on the desk, arm-wrestling, sneaking | About 70 actions; most are upper-body gestures | Medium | Add full-body actions: tumble, get dragged, sit with feet on the desk, spin in a chair, ride (horse, cart), carry a heavy load, fall back in a chair. |
| Prop handling | Hammering a piggy bank, paint roller, axe, drill, loading a shotgun, pouring paint, holding a stopwatch | `hold_prop`, `work_tool`, `hand_over`, `sign_law`; few prop kinds in hand | Medium | Expand the held-prop library (tools, phone with a screen, money, stopwatch, documents) with use animations. |
| Lying and sleeping | Characters sleep on beds and benches | The `lying` action does not read without a bed (seen in s8) | Small | Make `lying` place the body on the nearest bed, bunk or floor, visibly horizontal. |
| Crowd reaction | Rows of characters react in unison (cheer, gasp) | Extras do individual idle actions | Medium | Add a group-reaction cue: every extra changes to one action on an `atWord`. |
| Anticipation and overshoot | Snappy poses with a hold on the punch | An alive layer exists; poses are softer | Small | Raise pose snap and hold on stressed words. |

## 3. What to do, in priority order

| Priority | Change | Where | Effort | Expected effect |
|---|---|---|---|---|
| 1 | Never-still frame: base drift on every shot; QA fails over 5 % static frames | camera3d, `qa` | S | Matches the reference's motion energy |
| 2 | Quick-dissolve default; cap showy transitions at 2 | style bible, transitions, validator | S | Removes repetitive whips |
| 3 | "Show the word" rule plus `insert` shots | scene-director, scene-reviewer, Scene3D | M | Fixes most scene-vs-narration mismatches |
| 4 | Diegetic info props (sign, board, screen, gauge) as the default over template cards | Props3D, templates | M | The reference's clean, in-world look |
| 5 | Cinematic lighting preset plus color grade, depth of field and bloom | Scene3D post-processing | M–L | Biggest jump in looking "cinematic" |
| 6 | Dressing density minimum plus location kits plus GLB vehicles and furniture | art-director, dressing | M–L | Lived-in worlds |
| 7 | Multi-location scenes plus a `fly-between` camera | Scene3D, camera3d, schema | L | The reference's signature one-take flow |
| 8 | Acting: per-word expression changes, quote lip-sync, full-body comedy actions, group reactions | actor3d, schema | M | Livelier acting |
| 9 | Physics presets (tumble, crash, money-burst, pour) and slow motion on the punch word | Vfx3D, actor3d | M | Spectacle beats |
| 10 | Cutaway and explode modes; instanced crowds | SetPieces, Scene3D | M | Explainer "how it works" shots |

All of this stays free, open source and CPU-only. Depth of field, bloom and grading can use `postprocessing` or `three` built-ins rendered offline.

## 4. Note on an earlier decision

On 2026-12-06 the owner adopted R-mWVMM-LAs (sample #4) as the camera default with "mostly hard cuts plus 1–2 dissolves". Across all 20 Shorts, the channel more often changes shots with **quick 4–8 frame dissolves and camera-carried moves** than with hard cuts. Item 2 above follows the 20-video evidence. It needs the owner's OK because it changes that earlier default.
