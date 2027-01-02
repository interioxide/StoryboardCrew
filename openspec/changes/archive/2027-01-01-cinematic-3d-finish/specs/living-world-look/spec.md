# Spec Delta

## MODIFIED Requirements

### Requirement: Render time stays bounded
A finished world with the standard finish SHALL take at most twice as long per frame as the same world as a draft, measured on the same machine and frames. The cinematic finish has its own limit.

#### Scenario: Over the limit
- **WHEN** the bridge video exceeds the limit
- **THEN** distant scenery is simplified before anything near the camera
