# Character Bible (Optional Cartoon Host)

> **Optional by default:** The cartoon host character is **only applied when explicitly requested** during `/make-video` or `/new-short` (`character.host_enabled_by_default: false` in `channels/<id>/style_bible.yaml`). When disabled, scenes rely purely on full-bleed editorial 2D/3D visual storytelling.

## Identity
- **Host Name:** `TODO(Mac)` *(stored in `channels/<id>/channel.json`, never hardcoded in agent prompts)*
- **Role:** Curious, fast-talking history & facts explainer who makes complex twists feel obvious and surprising.
- **Voice Profile:** `TODO(Mac)` *(currently locked in `channels/<id>/channel.json` → Kokoro `am_fenrir` @ `1.0x`; change once and keep locked)*

## Shape Language & Silhouette
- **Base Geometry:** Rounded square-oval head (`84×92` viewBox units) over broad tapered shoulders — friendly, approachable, readable as a solid black silhouette on a 6-inch phone screen.
- **Line Weight:** Outer silhouette `7px` (`#1D1D1F`), interior detail `3.5px` (per `channels/<id>/style_bible.yaml`).
- **Palette:** Uses `character.palette` from `channels/<id>/style_bible.yaml` (no pure `#000000` or `#FFFFFF`).
  - Main: `TODO(Mac)` *(default `#2A9D8F`)*
  - Secondary: `TODO(Mac)` *(default `#E9C46A`)*
  - Accent: `TODO(Mac)` *(default `#FF6B4A`)*
- **Signature Visual Element:** `TODO(Mac)` *(e.g. oversized round glasses, crimson explorer scarf on `secondary_chain`, or tilted cap)* — persists even when wearing era costumes.

## Personality & Dynamics
- **Core Trait:** Relentlessly curious storyteller who loves pulling back the curtain on historical ironies.
- **Core Flaw:** Gets overly excited about tiny weird details and occasionally over-dramatizes mundane objects (which makes deadpan punchlines land harder).
- **Relationship to Viewer:** Conspiratorial friend leaning in (`[whisper]`, `[point_viewer]`), never a lecturing professor.
- **Catchphrase (use sparingly — 0–1× per video):** `TODO(Mac)` *(configured in `channels/<id>/channel.json`)*
- **Signature Gesture:** `point_up` or `think_chin` right before a twist, snapping into `mind_blown`, `smug` or a toothy `grin` on the payoff.

## Humor Style & Recurring Gags
- **Humor Style:** Dry visual irony — saying a calm line while the background or prop escalates absurdly; fast `[record_scratch]` cuts on broken assumptions.
- **Recurring Gags:**
  - `TODO(Mac)`: pick 1–2 recurring visual gags (e.g., wearing an oversized era hat over the signature glasses, or peeking from the frame edge with `[peek_from_edge]` during a map cutaway).

## Sidekick Concept (Optional Skeptic)
- **Name:** `TODO(Mac)`
- **Role:** Deadpan skeptic standing opposite the host (`position: "left"` or `"right"`), asking the blunt viewer question (*"Wait—wouldn't that just melt?"*) before the host springs the twist.
- **Shape Contrast:** Taller, narrower silhouette with flat eyebrows (`deadpan` / `suspicious` default expressions) so the pair reads instantly apart even in silhouette.

## Costume & Representation Standards
- Era accessories (`helmet`, `toga`, `crown`, `explorer_hat`, `labcoat`, `armor`) attach via `config/rig.json` `costumes` slots without erasing the host's base silhouette.
- **Zero stereotypes:** Costumes must reflect authentic historical artifacts from `research.md` (`## Visual cues`) and never use reductive caricatures.

## Seated legs

A sitter facing the camera is drawn like a real person on a chair: the thighs lie flat along the seat from the hips to
the knees, and the shins hang from the knees in front of the seat's front edge down to the shoes. The knee is the
front of the thigh and the top of the shin (with a soft fold shade under it), never a separate round cap. A
`seated_perch` sitter's dangling legs also hang in front of the seat. The layout lives in `seatedLegLayout`
(`remotion/lib/actor3d.ts`) and is matched to the `chair` seat height; place the sitter at the chair's `x` and 0.21 in
front of its `z` (validation warns otherwise).

## 4-Direction Profile Views (`front`, `left`, `right`, `back`)

Characters support four canonical facing profiles via `facing` (on the character spec, `reactions[]`, or `choreography[]`), solved purely in `resolveCharacterProfileLayout` (`remotion/lib/actor3d.ts`):

- **`front`** (default): symmetrical full-front rig with both ears, both eyes, and front torso trim.
- **`left` / `right` (3/4 standing & talking)**: narrowed torso (`0.84×`), trailing ear visible, both eyes expressive with subtle perspective narrowing on the far eye, near arm/leg layered in front of torso and far arm/leg behind, directional shoes.
- **`left` / `right` (full side while walking/sprinting/hopping/sneaking/charging)**: narrow torso (`0.66×`), stacked limbs with near/far depth separation, single leading eye, projecting profile nose silhouette, and centered-back near ear.
- **`back`**: hides facial features and front torso trim (lapels, ties, plackets), renders full back-of-head hair/ponytail/bun coverage, back collar yoke, dorsal back-of-hand defaults, heel-view footwear, and rear-layered capes/accents.
