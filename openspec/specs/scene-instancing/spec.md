# scene-instancing Specification

## Purpose

Fills places with natural small detail and draws repeated objects together, so scenes look rich without slow renders.

## Requirements

### Requirement: Natural ground detail
With the cinematic finish, outdoor ground SHALL carry small detail that suits its kind, place and weather, uneven in size, turn, tone and spacing, and thinner with distance.

#### Scenario: Forest floor and beach
- **WHEN** one scene shows a grassy forest and another a sandy shore
- **THEN** the forest has leaves, twigs and stones, the shore has shells and pebbles, and neither shows a grid or a repeated cluster

#### Scenario: Clean or bare place
- **WHEN** the ground is indoors, under fresh snow or a polished floor
- **THEN** no outdoor litter lies on it

### Requirement: Detail never gets in the way
Ground detail SHALL keep clear of people, props, set pieces, roads, tracks, water and the space in front of the camera. It SHALL NOT include anything that suggests a wrong era or place.

#### Scenario: Person walks across a field
- **WHEN** a person walks along a planned path
- **THEN** no stone or plant pokes through their feet or hides their face

#### Scenario: Ancient scene
- **WHEN** a scene is set in an ancient era
- **THEN** its ground detail is natural only, with no modern litter

### Requirement: Repeated objects are drawn together
With the cinematic finish, copies of the same object that differ only in place, size, turn or tone SHALL be drawn together, and SHALL look the same as when drawn one by one.

#### Scenario: Classroom of chairs
- **WHEN** a scene places sixteen of the same chair, the most a scene takes
- **THEN** every chair keeps its place, colour and shadow, and the scene draws in fewer steps than sixteen separate chairs
