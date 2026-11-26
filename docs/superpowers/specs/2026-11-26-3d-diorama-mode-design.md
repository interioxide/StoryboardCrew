# Dual 2D + 3D (Three.js + Remotion) Mode — Design Spec

## Intent & Why

Today, `/make-video` produces one visual format: **2D layered SVG infographics + modular 2D characters** (`remotion/Illustration.tsx` + `remotion/characters/`). That works great for Moobly TV / Infographics Show–style explainers, diagrams, and portraits.

This design adds a **second selectable visual mode — `3d` (Three.js + Remotion)** inspired by `mromidev/claude-animated-shorts` (**2D cartoon characters standing inside a colorful, bold-outlined 3D diorama world** with gliding 3D cameras, directional lighting, and cast shadows), while keeping `2d` mode completely intact. At the start of every `/make-video` run, the coordinator **always asks whether to make the video in `2D` or `3D`** (unless `--mode 2d|3d` was already passed).

---

## Goals, Non-Goals & Anti-Goals

### Goals
1. **Always ask `2D` or `3D` in `/make-video`:** Step 0 asks the owner to pick `2d` (SVG infographics) or `3d` (Three.js world), records `Mode: 2d | 3d` in `brief.md`, and propagates `visualMode: "2d" | "3d"` into `script.json` and `RenderPlan`.
2. **Data-driven 3D Diorama Engine (`remotion/three/`):** Built with `@remotion/three`, `three`, and `@react-three/fiber` (React 19 compatible), driven purely by validated JSON (`scene3d`) inside `script.json` — zero custom TSX coding per video.
3. **2D characters inside 3D worlds:** Modular 2D cartoon characters rendered onto crisp Canvas2D textures as camera-facing 3D billboards standing on the 3D ground plane with contact shadows.
4. **Bold-outlined toon 3D environments & props:** 8 environments (`city`, `office`, `lab`, `diner`, `map-ocean`, `historic-town`, `data-center`, `stage`), 4 lighting moods (`day`, `golden`, `night`, `dramatic`), 12 stylized 3D props with dark ink edges, and 6 ease-out 3D camera moves (`dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `static`).
5. **100% free, local, deterministic & backward-compatible:** Existing `2d` `script.json` v1 files continue to validate and render identically with `visualMode` defaulting to `"2d"`.

### Non-Goals
- No bespoke per-video Three.js TSX code generation.
- No external 3D model downloads (`.glb`/`.gltf` kits) or paid APIs; all 3D geometry is procedural Three.js meshes with crisp ink edges.
- No AI execution during `npm run video`.

### Anti-Goals
- **Breaking 2D mode:** `2d` videos must not load WebGL/ThreeCanvas or slow down at all.
- **Cluttered or unlit 3D scenes:** Characters and props must sit cleanly on `y = 0` with clear sightlines so the camera never clips through geometry.
- **UI overlap:** Top headlines and safe-zone captions remain legible over 3D renders via bold outlines and subtle top/bottom gradient scrims.

---

## Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
|---|---|---|---|
| **1. Data-Driven 3D Diorama Engine (`remotion/three/`)** | Reusable Three.js sets, ink-edged 3D props, 2D character billboards, and camera presets driven by validated `scene3d` in `script.json`. | Fast, fully automated for any topic, deterministic, clean `script.json` contract, easy to extend with new props/sets. Stylized diorama aesthetic. | **Selected** |
| **2. Bespoke Per-Video Three.js Code** | Agent writes custom Three.js TSX files per video (like `claude-animated-shorts`). | Unlimited custom geometry, but slow, fragile (TS/WebGL/camera clipping bugs), breaks `script.json`-only contract. | Rejected |

---

## Architecture & Design

### 1. CLI & Schema (`src/cli/new-video.ts`, `src/script/scriptJson.ts`, `src/script/checks.ts`)

- **`npm run new-video -- "<topic>" [--mode 2d|3d]`:** Writes `Mode: 2d` (default) or `Mode: 3d` into `videos/<slug>/brief.md`.
- **`ScriptJsonSchema` (`version: 1`):**
  - Root adds `visualMode: z.enum(["2d", "3d"]).default("2d")`.
  - `SceneSchema` adds optional `scene3d: Scene3dSchema.optional()`:
    ```ts
    export const Prop3dSchema = z.object({
      type: z.enum([
        "building", "tower", "server-rack", "microchip", "cash-stack",
        "ship", "island", "trophy", "desk", "tree", "monument", "rocket",
      ]),
      x: z.number().min(-12).max(12),
      z: z.number().min(-12).max(12),
      scale: z.number().min(0.3).max(4).default(1),
      color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    });

    export const Scene3dSchema = z.object({
      environment: z.enum(["city", "office", "lab", "diner", "map-ocean", "historic-town", "data-center", "stage"]),
      lighting: z.enum(["day", "golden", "night", "dramatic"]).default("day"),
      camera: z.enum(["dolly-in", "orbit-left", "orbit-right", "fly-over", "low-angle-push", "static"]).default("dolly-in"),
      props: z.array(Prop3dSchema).max(6).default([]),
      accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    });
    ```
  - Validation (`src/script/checks.ts`): when `visualMode === "3d"`, every `hook` and `body` scene must define `scene3d` (producing clear `scene <id>: 3d mode requires scene3d` errors routed to `scene-director`).

### 2. Coordinator & Agent Workflow (`.agents/skills/make-video/SKILL.md`, `.claude/agents/`)

- **Step 0 (Start or resume):**
  - If starting a new topic and `--mode 2d|3d` was not specified, **always ask the owner first: "Should this video be 2D (SVG infographics) or 3D (Three.js world)?"** before calling `npm run -s new-video -- "<topic>" --mode <2d|3d>`.
  - On `--resume`, read `Mode:` from `brief.md` (default `2d`).
- **Step 4 (`scene-director`):**
  - Reads `Mode:` from `videos/<slug>/brief.md` and sets `"visualMode": "2d" | "3d"` in `script.json`.
  - In `2d` mode: populates `illustration` + optional `characters` (unchanged).
  - In `3d` mode: populates `scene3d` (`environment`, `lighting`, `camera`, `props`) + optional `characters` (rendered as 2D billboards in 3D space) on every `hook` and `body` scene, omitting `illustration` unless a hybrid SVG is desired.
- **Step 5 (`illustrator`):**
  - Runs whenever any scene in `script.json` has an `illustration` entry (all `2d` videos, skipped automatically for pure `3d` videos).

### 3. Render Pipeline (`src/render/types.ts`, `src/render/plan.ts`, `src/render/remotion.ts`)

- `RenderPlan` gains `visualMode: "2d" | "3d"` and optional `heroScene3d?: { scene3d: Scene3dSpec; characters: CharacterSpec[]; bgColor: string }`.
- `ScenePlan` gains optional `scene3d?: Scene3dSpec`.
- `buildPlan` passes `visualMode` and `scene3d` through, and resolves `heroScene3d` (using `metadata.heroSceneId` → first body scene with `scene3d` → hook scene with `scene3d`) for `Thumbnail.tsx`.
- `renderVideo` (`src/render/remotion.ts`) passes `chromiumOptions: { gl: "angle" }` when `plan.visualMode === "3d"` for reliable WebGL rendering in headless Chrome.

### 4. Three.js Diorama Renderer (`remotion/three/`)

- **`remotion/lib/camera3d.ts`** (pure `.ts`, unit-tested):
  - Deterministic ease-out camera burst curves for all 6 camera presets (`dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `static`) returning `{ pos: [x,y,z], lookAt: [x,y,z], fov }`, keeping characters and props framed safely in the center 9:16 window.
