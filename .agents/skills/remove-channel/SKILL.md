---
name: remove-channel
description: Safely remove a channel folder (channels/<id>/). Checks whether it is the default, which videos use it and which LICENSES.csv rows belong to it, resolves each with the owner, confirms, deletes, and validates the remaining channels. Use when the owner asks to delete, remove or retire a channel.
---

# remove-channel

Works the same in Claude Code, Codex and Antigravity. The input is a channel id; if none was given, list the folders in `channels/` and ask which one.

**Asking the owner:** use the interactive multiple-choice prompt your tool has (`AskUserQuestion` in Claude Code, `ask_question` in Antigravity/Codex when available); if there is none, ask one short plain-text question at a time.

**Never delete anything without the owner's explicit confirmation in step 3.** Deleting a channel folder can't be undone unless it is committed in git.

1. **Check usage:** run `npm run channel-usage -- <id>` (read-only). It prints whether the channel is the default, the videos naming it, and the `assets/LICENSES.csv` rows for its files. Exit codes: `0` safe to remove · `1` unknown channel or bad input (show the message and stop) · `2` blocked.
2. **Resolve what blocks it** (only when exit code 2), asking the owner each time:
   - **It is the default channel:** ask which remaining channel should become the default, then set `channels/index.json` to `{ "default": "<new id>" }`. Tell the owner that the videos listed under "videos with no Channel" now belong to the new default (they have no `Channel:` line, so they follow the default).
   - **Videos name it:** for each listed video, ask whether to **switch it to another channel** or **leave it** (then the channel can't be removed: stop). Delete a video folder only if the owner explicitly asks. To switch a video: set the `Channel:` line in `videos/<slug>/brief.md` and `"channel"` in `videos/<slug>/script.json` (if it exists) to the new id, and set `script.json` `"voice"` to the new channel's `voice.id` (remove any `Voice:` line in brief.md that belonged to the old channel). Then run `npm run validate -- videos/<slug>/script.json` and tell the owner the video needs re-timing (`measure-hook --full`) and a re-render because the voice may differ.
   - Run `npm run channel-usage -- <id>` again until it exits `0`.
3. **Confirm:** show what will be removed: the folder `channels/<id>/` (list its files) and any `LICENSES.csv` rows printed in step 1. Ask the owner to confirm with a clear yes/no option. If they say no, stop.
4. **Remove:** delete `channels/<id>/`, and delete exactly the printed `channels/<id>/…` rows from `assets/LICENSES.csv` (leave every other row untouched).
5. **Check:** run `npm run validate-channel` (all remaining channels and the default must print `OK`). If the folder was tracked in git, tell the owner the deletion still needs committing.
6. Tell the owner in one line: which channel was removed, the default channel now, and any videos that were switched and need re-rendering.
