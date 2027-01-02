# Spec Delta

## MODIFIED Requirements

### Requirement: Limits stay in force
The realistic look SHALL keep glow within the channel's glow settings, SHALL stay within the existing flash limit, SHALL give the same frame on every render, and SHALL take at most twice the time per frame of the same scene in the illustrated look, measured with the standard finish. The cinematic finish has its own limit.

#### Scenario: Benchmark
- **WHEN** the benchmark renders the same scenes in both looks with the standard finish
- **THEN** it fails if the realistic look takes more than twice as long per frame
