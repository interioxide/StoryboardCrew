# AGENTS.md

Instructions for any AI coding agent working in this repo: Claude Code, Codex, Antigravity, Cursor, Gemini CLI and others.

## What this project is

An agent team that turns a topic into a researched, owner-approved, validated `videos/<slug>/script.json` for a faceless animated explainer channel (30–60 s vertical shorts, English, facts and history). A separate render pipeline (`npm run video`, not built yet) will turn that file into an MP4.

## Making a video

When the owner asks to make a video (or to resume one), follow **`.agents/skills/make-video/SKILL.md`**. That skill is the coordinator. It runs four roles in order and stops once, for the owner to approve the script:

| Role | Instructions (single source of truth) |
|---|---|
| researcher | `.claude/agents/researcher.md` |
| scriptwriter | `.claude/agents/scriptwriter.md` |
| scene-director | `.claude/agents/scene-director.md` |
| publisher | `.claude/agents/publisher.md` |

The role files live under `.claude/agents/` because Claude Code needs them there, but they are plain Markdown and are meant for every tool. If your tool can start subagents, run each role as one. If not, play each role yourself, in order, as the skill explains.

Entry points: Claude Code `/make-video`, Antigravity workflow `/make-video` (`.agents/workflows/make-video.md`), and Codex or any tool that loads `.agents/skills/`.

## Rules

- Channel and mascot identity come only from `config/channel.json`. Never hard-code a channel name, mascot name, tagline, outro line or catchphrase in prompts or code; a test checks this.
- Every fact needs a source URL the researcher actually opened. Search snippets are not sources.
- The hook is a question to the viewer, measured 1.0–3.0 s with the channel's Kokoro voice. The measurement decides, not the word count.
- After the owner approves `script.md`, narration is frozen. Only scenes and metadata may be redone.
- Use only these shell commands for the pipeline: `npm run new-video`, `npm run measure-hook`, `npm run validate`. Their exit codes are a contract (see README).
- Generated videos go in `videos/`. Don't commit them unless the owner asks.

## Working on the code

- TypeScript run with `tsx`; tests use `vitest`. Run `npm test` before committing. Real-Kokoro tests: `KOKORO_E2E=1 npm test`.
- If you change a role file or the skill, keep `tests/agents/agent-files.test.ts` passing: it checks that the prompts match the CLI contract.
- Design: `docs/superpowers/specs/2026-11-25-agent-team-design.md`. Plan: `docs/superpowers/plans/2026-11-25-agent-team.md`.