- **`remotion/three/Environments.tsx`:**
  - Lighting presets (`day`, `golden`, `night`, `dramatic`): sky color, fog color, ambient/hemisphere + directional key light with shadows.
  - 8 stylized 3D backdrops (`city`, `office`, `lab`, `diner`, `map-ocean`, `historic-town`, `data-center`, `stage`) with ground plane, distant ink-edged silhouettes, and floating clouds/grid accents.
- **`remotion/three/Props3D.tsx`:**
  - 12 procedural cel-shaded 3D props (`MeshToonMaterial` / flat-shaded `MeshStandardMaterial` + crisp dark `#1D1D1F` `<lineSegments>` ink outlines via `EdgesGeometry`) with staggered spring scale-in animations.
- **`remotion/three/CharacterBillboard.tsx`:**
  - Draws modular 2D cartoon characters onto an offscreen HTML5 Canvas2D texture (`CanvasTexture`, transparent background, bold `#1D1D1F` outlines, role outfits, expressions, held props, name badge) mounted on a 3D plane standing on `y = 0` facing the camera (`lookAt`), with ground shadow disc and gentle breathing bob.
- **`remotion/three/Scene3D.tsx`:**
  - Uses `<ThreeCanvas width={1080} height={1920} shadows>` from `@remotion/three` to render the full-canvas 3D scene cleanly.
- **`Short.tsx` & `Thumbnail.tsx`:**
  - `Short.tsx`: if `scene.scene3d` exists, renders `<Scene3D />` full-bleed (instead of `Background` + `Illustration` + 2D `CharacterCast`), with sleek kinetic `Template` overlays and safe-zone `Captions` on top.
  - `Thumbnail.tsx`: if `plan.heroScene3d` exists, renders `<Scene3D staticMode />` behind the dark top scrim and bold outlined `thumbnailText`.

---

## Decisions Made vs. Left to the Builder

### Decided with Owner
- Support **both** `2d` (SVG + Remotion) and `3d` (Three.js + Remotion).
- `/make-video` always asks `2D` or `3D` at Step 0.
- Data-driven 3D Diorama Engine (Approach 1) driven by `script.json`.

### Builder Calls (Defaults Proposed Here)
- Packages: `@remotion/three@4.0.547`, `three`, `@types/three`, `@react-three/fiber@^9` (matching React 19 + Remotion 4.0.547).
- Use `chromiumOptions: { gl: "angle" }` only when `plan.visualMode === "3d"`.
- Keep `visualMode` optional (default `"2d"`) so all existing 2D scripts and 224 unit tests remain 100% compatible.
