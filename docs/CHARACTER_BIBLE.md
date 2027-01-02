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

## Kneeling legs

The `kneel` action (`kneelAmount`, `kneelSideLegs`, and `kneelLegLayout` in `remotion/lib/actor3d.ts`) lowers the hips
to `KNEEL_HIP_Y` (`0.52`) without vertical leg squash so both the kneeling knee and the planted front foot rest on the
ground (`y = 0`) at any body height. In `left` and `right` views, the one-knee kneel mirrors with facing direction, keeps
both legs visible, and tucks the trailing back shoe toes-down on the floor; in `front` and `back` views, the legs draw
foreshortened in depth (`+Z` planted leg, grounded kneeling knee with `-Z` tucked back shoe). Transitions into and out of
`kneel` ease smoothly, and lower garments (robes, skirts, hakama, sarongs) scale cleanly from the kneeling hip so hems
stay above `y = 0` with shoes tucked neatly beneath full robes.

## Dancing

The `dance` action (`computeDanceKinematics` in `remotion/lib/actor3d.ts`) steps side to side: hips, legs, arms and torso move in one slow, continuous rhythm, and each character has their own timing. Fear trembling and the flat walking profile are switched off while dancing, so a terrified dancer still moves smoothly. The exact limits are in [`openspec/specs/dance-action/spec.md`](../openspec/specs/dance-action/spec.md).

## Clapping

The `clap` action (`clapPulse`, `clapAmount`, and `clapArmKinematics` in `remotion/lib/actor3d.ts`) solves 2-bone arm IK against the character's actual shoulder width and profile view so palms open cleanly at chest height and meet without crossing or gaps across `slim`, `average`, `stocky`, `tall`, and `short` builds while keeping elbows smooth (`|elbowRot| <= 2.2 rad`). In `front` and `three-quarter` views, elbows bend naturally outward with the clap centerline shifted toward the leading chest edge in three-quarter; in full `side` profile, both arms extend forward in front of the chest. Unobstructed hands render with the dedicated edge-on `"clap"` palm art in `CartoonHand2D` angled upright toward each other, and the synchronized impact burst tracks the hand midpoint (layered behind the torso in `back` view).

## 16-Way Facing & Profile Views

Characters support 16 facing directions (22.5° steps, listed in `docs/SCRIPT_SYNTAX.md`) built from four canonical profiles (`front`, `left`, `right`, `back`) plus in-between views, set via `facing` (on the character spec, `reactions[]`, or `choreography[]`), solved purely in `resolveCharacterProfileLayout` (`remotion/lib/actor3d.ts`):

- **`front`** (default): symmetrical full-front rig with an anatomical contoured head silhouette (`FRONT_HEAD_OUTLINE` — rounded cranium, subtle cheekbone/temple taper, jawline, and chin), contoured ears, organic layered hair crowns (`FRONT_HAIR_OUTLINES`), both eyes, and front torso trim.
- **`left` / `right` (three-quarter, standing & talking)**: head turned with the far cheek and nose toward the leading edge, both eyes visible, far ear hidden, narrower torso with its front details slid toward the leading edge, near arm/leg in front and far ones behind.
- **`left` / `right` (full side while walking/sprinting/hopping/sneaking/charging)**: a true side profile (`remotion/lib/profileShapes.ts`): forehead, nose, lips and chin on the leading edge, rounded skull behind, one eye, ear behind the middle. The torso has a flat back and curved chest; knees bend backward either way.
- **Drawing rule:** turned heads, torsos, hair, hats and clothes are drawn facing right and mirrored for left, so never add a left-facing flip inside a layer. Clothes drawn for the front wrap onto the turned torso by themselves (`FitContext`); hair, beards and hats with a front and back have their own side art in `remotion/three/ProfileParts.tsx`.
- **Turning:** front to side always passes through three-quarter for a couple of frames (`viewWhileTurning`). Back and lying views switch at once.
- **`back`**: hides facial features and front torso trim (lapels, ties, plackets), renders full back-of-head hair/ponytail/bun coverage, back collar yoke, dorsal back-of-hand defaults, heel-view footwear, and rear-layered capes/accents.

