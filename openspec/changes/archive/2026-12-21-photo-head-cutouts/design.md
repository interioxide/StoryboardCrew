# Design

## Context

See `proposal.md` for motivation. Today:
- `src/cli/fetch-refs.ts` downloads reference portraits for real people from `research.md` (`## Reference images`) into `videos/<channel>/<slug>/refs/<id>.<ext>` purely as visual reference for the art-director and scene-director.
- `src/render/shoutoutAssets.ts` establishes the exact pattern for staging video-local images into Remotion's `publicDir` before bundling in `src/cli/video.ts` and `src/cli/check-scenes.ts`.
- `remotion/three/Character2D3D.tsx` renders 2D articulated characters in Three.js, with the head mounted in a dedicated `<group>` (around line 3278) that already receives `headShift`, `headShakeX`, `headDx`, `headDy`, `breathLift`, `headTiltZ`, `lineOfAction`, `headPopScale`, and horizontal `flip`, followed by `DynamicHeadwearLayer` and `FaceFx3D`.
- `@huggingface/transformers`, `onnxruntime-node`, and `sharp` are already present in `node_modules` (transitive via `kokoro-js` and Remotion/Next tooling), so a pure-Node, CPU-only, free & open-source segmentation pipeline fits the repo's zero-Python, zero-paid-API constraints.

## Goals / Non-Goals

**Goals:**
- Strict opt-in (`PhotoHeads: on` in `brief.md`, `appearance.photoHead` in `script.json`); zero visual change to existing videos.
- Enforce real-photograph provenance (source metadata + image heuristics + agent visual audit) so paintings, drawings, statues, and AI-generated art are rejected.
- Automated, deterministic, CPU-only face-and-hair silhouette cropping (`npm run cut-heads`) producing clean transparent PNGs with neck/chin anchor metadata.
- Seamless integration with `Character2D3D.tsx` head animation, facing flips, headwear, face FX, and back-of-head fallback.

**Non-Goals:**
- Hinged lower-jaw ("South Park flap") animation or AI lip-sync warping (whole photo head moves/bobs/tilts cleanly).
- Generating photo heads for unnamed/generic or fictional characters (real people with verified photos only).
- Any network calls, ML inference, or image cropping at render time (all prep happens before rendering in `fetch-refs` and `cut-heads`).

## Decisions

### 1. Face-and-hair silhouette segmentation: ONNX Face Parsing + `sharp` (pure Node, CPU-only)
- **Decision:** Implement `npm run cut-heads -- videos/<channel>/<slug>` using `@huggingface/transformers` (`onnxruntime-node`, CPU execution) with `Xenova/face-parsing` (SegFormer trained on CelebAMask-HQ) plus `sharp` for resizing, alpha compositing, edge smoothing, optional ink outline, and tight trimming. Cache downloaded ONNX weights in `.cache/hf/` (consistent with `.cache/` for Whisper and Kokoro).
- **Why face-parsing over generic background removal (`RMBG`/`MODNet`):** Generic background removers keep the torso, shoulders, neck, and clothing, requiring brittle geometric slicing at the chin. Face parsing outputs exact per-pixel semantic classes: we keep `{skin, l_brow, r_brow, l_eye, r_eye, eye_g, l_ear, r_ear, nose, mouth, u_lip, l_lip, hair}` (and optionally `hat` only if the character has no 2D headwear, or exclude `hat` by default so 2D headwear sits cleanly) while **excluding** `{background, neck, neck_l, cloth}`. That produces a natural jawline + chin + ear + hair silhouette directly from the face shape.
- **Wide / full-body portrait pre-pass:** If the initial face-parsing pass finds the face occupies `< 12%` of the image area (e.g. a full-body archival photo), crop a generous padded box around the detected face mask (2.2× width, 2.6× height centered slightly above face center to capture full hair) and re-run face parsing at full resolution for crisp edges.
- **Post-processing with `sharp`:**
  - Largest connected component filter on the binary head mask to eliminate stray background islands.
  - Morphological close + 1.5 px Gaussian feather on the alpha channel for anti-aliased edges.
  - Optional crisp cutout outline (2–3 px dark `#1D1D1F` / `INK` rim, matching the 2D character ink line, toggleable via `outline: boolean`, default `true`).
  - Tight trim to non-transparent pixels, resize to max 512 px longest edge (fast CPU texture upload in Three.js), and compute `anchorY` (normalized Y of the lowest chin/jaw skin pixel relative to image height) so the head seats naturally on the 2D neck without floating or sinking.
