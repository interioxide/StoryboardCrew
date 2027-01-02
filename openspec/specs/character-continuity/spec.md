# character-continuity Specification

## Purpose

A character's state can flow from one scene into the next, so a story that continues across a cut looks continuous.

## Requirements

### Requirement: A marked character starts as they ended
A character with `continues: true` SHALL start the scene with the action, expression and face effect they had at the end of the previous scene, including state changed by reactions there.

#### Scenario: Crying continues across a cut
- **WHEN** a character ends scene 1 with the `weep` action and the `crying` expression through a reaction
- **AND** the same character in scene 2 has `continues: true` and sets no action or expression
- **THEN** scene 2's first frame shows `weep` and `crying`

#### Scenario: State passes through several scenes
- **WHEN** scenes 2 and 3 both mark the character `continues: true` without setting a new state
- **THEN** scene 3 starts with the state from scene 1

#### Scenario: An unmarked character
- **WHEN** a returning character does not set `continues`
- **THEN** they start from their own scene's state

### Requirement: Carried actions keep their place
A carried action SHALL resume from where it was rather than restart.

#### Scenario: A fall is not repeated
- **WHEN** a character falls with `trip_fall` in scene 1 and scene 2 continues it
- **THEN** scene 2 opens with the character already on the ground

### Requirement: The scene's own state wins
A non-default action, expression or face effect set on a continuing character SHALL replace the carried one, easing in from it. `standing` and `neutral` are the defaults and count as not set.

#### Scenario: Scene sets a new action
- **WHEN** a continuing character was `weep` and the scene sets `action: "hug"`
- **THEN** the character starts in `weep` and eases into `hug`

#### Scenario: Character recovers
- **WHEN** a continuing character has a reaction to `standing` and `neutral`
- **THEN** the carried state plays until that reaction, then eases out

### Requirement: Invalid continuity is rejected
Validation SHALL fail when a character with `continues: true` has no `id`, or no character with that `id` is in the previous scene.

#### Scenario: Missing from the previous scene
- **WHEN** a continuing character's `id` is not in the previous scene
- **THEN** validation fails and names the scene and the character

#### Scenario: First scene
- **WHEN** a character in the first scene sets `continues: true`
- **THEN** validation fails

### Requirement: Carried state follows the existing rules
Script checks on a character's action or expression SHALL apply to the carried state as if the scene had set it.

#### Scenario: A dead character continues
- **WHEN** a continuing character was `dead` and `lying`, and the scene sets an upright action
- **THEN** validation fails with the existing dead-character error

### Requirement: Carry-over across a time jump is flagged
Validation SHALL warn when a scene with a continuing character opens with a transition that marks a jump in time.

#### Scenario: Memory transition
- **WHEN** a scene opens with `memory_fade` and has a continuing character
- **THEN** validation warns that the state carries across a time jump

### Requirement: Clothes and held items carry over
A character with `continues: true` SHALL keep the build, colours, hair, clothes and held items they had in the previous scene, in the same place or a new one. Anything the scene sets SHALL replace only that part.

#### Scenario: Nothing set
- **WHEN** a character in a red coat carrying a book continues without setting any clothes
- **THEN** they wear the red coat and hold the book

#### Scenario: One part changes
- **WHEN** the scene sets only a hat for them
- **THEN** they wear the hat with the rest of their clothes

#### Scenario: Putting an item down
- **WHEN** the scene sets their held item to `none` under `appearance`
- **THEN** their hands are empty

#### Scenario: A document held for a close-up
- **WHEN** a document was put in their hand only for a zoom-to-read shot
- **THEN** it does not carry over

#### Scenario: Existing checks still apply
- **WHEN** a carried item doesn't belong in the next scene's era
- **THEN** validation fails as if the scene had set it