## Articulation, Facial Acting & Locomotion

- **Tapered limbs & isolated breathing:** `HoseLimb` (`remotion/three/Character2D3D.tsx`, `remotion/lib/hoseLimb.ts`) renders tapered proximal-to-distal arms and legs with subtle elbow/knee fold creases when bent >45° and distal sleeve/trouser cuffs. Breathing (`breathScaleY`) scales only the torso and lifts the shoulders/head without stretching legs or shoes.
- **Phonetic lip-sync & blinks:** `CurvedMouth2D` renders distinct Rhubarb viseme silhouettes (`B`/`C`/`D` teeth + tongue, `E`/`F` rounded `O`/`U`, `G` dental `F`/`V`, `H` raised tongue `L`) while preserving emotional mouth corners (`mouthCornerBias`) during speech. Blinks ease smoothly along `actorBlinkAmount` (`0..1`) with curved expressive eyebrows.
- **Grounded stride & snappy timing:** Walking and sprinting cycles apply heel-strike/toe-off shoe pitch (`shoeLRotZ`, `shoeRRotZ`) and double-frequency vertical stride bob (`strideBobY`), while high-energy reactions use anticipation and overshoot (`snappyActingBlend`) with staggered eye → head → torso lead.
- **Multi-view clothing, sleeves & finishes:** Upper garments, outerwear, lower garments, belts, and accessories adapt across `front`, `three-quarter`, `left`/`right` side, and `back` views (`remotion/lib/clothing.ts`, `remotion/three/CharacterAppearanceLayers.tsx`) — single leading lapels and narrowed skirts/hakama in side view, rear hoods/vents/obi bows/straps/pockets in back view, true skin necklines, all 5 schema sleeve styles (`full`, `short`, `wide`, `rolled`, `sleeveless`) with seamless shoulder joins, boot-tuck vs shoe-drape hems, per-garment PBR finishes (`fabric`, `leather`, `metal`, `silk`) with directional torso core-shadowing, and role-authentic `badge` accessories (`badgeShape`: `round`, `shield`, `star`, `ribbon-medal`, `id-card`, `lapel-pin`; `badgeMotif`: `star`, `eagle`, `scales`, `cross`, `sun`, `crown`, `stripes`, `press`, `medical`).
- **Archers shoot from the aim:** a standing character with `appearance.weaponOrProp: { "style": "bow" }` and action `draw_bow` or `loose_arrow` turns side-on toward the target. They hold full draw before their volley: bow upright in the right hand at arm's length, raised for the arc, and string pulled to the cheek with an arrow nocked. They release (`loose_arrow`) on the frame their `scene3d.projectiles` arrow or bolt volley launches, then nock and draw again (`syncArchers` in `remotion/lib/archery.ts`). A volley launched within 6 units belongs to them. Archers in a line release a beat apart, across the volley's own stagger. With no volley, `loose_arrow` shoots every ~2.6 s and `draw_bow` holds its aim. Bow arms are never folded down to clear a neighbour. `npm run validate` warns when someone holds a bow next to a volley without shooting.
- **Staff weapons never cross the face:** an upright `spear`, `pike`, `halberd`, `crozier`, `scepter` or `sign` held near the body's centre (crossed arms, hands on hips, a salute or two-hand hold) leans just past its holder's face on the grip's side, up to about 35° (`staffFaceClearance` in `remotion/lib/actor3d.ts`). It stays upright when already beside the head, and thrusts, aiming, dead or lying characters are left alone.
- **Babies:** `cradle_baby` and `cradle_baby_guard` draw a swaddled infant (cloth bundle with folds, hood, round face, closed eyes, a tiny hand, slow breathing) at about real newborn size against the adult's chest (`SwaddledInfant2D` in `remotion/three/StoryProps2D.tsx`).
- **Off-hand weapons (`appearance.weaponHand: "left"`):** the `weaponOrProp` moves to the left fist, and the right hand stays free for an action such as `cradle_baby_guard`.
- **Defending a baby (`cradle_baby_guard`):** the baby goes in whichever arm the weapon is not in (`STORY_ACTIONS_WEAPON_RIGHT` in `remotion/lib/storyActions.ts`). A right-hand spear or sword is braced forward at chest height and angled toward the threat. The guard arm is never folded down to clear a neighbour.
- **Children (`build: "child"`):** the whole figure scales evenly from the feet to about two-thirds adult height, with a head about 20% larger for its body and a slimmer torso, so a kid reads as a kid beside adults (`bodyProportions` / `bodyHeightScale` in `remotion/lib/actor3d.ts`). `short` only squashes an adult vertically.
- **Riders (`mount`):** a character with `mount: { "species": "horse" }` sits on a 3D horse that moves with them. Use `cavalry_charge` or `mounted_archery`; fields are in `docs/SCRIPT_SYNTAX.md`.
- **Monkeys:** `appearance.facialFeatures.species: "monkey"` gives a character a monkey's face, ears and nose in all 16 directions; `muzzleColor` sets the muzzle.
- **Photo-head cutouts (`appearance.photoHead`):** opt-in documentary style for 2D people (`PhotoHeads: on` in `brief.md`), in separate scenes and in one-takes through ordinary places. `npm run cut-heads` crops each verified real photograph in `refs/` to the person's face + hair silhouette (removing background, neck, and clothing) into `heads/<id>.png`. Front, three-quarter, and side views render the cutout anchored at the chin/neck pivot; back views fall back to the procedural back-of-head using `hairStyle` and `facialFeatures.skinTone`. If the same real person appears at multiple ages (e.g., young and present-day) and no separate photo exists for a given age, reuse that person's available `heads/<person_id>.png` cutout across all variants. Cutouts match the original 2D character head size (`height = 0.88`, `maxWidth = 0.82`) with a tucked neck (`PHOTO_HEAD_NECK_Y = -0.08`) and matching `#1D1D1F` outline (`OUTLINE_PAD = 0.025`). Headwear renders in front of the cutout, and all `FaceFx3D` reaction symbols (`exclamation`, `question_mark`, `lightbulb`, `sparkles`, `sweat`, etc.) render strictly on top of both.
- **Photo-head reactions (`photoHead.variants`):** a person can have several real photos, and the head cuts from one to another at the peak of its small pop when the expression changes. Faces are never blended, warped or generated.
  - `happy`: happy, excited, laughing, grin
  - `serious`: determined, angry, suspicious, worried, sad
  - `shocked`: shocked, surprised, mind_blown, scared, terrified
  - Any other expression, or one with no photo: in side and three-quarter view the `left` or `right` photo for that direction (or the opposite one mirrored), otherwise the main photo.
