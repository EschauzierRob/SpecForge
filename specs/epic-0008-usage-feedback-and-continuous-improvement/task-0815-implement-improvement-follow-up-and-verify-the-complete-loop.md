# Implement Improvement Follow-up and Verify the Complete Loop

## ID
T-0815

## Type
Task

## Parent
S-0815

## Summary
Expose linked follow-up outcomes and validate the cross-project feedback-to-improvement route.

## Problem / Context
Without an explicit later check, the pipeline records delivery rather than learning whether the original friction was reduced.

## Goals
- Expose actual benefit evidence separately from implementation.
- Exercise the complete consumer workflow.

## Non-goals
- A second evidence engine or mandatory analytics.

## Requirements
- [ ] R1: Record original issue links, related canonical/slice outcomes, known delivered version, and later usage result with evidence or an explicit absence.
- [ ] R2: Reuse existing evidence/provenance conventions and preserve historical outcomes when later feedback contradicts them.
- [ ] R3: Exercise the documented complete-loop acceptance scenario through an existing consumer and source/distributed tooling.

## Acceptance Criteria
- [ ] AC1: The complete scenario imports twice, enriches existing work, promotes an existing-spec change after review, links implementation evidence, and records later usage confirmation.
- [ ] AC2: The same route works without native LLM integration, a semantic analysis service, or access to complete source project specs/code.
- [ ] AC3: Not retested, partial improvement, renewed friction, and unknown version/evidence remain accurately representable.

## Dependencies
- T-0814
- T-0611
- F-0023

## Open Questions
- None

## Notes
Future implementation/validation task; specification validation does not claim that this product scenario already runs.
