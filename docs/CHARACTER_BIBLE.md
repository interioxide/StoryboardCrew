# Character Bible

How the people in a story look and move. The narrator is heard but never seen: videos have no on-screen host or mascot.

## Costume & Representation Standards
- Each character's look is set by `characters[].appearance` in `script.json`, following the Character Model Sheets in the video's `style-bible.md`.
- **Zero stereotypes:** Costumes must reflect authentic historical artifacts from `research.md` (`## Visual cues`) and never use reductive caricatures.

## Seated legs

A sitter facing the camera is drawn like a real person on a chair: the thighs lie flat along the seat from the hips to
the knees, and the shins hang from the knees in front of the seat's front edge down to the shoes. The knee is the
front of the thigh and the top of the shin (with a soft fold shade under it), never a separate round cap. A
`seated_perch` sitter's dangling legs also hang in front of the seat. The layout lives in `seatedLegLayout`
(`remotion/lib/actor3d.ts`) and is matched to the `chair` seat height; place the sitter at the chair's `x` and 0.21 in
front of its `z` (validation warns otherwise).

## Dancing

The `dance` action (`computeDanceKinematics` in `remotion/lib/actor3d.ts`) steps side to side: hips, legs, arms and torso move in one slow, continuous rhythm, and each character has their own timing. Fear trembling and the flat walking profile are switched off while dancing, so a terrified dancer still moves smoothly. The exact limits are in [`openspec/specs/dance-action/spec.md`](../openspec/specs/dance-action/spec.md).

## 4-Direction Profile Views (`front`, `left`, `right`, `back`)

Characters support four canonical facing profiles via `facing` (on the character spec, `reactions[]`, or `choreography[]`), solved purely in `resolveCharacterProfileLayout` (`remotion/lib/actor3d.ts`):

- **`front`** (default): symmetrical full-front rig with both ears, both eyes, and front torso trim.
- **`left` / `right` (three-quarter, standing & talking)**: head turned with the far cheek and nose toward the leading edge, both eyes visible, far ear hidden, narrower torso with its front details slid toward the leading edge, near arm/leg in front and far ones behind.
- **`left` / `right` (full side while walking/sprinting/hopping/sneaking/charging)**: a true side profile (`remotion/lib/profileShapes.ts`): forehead, nose, lips and chin on the leading edge, rounded skull behind, one eye, ear behind the middle. The torso has a flat back and curved chest; knees bend backward either way.
- **Drawing rule:** turned heads, torsos, hair, hats and clothes are drawn facing right and mirrored for left, so never add a left-facing flip inside a layer. Clothes drawn for the front wrap onto the turned torso by themselves (`FitContext`); hair, beards and hats with a front and back have their own side art in `remotion/three/ProfileParts.tsx`.
- **Turning:** front to side always passes through three-quarter for a couple of frames (`viewWhileTurning`). Back and lying views switch at once.
- **`back`**: hides facial features and front torso trim (lapels, ties, plackets), renders full back-of-head hair/ponytail/bun coverage, back collar yoke, dorsal back-of-hand defaults, heel-view footwear, and rear-layered capes/accents.
