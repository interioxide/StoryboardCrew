# Spec Delta

## ADDED Requirements

### Requirement: Reaction variant photo sourcing
`research.md` MUST accept extra real photos of a person as `<id>_<variant>` entries, where the variant is `happy`, `serious`, `shocked`, `left` or `right` and `<id>` is also listed. `npm run fetch-refs` MUST apply the same source and real-photograph checks to variants as to main photos and record each variant's person and variant name.

#### Scenario: Variant recognised
- **WHEN** `research.md` lists `jane_doe` and `jane_doe_happy` with valid photo links
- **THEN** both photos are downloaded and the second is recorded as the `happy` variant of `jane_doe`

#### Scenario: Similar ID is not a variant
- **WHEN** `research.md` lists `jane_doe_young`, or lists `john_left` without `john`
- **THEN** that entry is treated as a separate person, as before

#### Scenario: Variant cannot be fetched
- **WHEN** a variant is marked `none`, is rejected or fails to download while every main photo succeeds
- **THEN** the variant is reported and recorded as unavailable, and `fetch-refs` exits zero

#### Scenario: Duplicate photo
- **WHEN** a variant links to the same URL as another photo of the same person
- **THEN** the variant is skipped and reported as a duplicate

### Requirement: Photo-head variants in the script
`appearance.photoHead` MUST accept an optional `variants` map keyed by variant name, each with a `src` and its own optional `scale`, `offsetX`, `offsetY`, `flipX` and `anchorY`. `npm run validate` MUST apply the main photo's path, file and license rules to every variant.

#### Scenario: Valid variants
- **WHEN** a character lists a `happy` variant pointing to an existing local PNG
- **THEN** validation passes

#### Scenario: Invalid variant file
- **WHEN** a variant uses a remote URL, a non-PNG path, a missing file or an unlicensed shared asset
- **THEN** validation fails with an error naming the scene, character and variant

#### Scenario: Unknown variant name
- **WHEN** `variants` contains a name outside the supported list
- **THEN** validation fails

### Requirement: Photo selection by expression and view
The renderer MUST choose a character's photo from its current expression first, then its view, and MUST use the main photo when no variant matches. Variants MUST only be shown for expressions they represent.

#### Scenario: Expression has a variant
- **WHEN** a character with a `shocked` variant changes to `shocked`, `surprised`, `mind_blown`, `scared` or `terrified`
- **THEN** the `shocked` photo is shown in front, three-quarter and side views

#### Scenario: Expression has no variant
- **WHEN** a character facing front changes to an expression with no available variant
- **THEN** the main photo is shown and head motion and reaction symbols still play

#### Scenario: Angle variant used
- **WHEN** a character with no matching expression variant faces left in side or three-quarter view and has a `left` variant
- **THEN** the `left` photo is shown without mirroring

#### Scenario: Only the opposite angle exists
- **WHEN** the same character has a `right` variant but no `left` variant
- **THEN** the `right` photo is shown mirrored

#### Scenario: No variants configured
- **WHEN** a character has `photoHead` without `variants`
- **THEN** it renders exactly as it did before this change

### Requirement: Clean photo swap
A photo change caused by an expression MUST happen as a single cut at the peak of the head pop, and exactly one photo MUST be visible on every frame. The renderer MUST NOT blend, warp or morph between photos.

#### Scenario: Reaction beat swaps the photo
- **WHEN** a reaction beat changes the expression to one with a different photo
- **THEN** the previous photo stays until the head pop peaks and the new photo shows from then on

#### Scenario: Consecutive expressions share a photo
- **WHEN** a character changes from `happy` to `laughing` with one `happy` variant
- **THEN** the head pops and the photo stays the same

### Requirement: Variant staging and preloading
Every variant in a render plan MUST be staged locally with the main photo, and no frame showing the character MUST be captured until all of its photos have loaded or failed. Rendering MUST make no network calls.

#### Scenario: Rendering starts mid-scene
- **WHEN** a render worker's first frame is on or after a photo swap
- **THEN** that frame shows the correct photo and matches the same frame in a full render

#### Scenario: Variant fails to load
- **WHEN** a staged variant cannot be decoded
- **THEN** the main photo is shown in its place

### Requirement: Unaltered real expressions
Every photo-head variant MUST come from a real photograph of that person. The pipeline and agent instructions MUST NOT generate, warp or retouch a face to create an expression; cropping, background removal, resizing, mirroring and the outline are the only permitted changes.

