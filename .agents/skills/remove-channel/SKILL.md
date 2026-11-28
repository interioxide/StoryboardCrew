---
name: remove-channel
description: Safely remove a channel folder (channels/<id>/) while keeping every video made under it. Checks whether it is the default and which LICENSES.csv rows belong to it, lists the videos that will keep their files, confirms, deletes, and validates the remaining channels. Use when the owner asks to delete, remove or retire a channel.
---

# remove-channel

Works the same in Claude Code, Codex and Antigravity. The input is a channel id; if none was given, list the folders in `channels/` and ask which one.

**Asking the owner:** use the interactive multiple-choice prompt your tool has (`AskUserQuestion` in Claude Code, `ask_question` in Antigravity/Codex when available); if there is none, ask one short plain-text question at a time.

**Never delete anything without the owner's explicit confirmation in step 3.** Deleting a channel folder can't be undone unless it is committed in git.

**Never change, move or delete anything in `videos/`.** Videos made under the channel are kept exactly as they are: their finished mp4, thumbnail, upload text and scripts stay. After removal they can no longer be re-validated or re-rendered (the commands say `channel "<id>" not found` and how to switch the video to another channel) — only switch a video if the owner later asks for that as a separate task.

1. **Check usage:** run `npm run channel-usage -- <id>` (read-only). It prints whether the channel is the default, the videos naming it, and the `assets/LICENSES.csv` rows for its files. Exit codes: `0` safe to remove · `1` unknown channel or bad input (show the message and stop) · `2` blocked because it is the default channel.
2. **If it is the default channel** (exit code 2): ask which remaining channel should become the default, then set `channels/index.json` to `{ "default": "<new id>" }`. Tell the owner that the videos listed under "videos with no Channel" now belong to the new default (they have no `Channel:` line, so they follow the default). Run `npm run channel-usage -- <id>` again; it must exit `0`.
3. **Confirm:** show what will be removed: the folder `channels/<id>/` (list its files) and any `LICENSES.csv` rows printed in step 1. Also list the videos that name the channel and say they will be kept as they are but can't be re-rendered until switched to another channel. Ask the owner to confirm with a clear yes/no option. If they say no, stop.
4. **Remove:** delete `channels/<id>/`, and delete exactly the printed `channels/<id>/…` rows from `assets/LICENSES.csv` (leave every other row untouched).
5. **Check:** run `npm run validate-channel` (all remaining channels and the default must print `OK`). If the folder was tracked in git, tell the owner the deletion still needs committing.
6. Tell the owner in one line: which channel was removed, the default channel now, and which videos were kept under the removed channel.
