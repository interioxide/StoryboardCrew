# Design

## Context

See `proposal.md` for the reasons. What exists today:

| Part | Today | Can 3D people use it? |
|---|---|---|
| Script words | `CharacterSpecSchema` and `CharacterAppearanceSchema`: 176 actions, 25 expressions, 17 effects, and the wardrobe | Yes, unchanged. Gender, face shape and some modern items are missing |
| Timing and place | `evaluateActor3d` in `remotion/lib/actor3d.ts`: where someone is, what they do, how far each blend is | Yes |
| Body pose | `evaluateActorPose`: angles in the plane of a flat figure | No. The angles have no depth |
| Drawing | `Character2D3D.tsx` and `CharacterAppearanceLayers.tsx`: flat shapes | No |
| 3D body maths | `remotion/lib/world/limbs.ts`, `gait.ts`, `jobs.ts`: planted feet and two-bone reach from hip, hand and foot positions | Yes, as the base |
| Crowds | `Crowd3D.tsx` draws many `Character2D3D` | Layout and behaviour only |
| Skinned models | `AnimatedGlbHorse.tsx` loads a skinned GLB and holds the render until it is ready | Yes, as the pattern |

Constraints: free and CPU-only, no network while rendering, frames drawn in any order, `remotion/` takes only types from `src/`, and the owner accepted up to 2x render time.

**The human model was checked on 2027-01-01.** MakeHuman's `base.obj` states its CC0 release in its header, and the project's license page says all core assets are CC0. Its program code is AGPL and must not be used. The files are plain text and include:
- a body of 13,378 vertices, with separate eyes, teeth, tongue and lashes, and helper shapes for tight clothes and skirts
- a skeleton of 163 bones with skin weights
- shape files for gender, age, weight, muscle, proportions, head shape and each facial feature
- 34 facial movements, such as single brows, eyelids and mouth corners

The project also offers separate CC0 packs of skins, ARKit-style facial movements and clothes. Other packs are CC-BY. The packs were not downloaded or tested. Blender does not work on this machine, so the plan does not need it.

## Goals / Non-Goals

**Goals:** one 3D person used by scenes, crowds, full views, covers and one-take videos; the same script words for both styles; a look the owner approves before the large work starts.

**Non-Goals:** lip-sync; exact face copies; scanned or AI-made faces; cloth physics; 3D people in the illustrated look; monkey-faced 3D people; remaking old videos; new one-take jobs beyond reacting.

## Decisions

**1. The style is stored on the video.** `new-video` takes `--characters 2d|3d` and writes `Characters:` to the brief. `script.json` carries a top-level `"characterStyle"`, and `buildPlan` copies it to the plan and `RenderStyleContext`. Missing means 2D, and in a one-take it means today's worker. The default comes from `render_flags.characters`. *Alternative:* a style-bible setting alone, which would change old videos.

**2. Prepare the model once, in Node.** A new command, `npm run build-people`, reads the MakeHuman text files at a pinned commit and checks them against saved checksums. It keeps the shapes we use, removes the genital and helper geometry, and writes compact files to `assets/models/people/`. Those are committed, so nobody needs to run it to make a video. It may use the CC0 data only, never MakeHuman's or MPFB's code. *Alternatives:* Blender, which adds a large tool; ready-made characters, which the owner declined.

**3. Bake the person, animate only the face and bones.** Gender, age, build and face shape are added up once per person and cached. Only facial movements stay live. This keeps each frame cheap and lets hundreds of shape files stay out of the render.

**4. Three levels of detail.** `close` for faces that fill the frame, `normal` for main people, and `far` for crowds and distant people. The level comes from size on screen over the whole shot, so nobody changes level in view. Crowd people come from a small set of baked bodies, varied by colour, hair, clothes and timing, and drawn together where they can be. As built (group 8): main people always keep full detail, because one or a few cost little. Crowd detail follows how many people the scene has, which is just as steady through a shot, and nobody in a block is lost up to 240 people a scene.

**5. One 3D pose for everyone.** `remotion/lib/people/` holds a pose given by hips, spine, head, hands, feet and finger shapes, solved with the reach maths from `limbs.ts`. Today's `Pose` is a subset, so the one-take jobs and walking carry over. Joint limits are applied last. The old `Worker.tsx` stays for old videos.

**6. Actions get new 3D key poses, not converted 2D angles.** `evaluateActor3d` still decides which action is running and how far along it is. A table in `remotion/lib/people/actions/` gives each action its 3D key poses, in families (standing, seated, travelling, fighting, two-person, story). A test fails if any action or gesture is missing. *Alternative:* turning the flat angles into 3D ones. Arms would stay in one plane and look like a paper doll's.