#### Scenario: Expression photo not available
- **WHEN** no real photo of a person shows a wanted expression
- **THEN** the variant is left out and the main photo is used

### Requirement: Agent workflow for reaction variants
When `PhotoHeads: on`, the agent roles MUST look for variants of main people, wire only variants that were cropped successfully, and check that each shows the same person at a similar age with a matching expression. Missing variants MUST NOT block a video.

#### Scenario: Variants found
- **WHEN** `heads/manifest.json` lists usable variants for a person
- **THEN** the scene-director adds them to that character in every scene where the person appears at that age

#### Scenario: Mismatched variant
- **WHEN** a reviewer finds a variant showing another person, a clearly different age or the wrong expression
- **THEN** it is flagged for removal or replacement

#### Scenario: No variants found
- **WHEN** the researcher finds only a main photo
- **THEN** the video continues with that photo and no further search is required

## MODIFIED Requirements

### Requirement: Face-and-hair silhouette cropping CLI
A free, CPU-only prep CLI (`npm run cut-heads -- videos/<channel>/<slug>`) MUST crop each verified real-person photo to the person's face, ears, eyewear, and real hair silhouette—removing background, neck, and clothing—and write a transparent RGBA PNG to `videos/<channel>/<slug>/heads/<id>.png` along with anchor and source metadata in `heads/manifest.json`.

#### Scenario: Wide or bust portrait cropped to tight face-and-hair silhouette
- **WHEN** `npm run cut-heads` processes a portrait or full-body photograph of a real person
- **THEN** it writes `heads/<id>.png` as a transparent RGBA PNG tightly cropped to the head and hair contour (with neck, collar, and background transparent) and records width, height, chin/neck anchor ratio, and source URL in `heads/manifest.json`

#### Scenario: Unusable photo without a detectable face
- **WHEN** `npm run cut-heads` encounters a main reference image with no detectable human face or an empty/corrupt mask
- **THEN** it reports a clear per-character failure, does not write a broken PNG, and exits non-zero so the coordinator can request a replacement photo or fall back to an illustrated head

#### Scenario: Unusable variant photo is skipped
- **WHEN** a person's main photo is cropped successfully but one of their variant photos has no detectable face or an empty/corrupt mask
- **THEN** the CLI reports the skipped variant, does not write a PNG for it, and does not exit non-zero because of it

#### Scenario: Variants without a usable main photo
- **WHEN** a person's main photo is missing or cannot be cropped
- **THEN** the CLI skips that person's variants and reports why

### Requirement: Three.js photo-head rendering, animation, headwear, and back view
When a 2D character has `appearance.photoHead`, the Three.js renderer MUST draw the cropped photo on the character's head bone so it inherits all head motion (nods, tilts, speech bobbing, pop scale) and left/right facing flips, suppress procedural face/hair/ear/eyewear layers underneath, keep optional headwear and face FX on top, and render the illustrated back-of-head when facing fully away.

#### Scenario: Front, three-quarter, and side views render the photo head
- **WHEN** a character with `appearance.photoHead` faces front, three-quarter, or side
- **THEN** the cropped photo head renders anchored at the neck/chin pivot, flips horizontally to match character facing (respecting `flipX`, except that a matching angle variant already points the right way and is not mirrored), moves with head animation, and displays any configured headwear on top

#### Scenario: Reaction symbols render as top overlay above the photo head
- **WHEN** a character with `appearance.photoHead` displays a reaction symbol or face FX (`exclamation`, `question_mark`, `lightbulb`, `sparkles`, `sweat`, `anger_vein`, `tears`, `zzz`, or similar `FaceFx3D` effect)
- **THEN** the reaction symbol renders strictly in front of both the photo-head cutout and any headwear as the topmost overlay, never occluded or clipped by the photo head or its hair silhouette

#### Scenario: Back view falls back to illustrated back of head
- **WHEN** a character with `appearance.photoHead` turns to face fully away from the camera (`back` view)
- **THEN** the renderer hides the front-facing photo plane and draws the procedural back-of-head silhouette using the character's configured hair and skin colors

#### Scenario: Real-people-only scope in mixed cast
- **WHEN** a video with `PhotoHeads: on` includes both real historical/public figures (with verified `heads/<id>.png`) and unnamed or pre-photography characters (without `photoHead`)
- **THEN** only the characters with `photoHead` render photo cutouts while all other characters render standard illustrated 2D heads
