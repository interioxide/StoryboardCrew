# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Side-view far-limb depth shading and shoulder socket containment
In full side profile, the far arm and far leg SHALL receive subtle depth darkening relative to the near limbs, and both shoulder sockets SHALL remain centered within the upper side-torso deltoid below the neck slope with closed shoulder-cap outlines.

#### Scenario: Matching-color sleeves remain distinguishable in side profile
- **WHEN** a character with bright or white sleeves walks in full side profile
- **THEN** the near sleeve renders at full color with a closed rounded shoulder outline centered on the torso deltoid, and the far sleeve renders behind the torso slightly darkened so the two arms read cleanly as separate limbs
