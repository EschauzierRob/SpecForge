# Implement Local Observation Records and Operations

## ID
T-0811

## Type
Task

## Parent
S-0811

## Summary
Implement versioned local observation records and low-overhead capture, list, inspect, and remove operations.

## Problem / Context
The raw observation layer must work independently of inbox and aggregation capabilities.

## Goals
- Keep identity stable and evidence honest.
- Provide inspectable local retention.

## Non-goals
- Telemetry or semantic analysis services.

## Requirements
- [ ] R1: Persist the F-0032 observation contract with separate facts/interpretation and optional version/context fields.
- [ ] R2: Enforce write capabilities and report invalid inputs and storage failures without requiring feedback for primary task completion.
- [ ] R3: Keep observation storage outside canonical parsing and provide explicit user-controlled removal.

## Acceptance Criteria
- [ ] AC1: Scenarios cover minimal capture, unknown metadata, positive feedback, malformed input, storage failure, inspection/removal, and read-only sources.
- [ ] AC2: No operation sends observations externally or adds canonical/overlay work automatically.

## Dependencies
- F-0004

## Open Questions
- None

## Notes
Future implementation task. Stable record identity and source alias support later transfer, without requiring it now.
