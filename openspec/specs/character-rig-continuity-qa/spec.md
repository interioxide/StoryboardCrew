# character-rig-continuity-qa Specification

## Purpose

Provides automated frame-to-frame joint continuity (`maxJointStepRatio`) and neck/shoulder seam attachment QA checks for 2D articulated characters so limb snaps, teleporting hands, and detached heads or sleeves are caught automatically before rendering.

## Requirements

### Requirement: Frame-to-frame joint-step continuity verification
The rig-continuity analyzer SHALL sample character joint positions (shoulders, elbows, wrists, hips, knees, ankles, head anchor) across consecutive frames and flag any single-frame displacement exceeding `maxJointStepRatio` (default `0.5`) times the limb's bone length during continuous motion or blends.

#### Scenario: Smooth reaction and motion clip pass joint-step continuity
- **WHEN** a character blends from `standing` to `pointing` or plays chained `motionSegments` at 30 fps
- **THEN** every frame-to-frame joint step stays within `maxJointStepRatio` and the continuity check reports zero violations

#### Scenario: Abrupt single-frame limb teleport is flagged
- **WHEN** a synthetic pose sequence jumps a wrist by more than `0.5 * (L1 + L2)` in a single frame
- **THEN** the continuity analyzer flags the offending frame, joint name, and step ratio

### Requirement: Neck-attachment and shoulder-socket seam bounds check
The rig-continuity analyzer SHALL verify that the character's head base remains continuously overlapped with the upper neck/collar attachment zone across nods, tilts, and expressions, and that arm shoulder roots stay anchored within the upper torso socket across all 8 facing directions.

#### Scenario: Head nods and tilts preserve neck attachment
- **WHEN** a character performs head nods, shakes, and emotional reactions across all 8 facing directions
- **THEN** the head base stays within the neck attachment tolerance with zero floating-head gap

#### Scenario: Shoulder sockets stay anchored across all 8 directions
- **WHEN** a character renders in `front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, and `front-right`
- **THEN** both left and right shoulder roots sit within the upper torso contour bounds for each profile mode
