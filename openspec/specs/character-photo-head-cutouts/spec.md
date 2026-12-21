# character-photo-head-cutouts Specification

## Purpose

Defines opt-in real-life photo-head cutouts for 2D articulated characters: `/make-video` selection, real-photograph verification, automated face-and-hair silhouette cropping, script schema validation, offline render staging, and Three.js head rendering.

## Requirements

### Requirement: Opt-in photo-head mode in video creation
`/make-video` MUST offer an interactive **Photo heads** choice on new documentary videos (defaulting to illustrated 2D heads, skipped in fiction mode and on `--resume`), and `npm run new-video` MUST accept a `--photo-heads` flag that records `PhotoHeads: on` in `brief.md`.

#### Scenario: Documentary video opts into photo heads
- **WHEN** the owner chooses **Real photo heads (cutout style)** during `/make-video` setup (or runs `npm run new-video -- --photo-heads "<topic>"`)
- **THEN** `brief.md` records `PhotoHeads: on` and subsequent pipeline stages prepare and attach cropped real-photo heads for real people

#### Scenario: Default or fiction video keeps illustrated heads
- **WHEN** the owner keeps the default **Illustrated 2D heads** option or creates a fiction video (`--fiction`)
- **THEN** `brief.md` omits `PhotoHeads: on`, no head-cropping step runs, and characters render identically to existing illustrated videos

### Requirement: Real-photograph verification for photo-head sources
When `PhotoHeads: on` is active, reference fetching and head preparation MUST accept only verified real-life photographs and MUST reject paintings, drawings, illustrations, caricatures, engravings, sculptures, SVGs, animated images, low-resolution thumbnails, and AI-generated images.

#### Scenario: Painting or illustration rejected as photo-head source
- **WHEN** a reference entry links to a Wikimedia Commons painting, drawing, sculpture, SVG, or AI-generated image while `PhotoHeads: on` is set
- **THEN** the tool rejects that image as a non-photograph with an actionable reason and excludes it from `heads/` so the researcher can replace the link or mark the figure as pre-photography (`none`)

#### Scenario: Real photograph accepted with provenance metadata
- **WHEN** a reference entry resolves to a real photograph meeting minimum resolution and face-presence checks
- **THEN** the downloaded reference and its source URL and license metadata are recorded in the video's reference manifest for auditability

### Requirement: Expanded reliable internet sources for reference photos
`npm run fetch-refs` MUST support an expanded set of reliable internet domains for resolving real-person portraits—covering Wikimedia/Wikidata, international government and intergovernmental domains, national and heritage archives, open-license photo libraries, major news/public broadcasters (including Philippine outlets), academic/scientific institutions, and sports/cultural bodies—while prioritizing public-domain and open-license sources when `PhotoHeads: on`.

#### Scenario: Expanded reliable source page resolves portrait image
- **WHEN** `research.md` lists a real person's portrait page from an added reliable domain (such as an international government site, national/war/Philippine heritage archive, public broadcaster, or public-domain photo archive)
- **THEN** `npm run fetch-refs` resolves and downloads the portrait image via its metadata/API and records the source URL in `refs/manifest.json`

#### Scenario: Untrusted or unallowlisted web page rejected
- **WHEN** `research.md` lists a non-image URL on an unallowlisted third-party blog or random website
- **THEN** `npm run fetch-refs` rejects it with a clear error asking for a supported archive, government, museum, Wikimedia, or reliable institutional/news source

### Requirement: Face-and-hair silhouette cropping CLI
A free, CPU-only prep CLI (`npm run cut-heads -- videos/<channel>/<slug>`) MUST crop each verified real-person photo to the person's face, ears, eyewear, and real hair silhouette—removing background, neck, and clothing—and write a transparent RGBA PNG to `videos/<channel>/<slug>/heads/<id>.png` along with anchor and source metadata in `heads/manifest.json`.

#### Scenario: Wide or bust portrait cropped to tight face-and-hair silhouette
- **WHEN** `npm run cut-heads` processes a portrait or full-body photograph of a real person
- **THEN** it writes `heads/<id>.png` as a transparent RGBA PNG tightly cropped to the head and hair contour (with neck, collar, and background transparent) and records width, height, chin/neck anchor ratio, and source URL in `heads/manifest.json`

#### Scenario: Unusable photo without a detectable face
- **WHEN** `npm run cut-heads` encounters a reference image with no detectable human face or an empty/corrupt mask
- **THEN** it reports a clear per-character failure, does not write a broken PNG, and exits non-zero so the coordinator can request a replacement photo or fall back to an illustrated head

