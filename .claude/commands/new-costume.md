---
description: Art-director workflow to design and register a new era-accurate costume overlay slot
argument-hint: "<era>"
---

Arguments: `$ARGUMENTS`

Run the `art-director` role (`.claude/agents/art-director.md`) for era `$ARGUMENTS`:
1. Review `docs/CHARACTER_BIBLE.md`, `channels/<id>/style_bible.yaml`, and `config/rig.json`.
2. Design one era-accurate, stereotype-free accessory + torso overlay that preserves the host's base silhouette and signature element, with `7px` outer / `3.5px` inner ink strokes and no pure `#000000`/`#FFFFFF`.
3. Add the slot to `config/rig.json` (`costumes`), register its license in `assets/LICENSES.csv` if adding external SVG parts, and run `npm run validate-rig`.
4. Confirm `npm run validate-rig` passes and summarize the new costume slot.
