# engineering-stage-and-shading Specification

## Purpose

Gives machines a clean, neutral stage with accurate metals, true colours and crisp edges in the channel's illustrated style.

## Requirements

### Requirement: Neutral engineering stage
A 3D scene SHALL accept an `engineering` enclosure: a plain studio floor and backdrop with a scale grid, neutral light, no fog, no weather and no mood colour grade.

#### Scenario: Machine on the stage
- **WHEN** a scene uses the `engineering` enclosure
- **THEN** the machine is evenly lit on a labelled grid, with no haze between the camera and the machine

#### Scenario: No clutter required
- **WHEN** an engineering scene contains only a machine and its labels
- **THEN** validation gives no warning about too few set items

### Requirement: Low-distortion lens
Engineering scenes SHALL support a low-distortion lens that keeps parallel edges nearly parallel without changing the machine's size in frame.

#### Scenario: Switching lenses
- **WHEN** the same view uses the normal and then the low-distortion lens
- **THEN** the machine fills the same share of the frame and its parallel edges converge less

### Requirement: Distinct engineering materials
Forged steel, cast iron, machined aluminium, copper, brass and rubber SHALL each be distinguishable by surface and reflection as well as colour. A part's material SHALL come from the fact sheet.

#### Scenario: Materials side by side
- **WHEN** equal samples of all six materials are shown under the stage light
- **THEN** each can be told apart, including steel from aluminium in a greyscale copy

### Requirement: Illustrated realism
Machines SHALL use light ink edges with realistic materials and contact shadows, so they fit beside the channel's characters.

#### Scenario: Character beside the engine
- **WHEN** a character stands beside the engine
- **THEN** both share the same light direction, ink style and ground contact

### Requirement: Smooth edges and crevice shading
Engineering scenes SHALL draw smooth, stable edges and darken crevices where parts meet. Depth-of-field blur SHALL be off.

#### Scenario: Slow camera move over thin parts
- **WHEN** the camera moves slowly past springs and grid lines
- **THEN** their edges do not shimmer or break up between frames

### Requirement: Engineering render budget
An engineering scene SHALL take no more than 2 times the baseline set-piece benchmark scene's time per frame, at the same size and on the same machine. Scenes without engineering features SHALL render the same pixels as before.

#### Scenario: Full engine benchmark
- **WHEN** the benchmark renders the engine with a cut, flow, labels, smooth edges and crevice shading
- **THEN** its average time per frame is at most 2 times the baseline

#### Scenario: Existing scene
- **WHEN** a scene with no engineering features is rendered before and after this change
- **THEN** the frames are identical

### Requirement: Stage fits the subject
The engineering stage's grid spacing, floor, shadows and camera distance SHALL adapt to the subject's real size, with a grid square of a round real length that is stated on screen.

#### Scenario: Chip and bridge
- **WHEN** one scene shows a chip and another shows a bridge
- **THEN** each fills the same share of the frame, has crisp shadows and states its own grid size

### Requirement: Detail stays within budget
Models SHALL stay within the engineering render budget. Repeated parts SHALL be drawn efficiently, and validation SHALL warn when a model is expected to exceed the budget and name its heaviest parts.

#### Scenario: Hundreds of repeated parts
- **WHEN** the benchmark renders a model with 500 repeated parts, a cut and labels
- **THEN** its average time per frame is at most 2 times the baseline
