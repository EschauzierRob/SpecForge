# Specify Expansion Inputs and Shared Review Handoff

## ID
T-0602

## Type
Task

## Parent
S-0602

## Summary
Document expansion input, output, provenance, and handoff to generic review and promotion.

## Problem / Context
Generation needs a clear boundary so external and eventual native producers can reuse the same review gate.

## Goals
- Specify multi-item expansion and re-expansion.
- Retain AI attribution and discoverable source links.

## Non-goals
- Provider selection or implementing a second review engine.

## Requirements
- [ ] R1: Document inputs as source item IDs/revisions, relevant canonical context, conventions, constraints, and explicit unknowns.
- [ ] R2: Document output as editable proposed creations/updates with AI contribution attribution and unresolved decisions.
- [ ] R3: Require F-0031 handoff for review, validation, confirmation, and canonical Notes/source-link recording.
- [ ] R4: Define repeat attempts as distinct proposals retaining source identity and prior successful incorporation links.

## Acceptance Criteria
- [ ] AC1: The documented external-agent procedure produces a reviewable proposal without direct generation-time canonical writes.
- [ ] AC2: The shared promotion contract makes source references discoverable in canonical Notes and inbox records.
- [ ] AC3: Repeat expansion behavior preserves earlier outcomes and does not require side-by-side draft storage.

## Dependencies
- S-0602
- T-0601

## Open Questions
- None

## Notes
Documentation-only task retained as T-0602. AI attribution is mandatory in proposal review; canonical Notes preserve source lineage, without requiring an AI badge on all accepted prose.
