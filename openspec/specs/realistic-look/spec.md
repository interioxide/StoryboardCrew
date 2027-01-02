# realistic-look Specification

## Purpose

Defines the realistic look: how a video gets it, what its 3D scenes show, how illustrated people sit in it, and the guarantee that videos without it do not change.

## Requirements

### Requirement: A video records its look
A video SHALL record its look, `realistic` or `illustrated`, when it is created. The look SHALL come from the channel's default unless the owner chooses another. A video that records no look SHALL render in the illustrated look.

#### Scenario: New video
- **WHEN** a video is created on a channel whose default look is realistic
- **THEN** its brief records the realistic look, and its 3D scenes render in it

#### Scenario: Existing video
- **WHEN** a video made before this change is rendered again
- **THEN** its frames are the same as before this change

#### Scenario: Look does not match
- **WHEN** the script's look differs from the brief's, or is missing while the brief records one
- **THEN** validation fails and names both values

### Requirement: Realistic by default
Every channel and every newly created channel SHALL default to the realistic look.

#### Scenario: New channel
- **WHEN** a channel is created
- **THEN** its default look is realistic

### Requirement: Natural places
In the realistic look, outdoor scenes SHALL draw natural ground, sky, haze, water, plants and distant land or city, with no flat single-colour ground, no visible repeating tile and no hard edge where the ground ends.

#### Scenario: Wide outdoor shot
- **WHEN** a wide outdoor scene renders by day or by night
- **THEN** the ground reaches the horizon with natural variation, and the sky and distance match the scene's light

### Requirement: Believable surfaces
In the realistic look, wood, metal, stone, concrete, paper, fabric and glass SHALL be told apart by grain, wear and shine at close range, without ink outlines on 3D objects.

#### Scenario: Close-up
- **WHEN** a prop or set piece fills the frame
- **THEN** its surface detail stays sharp and is not stretched or smeared

### Requirement: Every 3D object follows the look
In the realistic look, every kind of 3D object a script can place SHALL use realistic surfaces. People and crowds follow the video's character style. Maps, infographics, captions and the outro card keep their own design.

#### Scenario: Object coverage
- **WHEN** the coverage check runs over every object kind the script accepts
- **THEN** it fails and names any kind still drawn with illustrated surfaces

### Requirement: Natural smoke, fire and sparks
In the realistic look, smoke, dust, fire, explosions and sparks SHALL have soft, uneven shapes lit by the scene. They SHALL NOT appear as see-through circles or star symbols.

#### Scenario: Smoke at night
- **WHEN** smoke rises beside a light source at night
- **THEN** it is lit from that side and fades out without a visible outline

### Requirement: Illustrated people in realistic places
In the realistic look, people in a video with 2D characters SHALL keep their illustrated design. People of either character style SHALL take the brightness and colour of the scene's light, and SHALL cast a shadow where they stand.

#### Scenario: Person at night
- **WHEN** a person stands in a realistic night scene
- **THEN** their face stays readable, their colours match the night light, and their feet meet the ground

#### Scenario: Video with 3D characters
- **WHEN** a video records 3D characters
- **THEN** its people are drawn as realistic 3D people instead of illustrated ones

### Requirement: Realistic models on the studio stage
In the realistic look, a model without a full realistic view SHALL use realistic surfaces on its stage. Its labels, colour codes, cut faces and sizes SHALL stay as they are.

#### Scenario: Engine cutaway
- **WHEN** a cutaway model with labels renders in the realistic look
- **THEN** its metals look like metal, and every label and colour code reads as before

### Requirement: Limits stay in force
The realistic look SHALL keep glow within the channel's glow settings, SHALL stay within the existing flash limit, SHALL give the same frame on every render, and SHALL take at most twice the time per frame of the same scene in the illustrated look, measured with the standard finish. The cinematic finish has its own limit.

#### Scenario: Benchmark
- **WHEN** the benchmark renders the same scenes in both looks with the standard finish
- **THEN** it fails if the realistic look takes more than twice as long per frame
