# character-side-views Specification

## Purpose

Characters facing left or right look properly drawn from that angle, in the same cartoon style as their front view.

## Requirements

### Requirement: Moving sideways shows a true side view
A character walking, running or doing another side-on action to the left or right SHALL be drawn with a side outline: forehead, nose, lips and chin on the leading edge, and a rounded skull behind.

#### Scenario: Walking right
- **WHEN** a character walks to the right
- **THEN** one eye shows, the nose, lips and chin shape the right edge of the head, and the ear sits behind the middle of the head
- **AND** the mouth stays on the face for every expression and speech shape

#### Scenario: Left mirrors right
- **WHEN** the same character walks to the left
- **THEN** the head and body outline mirror the right-facing ones

### Requirement: Standing sideways shows a three-quarter view
A character standing or talking while facing `front-left` or `front-right`—or facing cardinal `left` or `right` without a side-view locomotion/work action—SHALL be drawn at a front three-quarter angle with both eyes visible.

#### Scenario: Two people talking
- **WHEN** two standing characters face each other
- **THEN** each shows both eyes, with the nose, mouth and far cheek turned toward the other

#### Scenario: Standing at an explicit front-diagonal facing
- **WHEN** a standing character has resolved view `front-left` or `front-right`
- **THEN** the character renders in front three-quarter view with both eyes visible and facial features shifted toward the facing side

### Requirement: The character stays recognisable
A character SHALL keep the same head size, skin, hair, clothes and line thickness in every view.

#### Scenario: Turning mid-scene
- **WHEN** a character turns from front to left
- **THEN** their height, head size, colours and outline thickness stay the same

### Requirement: Hair and face items fit the view
Every hair style, hat, pair of glasses, beard and face mask SHALL follow the head in the side and three-quarter views, without covering the visible eyes or mouth unless the item does so from the front.

#### Scenario: Long hair from the side
- **WHEN** a character with long hair walks sideways
- **THEN** the hair falls behind the face and the eye, nose and mouth stay visible

#### Scenario: Tears and other face effects
- **WHEN** a character cries while facing sideways
- **THEN** the tears fall from the visible eyes

### Requirement: Clothes fit the body
In the side and three-quarter views, clothes SHALL stay within the body outline or hang from it naturally. Front details such as buttons, ties and collars SHALL sit toward the leading edge.

#### Scenario: A cape from the side
- **WHEN** a character in a cape walks sideways
- **THEN** the cape hangs only behind their back

#### Scenario: A belt from the side
- **WHEN** a character with a belt walks sideways
- **THEN** the belt ends at the edges of the waist

### Requirement: Limbs move correctly from the side
In the side view, the near arm and leg SHALL draw in front of the body and the far ones behind it, joined at the shoulder and hip. While walking or running, knees SHALL bend backward and toes SHALL point forward, and near and far arms SHALL stay visually separated so they never fuse across the torso.

#### Scenario: Walking either way
- **WHEN** a character walks left or right
- **THEN** no knee bends toward the direction of travel

#### Scenario: Two-handed actions
- **WHEN** a stationary character does a two-handed action in front of the chest
- **THEN** both hands stay visible with clear depth separation between the near and far sleeves

#### Scenario: Walking or running during a two-handed reaction keeps far arm behind torso
- **WHEN** a character in full side view is walking or sprinting (`moveMode` is `"walk"` or `"sprint"`) while performing a two-handed action (such as `beg_plead` or `gasp`)
- **THEN** the far arm renders behind the torso (`z < 0`) with subtle depth shading while the near arm renders in front of the torso (`z > 0`), preventing the two sleeves from visually connecting or fusing on the chest

### Requirement: Turns pass through the three-quarter view
When a character turns between non-adjacent directions on the 8-way compass, the renderer SHALL step through intermediate three-quarter views (`front-left`/`front-right` or `back-left`/`back-right`) along the shortest angular path, and the same frame SHALL look the same whatever order frames are rendered in.

#### Scenario: Starting to walk
- **WHEN** a character facing front starts walking right
- **THEN** the front three-quarter view (`front-right`) shows for at least one frame before the side view (`right`)

#### Scenario: Turning from side to back
- **WHEN** a character facing `right` turns to `back`
- **THEN** the back three-quarter view (`back-right`) shows for at least one frame before settling on `back`

### Requirement: Front and back views are unchanged
Characters whose resolved camera-relative view is `front` or `back` (including front-facing head-on scenes and `facingMode: "screen"` characters who do not turn) SHALL look the same as before this change, except while turning or when viewed from an oblique 3D camera angle in `facingMode: "world"`.

#### Scenario: A front-facing scene
- **WHEN** a scene has only front-facing characters viewed head-on from `+Z` who do not turn
- **THEN** its frames are identical to before

### Requirement: Side-view far-limb depth shading and shoulder socket containment
In full side profile, the far arm and far leg SHALL receive subtle depth darkening relative to the near limbs, and both shoulder sockets SHALL remain centered within the upper side-torso deltoid below the neck slope with closed shoulder-cap outlines.

#### Scenario: Matching-color sleeves remain distinguishable in side profile
- **WHEN** a character with bright or white sleeves walks in full side profile
- **THEN** the near sleeve renders at full color with a closed rounded shoulder outline centered on the torso deltoid, and the far sleeve renders behind the torso slightly darkened so the two arms read cleanly as separate limbs
