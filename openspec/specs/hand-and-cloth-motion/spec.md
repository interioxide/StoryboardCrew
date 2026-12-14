# hand-and-cloth-motion Specification

## Purpose

Hands, clothes and hair move naturally, so characters stop looking like stiff cut-outs.

## Requirements

### Requirement: Hands change shape smoothly
When an empty hand changes shape, the renderer SHALL show in-between shapes as the fingers curl or open, in step with the arm.

#### Scenario: Open hand to fist
- **WHEN** a character's action changes from one with an open hand to one with a fist
- **THEN** at least three in-between hand shapes appear before the fist

#### Scenario: A hand holding a prop
- **WHEN** a hand holds a prop
- **THEN** it keeps its grip shape

### Requirement: Clothes and hair sway
Skirts, dresses, robes, hakama, sarongs, capes, aprons, scarves and long hair SHALL trail the character's movement, fixed at the top and moving most at the free end.

#### Scenario: A character in a robe walks
- **WHEN** a character in a robe walks to the right
- **THEN** the hem trails to the left and the waist stays in place

#### Scenario: Fitted clothes
- **WHEN** a character wears a suit, armor or trousers
- **THEN** those clothes do not sway

### Requirement: Outdoor breeze
Outside an enclosure, swaying items SHALL move slightly in a breeze. Inside one, only the character's movement SHALL move them.

#### Scenario: Standing still indoors
- **WHEN** a character in a skirt stands still in a room
- **THEN** the skirt settles to rest

### Requirement: Sway is smooth and limited
Sway SHALL stay within 0.22 rad, change by less than 0.03 rad between frames at 30 fps, and give the same result for a frame whatever order frames are rendered in.

#### Scenario: A sudden stop
- **WHEN** a sprinting character stops
- **THEN** the sway returns to rest within the per-frame limit

### Requirement: Channels control the sway
Each channel's style bible SHALL set the sway strength, where 0 turns it off.

#### Scenario: Sway turned off
- **WHEN** a channel sets sway strength to 0
- **THEN** clothes and hair render as they did before this change
