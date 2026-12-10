# Authoring Validation and Safe Write Guardrails

## ID
F-0021

## Type
Feature

## Parent
E-0006

## Summary
Enforce required-field, hierarchy, and write-safety guardrails across create and edit flows before canonical markdown is persisted.

## Problem / Context
Authoring flows become risky if invalid hierarchy, missing required sections, or unexpected write impact are only discovered after save. The epic needs a dedicated guardrail slice.

## Goals
- Block invalid authoring states before write.
- Reuse canonical validation concepts inside create/edit flows.
- Make pending write impact visible before the user confirms persistence.

## Non-goals
- Auto-correcting invalid user input without review.
- Replacing repository-wide validation with only form-level checks.

## Requirements
- [ ] R1: Authoring flows validate required fields, hierarchy rules, and ID/path constraints before save.
- [ ] R2: Validation errors explain what is wrong and what must change before write can continue.
- [ ] R3: Users can review intended file targets and hierarchy impact before confirming a write.
- [ ] R4: Guardrails apply consistently to both create and edit workflows.
- [ ] R5: Validate the complete proposed hierarchy and references across related creations and updates before confirming the set, rather than validating only each draft in isolation.
- [ ] R6: Recheck the reviewed source revisions and source write capability before persistence; changed inputs require renewed validation and explicit review.
- [ ] R7: Multi-file failure cannot be reported as complete success; recover partial effects or report exact applied/unapplied targets with source incorporation links withheld until completion is established.

## Acceptance Criteria
- [ ] AC1: Missing required fields block save with specific remediation guidance.
- [ ] AC2: Invalid parent assignments are rejected before markdown files are written.
- [ ] AC3: Users can inspect which canonical artifact will be created or updated before confirming the write.
- [ ] AC4: A proposal creating a Story and Task and modifying an existing Feature is validated as a combined state.
- [ ] AC5: A stale review, read-only destination, or rejected confirmation causes no authorized canonical write.
- [ ] AC6: A mid-application failure yields a recovered or explicitly incomplete outcome and no false inbox incorporation.

## Dependencies
- F-0010
- F-0019
- F-0020

## Open Questions
- Should authoring guardrails surface only blocking errors in MVP, or also non-blocking warnings for risky but legal edits?

## Notes
This feature turns canonical authoring into a constrained, reviewable write workflow rather than a blind file mutation path.
Shared safeguards apply to direct and proposal-driven authoring. Structural validation does not establish semantic product quality; review remains required. Do not copy proposal lifecycle ownership into this feature.
