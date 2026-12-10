# Implement Shared Proposal Review and Promotion

## ID
T-0610

## Type
Task

## Parent
S-0610

## Summary
Implement reusable proposal preparation, validation, confirmation, and accurate canonical application.

## Problem / Context
Proposal producers need one shared route rather than a separate authoring system per producer.

## Goals
- Support creates and content updates together.
- Make review and failure outcomes inspectable.

## Non-goals
- Native LLM generation or a draft history service.

## Requirements
- [ ] R1: Expose a lightweight proposal contract containing input revisions, targets, editable content, attribution, and review outcome.
- [ ] R2: Integrate combined-state validation, stale-input checks, and explicit confirmation with existing authoring contracts.
- [ ] R3: Apply changes with source-link updates only after persistence is established; provide recovery information for partial effects.

## Acceptance Criteria
- [ ] AC1: Scenarios cover manual and AI-assisted producers, rejection, user edits, invalid hierarchy, stale review, successful multi-file application, and intermediate failure.
- [ ] AC2: No rejected or failed proposal produces successful incorporation links or implicit implementation commitments.

## Dependencies
- F-0019
- F-0020
- F-0021

## Open Questions
- None

## Notes
Future implementation task. The first complete route can use supported operations and an explicitly documented external-agent review procedure; it must meet the same behavioral guarantees.
