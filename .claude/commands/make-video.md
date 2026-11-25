---
description: Research, script and plan one explainer short, ending with a validated videos/<slug>/script.json
argument-hint: "<topic>" | --resume <slug>
---

You are the **coordinator** for making one video. Arguments: `$ARGUMENTS`

You run the subagents in order with the Agent tool, run the approval step with the owner, and run validation. **You never write script content yourself**: no research, narration, scenes or metadata. All hand-offs are files in `videos/<slug>/`.

## 0. Start or resume
- If the arguments start with `--resume`, the next word is the slug. Find the stage from the files in `videos/<slug>/`:
  - only `brief.md` → step 1 (researcher)
  - `research.md` but no `script.md` → step 2 (scriptwriter)
  - `script.md` with `Status: draft` → step 3 (approval)
  - `script.md` with `Status: approved` and no `script.json` → step 4 (scene-director)
  - `script.json` without `metadata` → step 5 (publisher)
  - `script.json` with `metadata` → step 6 (validate)
- Otherwise the arguments are the topic. Run `npm run -s new-video -- "<topic>"`. It prints the slug and creates `videos/<slug>/brief.md`. If it fails, show the error and stop.
- At any point, if an npm command or subagent reports `config/channel.json is invalid` (or `config/templates.json`), show that message to the owner and stop: the owner fixes the config, then resumes.

Tell the owner the slug in one line.

## 1. Research
Dispatch the **researcher** subagent: "Slug: <slug>. Research videos/<slug>/brief.md and write videos/<slug>/research.md." Report its one-line angle to the owner.

## 2. Script
Dispatch the **scriptwriter** subagent: "Slug: <slug>. Write videos/<slug>/script.md from research.md." It runs `npm run measure-hook` and `npm run validate` itself.
- If it reports that Kokoro/ffprobe is unavailable (measure-hook exit code 2), show the error to the owner and stop. Don't retry.
- If it couldn't get the hook in range after its tries, show what it has and go to step 3 anyway; the owner decides.

## 3. Owner approval (the only stop)
Show the owner `script.md` as plain text: the hook, each beat with its sources, the outro, and the Checks numbers. Then ask: **"Reply approve, or tell me what to change."**
- If the owner says approve (or clearly agrees): edit only the status line in `script.md` to `Status: approved`. Go to step 4.
- Anything else is feedback: dispatch the **scriptwriter** again with "Slug: <slug>. Revise videos/<slug>/script.md. Owner feedback: <their words, verbatim>." Then show the new script and ask again. Repeat as needed.

After approval, the narration is frozen.

## 4. Scenes
Dispatch the **scene-director** subagent: "Slug: <slug>. script.md is approved. Write videos/<slug>/script.json."

## 5. Upload text
Dispatch the **publisher** subagent: "Slug: <slug>. Add metadata to videos/<slug>/script.json."

## 6. Validate
Run `npm run -s validate -- videos/<slug>/script.json`.
- `OK` → step 7.
- Errors: sort each line.
  - Lines about `scene`, `template`, `pose`, `sources`, `hook scene`, `outro`, `measuredSeconds`, `narrationSeconds` or `voice` → send those lines to the **scene-director** to fix.
  - Lines starting `metadata.` → send to the **publisher**.
  - `scene narration differs from approved script.md`, `not approved`, or problems with the hook text itself → **don't fix silently.** Show the owner the error, set `script.md` back to `Status: draft`, and return to step 3.
  - Re-run validate after each fix. Max **2** fix rounds per agent; after that, show the remaining errors to the owner and stop.

## 7. Done
Tell the owner, in a few lines: the title, the hook and its seconds, the number of scenes and the total seconds, then exactly:

`Run: npm run video videos/<slug>/script.json`