### Requirement: Character photoHead schema and validation
`CharacterAppearanceSchema` MUST support an optional `photoHead` object (`src`, optional `scale`, `offsetX`, `offsetY`, `flipX`, `outline`, `anchorY`), and `npm run validate` MUST reject remote URLs, non-PNG paths, missing local files, or unlicensed shared image assets.

#### Scenario: Valid video-local photoHead passes validation
- **WHEN** a character in `script.json` specifies `appearance.photoHead.src` pointing to an existing `heads/<id>.png` inside the video folder
- **THEN** `npm run validate` accepts the character without error

#### Scenario: Remote URL or missing file fails validation
- **WHEN** `appearance.photoHead.src` is an `http://` or `https://` URL or points to a file that does not exist locally
- **THEN** `npm run validate` fails with a descriptive error naming the scene and character

#### Scenario: Shared asset requires license entry
- **WHEN** `appearance.photoHead.src` references a file under `assets/images/`
- **THEN** `npm run validate` verifies that a matching license entry exists in `assets/LICENSES.csv`

### Requirement: Offline render staging for photo heads
Both `npm run video` and `npm run check-scenes` MUST stage every referenced `photoHead.src` into the Remotion render `publicDir` before bundling so that rendering makes zero network calls and works identically in headless renders, contact sheets, and Studio preview.

#### Scenario: Video-local head PNG staged before render
- **WHEN** `npm run video` or `npm run check-scenes` builds a render plan containing characters with `appearance.photoHead`
- **THEN** each referenced PNG is copied into `<publicDir>/heads/` and the render plan rewrites `photoHead.src` to the staged relative path

### Requirement: Three.js photo-head rendering, animation, headwear, and back view
When a 2D character has `appearance.photoHead`, the Three.js renderer MUST draw the cropped photo on the character's head bone so it inherits all head motion (nods, tilts, speech bobbing, pop scale) and left/right facing flips, suppress procedural face/hair/ear/eyewear layers underneath, keep optional headwear and face FX on top, and render the illustrated back-of-head when facing fully away.

#### Scenario: Front, three-quarter, and side views render the photo head
- **WHEN** a character with `appearance.photoHead` faces front, three-quarter, or side
- **THEN** the cropped photo head renders anchored at the neck/chin pivot, flips horizontally to match character facing (respecting `flipX`), moves with head animation, and displays any configured headwear on top

#### Scenario: Reaction symbols render as top overlay above the photo head
- **WHEN** a character with `appearance.photoHead` displays a reaction symbol or face FX (`exclamation`, `question_mark`, `lightbulb`, `sparkles`, `sweat`, `anger_vein`, `tears`, `zzz`, or similar `FaceFx3D` effect)
- **THEN** the reaction symbol renders strictly in front of both the photo-head cutout and any headwear as the topmost overlay, never occluded or clipped by the photo head or its hair silhouette

#### Scenario: Back view falls back to illustrated back of head
- **WHEN** a character with `appearance.photoHead` turns to face fully away from the camera (`back` view)
- **THEN** the renderer hides the front-facing photo plane and draws the procedural back-of-head silhouette using the character's configured hair and skin colors

#### Scenario: Real-people-only scope in mixed cast
- **WHEN** a video with `PhotoHeads: on` includes both real historical/public figures (with verified `heads/<id>.png`) and unnamed or pre-photography characters (without `photoHead`)
- **THEN** only the characters with `photoHead` render photo cutouts while all other characters render standard illustrated 2D heads

### Requirement: Agent workflow integration for photo-head videos
When `brief.md` contains `PhotoHeads: on`, the `/make-video` pipeline and agent roles (`researcher`, `art-director`, `scene-director`, `visual-auditor`, `scene-reviewer`) MUST source real photographs, run `npm run cut-heads` after `fetch-refs`, attach `photoHead` only to real people with verified cutouts, and audit both photographic authenticity and crop/alignment quality.

#### Scenario: End-to-end make-video with photo heads enabled
- **WHEN** `/make-video` runs on a documentary topic with `PhotoHeads: on`
- **THEN** `fetch-refs` is followed by `cut-heads`, `style-bible.md` maps real people to their `heads/<id>.png` while still specifying back-of-head hair/skin colors, `scene-director` wires `appearance.photoHead`, and `visual-auditor` and `scene-reviewer` flag any non-photo art or messy crops
