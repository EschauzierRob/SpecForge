# Specify Inbox Records and Lifecycle Boundaries

## ID
T-0601

## Type
Task

## Parent
S-0601

## Summary
Document the shared inbox record, identity, lifecycle, and storage contract replacing the former seed contract.

## Problem / Context
A single explicit contract prevents a seed store from reappearing and prevents inbox progress from being mistaken for execution progress.

## Goals
- Define minimal capture and portable identity.
- Document lifecycle, provenance, and removal boundaries.

## Non-goals
- Implementing persistence or migrating a seed database that is not present in the current repository.

## Requirements
- [ ] R1: Document versioned machine-readable inbox records under specforge/inbox with identity, title, description, optional context, timestamps, revision, disposition, and related/source/result references.
- [ ] R2: Document lifecycle transitions and outcome reasons, including reopen, merge redirects, deferral, rejection, association with existing work, and resolution without development.
- [ ] R3: Forbid inbox files in /specs or overlay entries keyed by inbox IDs; keep execution metadata attached to canonical specs.
- [ ] R4: Describe how input revisions and earlier expansion/promotion links survive edits and what an explicit removal does to discoverability.

## Acceptance Criteria
- [ ] AC1: The documented record and lifecycle cover capture, edit, defer, merge, reject, reopen, and incorporation without using expanded as an implementation state.
- [ ] AC2: A reader can locate the one inbox store and trace stable identity across edits without interpreting a second seed representation.

## Dependencies
- S-0601

## Open Questions
- None

## Notes
Documentation-only task retained as T-0601. The revised contract is in docs/idea-to-spec-and-feedback.md; implementation of that contract remains future work.