- **Alternatives considered:**
  - *Python (`rembg` / `mediapipe`):* Rejected because the repo has no Python runtime requirement and `PIL` is not installed.
  - *Oval/ellipse CSS or Three.js geometric clip:* Rejected because it slices off real hair, ears, and distinctive jaw shapes rather than cropping to the actual face shape.

### 2. Multi-layer real-photo verification & expanded reliable sources
- **Decision:** Expand `RELIABLE_OG_SUFFIXES` in `src/cli/fetch-refs.ts` to cover high-reliability real-photo sources across five categories (while keeping Wikimedia Commons, Wikipedia, Wikidata, Library of Congress, and Open-Access museums as first-class API resolvers):
  - **International government & intergovernmental:** `.go.jp`, `.go.kr`, `.gov.in`, `.govt.nz`, `.gouv.fr`, `.gov.my`, `.gov.id`, `.gov.tw`, `.gov.br`, `.gov.mx`, `.gov.za`, `canada.ca`, `europa.eu`, `unesco.org`, `nato.int` (in addition to existing `.gov`, `.gov.ph`, `.gov.uk`, `.gov.sg`, `.gov.au`, `.gob.es`, `un.org`, `who.int`).
  - **National, war & heritage archives + PD photo repositories:** `iwm.org.uk`, `bundesarchiv.de`, `dp.la`, `calisphere.org`, `filipinaslibrary.org.ph`, `picryl.com`, `openverse.org`, `pixabay.com`.
  - **Major public broadcasters & credible news (global + Philippine):** `bbc.com`, `bbc.co.uk`, `reuters.com`, `apnews.com`, `npr.org`, `pbs.org`, `dw.com`, `france24.com`, `aljazeera.com`, `nhk.or.jp`, `abc.net.au`, `cbc.ca`, `theguardian.com`, `nytimes.com`, `time.com`, `nationalgeographic.com`, `smithsonianmag.com`, `abs-cbn.com`, `gmanetwork.com`, `inquirer.net`, `philstar.com`, `rappler.com`, `mb.com.ph`.
  - **Science, space & academia:** `esa.int`, `cern.ch`, `nature.com`, `scientificamerican.com`, `mit.edu`, `harvard.edu`, `stanford.edu`, `ox.ac.uk`, `cam.ac.uk`, `up.edu.ph`, `ateneo.edu`, `dlsu.edu.ph`.
  - **Sports & cultural institutions:** `fifa.com`, `nba.com`, `fiba.basketball`, `worldathletics.org`, `oscars.org`, `grammy.com`.
  - In `researcher.md`, instruct the researcher to **prefer public-domain / open-license photo sources first** (Wikimedia Commons, Wikidata, Library of Congress, US `.gov`, Picryl, Openverse, museum Open Access) when `PhotoHeads: on`, falling back to official institutional/news portrait pages only when no open-license photograph exists, and recording the source tier in `refs/manifest.json`.
- **Enforce "real photo only" at three checkpoints:**
  1. **Source metadata (`fetch-refs --photo-mode` / `brief.md` `PhotoHeads: on`):** For Wikimedia Commons / Wikipedia / Wikidata URLs, query the Commons `imageinfo` API (`extmetadata` + `categories`) to reject non-photographic media (`Paintings`, `Oil paintings`, `Drawings`, `Illustrations`, `Engravings`, `Caricatures`, `Sculptures`, `Busts`, `Statues`, `AI-generated`, `Vector graphics`, `SVG`), reject non-raster MIME types (`image/svg+xml`, `image/gif`), and record license (`LicenseShortName`), artist/credit, and source URL into `refs/manifest.json`.
  2. **Image heuristics (`cut-heads`):** Reject images smaller than 200×200 px, reject images where face-parsing detects no `skin` + `eyes` + `nose`/`mouth` core (coverage < 1% or missing facial features), and check photographic luminance/chroma variance (rejecting flat-fill vector art / cartoons with near-zero local texture variance).
  3. **Human/Agent visual check (`art-director`, `visual-auditor`, `scene-reviewer`):** Role instructions explicitly require rejecting paintings, drawings, AI-generated faces, or bad crops during review.
- **Alternatives considered:**
  - *Third-party AI-detector API:* Rejected (violates free/OSS/offline constraints).

