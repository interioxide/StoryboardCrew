# character-limb-articulation Specification

## Purpose

Defines tapered two-segment 2D limb geometry with joint creases and cuffs, hierarchical torso-socket attachment for arms and head, and torso-isolated breathing so 2D characters maintain natural anatomical proportions across poses.

## Requirements

### Requirement: Tapered articulated 2D limbs with joint creases and cuffs
2D character arms and legs MUST render with anatomical taper from proximal root to distal wrist/ankle, visible joint fold creases at sharp elbow/knee bends, and garment cuffs or trouser hems at limb ends.

#### Scenario: Bent arm or leg shows tapered silhouette and joint crease
- **WHEN** a 2D character bends an elbow or knee beyond 45 degrees
- **THEN** the limb silhouette tapers from shoulder/hip toward wrist/ankle and displays a subtle joint crease rather than a uniform-width tube

#### Scenario: Sleeved arms and trousered legs show cuff or hem termination
- **WHEN** a 2D character wears a sleeved upper garment or trousers
- **THEN** the distal end of the limb terminates cleanly at a sleeve cuff or trouser hem before the hand or shoe

### Requirement: Hierarchical torso-socket attachment
Arm roots, neck, and head MUST remain anchored to the sheared/tilted upper torso socket so shoulders and collars never drift apart during strong leans or line-of-action poses.

#### Scenario: Extreme torso lean keeps shoulders and collar aligned
- **WHEN** a 2D character leans into a sprint, charge, or emotional recoil
- **THEN** both shoulder sockets and the neck base track the sheared torso top without visible gaps or offset mismatch

### Requirement: Torso-isolated breathing motion
Idle breathing MUST modulate torso chest expansion and subtle shoulder lift without vertically stretching the character's legs, shoes, or head.

#### Scenario: Breathing cycle keeps feet planted and head proportions stable
- **WHEN** a 2D character breathes during an idle or speaking hold
- **THEN** the chest and shoulders expand gently while the shoes stay planted at ground level and the head maintains its unstretched aspect ratio
