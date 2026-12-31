# Living-World Explainer: design

**Date:** 2026-12-30 · **Status:** waiting for owner approval · **Reference:** facebook.com/EasyExplainer3D/reels (all 10 reels)

> We copy the *craft* (story shape, camera, motion, staging), not their characters, sets, scripts, topics or brand.

## 1. What we want and why

The owner wants our how-it-works videos to have the DNA of the Easy Explainer reels (7K–25M views). The biggest difference is structure: they build **one world and keep changing it**, while we show a new picture for each sentence.

## 2. What the reference does

Reviewed in Chrome: frames every 0.1–0.2 s, contact sheets, and on-screen captions. Nothing was downloaded.

| # | Reel | Views | Length |
|---|---|---|---|
| 1 | Three rocks → dam → village power | 25M | 65 s |
| 2 | Mansion on a cliff | 4.4M | 60 s |
| 3 | Backyard solar shed | 2.4M | 77 s |
| 4 | Painted brick → real gold bar | 1.6M | 51 s |
| 5 | Shark moat round a house | 1.2M | 55 s |
| 6 | Water tube against a flood | 599K | 48 s |
| 7 | Private island | 452K | 47 s |
| 8 | Traffic jam → three-level junction | 377K | 58 s |
| 9 | Metro through a mountain | 179K | 56 s |
| 10 | Parrot jungle | 6.9K | 54 s |

