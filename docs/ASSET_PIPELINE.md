# Asset Pipeline & Licensing Standards

Every non-generated asset in this repository **must** be free/open-source (CC0, Public Domain, OFL, or CC-BY with attribution) and logged in [`assets/LICENSES.csv`](../assets/LICENSES.csv). Renders and QA fail if any referenced media asset or public-domain cutout lacks a license entry.

## Folder Structure
```text
assets/
├── LICENSES.csv           # Mandatory license ledger (file,source_url,license,attribution)
├── characters/            # CC0 base puppet parts & head angles (head_front, head_34L, head_34R)
├── hands/                 # L/R hand swaps (hand_L_open .. hand_R_facepalm)
├── props/<era>/           # Era-specific vector props & public-domain cutouts (e.g. props/rome/)
├── backgrounds/<era>/     # Multi-layer parallax backgrounds (3–5 depth layers)
├── fx/                    # Reusable 6–12 frame FX loops/one-shots
├── icons/                 # Bold-ink vector icons matching style_bible line weight & palette
├── sfx/                   # Optional WAV overrides (pop, whoosh, blip, impact, cartoon, sting, riser, record_scratch, fact_ding, opener, loop_end)
├── music/                 # Monetization-safe background loops (CC0 / CC-BY)
└── blender/               # 3D mode studio helpers & local GLB catalog
```

## Naming Conventions
- Lowercase letters, digits, underscores, hyphens only (no spaces): `^[a-z0-9][a-z0-9._-]*\.[a-z0-9]+$`
- **Hands:** `hand_<L|R>_<shape>` (e.g. `hand_R_point`, `hand_L_count_3`, `hand_R_facepalm`)
- **Mouths:** `mouth_<A-H|X>_<neutral|happy|angry|scared>` (e.g. `mouth_E_happy`)
- **Head angles:** `head_front`, `head_34L`, `head_34R`

## Importing an Asset (Mandatory CLI)
Always import new assets via:
```bash
npm run add-asset -- <local-file> \
  --category <characters|hands|props|backgrounds|fx|icons|sfx|music> \
  [--era <era>] \
  --license <CC0-1.0|PD|CC-BY-4.0|OFL-1.1> \
  --source <https://original-source-url> \
  --attribution "Title by Author"
```
This validates the filename, copies the asset into the canonical folder, appends a row to `assets/LICENSES.csv`, and runs `npm run validate-rig` when modifying `characters` or `hands`.

## Public-Domain Image Cutouts
When using `PaperCutout` (`full_cutaway` template or `scene.cutout`), both `license` and `source_url` are required in `script.json` **and** logged in `assets/LICENSES.csv`. `upload.txt` automatically appends an `Attributions:` block from the ledger.
