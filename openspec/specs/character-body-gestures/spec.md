# character-body-gestures Specification

## Purpose

Expands 2D character acting with new illustrated hand shapes, vertical nod and horizontal head-shake parallax, standalone body-gesture actions, and composable gesture overlays that work on standing, seated, and walking characters.

## Requirements

### Requirement: Expanded gesture hand shapes
The character renderer SHALL support `peace`, `ok`, `rock_on`, `finger_gun`, and `pinch` hand shapes in addition to `open`, `point`, `fist`, `thumbs_up`, and `thumbs_down`, rendering distinct silhouettes across front, three-quarter, and side profiles.

#### Scenario: Rendering a new gesture hand shape across camera angles
- **WHEN** a character performs a gesture using `peace`, `ok`, `rock_on`, `finger_gun`, or `pinch`
- **THEN** the hand texture renders the corresponding silhouette in front, three-quarter, and side views without clipping or detached fingers

#### Scenario: Held prop overrides gesture hand shape
- **WHEN** a character is holding a prop in a hand while a gesture is active
- **THEN** that hand preserves its prop grip shape instead of switching to the gesture hand shape

### Requirement: Smooth finger morphing for gesture hand shapes
When an empty hand transitions to or from any supported hand shape (`open`, `point`, `fist`, `thumbs_up`, `thumbs_down`, `peace`, `ok`, `rock_on`, `finger_gun`, `pinch`), the hand morpher SHALL interpolate across 6 in-between steps over 0.24 seconds.

#### Scenario: Morphing between open hand and peace sign
- **WHEN** an empty hand transitions from `open` to `peace`
- **THEN** the hand interpolates finger, thumb, and palm parts smoothly across 6 discrete steps before settling on the illustrated `peace` silhouette

### Requirement: Vertical nod and horizontal head-shake parallax
The `nod` gesture/action SHALL drive vertical head dip and vertical facial-feature parallax clamped inside the head silhouette, and `head_shake` SHALL drive horizontal head oscillation and horizontal facial-feature yaw parallax damped in side profile.

#### Scenario: Vertical nod across camera profiles
- **WHEN** a character performs `nod` in front, three-quarter, or side view
- **THEN** the head dips vertically (`headDy`) and facial features shift vertically (`facePitchY`) in sync without leaving the head outline

#### Scenario: Horizontal head-shake with side-profile damping
- **WHEN** a character performs `head_shake`
- **THEN** the head oscillates horizontally (`headShakeX`) with matching facial yaw parallax (`faceYawX`) in front/3/4 views, and yaw parallax attenuates smoothly toward zero in side and back profiles

### Requirement: Expressive animated shrug
The `shrug` action and gesture SHALL animate shoulder rise, tucked elbows, upturned open palms, and an expressive head tilt rather than holding a static pose.

#### Scenario: Shrug animation cycle
- **WHEN** a character performs `shrug`
- **THEN** both shoulders lift, elbows tuck with open palms raised outward, and the head tilts subtly with smooth periodic motion

### Requirement: Standalone body-gesture actions
`ActorActionSchema` SHALL accept `peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, and `hand_to_heart` in addition to existing actions, with two-handed gestures assigning gesture shapes to both hands.

#### Scenario: Validating and posing new standalone gesture actions
- **WHEN** a `script.json` assigns `peace_sign`, `ok_sign`, `double_thumbs_up`, `finger_guns`, `stop_hand`, `chef_kiss`, `rock_on`, `air_quotes`, or `hand_to_heart` to a character's `action`
- **THEN** schema validation succeeds and the pose evaluator outputs distinct arm, shoulder, head, and left/right hand-shape states

#### Scenario: Two-handed gesture assigns both hands
- **WHEN** a character performs `double_thumbs_up`, `finger_guns`, or `air_quotes`
- **THEN** both the left and right hands adopt the corresponding gesture hand shape (`thumbs_up`, `finger_gun`, or `pinch`)

### Requirement: Composable gesture overlay on any base posture
`CharacterSpecSchema`, `ActorReactionBeatSchema`, and `groupReactions` SHALL accept an optional `gesture` field (`"none"` plus all supported gestures) that layers head, single-arm, or two-arm gestures onto any standing, seated, or walking base action deterministically.

#### Scenario: Head gesture on a seated or walking character
- **WHEN** a character with `action: "sit_talk"` or walking `choreography` has `gesture: "nod"` or `gesture: "head_shake"`
- **THEN** only head and facial parallax animate while the base arms, torso, and seated/walking legs remain intact

#### Scenario: Arm gesture on a seated character
- **WHEN** a character with `action: "sit_idle"` has `gesture: "thumbs_up"` or `gesture: "shrug"`
- **THEN** the gesture overrides only the acting arm(s) and shoulder/head accents while preserving the seated leg and hip posture

#### Scenario: Gesture carry-over and timed reactions
- **WHEN** a character triggers a `gesture` via `reactions` (`atWord` or `atPct`) or carries over across scenes with `continues: true`
- **THEN** the gesture transitions smoothly over 0.24 seconds, evaluates deterministically from frame time, and persists across scene carry-over until changed or cleared with `"none"`

### Requirement: Declarative modular gesture registry
All character gestures SHALL be defined in a single declarative registry whose keys automatically drive schema validation (`CharacterGestureSchema` and the gesture subset of `ActorActionSchema`), pose/overlay evaluation, left/right hand-shape assignment, and precision-arm handling without duplicated switch cases or lists.

#### Scenario: Adding a future gesture via a single registry entry
- **WHEN** a new gesture entry is added to the gesture registry using existing hand shapes
- **THEN** both `CharacterGestureSchema` and `ActorActionSchema` accept the new gesture name, and pose evaluation, overlay layering, and hand-shape assignment work without editing pose switch statements

### Requirement: Agent instructions and syntax documentation
`.claude/agents/scene-director.md` (with synced copies via `npm run sync-agents`) and `docs/SCRIPT_SYNTAX.md` SHALL document the new standalone gesture actions and the composable `gesture` field.

#### Scenario: Agent files stay in sync
- **WHEN** `.claude/agents/scene-director.md` is updated with the new gestures and `npm run sync-agents` is executed
- **THEN** all generated agent copies and agent consistency checks pass
