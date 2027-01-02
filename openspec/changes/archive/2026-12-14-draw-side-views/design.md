# Design

## Context

`resolveCharacterProfileLayout` (`remotion/lib/actor3d.ts`) already picks front, three-quarter, side or back. For side and three-quarter it only returns scales and offsets: the torso is scaled to 0.66 or 0.84, the head to 0.88 or 0.94, and the face is slid sideways. The drawn shapes, hair, hats and clothes are still the front ones, at most mirrored for left.

Walking knees rotate the same way whatever the direction of travel, so they are only right when walking right.

## Goals / Non-Goals

**Goals:**
- One place that says where the face, hair, hats and clothes sit in each view.
- Reuse today's actions, expressions and appearance options unchanged.

**Non-Goals:**
- Realistic human proportions (the owner chose the cartoon style).
- A one-eyed side view for talking (the owner kept three-quarter).
- Seated legs from the side, animals, and crowds.
- New script fields.

## Decisions

### Draw new outlines instead of scaling
A new `remotion/lib/profileShapes.ts` holds the head and torso outlines for the side and three-quarter views, as plain data. `headScaleX` and `torsoScaleX` become 1 in those views, so line thickness stays even.

*Alternative:* tune the current scales and offsets. Rejected: a squeezed oval can't have a nose, chin or back.

### Draw facing right, mirror for left
Head, torso and garments are drawn facing right inside one group that flips for left. The separate left-view flips inside the hair, hat and clothing layers are removed so nothing flips twice. Arms and legs stay outside the group because action poses already use screen directions. Readable text and flags on clothes flip back.

### Anchor points per view
Each view lists anchor points: eyes, brows, nose, mouth, ear, hairline, crown, jaw, neck, shoulder, waist and hip. The face, face effects, glasses, beards, hats and clothes read these points instead of hardcoded offsets.

### Hair and hats by family
There are 24 hair and 24 hat styles. Hair has three side parts: a cap over the skull, a fringe in front and a hang behind. Each style picks and sizes these. Hats with an obvious front (caps, helmets, visors) get side shapes; round ones (crowns, salakot, conical hats) only move to the crown anchor.

### Clothes cut to the torso
The side torso has a chest edge and a back edge. Front details are placed near the chest edge and clipped to the outline. Belts and hems use the side waist width, and capes attach at the back.

### Knees follow the direction of travel
The walk and run knee bend is worked out from whether the leg is ahead or behind relative to the direction of travel.

### Turns reuse the eased turn value
`state.turn` already eases from 0 (front) to ±1 (side) over 6 frames. Below a third of the way draws the front, the middle third three-quarter, and the rest the view the action calls for. It depends only on the frame number. Back views and lying poses still switch at once.

## Risks / Trade-offs

- [Many styles to get right] → contact sheets of every hair, hat and garment facing both ways, checked before a task is ticked.
- [Hands miss props or partners after shoulders move] → keep shoulder positions close to today's, and check two-person and prop actions in the final sheet.
- [Expressions read worse on a side face] → check every expression and mouth shape in the side view.
- [Front views change by accident] → pixel comparison of front and back stills against today's.

## Migration Plan

Nothing to migrate: scripts stay valid, and finished videos change only if rendered again. To roll back, revert the commit.