**7. Expressions are recipes of facial movements.** Each of the 25 expressions sets brow, lid, cheek, nose, jaw and mouth amounts, slightly exaggerated for phones. The core 34 movements come first. The ARKit-style pack is added only if it passes the same license and quality checks. Eyes turn by themselves; blinks reuse today's timing.

**8. Skin, eyes and hair are shaded in code.** Skin uses procedural pores, colour variation, warm shadow edges and age lines, through the shared realistic surfaces so that light, wetness and the cinematic finish apply. Hair is made of overlapping strand cards over a fitted cap, with a simpler solid form at `far`. *Alternative:* skin photos. They are large, tied to one skin tone, and need checking one by one. They stay a fallback if code-made skin fails the sample review.

**9. Clothes are built in code around the body.** Each garment is one of three forms:
- *fitted:* a shell grown from the body or the tights helper, with thickness, seams and folds (shirts, trousers, armor)
- *hanging:* a shaped surface from waist, shoulders or head that keeps clear of the legs and swings by a function of time (skirts, robes, capes, veils)
- *solid:* attached to a bone (helmets, hats, badges, buckles, shoes)

Each garment point is tied to the body surface, so it follows every shape and pose. Skin under closed clothes is hidden, which prevents poke-through. Layers have a fixed order and grow outward. Held items reuse existing 3D props where they exist.

**10. One list describes every item.** `remotion/lib/people/wardrobe/` has one entry per item: name, slot, form, material, periods, regions, layer, how it affects hair, and where it is held. Drawing, coverage tests, validation, the docs table and the roles all read it. `attireRules.ts` keeps its rules for 2D and uses the list for 3D. Period facts need a source in `docs/HISTORICAL_ATTIRE_GUIDE.md`.

**11. New script fields.** On a character: `gender` (`female`, `male`), required in 3D videos and allowed in 2D ones without effect. In `facialFeatures`: `faceShape` (oval, round, square, long, heart, diamond), `jaw`, `lips`, `cheeks` and `heritage`, a region that picks the starting face. Skin tone is separate and never guessed from it. On a crowd: `people` (`mixed`, `women`, `men`). In a world, a `person` gains `gender`, `age`, `build` and `appearance`, and events gain `react`. `wear` keeps working. A `world` has an optional `year`: the year its people dress for. Without it, the earliest year in the topic counts, else today. An outfit can be given to each person, so this only decides the clothes nobody wrote down.

**12. Real people.** The art director fills in a short likeness table from the reference photo: face shape, skin, eyes, nose, hair, facial hair, eyewear, age and usual clothes. The scene reviewer compares stills with the photo. No photo is ever placed on a face.

**13. Question order.** Characters is asked after Camera, because one-take skips it, and Photo heads comes in a later prompt, because it depends on the answer. Wording:
- `(Recommended) 3D characters`: Realistic 3D people with detailed clothes, hair and expressions. They match the realistic places. Renders slower than 2D.
- `2D characters`: Illustrated flat people, as in earlier videos. Renders faster and can use real photo heads.

**14. The default changes last.** Until the owner approves a finished video, `/make-video` does not ask, `render_flags.characters` stays `2d`, and only fixtures use 3D.

## Risks / Trade-offs

- [Faces look unsettling] → Slightly larger eyes, clear expressions and no lip-sync. The sample scene must be approved before the wardrobe and actions are built.
- [The volume is large: 176 actions and well over 100 items] → Work goes by family and wave, each with a review sheet. Shared forms mean most items are settings, not new models.
- [Clothes poke through in extreme poses] → Hide covered skin, test each garment over a fixed set of extreme poses, and allow small fixes per pose.
- [Over 2x render time] → Measure on the sample scene first. Then reduce, in this order: hair cards, crowd detail, shadow detail of small items.
- [Crowds of 112 people are slow] → Few baked bodies, drawn together, with simplified poses at a distance. If still over, reduce detail before numbers.
- [Close-ups show too few polygons] → Body and head are kept at full resolution at `close`; the 25,000-triangle limit for downloaded models does not apply to prepared people, who get their own limits in the style bible.
- [License mix-up between CC0 and CC-BY packs] → The build accepts only listed CC0 files with checksums.
- [Stereotyped faces or dress] → Start from varied natural faces, follow sources, and keep the zero-stereotype rule in the visual audit.
- [Old videos change by accident] → 2D code is not edited except where it chooses a figure, and `ref:frames` covers scenes, crowds and worlds before the first edit.
- [Overlap with one-take step 2, "any object"] → Both touch `remotion/three/world/`. Do not work on them at the same time.

## Migration Plan

1. Build behind `characterStyle`, shown only in fixtures.
2. Stop for approval of the sample scene, then of each review sheet, then of a finished video.
3. Turn on the question and set the default to 3D for both channels and new channels.

To roll back, set `render_flags.characters: 2d` and videos created after that are 2D. To return one video to 2D, change `Characters:` and `characterStyle`, and replace any 3D-only items that validation names.
