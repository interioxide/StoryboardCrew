# Spec Delta

## MODIFIED Requirements

### Requirement: Every 3D object follows the look
In the realistic look, every kind of 3D object a script can place SHALL use realistic surfaces. People and crowds follow the video's character style. Maps, infographics, captions and the outro card keep their own design.

#### Scenario: Object coverage
- **WHEN** the coverage check runs over every object kind the script accepts
- **THEN** it fails and names any kind still drawn with illustrated surfaces

### Requirement: Illustrated people in realistic places
In the realistic look, people in a video with 2D characters SHALL keep their illustrated design. People of either character style SHALL take the brightness and colour of the scene's light, and SHALL cast a shadow where they stand.

#### Scenario: Person at night
- **WHEN** a person stands in a realistic night scene
- **THEN** their face stays readable, their colours match the night light, and their feet meet the ground

#### Scenario: Video with 3D characters
- **WHEN** a video records 3D characters
- **THEN** its people are drawn as realistic 3D people instead of illustrated ones
