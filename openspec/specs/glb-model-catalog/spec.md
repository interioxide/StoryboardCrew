# glb-model-catalog Specification

## Purpose

Provides an offline, commercial-safe CC0/CC-BY `.glb` 3D model catalog with real-world sizing metadata, CPU polygon budgets, license ledger enforcement, and scene-director discovery so complex everyday and historical objects render with recognizable real 3D silhouettes instead of box primitives.

## Requirements

### Requirement: Local GLB catalog manifest and license parity
The repository SHALL maintain a machine-readable catalog manifest at `assets/models/catalog.json` listing every local `.glb` model under `assets/models/`, including its unique `id`, category, descriptive tags, `targetHeightM` (real-world height in metres), approximate `footprint` (width and depth in metres), `triCount`, and commercial-safe SPDX license. Every catalog entry SHALL have a matching `.glb` file on disk and a corresponding row in `assets/LICENSES.csv` (see `AGENTS.md`).

#### Scenario: Catalog entry matches file and license ledger
- **WHEN** a `.glb` model is added to `assets/models/` via `npm run fetch-models` or `npm run add-asset`
- **THEN** `assets/models/catalog.json` records its metadata (`id`, category, tags, `targetHeightM`, `footprint`, `triCount`, license) and `assets/LICENSES.csv` contains a matching commercial-safe license entry

#### Scenario: Missing or unlicensed model fails validation
- **WHEN** a `script.json` references a `prop` with `type: "model"` and a `modelId` that is missing from `assets/models/` or lacks a valid `assets/LICENSES.csv` entry
- **THEN** `npm run validate` reports an error identifying the missing or unlicensed `modelId`

### Requirement: CPU-friendly polygon budget and fetch normalization
`npm run fetch-models` SHALL enforce both the existing file-size limit and a maximum triangle budget suitable for CPU-only Three.js rendering, rejecting overly dense meshes or non-commercial licenses before saving them to `assets/models/`.

#### Scenario: Oversized or high-poly candidate is skipped
- **WHEN** `npm run fetch-models` evaluates a remote candidate whose triangle count exceeds the CPU budget or whose license is non-commercial
- **THEN** the candidate is rejected and the next eligible candidate is tried without writing an invalid file to `assets/models/`

#### Scenario: Fetched model updates catalog automatically
- **WHEN** `npm run fetch-models` downloads and verifies a valid commercial-safe `.glb`
- **THEN** it saves `assets/models/<id>.glb`, appends the license row to `assets/LICENSES.csv`, and updates `assets/models/catalog.json`

### Requirement: Real-world scale and PBR material normalization at render time
When rendering a `type: "model"` prop, the 3D renderer SHALL scale the loaded `.glb` to its catalog `targetHeightM` (falling back to a sensible default when uncataloged), ground its bounding box cleanly on `y = 0`, center it on `X/Z`, enable shadows, and ensure its materials respond cleanly to the scene's PBR lighting without render-time network calls.

#### Scenario: Cataloged GLB renders at real-world height
- **WHEN** a scene places a cataloged `.glb` prop with `scale: 1`
- **THEN** the model is normalized so its height matches `targetHeightM` in world metres, its base rests at `y = 0`, and its meshes cast and receive shadows

#### Scenario: Uncataloged GLB falls back gracefully
- **WHEN** a scene loads a local `.glb` file that has no entry in `assets/models/catalog.json`
- **THEN** the renderer falls back to bounding-box normalization without crashing or making network requests

### Requirement: Scene-director catalog discovery
The `scene-director` agent instructions SHALL guide the agent to inspect `assets/models/catalog.json` and prefer cataloged `.glb` props for complex everyday or hero objects instead of assembling box-primitive approximations, while keeping all generated role copies in sync via `npm run sync-agents`.

#### Scenario: Agent role instructions stay synchronized
- **WHEN** `.claude/agents/scene-director.md` is updated with `.glb` catalog guidance and `npm run sync-agents` is run
- **THEN** the Antigravity and Codex generated copies match and `tests/agents/agent-files.test.ts` passes
