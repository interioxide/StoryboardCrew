# engineering-explainer-workflow Specification

## Purpose

Guides the agents to produce engineering videos that are simple to hear, detailed to look at, and checked against sources.

## Requirements

### Requirement: Research produces the fact sheet
For an engineering video, the researcher SHALL fill the machine fact sheet from pages it opened, prefer manufacturer documents, record reference drawings, and report missing or conflicting values instead of estimating them.

#### Scenario: Value cannot be found
- **WHEN** no source gives a required value
- **THEN** the researcher reports the gap and the owner is asked before scripting continues

### Requirement: Layered script
Narration SHALL keep the channel's plain-word rules. Technical names and values SHALL go into labels linked to the spoken idea, and the script auditor SHALL NOT reject technical detail that appears only in labels.

#### Scenario: Explaining the connecting rod
- **WHEN** narration says that a metal arm turns the push into spin
- **THEN** the label can read "Connecting rod" with its sourced length, and the script audit passes

#### Scenario: Several values in one sentence
- **WHEN** narration lists three measurements in one beat
- **THEN** the script auditor asks for them to move into labels

### Requirement: Narration agrees with the machine
The script auditor SHALL check every spoken mechanical claim against the fact sheet and the machine's cycle.

#### Scenario: Wrong valve named
- **WHEN** narration says the intake valve opens to let burnt gas out
- **THEN** the audit returns FIX and names the correct valve

### Requirement: Engineering accuracy audit
The visual auditor SHALL compare the machine's parts, proportions, materials, motion order, cuts and labels with reference drawings, both before rendering and on review stills. The result SHALL be PASS or FIX for each item.

#### Scenario: Wrong part arrangement
- **WHEN** a still shows the timing drive on a side that contradicts the reference drawing
- **THEN** the audit returns FIX with the source and the needed change

### Requirement: Slow engine scenes pass the still-frame gate
The QA never-still gate SHALL NOT count frames of engineering scenes, so the machine can turn slowly enough to stay on the stroke being narrated. Every other QA gate SHALL still apply to them.

#### Scenario: One stroke per scene
- **WHEN** a video's engine scenes turn at about 5 rpm
- **THEN** the never-still gate judges only the other scenes

#### Scenario: Ordinary scenes in the same video
- **WHEN** an ordinary scene beside them holds a frozen picture for too long
- **THEN** the gate fails as before

### Requirement: Owner approval gates
The part library SHALL NOT expand beyond the engine until the owner has approved the engine stills and a motion test. Each approval SHALL be recorded in the change.

#### Scenario: Stills rejected
- **WHEN** the owner asks for changes to the engine stills
- **THEN** the stills are corrected and shown again before motion, flow or label work is finished