### 3. Schema & Render Staging
- **Decision:** Add `photoHead` to `CharacterAppearanceSchema` in `src/script/scriptJson.ts`:
  ```ts
  photoHead: z.object({
    src: z.string().trim().min(1),
    scale: z.number().min(0.5).max(1.8).optional(),
    offsetX: z.number().min(-0.4).max(0.4).optional(),
    offsetY: z.number().min(-0.4).max(0.4).optional(),
    flipX: z.boolean().optional(),
    outline: z.boolean().optional(),
    anchorY: z.number().min(0).max(0.5).optional(),
  }).optional(),
  ```
- **Staging:** Mirror `src/render/shoutoutAssets.ts` with `src/render/photoHeadAssets.ts` (`stagePhotoHeads(plan, videoDir, publicDir)`). It resolves `photoHead.src` relative to `videoDir` (e.g. `heads/rizal.png`) or repo root (`assets/images/...`), copies it to `<publicDir>/heads/<sanitized>.png`, reads its natural dimensions / `heads/manifest.json` metadata (`width`, `height`, `anchorY`) into the resolved plan (`photoHeadMeta`), and rewrites `photoHead.src` to `heads/<sanitized>.png`. Called in both `src/cli/video.ts` and `src/cli/check-scenes.ts`.
- **Validation (`src/script/checks.ts`):** Reject `http://`/`https://` URLs, non-`.png` extensions, missing files, and any `assets/images/...` path lacking a row in `assets/LICENSES.csv`.

### 4. Three.js Rendering in `Character2D3D.tsx`
- **Decision:** Inside the Head `<group>` (lines 3278+ of `remotion/three/Character2D3D.tsx`):
  - When `ap?.photoHead` is present and `!hp.isBack`:
    - Skip procedural head silhouette, ears, eyes, brows, nose, mouth, facial hair, eyewear, and front/side hair.
    - Render a `PhotoHead2D` subcomponent using `THREE.TextureLoader` (with `staticFile(src)`, `colorSpace = THREE.SRGBColorSpace`, `transparent: true`, `alphaTest: 0.05`, `side: THREE.DoubleSide`, `depthWrite: false`) at head-local `z = 0.008` on a plane sized to preserve the cutout's aspect ratio (base height ~`0.95` rig units × `scale`), positioned so the chin/neck anchor (`anchorY`) aligns with the neck top (`y ≈ 0.08 + offsetY`).
    - Apply subtle speech-energy head nod/pop (already driven by `pose.headDy` / `pose.headPopScale` / `pose.headTiltZ`) and honor `flip * (photoHead.flipX ? -1 : 1)` so turning left/right mirrors the cutout naturally.
    - Enforce strict front-to-back Z layering inside the head group: `PhotoHead2D` (`z = 0.008`) < `DynamicHeadwearLayer` (`z ≈ 0.03–0.04`) < `FaceFx3D` reaction symbols (`z = 0.06`, covering `exclamation`, `question_mark`, `lightbulb`, `sparkles`, `sweat`, `anger_vein`, `tears`, `zzz`, etc.), with `FaceFx3D` mounted after the photo head and headwear so reaction symbols always composite as the topmost overlay even if a cutout has tall hair or a hat.
  - When `hp.isBack`:
    - Hide `PhotoHead2D` and render the existing procedural back-of-head + back hair (using `hairStyle` + `skinTone` from `style-bible.md`) so the character never shows a backwards face.

## Risks / Trade-offs

- **First-run model download size (~100–170 MB for `Xenova/face-parsing`):** → Downloads once into `.cache/hf/` only when `npm run cut-heads` is invoked (never during normal illustrated videos or renders); `cut-heads` logs download progress and supports offline reuse thereafter.
- **Pre-photography historical figures (e.g., 16th-century figures) have no real photographs:** → `researcher` marks `none (pre-photography)` in `## Reference images`, `cut-heads` skips them cleanly, and `scene-director` leaves `photoHead` unset so they render as illustrated 2D characters while photographed modern/19th–20th-century figures in the same video get photo cutouts.
- **Profile or heavily shadowed archival photos may segment imperfectly (e.g., dark hair blending into dark background):** → `cut-heads` saves `heads/<id>.png` before storyboarding and `scene-reviewer` inspects the midpoint contact sheet (`render/review/sheet.png`), flagging messy crops so the researcher can swap to a clearer portrait or adjust `scale`/`offsetY`.
- **Remotion Three.js texture loading race in headless Chromium:** → Use Remotion's `delayRender` / `continueRender` (or `@react-three/fiber`'s Suspense-safe texture loading) inside `PhotoHead2D` so headless renders never capture a blank frame before the PNG texture finishes decoding.
