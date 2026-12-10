# Trace Sources to Specification Outcomes

## ID
S-0611

## Type
Story

## Parent
F-0031

## Summary
As an author, I can determine whether and how any source idea contributed to new or existing specs.

## Problem / Context
Many-to-many refinement, merging, and repeated expansion require links that survive beyond a draft session.

## Goals
- Preserve bidirectional lineage.
- Keep execution and improvement verification separate.

## Non-goals
- New canonical types, sections, or execution states.

## Requirements
- [ ] R1: Record source IDs and reviewed revisions against all successfully created or modified spec IDs; multiple items and specs are supported.
- [ ] R2: Canonical Notes contain discoverable source references and inbox records preserve outcome references using the same stable identities.
- [ ] R3: Preserve earlier accepted outcomes across item edits, merges, and later refinement; distinguish superseding context from erased history.
- [ ] R4: Association with existing implementation work records that association without claiming completed implementation or verified benefit.

## Acceptance Criteria
- [ ] AC1: Two items contributing to one existing Feature and one item contributing to multiple new nodes can be traced in both directions.
- [ ] AC2: Failed promotion adds no successful links; a retry does not duplicate links.
- [ ] AC3: Re-expansion and merges leave prior outcomes discoverable.

## Dependencies
- S-0601

## Open Questions
- None

## Notes
Canonical Notes use references rather than semantic Dependencies entries for inbox or observation IDs.
