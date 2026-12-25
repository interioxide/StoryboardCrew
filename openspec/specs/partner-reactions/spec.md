# partner-reactions Specification

## Purpose

When one character does something to another, the other person responds, so two-person moments look like an exchange.

## Requirements

### Requirement: The other person reacts automatically
When a character performs an action from the table below on the nearest character within 4 units, that character SHALL perform the matching reaction.

| Action | Reaction |
|---|---|
| `punch`, `shove` | `take_hit` |
| `hug` | `hug` |
| `handshake` | `handshake` |
| `mano_po` | `offer_hand` |
| `dragged_away` | `pulling` |
| `arrest` | `surrender` |
| `pat_shoulder`, `interview_mic` | `nod` |

#### Scenario: A punch lands
- **WHEN** one character punches another who has nothing scripted
- **THEN** the other recoils away from the puncher

#### Scenario: No one is near
- **WHEN** the nearest character is more than 4 units away
- **THEN** no one reacts

### Requirement: Scripted acting always wins
An automatic reaction SHALL NOT replace an action set in the script. It SHALL play only while the character is `standing` still.

#### Scenario: A scripted dodge
- **WHEN** one character punches another who has `dodge` scripted
- **THEN** the other dodges and does not play `take_hit`

#### Scenario: Busy or helpless characters
- **WHEN** the other character is walking, seated, lying, carried or dead
- **THEN** they do not react automatically

### Requirement: A character can opt out
A character with `react: false` SHALL NOT react automatically.

#### Scenario: A deadpan foil
- **WHEN** a character with `react: false` is punched
- **THEN** they keep their own pose

### Requirement: Reactions are timed and smooth
A reaction SHALL begin with the action, land on its contact moment, and ease out when the action ends. Hand movement SHALL stay under 0.3 units per frame at 30 fps.

#### Scenario: Hit timing
- **WHEN** a punch reaches full stretch
- **THEN** the recoil starts within 0.1 seconds

#### Scenario: The action ends
- **WHEN** the acting character changes to another action
- **THEN** the other eases back to their own pose

### Requirement: Reactions are visible to review
Validation SHALL warn when an action from the table has no one to react to it because every other character is busy or too far away.

#### Scenario: A punch nobody feels
- **WHEN** a scene has a `punch` and the only other character is seated with nothing scripted
- **THEN** validation warns and suggests a reaction
