# cinema-shot-grammar-and-pacing Delta Specification

## ADDED Requirements

### Requirement: Hard-fail cinematography gate against flat broadside camera repetition
`checkScriptJson` (`src/script/checks.ts`) SHALL hard-fail validation when a 3D video has **3 or more consecutive outdoor `scene3d` body scenes** that all use flat front/broadside-only cameras (`dolly-in`, `dolly-out`, `low-angle-push`, `pull-back-reveal`, `follow-actor`, `static`) without intercutting at least one dynamic angled/3D-parallax camera (`raking-bow`, `diagonal-sweep`, `deck-tracking`, `orbit-left`, `orbit-right`, `arc-push`, `over-the-shoulder`, `side-track`, `drone-reveal`, `drone-pull-away`, `whip-push-in`, `spiral-crane`).

#### Scenario: Three consecutive flat broadside outdoor scenes fail validation
- **WHEN** three consecutive outdoor `scene3d` scenes use only `dolly-in`, `low-angle-push`, and `pull-back-reveal` with no angled/diagonal mid-scene `shots`
- **THEN** `npm run validate` fails with a blocking cinematography error directing the author to vary camera angles using 3/4 diagonal, raking, orbit, or tracking moves

#### Scenario: Intercutting dynamic 3/4 cameras passes validation
- **WHEN** outdoor `scene3d` scenes alternate `raking-bow`, `diagonal-sweep`, `deck-tracking`, `whip-push-in`, and `dolly-in`
- **THEN** `npm run validate` passes the cinematography variety gate cleanly

### Requirement: Dramatic lighting mood arc across multi-scene historical/cinematic videos
When a `presentation: "cinematic"` video has 6 or more `scene3d` body scenes, `checkScriptJson` SHALL hard-fail validation if every single body scene uses the exact same `lighting` preset (zero lighting mood arc across the story).

#### Scenario: Multi-scene cinematic video locked to a single flat lighting mood fails validation
- **WHEN** a cinematic video with 8 body scenes sets `lighting: "day"` on all 8 scenes
- **THEN** `npm run validate` fails with a blocking cinematography error requiring at least 2 distinct lighting moods reflecting the story's emotional/time-of-day arc

### Requirement: Agent role enforcement for opposing armies, 3D physics, and movie-like cinematography
`.claude/agents/scene-director.md`, `.claude/agents/art-director.md`, `.claude/agents/visual-auditor.md`, and `.claude/agents/scene-reviewer.md` (and their synced Antigravity/Codex copies via `npm run sync-agents`) SHALL document and enforce:
- Dual-faction battle staging (allied + opposing combatants and crowds on both sides),
- Permanent non-walkable roof/superstructure physics (including fixed `turtle-ship` carapace and zero hull-edge overhang),
- Movie-like 3/4 cinematography and lighting-arc standards.

#### Scenario: Synced agent files pass automated agent consistency tests
- **WHEN** the four role files are updated and `npm run sync-agents` is executed
- **THEN** `tests/agents/agent-files.test.ts` and `tests/agents/agent-mirrors.test.ts` pass
