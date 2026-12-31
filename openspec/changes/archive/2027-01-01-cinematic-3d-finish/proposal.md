# Proposal

## Why

The realistic look has partial versions of six things that make 3D pictures convincing: repeated detail, full surface textures, mirror reflections, glow, light beams and colour grading. The gaps show. Water and wet roads mirror only the sky, realistic rooms have no sunbeams, living worlds have no glow or grading, and the colour grade is one flat tint laid over the picture. The owner wants all six improved for good, in every new video.

## What Changes

- **A recorded finish.** Each new realistic video records `Finish: cinematic` in `brief.md` and `"finish": "cinematic"` in `script.json`. It is the default on every channel, including new ones. All six improvements belong to it, and scripts need no new words to get them.
- **Procedural instancing.** The ground gets natural small detail (stones, leaves, tufts, shells, litter) that suits the place. Repeated objects are drawn together, so fuller scenes stay fast.
- **PBR textures.** Relief, shine, metal and crevice shade of a surface all follow the same pattern. Objects that only get a guessed surface today get their real one.
- **Planar reflections.** Calm water, wet ground and polished floors mirror the people and objects standing on them.
- **Emissive bloom.** Only things that give off light glow, and only softly. Cloth, walls, paper and signs cannot glow, however bright they are.
- **Volumetric light.** Beams from windows, lamps, torches and a low sun have real depth, and people can stand in them. Realistic rooms get them for the first time.
- **Color grading.** One film-style grade for each lighting mood replaces the flat tint, and living worlds get it too.
- **One-take videos included.** Videos with `Camera: one-take` or `one-take-cuts` get all six, in every place they offer now or later, with the camera path and story unchanged.
- **Render time.** A new limit: at most 1.5 times the same scene without the finish.

**Do existing videos render differently?** No. A video that records no finish keeps today's drawing exactly. The illustrated look, maps, infographics, captions and the outro card do not change.

## Capabilities

### New Capabilities
- `cinematic-finish`: how a video gets the finish, what it covers, and its limits on sameness and render time
- `scene-instancing`: natural ground detail and efficient drawing of repeated objects
- `planar-reflections`: mirror images in water, wet ground and polished floors
- `selective-glow`: soft glow from real light sources only
- `volumetric-light`: beams of light with depth, indoors and outdoors
- `color-grading`: one film-style grade for each lighting mood

### Modified Capabilities
- `procedural-pbr-textures`: adds matched surface channels and true surface kinds under the finish
- `realistic-look`: its 2x render limit is measured without the finish, which has its own limit
- `living-world-look`: its 2x render limit is measured without the finish, which has its own limit

## Impact

- **Schema and commands:** `src/script/scriptJson.ts`, `src/config/styleBibleTypes.ts`, `src/config/channels.ts`, `src/cli/new-video.ts`, `src/cli/validate.ts`, `src/render/plan.ts`
- **Rendering:** `remotion/three/PostFx.tsx`, `Scene3D.tsx`, `Environments.tsx`, `Practicals.tsx`, `realistic/`, `world/`, `engineering/EngineeringPost.tsx`, `remotion/Thumbnail.tsx`
- **Checks:** `bench:look`, `ref:frames`, new fixtures and tests
- **Channels and roles:** both style bibles; the art, scene and world directors and the scene reviewer
- **Docs:** `README.md`, `docs/STYLE_GUIDE.md`, `docs/SCRIPT_SYNTAX.md`, `docs/ARCHITECTURE.md`
- **Dependencies:** none added. Everything uses the installed Three.js, offline.
