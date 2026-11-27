---
description: Import a CC0/PD/CC-BY asset with naming check, assets/LICENSES.csv entry, and rig validation
argument-hint: "<local-path>"
---

Arguments: `$ARGUMENTS`

Follow `docs/ASSET_PIPELINE.md`:
1. Ask via `AskUserQuestion` / `ask_question` for missing fields: asset category (`characters`, `hands`, `props`, `backgrounds`, `fx`, `icons`, `sfx`, `music`), optional era subfolder, SPDX license (`CC0-1.0`, `PD`, `CC-BY-4.0`, `OFL-1.1`), and original `source_url`.
2. Run `npm run add-asset -- "<path>" --category <cat> [--era <era>] --license <lic> --source <url> --attribution "<credit>"`.
3. If `category` is `characters` or `hands`, verify `npm run validate-rig` exits 0.
4. Report the installed path and the new row recorded in `assets/LICENSES.csv`.