- **Anatomical face, body, footwear & cinematic cartoon motion:** `remotion/lib/anatomyShapes.ts` and `Character2D3D.tsx` render sculpted per-`eyeShape` contours (`round`, `almond`, `hooded`, `wide`) with iris rings, lower-iris highlights, dual catchlights, upper-lid sclera shadows, tapered lash arcs, and curved blinks; tapered eyebrows with speech-emphasis lift; mood-driven facial cel-shading; sculpted front/continuous-yaw 3/4/side noses (supporting optional `noseShape`: `straight`, `button`, `aquiline`, `broad`) and ears; organic contoured open viseme mouths with tapered closed strokes and 3/4 foreshortening; hairline cast shadows, chin-cast neck shadows, curved torso garment folds, far-limb depth darkening, smooth anatomical limb ribbon taper, sculpted Bézier hands (`front`, `three-quarter`, `side`, `back`), and view-specific `Footwear2D` silhouettes (including foreshortened 5-toe front barefoot, refined side barefoot with arch shadow, and seamless bare-ankle joins). `actor3d.ts` adds continuous 360° `relYaw` interpolation, vertex-matched head silhouette morphing, camera-elevation face parallax, stateless finite-difference wrist follow-through (`wristLagL`/`wristLagR`), curved elbow-lead gesture arcs, turn-dip anticipation (`turnDipY`), and volume-preserving footstep squash-and-stretch.

