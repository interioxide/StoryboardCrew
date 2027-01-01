# people-3d-wardrobe Specification

## Purpose

Defines the clothes, headwear, accessories and held items of 3D people, and how they are kept true to the story's time, place and people's roles.

## Requirements

### Requirement: Everything 2D people wear exists in 3D
Every hairstyle, headwear, garment, footwear, outer layer, accessory, eyewear and held item that 2D people can have SHALL have its own 3D form.

#### Scenario: Coverage
- **WHEN** the coverage check runs over every clothing and held item name the script accepts
- **THEN** it fails and names any without a 3D form

### Requirement: Detailed, real clothing
Garments SHALL have thickness, seams, folds, hems and fastenings, and look like their material. Cloth, leather, metal, straw, fur and silk SHALL be told apart in a medium shot.

#### Scenario: Side by side
- **WHEN** a silk barong, a leather jacket and a steel breastplate are seen in the same light
- **THEN** each can be recognized by its shine, folds and edges

### Requirement: Clothes fit and move
Clothes SHALL fit every gender, age and build, and follow the body in every action. Loose cloth SHALL hang and sway, layers SHALL stay in order, and the body SHALL NOT show through.

#### Scenario: Sitting in a long skirt
- **WHEN** a person in a long skirt, robe or cape walks, sits and kneels
- **THEN** the cloth goes with the legs and does not pass through the body, the seat or the ground

### Requirement: Modern and work clothing
The wardrobe SHALL include everyday, office, construction, medical, police, military and farm clothing, with the headgear, vests, footwear and tools that identify each job.

#### Scenario: Recognizing a job
- **WHEN** a nurse, a construction worker, a police officer and a farmer stand side by side
- **THEN** each job can be recognized from clothing and gear without labels

### Requirement: Clothes fit the time and place
Each 3D item SHALL state the periods and regions it belongs to. Validation SHALL reject an item that did not exist in the scene's period and warn about one foreign to its place.

#### Scenario: Wrong period
- **WHEN** a scene in the 1500s gives a person a hard hat
- **THEN** validation fails, names the item and its period, and suggests items that fit

#### Scenario: Cultures meeting
- **WHEN** a scene shows people from two cultures
- **THEN** items from both are accepted

#### Scenario: Story moves through time
- **WHEN** a story moves from 1890 to today
- **THEN** each scene's clothes are checked against that scene's own period

### Requirement: Clothes come from research
Clothing for a real time, place or job SHALL be based on sourced research. The visual audit SHALL check it in 3D videos as it does in 2D ones.

#### Scenario: Unsupported item
- **WHEN** a person wears an item the research does not support
- **THEN** the visual audit reports it for fixing

### Requirement: Held items sit in the hand
Held items SHALL be solid 3D objects at real size, gripped by closed fingers at their handle, and SHALL NOT pass through the body or clothes.

#### Scenario: Two-handed item
- **WHEN** a person uses a shovel, a rifle or a bow
- **THEN** both hands stay on it throughout the action

#### Scenario: Real grip point
- **WHEN** a man, a woman or a child, right- or left-handed, holds an item
- **THEN** the hand is where the item is really held, and every finger touches it

#### Scenario: Instrument
- **WHEN** a person plays a guitar
- **THEN** one hand is round the neck, the other is at the strings in front of the body of the guitar, and a strap carries it

### Requirement: New items are 3D only
Items added for 3D people that 2D people do not have SHALL be rejected in 2D videos, with the nearest 2D item suggested.

#### Scenario: Scrubs in a 2D video
- **WHEN** a 2D video gives a person an item that exists only in 3D
- **THEN** validation fails and suggests the nearest 2D item
