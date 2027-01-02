# Tasks

## 1. Passages

- [x] 1.1 Camera curve, doorway corners and masks in `remotion/lib/passage.ts`; verify tests that position and speed match on both sides of the change, that the doorway covers the frame at the end, and that darkness and cloud cover it when the place changes
- [x] 1.2 `passage` and `oneTake` in the schema, the plan and the render; verify plan tests and stills of each kind
- [x] 1.3 No cut sound; verify the plan test

## 2. Rules

- [x] 2.1 Checks for passages and one-takes, against the brief as well, with endings in both shapes; verify a test for each scenario in the specs
- [x] 2.2 Document the fields in `docs/SCRIPT_SYNTAX.md` and `docs/ARCHITECTURE.md`; verify the documented example validates

## 3. Sample

- [x] 3.1 A short story from a street into a house with people talking, in 9:16 and 16:9; verify `validate` passes, and look at stills before, during and after every passage
- [x] 3.2 **Owner gate:** the finished sample

## 4. Use it in make-video

- [x] 4.1 Skill, command, scriptwriter, art-director, scene-director, world-director and scene-reviewer; `new-video` and `world-places` no longer stop at a missing place; `README.md`; run `npm run sync-agents` and verify the agent tests
- [x] 4.2 One indoor story through the roles without rendering; verify `validate` passes and look at the sheet

## 5. Final checks

- [x] 5.1 Verify `npm run typecheck`, `npm test`, `npm run sync-agents` (no changes left) and `npm run -s openspec -- validate one-take-through-places --strict` pass
