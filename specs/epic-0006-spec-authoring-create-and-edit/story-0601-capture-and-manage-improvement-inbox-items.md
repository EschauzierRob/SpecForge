# Capture and Manage Improvement Inbox Items

## ID
S-0601

## Type
Story

## Parent
F-0030

## Summary
As a project contributor, I can capture and refine lightweight improvements without creating requirements or implementation commitments.

## Problem / Context
This retains the former seed capture story while generalizing the content and replacing its expansion-only lifecycle.

## Goals
- Keep minimal capture and stable identity.
- Preserve edits and meaningful dispositions.

## Non-goals
- Canonical writes during capture.

## Requirements
- [ ] R1: Title and short description are the only required author-supplied capture fields; free-form context is optional.
- [ ] R2: Records live under specforge/inbox with stable IDs and creation/update information; editing retains the ID and identifies the content revision.
- [ ] R3: Lifecycle distinguishes captured, reviewed, deferred, and resolved items; resolved items record how they were addressed and can be reopened.
- [ ] R4: Selection and expansion are recorded as activities, not proof of implementation; earlier expansion and promotion references survive source edits.
- [ ] R5: Merge and rejection retain inspectable history, reasons, and related IDs rather than silently discarding an idea.

## Acceptance Criteria
- [ ] AC1: Minimal capture creates no /specs file and is inspectable by ID, title, and disposition.
- [ ] AC2: Editing keeps the ID and previous source/promotion references while exposing changed content.
- [ ] AC3: A deferred item can be reconsidered; a merged item points to its surviving item; a rejected item retains its reason.
- [ ] AC4: An expanded item without promotion remains an uncommitted improvement.

## Dependencies
- F-0004

## Open Questions
- None

## Notes
Moved from F-0018 with ID retained. not-started/expanded is intentionally replaced by inbox lifecycle plus separate expansion/promotion history. Physical removal is an explicit user operation and must report affected links; archive/disposition is the normal way to retire an idea.
