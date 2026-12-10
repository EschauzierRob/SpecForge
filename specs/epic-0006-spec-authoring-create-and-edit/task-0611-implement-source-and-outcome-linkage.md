# Implement Source and Outcome Linkage

## ID
T-0611

## Type
Task

## Parent
S-0611

## Summary
Implement promotion-result links and discoverability without extending the canonical hierarchy.

## Problem / Context
Source and outcome records must agree even after failed writes, retries, or source refinement.

## Goals
- Maintain many-to-many links.
- Expose accurate dispositions and lineage.

## Non-goals
- Duplicating planning state in inbox records.

## Requirements
- [ ] R1: Maintain inbox outcome references and canonical Notes source references after confirmed persistence.
- [ ] R2: Preserve reviewed revisions, prior links, and merge redirects with retry-safe updates.
- [ ] R3: Expose inspection of idea-to-spec outcomes without presenting generated, incorporated, implemented, and verified as one state.

## Acceptance Criteria
- [ ] AC1: Link inspection covers new specs, existing-spec changes, many-to-many relationships, merges, repeated expansion, and retries.
- [ ] AC2: Simulated failure cannot leave a successful inbox disposition for unapplied canonical changes.

## Dependencies
- T-0610
- T-0609

## Open Questions
- None

## Notes
Future implementation task; initial link conventions are documented for external-agent use.
