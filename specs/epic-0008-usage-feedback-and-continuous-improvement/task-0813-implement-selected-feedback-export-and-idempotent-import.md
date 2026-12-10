# Implement Selected Feedback Export and Idempotent Import

## ID
T-0813

## Type
Task

## Parent
S-0813

## Summary
Implement explicit package export/import, stable source identity, conflict reporting, and copy-aware inspection/removal.

## Problem / Context
A shared transfer contract must work between different managed projects and repeated development sessions.

## Goals
- Transfer only inspected selected records.
- Keep import outcomes deterministic and visible.

## Non-goals
- Implicit upload or semantic duplicate detection.

## Requirements
- [ ] R1: Implement versioned selected-record packages and preserve observation IDs and portable provenance.
- [ ] R2: Handle repeated identical imports, conflicting identity/content, unsupported versions, malformed packages, and read-only destinations with explicit per-record outcomes.
- [ ] R3: Document local retention/removal and references without implying remote erasure.

## Acceptance Criteria
- [ ] AC1: Transfer fixtures exercise duplicate imports, distinct similar records, conflicts, malformed/unsupported packages, missing source access, and source aliases.
- [ ] AC2: No export silently includes unrelated repository content or logs.

## Dependencies
- T-0811

## Open Questions
- None

## Notes
Future implementation task; initial transfer is user initiated and independent of semantic analysis.
