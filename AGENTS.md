# AGENTS.md

Instructions for any AI coding agent working in this repo: Claude Code, Codex, Antigravity, Cursor, Gemini CLI and others.

## What this project is

An agent team that turns a topic into a researched, owner-approved, validated `videos/<slug>/script.json` for a faceless animated explainer channel (30–60 s vertical shorts, English, facts and history). The render pipeline (`npm run video`) turns that file into an MP4, a thumbnail and upload text. It is deterministic: no AI runs at render time.

## Making a video

When the owner asks to make a video (or to resume one), follow **`.agents/skills/make-video/SKILL.md`**. That skill is the coordinator. It runs five roles in order and stops once, for the owner to approve the script:

| Role | Studio Skill Set | Instructions (single source of truth) |
|---|---|---|
| researcher | Documentary Researcher | `.claude/agents/researcher.md` |
| scriptwriter | Short-Form Scriptwriter | `.claude/agents/scriptwriter.md` |
| art-director | Art Director + Character Designer (2D) | `.claude/agents/art-director.md` |
| scene-director | Storyboard Artist + Motion Choreography Director | `.claude/agents/scene-director.md` |
| illustrator | Vector Illustrator + 2D Layer Rigger (2D) | `.claude/agents/illustrator.md` |
| blender-artist | 3D PBR Artist & Animator (3D) | `.claude/agents/blender-artist.md` |
| scene-reviewer | Art Direction & Visual QA Supervisor | `.claude/agents/scene-reviewer.md` |
| publisher | Growth Strategist & Thumbnail/SEO Specialist | `.claude/agents/publisher.md` |

Deterministic render roles (no AI at render time): **2D Animator** (`remotion/lib/illustration.ts`, `remotion/lib/motion.ts`), **Motion Graphics Designer** (`remotion/captions/`, `remotion/Thumbnail.tsx`, `remotion/templates/`), and **Video Editor** (`src/render/plan.ts`, `remotion/Short.tsx`, `npm run video`).

The role files live under `.claude/agents/` because Claude Code needs them there, but they are plain Markdown and are meant for every tool. If your tool can start subagents, run each role as one. If not, play each role yourself, in order, as the skill explains.

Entry points: Claude Code `/make-video`, Antigravity workflow `/make-video` (`.agents/workflows/make-video.md`), and Codex or any tool that loads `.agents/skills/`.

## Rules

- Channel and mascot identity come only from `config/channel.json`. Never hard-code a channel name, mascot name, tagline, outro line or catchphrase in prompts or code; a test checks this.
- Every fact needs a source URL the researcher actually opened. Search snippets are not sources.
- The hook is a question to the viewer, measured 1.0–3.0 s with the channel's Kokoro voice. The measurement decides, not the word count.
- After the owner approves `script.md`, narration is frozen. Only scenes and metadata may be redone.
- Use only these shell commands for the agent pipeline: `npm run new-video`, `npm run measure-hook`, `npm run validate`, and in 3D mode `npm run check-scenes` (audits the Blender scenes; `--sheet` makes the review contact sheet). Their exit codes are a contract (see README). Rendering is the owner's step: `npm run setup-render` (one time) and `npm run video`; agents don't run them during `/make-video`.
- Whenever asking the owner to choose between options (such as 2D vs 3D mode, script approval, or next steps), always use the interactive multiple-choice question tool (`ask_question` / `AskUserQuestion`) when available instead of plain text.
- Generated videos go in `videos/`. Don't commit them unless the owner asks.

## Working on the code

- TypeScript run with `tsx`; tests use `vitest`. Run `npm test` and `npm run typecheck` before committing. Real-Kokoro tests: `KOKORO_E2E=1 npm test`; real render tests: `RENDER_E2E=1 npm test`.
- Render code: `src/render/` (pure steps: alignment, plan, captions; plus voice, whisper, FFmpeg) and `remotion/` (the React video). `remotion/` only uses `import type` from `src/`. Timing decisions belong in `src/render/plan.ts`, not in components.
- If you change a role file or the skill, keep `tests/agents/agent-files.test.ts` passing: it checks that the prompts match the CLI contract.
- Design: `docs/superpowers/specs/2026-11-25-agent-team-design.md`. Plan: `docs/superpowers/plans/2026-11-25-agent-team.md`. Render pipeline: `docs/superpowers/specs/2026-11-25-render-pipeline-design.md`, `docs/superpowers/plans/2026-11-25-render-pipeline.md`.
