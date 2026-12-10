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
- **`left` / `right` (3/4 standing & talking)**: narrowed torso (`0.84×`), trailing ear visible, both eyes expressive with subtle perspective narrowing on the far eye, near arm/leg layered in front of torso and far arm/leg behind, directional shoes.
- **`left` / `right` (full side while walking/sprinting/hopping/sneaking/charging)**: narrow torso (`0.66×`), stacked limbs with near/far depth separation, single leading eye, projecting profile nose silhouette, and centered-back near ear.
- **`back`**: hides facial features and front torso trim (lapels, ties, plackets), renders full back-of-head hair/ponytail/bun coverage, back collar yoke, dorsal back-of-hand defaults, heel-view footwear, and rear-layered capes/accents.
