# Asset Pipeline & Licensing Standards

Every non-generated asset in this repository **must** be free/open-source (CC0, Public Domain, OFL, or CC-BY with attribution) and logged in [`assets/LICENSES.csv`](../assets/LICENSES.csv). Renders and QA fail if any referenced media asset or public-domain cutout lacks a license entry.

## Folder Structure
```text
assets/
├── LICENSES.csv           # Mandatory license ledger (file,source_url,license,attribution)
├── characters/            # CC0 2D character parts & head angles (head_front, head_34L, head_34R)
├── hands/                 # L/R hand swaps (hand_L_open .. hand_R_facepalm)
├── props/<era>/           # Era-specific vector props & public-domain cutouts (e.g. props/rome/)
├── models/                # CC0 / CC-BY 3D models (.glb, up to 15 MB)
├── images/                # Pictures shown on a 3D model's screen (`props[].screenImage`)
├── maps/                  # Offline map data (admin1-10m.json and lakes-10m.json, made by `npm run fetch-map-data`)
├── backgrounds/<era>/     # Multi-layer parallax backgrounds (3–5 depth layers)
├── fx/                    # Reusable 6–12 frame FX loops/one-shots
├── icons/                 # Bold-ink vector icons matching style_bible line weight & palette
├── sfx/                   # Optional WAV overrides (pop, whoosh, blip, impact, cartoon, sting, riser, record_scratch, fact_ding, opener, loop_end)
└── music/                 # Monetization-safe background loops (CC0 / CC-BY)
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
  --category <characters|hands|props|models|backgrounds|fx|icons|sfx|music> \
  [--era <era>] \
  --license <CC0-1.0|PD|CC-BY-4.0|OFL-1.1> \
  --source <https://original-source-url> \
  --attribution "Title by Author"
```
This validates the filename, copies the asset into the canonical folder, appends a row to `assets/LICENSES.csv`, and runs `npm run validate-rig` when modifying `characters` or `hands`.

## Fetching 3D Models & Local Catalog
```bash
npm run fetch-models -- --query "spanish galleon" --id galleon   # one model
npm run fetch-models -- videos/<channel>/<slug>                  # every model listed in its style-bible.md
```
It searches Poly Pizza (only when `POLY_PIZZA_API_KEY` is set in `.env`; the key is free), then the Smithsonian's CC0 collection. Every downloaded `.glb` is inspected in Node to reject non-commercial licenses and meshes exceeding the CPU triangle budget (`25,000` triangles). Valid models are saved as `assets/models/<id>.glb`, logged in `assets/LICENSES.csv`, and registered in `assets/models/catalog.json` (with `targetHeightM`, `footprint`, `triCount`, and `license`). You can add a `domain` to an entry by hand (`water-surface`, `underwater`, `airborne`, `space`, `land-vehicle`, `outdoor-land`, `island`, `indoor-floor`, `wall-mounted`, `land-actor`, `any`) so `validate` can reject the model in the wrong place, such as a boat on land. At render time, `Props3D` scales cataloged models to `targetHeightM` in world metres and grounds them at `y = 0`. Use any cataloged model in a scene as `{ "type": "model", "model": "<id>" }` in `scene3d.props`.

To list models for a video, add a section to its `style-bible.md`:
```text
## Hero 3D Models
- galleon: wooden 16th century galleon ship
```
Run it before the scenes are built. A miss is not an error: the scene uses built-in shapes instead. It never runs while rendering.

## The Human Model for 3D Characters
Every 3D character is mixed from one file, `assets/models/people/people.bin` (4 MB, CC0-1.0, logged in `assets/LICENSES.csv`). It is already in the repo, so rendering needs no download. `npm run build-people` rebuilds it from the MakeHuman community's base mesh:

- It downloads only the files listed in `config/people-model.json`, from one fixed commit, and stops if any file is missing, has changed, isn't on the list or isn't marked CC0. Its answer is always the same file, byte for byte.
- `-- --from <folder>` reads the files from a folder instead of downloading. `-- --lock` records new checksums after you change the list.
- MakeHuman's own program code is AGPL and is never used, and community packs under CC-BY are not accepted.
- Clothes, hair and accessories are made in code, in `remotion/lib/people/`.

A render with 3D characters stops before it starts if the file is missing or damaged, and names this command.

## Map Regions Data
`geoMap.regions` reads `assets/maps/admin1-10m.json`, which is already in the repo. `npm run fetch-map-data` downloads Natural Earth's state and province borders and rebuilds it; you only need it to refresh the data. `geoMap.showLakes` reads `assets/maps/lakes-10m.json`, rebuilt by the same command (`-- --lakes` rebuilds only that file). Renders never download anything.

## Public-Domain Image Cutouts
When using `PaperCutout` (`full_cutaway` template or `scene.cutout`), both `license` and `source_url` are required in `script.json` **and** logged in `assets/LICENSES.csv`. `upload.txt` automatically appends an `Attributions:` block from the ledger.
