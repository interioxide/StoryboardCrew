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
A character standing or talking while facing left or right SHALL be drawn at a three-quarter angle with both eyes visible.

#### Scenario: Two people talking
- **WHEN** two standing characters face each other
- **THEN** each shows both eyes, with the nose, mouth and far cheek turned toward the other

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
In the side view, the near arm and leg SHALL draw in front of the body and the far ones behind it, joined at the shoulder and hip. While walking or running, knees SHALL bend backward and toes SHALL point forward.

#### Scenario: Walking either way
- **WHEN** a character walks left or right
- **THEN** no knee bends toward the direction of travel

#### Scenario: Two-handed actions
- **WHEN** a character does a two-handed action in front of the chest
- **THEN** both hands stay visible

### Requirement: Turns pass through the three-quarter view
When a character turns between front and side, the renderer SHALL show the three-quarter view in between, and the same frame SHALL look the same whatever order frames are rendered in.

#### Scenario: Starting to walk
- **WHEN** a character facing front starts walking right
- **THEN** the three-quarter view shows for at least one frame before the side view

### Requirement: Front and back views are unchanged
Characters drawn from the front or back SHALL look exactly as before this change, except while turning.

#### Scenario: A front-facing scene
- **WHEN** a scene has only front-facing characters who don't turn
- **THEN** its frames are identical to before
