# Local 3D Rigged Model & Prop Library (`assets/blender/models/`)

Drop free, open-licensed `.glb`, `.gltf`, or `.fbx` models here and run:

```bash
npm run catalog-models
```

This scans every model in headless Blender, records its real-world height and embedded skeletal animation clips (`actions`), and updates `catalog.json` so the `blender-artist` agent can call:

```python
hero = studio.import_model("human-walk", name="Hero", loc=(0, 0, 0), height=1.75, stand_on=ground, action="walk")
```

## Recommended Free 3D Sources (No Paid Subscriptions)
- **Mixamo (Adobe, free account):** Download rigged humanoids + skeletal action clips (`Walking`, `Running`, `Crawling`, `Pulling`, `Pointing`, `Falling`) as `.fbx` (with Skin) or convert to `.glb` in Blender.
- **MPFB2 (MakeHuman for Blender 5, free open-source addon):** Generates anatomically realistic, fully rigged human figures with clothes, hair, and facial expression rigs directly inside Blender; export to `.glb` here.
- **Poly Pizza / Quaternius / Sketchfab CC0 / Khronos glTF-Sample-Assets:** Free CC0 vehicles, animals, buildings, and everyday props in `.glb` format.
- **Safety:** `studio.import_model()` is strictly path-jailed to `assets/blender/models/`. Models are never fetched from the network at render time.
