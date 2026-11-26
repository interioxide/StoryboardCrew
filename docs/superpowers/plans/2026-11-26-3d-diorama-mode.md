# Dual 2D + 3D (Three.js + Remotion) Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a data-driven Three.js + Remotion `3d` visual mode alongside the existing `2d` SVG mode, and make `/make-video` always ask `2D` or `3D` at Step 0 across Claude Code, Codex, and Antigravity.

**Architecture:** Extend `new-video` (`--mode 2d|3d` → `Mode: 2d | 3d` in `brief.md`), `ScriptJsonSchema` (`visualMode` + `scene3d`), `checks.ts` (3D validation), and `RenderPlan` (`visualMode`, `scene3d`, `heroScene3d`, ANGLE WebGL in `remotion.ts`). Build a modular, ink-outlined Three.js Diorama Engine in `remotion/three/` (`camera3d.ts`, `Environments.tsx`, `Props3D.tsx`, `CharacterBillboard.tsx`, `Scene3D.tsx`) mounted inside `Short.tsx` and `Thumbnail.tsx` only when `scene3d` is present so `2d` mode never touches WebGL.

**Tech Stack:** TypeScript (`tsx`), Zod, Vitest, Remotion 4.0.547, `@remotion/three@4.0.547`, `three`, `@react-three/fiber@^9`.

**Spec:** `docs/superpowers/specs/2026-11-26-3d-diorama-mode-design.md`

## Global Constraints
- 100% free and local; zero AI at render time.
- Backward-compatible `script.json` v1 (`visualMode` defaults to `"2d"`; `scene3d` is optional).
- `2d` mode must never mount `<ThreeCanvas>` or pass WebGL flags.
- `remotion/` only uses `import type` from `src/`.
- No hard-coded channel/mascot identity in prompts or code (`tests/agents/agent-files.test.ts`).
- Run `npm test` and `npm run typecheck` before finishing.

---

### Task 1: CLI `--mode 2d|3d`, `scriptJson.ts` `Scene3dSchema`, and `checks.ts` 3D Validation
- Modify `src/cli/new-video.ts` (parse `--mode 2d|3d`, default `2d`, reject invalid mode, write `Mode: <mode>` into `brief.md`).
- Modify `src/script/scriptJson.ts` (add `Prop3dSchema`, `Scene3dSchema`, `visualMode` default `"2d"`, optional `scene3d` on `SceneSchema`).
- Modify `src/script/checks.ts` (when `visualMode === "3d"`, require `scene3d` on every `hook` and `body` scene).
- Tests: `tests/video/slug.test.ts` (or new `tests/script/scene3d.test.ts`).

### Task 2: Render Plan & WebGL Plumbing (`src/render/types.ts`, `plan.ts`, `remotion.ts`)
- Add `visualMode: "2d" | "3d"`, `scene3d?: Scene3dSpec`, and `heroScene3d?: { scene3d: Scene3dSpec; characters: CharacterSpec[]; bgColor: string }` to `src/render/types.ts` and `buildPlan` in `src/render/plan.ts`.
- Pass `chromiumOptions: { gl: "angle" }` in `src/render/remotion.ts` when `plan.visualMode === "3d"`.
- Update `remotion/sample.ts` and `tests/remotion/stills.e2e.test.ts` with `visualMode: "2d"`.
- Tests: `tests/render/plan.test.ts`.

### Task 3: Pure 3D Camera Math (`remotion/lib/camera3d.ts`) & Three.js Diorama Engine (`remotion/three/`)
- Create `remotion/lib/camera3d.ts` (ease-out camera bursts for `dolly-in`, `orbit-left`, `orbit-right`, `fly-over`, `low-angle-push`, `static` + subtle impact kick) + unit tests in `tests/remotion/camera3d.test.ts`.
- Create `remotion/three/Environments.tsx` (8 environments + 4 lighting moods with sky/fog/key+fill light/shadows/clouds).
- Create `remotion/three/Props3D.tsx` (12 cel-shaded ink-outlined procedural 3D props with spring pop-in).
- Create `remotion/three/CharacterBillboard.tsx` (Canvas2D-drawn modular 2D cartoon characters on camera-facing 3D billboards with contact shadows).
- Create `remotion/three/Scene3D.tsx` (`<ThreeCanvas width={1080} height={1920} shadows>`).

### Task 4: Wire `<Scene3D />` into `Short.tsx`, `Thumbnail.tsx`, and `common.tsx` (`hasVisual`)
- Update `hasVisual(scene)` in `remotion/templates/common.tsx` to return true when `scene.scene3d` is present.
- Update `remotion/Short.tsx` to render `<Scene3D />` when `scene.scene3d` is present (and keep 2D path untouched when absent).
- Update `remotion/Thumbnail.tsx` to render `<Scene3D staticMode />` when `plan.heroScene3d` is present.

### Task 5: Update Coordinator, Agents & Contract Tests
- Update `.agents/skills/make-video/SKILL.md` (Step 0 always asks `2D` or `3D` unless `--mode` was given; skips `illustrator` automatically if no scene has `illustration`).
- Update `.claude/commands/make-video.md`, `.agents/workflows/make-video.md`, `.claude/agents/scene-director.md` (documents `Mode: 2d | 3d` and `scene3d` schema), and `tests/agents/agent-files.test.ts`.
