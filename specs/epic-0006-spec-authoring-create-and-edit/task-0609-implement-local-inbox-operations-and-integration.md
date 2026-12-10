# Implement Local Inbox Operations and Integration

## ID
T-0609

## Type
Task

## Parent
S-0609

## Summary
Implement the inbox record contract and reusable local operation surface for authors and agents.

## Problem / Context
The initial inbox needs working local operations before UI enrichment or semantic processing.

## Goals
- Deliver minimal capture and inspectable lifecycle changes.
- Keep canonical discovery and recommendations unchanged.

## Non-goals
- Full UI authoring and native LLM integration.

## Requirements
- [ ] R1: Implement the T-0601 contract and S-0609 operations with stable IDs, revision-aware updates, source capability checks, and actionable results.
- [ ] R2: Keep inbox records outside canonical ingestion and next-work candidates and preserve merge and outcome links.
- [ ] R3: Expose the same supported behavior through source and distributed local CLI tooling.

## Acceptance Criteria
- [ ] AC1: Integration scenarios cover minimal capture, edit, defer/reopen, merge, rejection, read-only refusal, and identity preservation.
- [ ] AC2: Source and distributed CLI results agree for capture/inspect and invalid updates; canonical parsing does not discover inbox records.

## Dependencies
- T-0601
- F-0022

## Open Questions
- None

## Notes
Future implementation task; the specification-development slice does not implement these operations.
