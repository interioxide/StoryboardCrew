# 2D Story Illustrations & Modular Characters — Design Spec

## Intent & Why

Today, every rendered scene in `remotion/` puts text inside white rounded cards with a single coded blob mascot (`Mascot.tsx`) pinned to the bottom-right corner. Even when a script tells a vivid visual story (e.g., NVIDIA betting on curves vs. triangles, Sega's executive investing $5M, or a historical crisis), the viewer sees text boxes instead of visual storytelling.

This design upgrades the pipeline to produce **Moobly TV / Infographics Show–style 2D explainer visuals**:
- **Full-canvas 2D illustrated objects, diagrams, and maps** that accurately depict each scene's information.
- **Expressive 2D human characters** (multiple characters per scene with topic-appropriate outfits, expressions, poses, and props) acting out the story.
- **Layered motion graphics** (staggered reveals, subtle camera zoom/pan, animated arrows/callouts) rendered deterministically in Remotion.
- **100% free and local** — zero paid image APIs, zero GPU/ComfyUI setup, and `npm run video` remains completely deterministic (no AI runs at render time).

---

## Goals, Non-Goals & Anti-Goals

### Goals
1. **Drop the corner mascot completely** from `Short.tsx` and `Thumbnail.tsx` so 2D illustrations and story characters own the full 1080×1920 canvas.
2. **Topic-accurate 2D SVG illustrations per scene** authored during `/make-video` by a new **`illustrator`** agent and saved to `videos/<slug>/assets/<sceneId>.svg`.
3. **Modular 2D human character cast (`remotion/characters/`)** rendered in the same bold-ink flat-2D style (`#1D1D1F` outlines + flat/2-tone cel shading) so any scene can cast 0–3 distinct characters.
4. **Animated layered SVGs in Remotion (`remotion/Illustration.tsx`)** that drive frame-accurate spring pop-ins, floating motion, dashed-path drawing, and subtle Ken Burns camera movement on named SVG layers.
5. **Illustration-first templates & hero Thumbnail** so the 9 existing template names remain valid while acting as sleek kinetic graphic overlays over the full-canvas scene instead of giant white text cards.
6. **Backward compatibility:** Existing `script.json` (version 1) files without `illustration` or `characters` continue to validate and render cleanly.

### Non-Goals
- No paid image/vector APIs (Recraft, GPT Image, Imagen, etc.).
- No local diffusion/GPU image generation (ComfyUI, Flux, SDXL).
- No AI execution during `npm run video`.
- No lip-sync on background story characters (they act as expressive visual proxies, like Moobly TV / Infographics Show).

### Anti-Goals
- **Text walls hiding illustrations:** On-screen text must stay compact (Dual Coding badges/headlines), never giant cards covering the artwork.
- **Static clip-art slideshows:** Every illustrated scene must have live motion (layered entrances, camera drift, or character gestures).
- **Unsafe SVGs:** No `<script>`, `on*` event attributes, `<foreignObject>`, or external `http(s)://` URLs inside scene SVGs.
- **UI overlap:** Headlines, focal illustrations, and captions must respect 9:16 Shorts/Reels/TikTok safe zones (avoiding bottom 20% and right 15% overlays).

---

## Approaches Considered

| Approach | Summary | Tradeoffs | Decision |
|---|---|---|---|
| **A. Modular 2D Characters + `illustrator` Agent (Layered SVGs)** | Agent authors layered flat-2D SVGs per scene; Remotion animates named layers + renders modular 2D human characters. | 100% free, zero heavy installs, razor-sharp 1080×1920 vectors, exact accuracy for diagrams/maps/concepts, unified bold-ink style. Stylized flat-2D rather than painterly art. | **Selected** |
| **B. Local AI Image Gen (ComfyUI / `mflux`) + `rembg`** | Generate transparent PNGs locally with Flux/SDXL + LoRA, animate in Remotion. | Richer textures, but requires 16 GB+ RAM & 10–20 GB disk, slow per video, character drift across scenes, and unreliable technical diagrams. | Rejected |
| **C. Hybrid — Open-Source Icon Pack + Custom SVGs** | Bundle OpenMoji/Noto SVGs for common props + custom SVGs for diagrams. | Fast for common objects, but third-party icon packs clash visually with custom scenes and characters unless heavily re-styled. | Rejected |

**Why Approach A:** It directly matches the Moobly TV / Infographics Show bold-ink vector aesthetic, keeps the project 100% free with zero extra system dependencies, guarantees visual accuracy for diagrams and maps, and keeps `npm run video` fast and deterministic.

---

## Architecture & Design

### 1. Schema Extension (`src/script/scriptJson.ts`)

Extend `SceneSchema` with two **optional** fields (preserving `version: 1` compatibility):

```ts
export const CharacterSpecSchema = z.object({
  role: z.enum(["founder", "executive", "worker", "scientist", "soldier", "leader", "citizen", "narrator"]),
  label: z.string().max(28).optional(),
  expression: z.enum(["neutral", "happy", "surprised", "worried", "determined", "angry"]).default("neutral"),
  action: z.enum(["standing", "pointing", "presenting", "celebrating", "thinking", "holding"]).default("standing"),
  prop: z.enum(["none", "briefcase", "money", "chip", "document", "chart", "megaphone", "magnifying-glass"]).default("none"),
  position: z.enum(["left", "center", "right"]).default("center"),
  palette: z.object({
    skin: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    hair: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    outfit: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  }).optional(),
});

export const IllustrationSpecSchema = z.object({
  file: z.string().min(1), // relative to videos/<slug>/, e.g. "assets/s2.svg"
  alt: z.string().min(1),  // short visual brief of what the SVG depicts
  motion: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right", "none"]).default("zoom-in"),
});
```

- `SceneSchema` adds `illustration: IllustrationSpecSchema.optional()` and `characters: z.array(CharacterSpecSchema).max(3).optional()`.
- `pose` remains on `SceneSchema` for backward compatibility with existing fixtures and tests, though `Short.tsx` no longer renders the corner mascot.
- `metadata` adds optional `heroSceneId: z.string().optional()` to pick which scene's illustration powers `Thumbnail.tsx` (defaults to the first body scene with an illustration, or the hook scene if illustrated).

### 2. Agent Pipeline (`.claude/agents/` & `.agents/skills/make-video/SKILL.md`)

Updated stage flow after script approval:
1. **`scene-director`** (`.claude/agents/scene-director.md`):
   - Plans each scene's template, compact `onScreenText`, `templateProps`, optional `characters` cast (0–3 characters when people are part of the beat), and `illustration` brief (`file: "assets/<id>.svg"`, `alt: "<concrete visual brief>"`, `motion`).
2. **`illustrator`** (NEW: `.claude/agents/illustrator.md`, tools: `Read, Write` — no `Bash`):
   - Reads `videos/<slug>/script.json` and `config/channel.json`.
   - For every scene with an `illustration` entry, writes `videos/<slug>/assets/<sceneId>.svg`.
   - **SVG Art Direction Contract:**
     - `viewBox="0 0 1080 1200"` with `xmlns="http://www.w3.org/2000/svg"`.
     - **Style:** Bold dark ink outlines (`#1D1D1F`, `stroke-width="6"`–`8"`, rounded caps/joins), flat fills + 2-tone cel shading, clean ground/drop shadows, recognizable real-world silhouettes (real map shapes, hardware, vehicles, buildings, charts, arrows). Avoid tiny unreadable text inside the SVG.
     - **Named animation layers** (all optional, animated in order by Remotion):
       - `<g id="layer-bg">` — backdrop shapes, horizon, map landmass, or subtle atmospheric elements (appears immediately).
       - `<g id="layer-main">` — the primary illustrated object/subject (spring pop-in at scene reveal).
       - `<g id="layer-accent-1">` and `<g id="layer-accent-2">` — secondary objects, callout shapes, badges, or contrast elements (staggered spring pop-in + gentle float).
       - `<g id="layer-arrows">` — trajectory lines, dashed tactical/flow arrows (animated dash flow / fade-in).
     - **Safety:** Pure static SVG only — no `<script>`, no `on*` attributes, no `<foreignObject>`, no external URLs.
3. **`publisher`** (`.claude/agents/publisher.md`):
   - Adds `metadata` (including `heroSceneId` pointing to the strongest visual scene for the thumbnail).
4. **`validate`** (`npm run validate`):
   - Validates `illustration.file` paths (must be inside `assets/` with `.svg` extension, no path traversal), checks file existence, validates SVG root + `viewBox`, and enforces SVG safety rules via a new pure module `src/script/svg.ts`.
   - `SKILL.md` routes `assets/` / `illustration` errors to the `illustrator` agent (max 2 fix rounds) and detects `--resume` state cleanly (if `script.json` has `illustration` entries with missing SVG files → run `illustrator`).

### 3. Render Pipeline (`src/render/`)

- **Asset loading (`src/render/svg.ts` + `src/cli/video.ts`):**
  - Before calling `buildPlan`, `video.ts` reads each referenced `videos/<slug>/assets/<id>.svg`, runs the safety sanitizer/validator, and passes a `Map<string, string>` of `sceneId -> svgMarkup` into `buildPlan`.
  - `ScenePlan` gains:
    - `illustration?: { svg: string; motion: "zoom-in" | "zoom-out" | "pan-left" | "pan-right" | "none" }`
    - `characters?: CharacterSpec[]`
  - `RenderPlan` gains `heroIllustration?: { svg: string; bgColor: string }` for `Thumbnail.tsx`.
  - Embedding sanitized SVG strings in `ScenePlan` keeps `buildPlan` pure and lets Remotion render the SVG inline so frame-driven animations can target `#layer-bg`, `#layer-main`, `#layer-accent-1`, `#layer-accent-2`, and `#layer-arrows` directly at 30 fps (unlike `<img>`, which cannot animate internal SVG groups).

### 4. Full-Canvas Remotion Visuals (`remotion/`)

- **Drop the corner mascot completely:**
  - Remove `<Mascot />` from `remotion/Short.tsx` and `remotion/Thumbnail.tsx`.
  - Expand `LAYOUT` in `remotion/theme.ts` for full-canvas staging:
    - **Top headline zone:** `top: 120, height: 220` (bold high-contrast white/ink kinetic title or Dual-Coding label, Moobly TV style).
    - **Full-canvas visual stage:** `top: 240, left: 0, width: 1080, height: 1120` (houses `Illustration` + `CharacterCast`).
    - **Captions zone:** `top: 1340, left: 60, right: 140, height: 260` (clear of bottom 20% & right 15% platform UI).
- **Layered SVG Animator (`remotion/Illustration.tsx`):**
  - Scopes each scene's inline SVG with a unique prefix (`#scene-<id>`) to avoid ID collisions across scenes.
  - Animates named layers deterministically using Remotion's `useCurrentFrame()` + `spring()` + `interpolate()`:
    - Subtle continuous camera motion (`zoom-in`: `1.0 → 1.07`, `zoom-out`: `1.08 → 1.0`, `pan-left`/`pan-right`: `±30px` drift).
    - `#layer-main`: spring pop-in at `revealFrames[0]`.
    - `#layer-accent-1` / `#layer-accent-2`: staggered spring pop-ins (+8 / +16 frames) + subtle sinusoidal float.
    - `#layer-arrows`: smooth `stroke-dashoffset` flow + fade-in.
- **Modular 2D Human Character System (`remotion/characters/`):**
  - `Character.tsx`: Bold-ink (`#1D1D1F`) flat-2D cartoon human figure with distinct silhouettes & details for each `role` (`founder` leather jacket, `executive` suit & tie, `worker` collared shirt/badge, `scientist` lab coat & glasses, `soldier` uniform & helmet, `leader` formal blazer/sash, `citizen` casual hoodie/tee, `narrator` smart casual).
  - Expressive eyes/eyebrows/mouths for all 6 `expression` states, animated arm poses for all 6 `action` states, plus 7 crisp held SVG `prop` graphics (`briefcase`, `money`, `chip`, `document`, `chart`, `megaphone`, `magnifying-glass`), natural blinking (`isBlinking`), subtle breathing bob, and optional crisp name pill (`label`).
  - `CharacterCast.tsx`: Positions 1–3 characters cleanly in the lower-mid foreground (`left`, `center`, `right`) with staggered spring entrances so they interact with the scene's illustrated object without blocking captions.
- **Illustration-First Templates (`remotion/templates/`):**
  - Keep all 9 template IDs (`title-card`, `character-bullets`, `comparison-split`, `stat-pop`, `call-to-action`, `timeline`, `map-pin`, `did-you-know`, `then-vs-now`).
  - When a scene has `illustration` or `characters`, render the full-canvas visual stage underneath and switch the template chrome to sleek, high-contrast infographic overlays (bold top headline, floating stat pill, compact side-by-side labels + VS badge, sleek timeline bar, animated map pin callout) instead of bulky opaque white cards.
  - When a scene has neither `illustration` nor `characters` (legacy `script.json` files), fall back cleanly to the card layout so older scripts still look intentional.
- **Upgraded `Thumbnail.tsx`:**
  - Renders `plan.heroIllustration` full-canvas with a subtle top dark gradient scrim so `plan.thumbnailText` pops in bold white outlined typography across the top third (matching the Moobly TV thumbnail style).

---

## Decisions Made vs. Left to the Builder

### Decided with Owner
- 100% free and local toolset (Approach A: `illustrator` agent + layered SVGs + modular 2D characters).
- Visual reference: Moobly TV / Infographics Show bold-ink flat-2D vector aesthetic.
- Full-canvas illustrations; corner mascot dropped completely from video and thumbnail.

### Builder Calls (Defaults Proposed Here)
- Keep `script.json` at `version: 1` with optional `illustration`, `characters`, and `metadata.heroSceneId` for full backward compatibility.
- Use inline sanitized SVG strings in `RenderPlan` (validated by `src/script/svg.ts`) so Remotion can animate named SVG layers (`#layer-bg`, `#layer-main`, `#layer-accent-1`, `#layer-accent-2`, `#layer-arrows`) at 30 fps.
- Keep `remotion/mascot/Mascot.tsx` in the repo (unused by `Short.tsx`/`Thumbnail.tsx`) unless cleanup is requested, so no unrelated tests break unexpectedly.
- Exact SVG paths for character outfits/props, spring damping constants, and test fixtures are left to implementation.
