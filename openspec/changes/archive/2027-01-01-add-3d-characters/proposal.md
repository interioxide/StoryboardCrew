# Proposal

## Why

Places, vehicles and objects are now realistic, but the people in them are still flat 2D drawings. One-take videos have a 3D worker, but with one body, one outfit and a face that never changes. The owner wants detailed, realistic 3D people as the default in new videos, with 2D kept as a choice.

## What Changes

- **A new question in `/make-video`:** "Should the characters be 2D or 3D?" 3D is recommended and listed first. The choice is recorded on the video.
- **Photo heads only with 2D.** Choosing 3D skips the Photo heads question, and validation rejects photo heads on 3D people.
- **Realistic 3D people,** slightly stylized so they read on a phone: real proportions, skin, eyes, hands, hair and fabric, right from every side.
- **Gender, age, body and face.** Each person has a gender, age, build, face shape, features, hairstyle and facial hair. Real people are made recognizable by key features from their reference photo, not by an exact copy of their face.
- **The same acting as 2D:** every action, gesture, expression and reaction effect a script can use today.
- **A detailed 3D wardrobe** for the head, upper body, lower body, feet, outer layers, accessories and held items. It covers everything 2D people can wear, plus missing modern and work clothing such as hard hats, safety vests and medical scrubs. Each item knows its period and region, so validation can catch clothes that don't fit the story.
- **No plain figures.** Validation and review flag people who are too generic to tell apart or recognize.
- **3D crowds.** In a 3D video, crowds and armies are simpler versions of the same people.
- **An upgraded 3D worker.** One-take videos use the same people, with gender, age, faces, work outfits and reactions. They still never talk or present.
- **Limits.** At most twice the render time of the same scene with 2D people. The free human model is openly licensed, stored in the repo and never downloaded during a render.

**Do existing videos render differently?** No. A video that records no character style keeps today's 2D people, crowds and worker exactly.

## Capabilities

### New Capabilities
- `character-style-choice`: how a video gets 2D or 3D people, how the choice is recorded and checked, and what it switches off
- `people-3d-figures`: how 3D people look: body, gender, age, face, hair, likeness, readability, crowds and limits
- `people-3d-acting`: how 3D people move, act and react
- `people-3d-wardrobe`: what 3D people wear and hold, and how it fits the story's time and place

### Modified Capabilities
- `character-photo-head-cutouts`: the Photo heads question is asked only for 2D characters
- `realistic-look`: people are illustrated or 3D, depending on the video's character style
- `world-worker`: people in one-take videos can have a gender, age, face, outfit and reactions

## Impact

- **Schema and commands:** `src/script/scriptJson.ts`, `src/script/worldSchema.ts`, `src/script/checks.ts`, `src/script/worldChecks.ts`, `src/script/attireRules.ts`, `src/config/styleBibleTypes.ts`, `src/render/plan.ts`, `src/cli/new-video.ts`, `src/cli/validate.ts`, and a new command that prepares the human model
- **Rendering:** new `remotion/lib/people/` and `remotion/three/people/`; `Scene3D.tsx`, `Crowd3D.tsx`, `engineering/SubjectScene.tsx` and `world/` choose between the 2D and 3D figures
- **Assets:** a prepared human model in `assets/models/people/`, logged in `assets/LICENSES.csv`
- **Checks:** `bench:look`, `ref:frames`, new fixtures and tests
- **Roles and channels:** the `/make-video` skill and command, the researcher, art, scene and world directors, visual auditor and scene reviewer; both style bibles and new channels
- **Docs:** `README.md`, `AGENTS.md`, `docs/CHARACTER_BIBLE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/STYLE_GUIDE.md`, `docs/HISTORICAL_ATTIRE_GUIDE.md`, `docs/ARCHITECTURE.md`, `docs/ASSET_PIPELINE.md`
- **Dependencies:** none added