## 3D people: acting

3D people do every action, gesture, expression and effect that 2D people do, from the same script fields. What differs:

- **Two people:** for actions such as `hug`, `handshake`, `mano_po` or `hand_over` they step within reach of each other and turn to face, whatever their heights. Put them roughly where they should be; the exact distance is worked out.
- **Seats and beds:** put a chair, sofa or bed in `dressing` and the person at the same place. Their body rests on it at its real height.
- **Clothes:** long skirts shorten the steps, and signs such as `question_mark` move beside a wide hat instead of behind it.
- **Not in 3D:** `inkPath` does nothing (validation warns), and `species: "monkey"` is an error. Use an animal, or `Characters: 2d`.

To add an action, see "3D people" in `docs/ARCHITECTURE.md`.

**Crying (`fx: "tears"`):** wet trails and drops run down the cheeks, and the eyes and nose redden. With a neutral expression the face turns sad by itself; any other `expression` you set is kept. Someone with `tears` from the start of a scene is already crying; set it in a `reactions` beat to see the first tear fall.

**Sweating (`fx: "sweat_drop"`):** small beads come out on the brow, nose and upper lip, the skin turns damp, and drops run from the temples. It starts the same way as crying does, and never changes the expression.

## 3D people: clothes

3D people wear the same `appearance` fields as 2D people. What differs:

- **More items:** the table in `docs/SCRIPT_SYNTAX.md` marks the ones that only 3D people can wear or hold, such as jeans, scrubs and a hard hat.
- **Checked by date and place:** an item from the wrong time stops validation, which suggests others. An item from another region only gives a warning, because cultures do meet in stories.
- **Told apart:** validation warns about people who are too plain, two who look alike, and a look that changes without a reason (`uniform` and `newLook` in `docs/SCRIPT_SYNTAX.md` explain the meant ones).
- **Skirts follow the period:** `skirt` and `dress` reach the ankle in scenes before 1900, and end at mid-calf after that. For a long one in a later scene, use `robe-skirt`.
- **Never undressed:** a slot the script leaves empty gets plain clothes of the story's time and place.
- **Held things stay held:** someone with one hand full gestures with the other.
- **Held where they are really held:** fingers close round the handle. A sword is gripped behind its guard, a guitar by its neck with the other hand at the strings, a rifle behind the trigger and under the wood, and a shield by the bar or straps behind it. Guitars, lutes and drums hang from a strap.
- **Left-handed people** (`"weaponHand": "left"`) hold everything the other way round. A bow is carried in the other hand, because the named hand draws the string.

## 3D people: likeness

3D people (`"characterStyle": "3d"`, the default for new realistic videos) never carry a photo. A real person is recognised by key features, and is never an exact copy.

1. Open a verified photo of the person at the age the scene shows, and list five to seven features that stand out: face shape, hair and hairline, facial hair, eyewear, nose and lips, age lines, skin tone, build.
2. Write each one with the words in "3D faces and hair" in `docs/SCRIPT_SYNTAX.md`. Take `skinTone` from colour photos or written descriptions, never from the person's region.
3. Look at the person at phone size. Hair, facial hair, eyewear and clothes carry the likeness there; the shape of the nose or lips only shows in close-ups.

Use the same `id` and settings in every scene. When someone ages, change `age`, `ageLines` and the hair, and keep the rest: the bones stay the same. For a person with no confirmed portrait use `"silhouette": true`.

Example, from a studio photo of 1931:

```json
{ "id": "mahatma_gandhi", "role": "leader", "gender": "male", "age": "elder", "build": "slim", "appearance": {
  "hairStyle": { "style": "buzz", "color": "#8F8B86" },
  "facialFeatures": { "heritage": "south-asian", "faceShape": "oval", "cheeks": "hollow", "noseShape": "broad", "skinTone": "#8A5D40", "facialHair": "mustache", "facialHairColor": "#8F8B86", "ageLines": "deep", "eyewear": "round" }
} }
```