### Story
- **Hook:** 7 of the 8 captioned reels open with "If you" plus a simple act anyone can picture. Frame 0 already shows the act, close up (shovel, digger bucket, falling rock, paint roller).
- **Body:** a chain of *problem → fix*. "But…" brings the problem and "So you…" brings the fix. Each fix causes the next problem. There are usually 3–6 links, one every 8–12 s.
- **Real terms come after the need for them:** first the thing solves the problem, then it gets its name.
- **Late lift:** near the end a "but what if…", a surprising fact or a big change of scale raises the stakes.
- **Ending:** a wide reveal of the finished world, or a callback to the opening object. No follow card.
- **Pace:** 3.1 and 3.6 words per second in the two scripts counted (#1, #4).

### World and motion
- One place for the whole video. Every fix **stays** and the next one is built on it.
- Things arrive physically: dropped, dug, craned in, stacked, poured, unrolled. They don't just appear.
- Failure is shown in full: collapse, washout, cracks, overheating, flooding.
- Cause is visible in the world: water level, heat colour, dirt, day turning to night, weather.
- The ground is **sliced open in place** to show what happens below, then the camera returns outside.
- Few marks: a handful of arrows, one gauge or one number, only where the point is invisible.
- The frame is never still. Median change between frames 0.2 s apart was 23–37 (0–255) against 4–5 in our two latest videos. Our dark scenes exaggerate this gap.

### Camera
- 8 of 10 reels show no hard cut that the measurement could find. #3 uses two white flashes to visit space; #6 cuts between a street and a plain studio.
- The repeating move: **close on the action → pull up and back to show the result → drift round → dive to the next problem.**
- High three-quarter views (about 35–55° down) for building, flat side views for slices, low close-ups for impact and people.

### Captions and sound
- 2–4 words at a time. The strongest reels colour only the key word; some use yellow for things, red for danger and blue for water.
- Sound was measured on #1 only and not listened to. Between phrases it falls to about −35 to −47 dB, which suggests little or no music under voice and effects.

### Limits of this review
- #2 and #7 have no captions, so their narration is unknown.
- We can't tell which trait causes the views. #10 follows the same formula and has 6.9K.

## 3. Decisions made by the owner

| Topic | Decision |
|---|---|
| Scope | Offered for any story, on all channels. `/make-video` asks how the camera should move and recommends an option judged from the story, not from its topic type (changed 2026-12-31). |
| Look | Keep the realistic look, but brighter: sunny daylight, strong colours, rich outdoor settings. |
| People | A new reusable 3D worker figure that digs, carries, hammers and walks. |
| Ending | Final reveal or callback. No follow card; the follow request goes in the post caption. |
| First video | A bridge over a river. |
| Captions | Colour by meaning. Same font and position as now. |
| Sound | Effects first, music very faint. |
| Pace | 2.8–3.2 words per second, 50–65 s, very short sentences. |
| Build approach | A, the reusable world builder (section 5). |

## 4. Goals and limits

**Goals**
1. One lasting world per video, where each change stays until something changes it again.
2. One camera path across the whole video: no cuts for a one-take, 1 to 5 when the owner picks "One-take with a few cuts".
3. A second topic can reuse the terrain, water, actions, worker and camera without new engine code for those parts.
4. The scriptwriter writes the problem-and-fix chain by default for these topics, and `validate` checks it.

**Not in this work**
- Changing history or people videos, 16:9 videos, or videos already made.
- Real physics simulation. Collapses and floods are planned movements that look right.
- Replacing the illustrated characters in other videos.
- Every action the reels show. Only what the bridge video needs is built now.

**It fails if**
- it is a long shot of a still object with a moving camera,
- something pops, resets or jumps between sentences,
- every video tells the same story with the nouns swapped,
- it looks like a copy of their reels.

**Project rules that still apply:** free, CPU-only, no network while rendering, style values in the style bible, sourced facts, licensed assets, low glow, and `remotion/` importing only types from `src/`.

## 5. Approaches considered

| Approach | For | Against |
|---|---|---|
| **A. Reusable world builder (chosen)** | True match for the reference; later topics get cheaper | Biggest first build |
| B. Custom world per topic, like the volcano and fireworks | Best detail, quickest first video | New code for every topic |
| C. Join current scenes with `continuesShot` | Cheapest | Only the camera carries over; digging, floods and collapses would reset or pop |

To control the size of A, it is proven on the bridge video first and only gets the actions that video needs.

## 6. How it works

### The world plan
- `script.json` gets one top-level `world` block. Scenes stay, one per sentence group, so voice, captions and reviews work as today.
- The world block lists:
  - the **place**: terrain, water, plants, weather and starting light;
  - the **things** in it, each with an id, sizes and a position;
  - the **events**: an action on a thing, tied to a scene and a spoken word;
  - the **camera stops**: what to frame, from which kind of view, tied to a scene and a word.
- `src/render/plan.ts` turns words into frames counted from the **start of the video**, not the start of a scene. The renderer works out the whole world from that frame alone, so frames can be drawn in any order.
- `Short.tsx` draws one world behind all its scenes instead of one 3D picture per scene.

### Actions for the first version

| Group | Actions |
|---|---|
| Arrive | `drop`, `crane-in`, `stack`, `pour` |
| Change the ground | `dig`, `scour` (water eats the ground away) |
| Water | `rise`, `fall`, `speed-up`, `pump-out` |
| Fail | `bend`, `crack`, `collapse`, `wash-away` |
| Show | `slice` (open the ground), `close-slice`, `arrow`, `gauge` |
| World | `daylight` (time of day), `rain` |
| Use | `cross` (a person, cart or truck goes over) |

- Every action has a start, a middle and a settled end state. The next action starts from that end state.
- Every arrival and failure brings its own dust, splash or debris, and its own sound.

### Camera
- One smooth path through all the stops. It reuses the aiming in `remotion/lib/model/aim.ts`, which already keeps the subject clear of captions.
- Views: `act` (close, low), `result` (high three-quarter), `slice` (flat side), `reveal` (wide and high), `detail` (very close).
- The default rhythm is act → result → next act. The planner fills in stops the script leaves out.
- The camera slows but never stops. It can't pass through terrain or solid things.
- A one-take has no cuts. "One-take with a few cuts" has 1 to 5, each at a big moment.

### The worker figure
- One rounded, fully 3D adult with matte clothes and a hard hat. Clothes, skin and hair colours can change.
- First actions: stand, walk, dig, carry, hammer, point, look up, wipe forehead.
- Hands hold tools at fixed grip points. Feet stay planted on uneven ground.
- Used for scale and for hands-on moments, not as a presenter: the worker never speaks and never talks to the camera.
- The design must be our own: no blue-shirt-and-beard builder like the reels.

### Look
- A bright daylight preset within the realistic look: high sun, clear shadows, strong greens and blues, distant hills, a detailed foreground.
- Glow stays at today's low levels.

### Captions
- A `meaning` colour mode with three roles: **key** (yellow), **danger** (red), **water/cool** (blue). Colours come from the style bible.
- The scriptwriter marks words in `script.md`. At most one coloured group on screen at a time; unmarked words stay white.

### Sound
- Each action names its sound, placed on the frame of contact. Rivers, rain and machines get a quiet loop while visible.
- Music sits below today's −25 to −18 dB range under the voice. The exact level is set by ear on the bridge video.
- New sounds must be free to use and logged in `assets/LICENSES.csv`.

### Script rules
- A new **Build-and-Fix** format and hook in `docs/HOOK_FORMULA.md`: a simple act → what you'd expect → why it fails.
- 3–5 links. Each problem must come from the last fix or from a real condition such as a flood.
- One late lift, then a reveal or callback.
- Vary the opening between videos ("If you…", a question, or the act itself), so the formula doesn't wear out.
- Tagalog keeps the clarity rules: named subjects and plain cause and effect.
- `validate` warns when there are fewer than 3 links, more than 12 s pass without a new problem or change, or a sentence has no world event.

## 7. The bridge video

Working outline only. Research has to confirm every step before the script is written.

| Part | What happens in the world |
|---|---|
| Hook | A worker drops a log across a river and walks over it. |
| Problem 1 | A loaded cart comes. The log bends and snaps. |
| Fix 1 | Thicker beams, with a stone support in the middle of the river. |
| Problem 2 | Rain. The river rises and digs under the support; the bridge falls. |
| Fix 2 | Slice view: a steel wall is driven in, the water is pumped out, and the support is built down on rock. |
| Problem 3 | Heavy trucks make the longer deck sag. |
| Fix 3 | Stronger girders and a second support. |
| Late lift | The flood comes back, bigger. This time the bridge holds. |
| Ending | High reveal at golden hour with traffic crossing. Callback: the broken log is now a bench beside the bridge. |

Reuse where possible: shapes and facts from the `river-pier` view, plus its river surface, steel wall, pump and girders.

## 8. Order of work

1. **Moving blockout:** the bridge world in plain grey shapes with the real timing, camera path and a draft voice. The owner approves the story, camera and rhythm before any detail work.
2. **World builder:** the world block, events, water, digging, slice view and camera path, with tests.
3. **Worker figure:** the owner approves stills and a short walk-and-dig clip.
4. **Finish:** realistic surfaces, bright daylight, debris, splashes and sound.
5. **Script, captions and checks:** the Build-and-Fix format, colour by meaning, `validate` and QA rules, role instructions, docs, and `npm run sync-agents`.
6. **Render the bridge video** and compare it side by side with the reference.
7. **Offer it in `/make-video`** through the camera question, once the bridge is approved and the agents can write a world.

## 9. How we know it worked

- No unplanned cut, pop or reset in a frame-by-frame check across every sentence join.
- Something in the world changes at least every 3 s, besides the camera.
- Median change between frames 0.2 s apart is at least 12 in the daylight bridge video, measured as in section 2, without camera shake.
- With the sound off, someone can say what went wrong and how it was fixed each time.
- Frame time stays within the existing 2× limit of `bench:look`. If the full world can't meet it, simplify distant scenery first.
- Drawing the same frame twice, or out of order, gives the same picture.
- `npm run typecheck`, `npm test`, `validate` and `qa` pass. Older videos render unchanged.

## 10. Left to the builder

These are my calls or open technical choices, not owner decisions:

- Field names, file layout and how the terrain is stored.
- The camera view names and action names.
- The numbers in section 9 (3 s, median 12) and the 12 s script limit.
- How a world video chooses its thumbnail frame.
- `scene3d`, `geoMap` and templates are not mixed into a world video in the first version.

**Main risks:** render time for a full world on CPU, water that must look right at every level, and a worker figure that looks stiff. The blockout and the worker clip are there to catch these early.
