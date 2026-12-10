# Review Write Impact Before Persisting Spec Changes

## ID
S-0608

## Type
Story

## Parent
F-0021

## Summary
As a product author, I can review the write target and hierarchy impact before save so canonical changes remain explicit and trustworthy.

## Problem / Context
Canonical writes can create or modify important source-of-truth files. Users need a final review step that shows what will change before the write happens.

## Goals
- Make pending file writes explicit before confirmation.
- Show target file path and affected artifact identity.
- Support safe confirmation for both create and edit flows.

## Non-goals
- Full git-style diff visualization for every markdown line in MVP.

## Requirements
- [ ] R1: Before save, the authoring flow shows the target artifact ID, type, and destination file path.
- [ ] R2: Create flows show whether a new file will be created; edit flows show which existing file will be updated.
- [ ] R3: Users must explicitly confirm the pending write after reviewing that summary.
- [ ] R4: For an F-0031 proposal, review includes proposed content changes and all related create/update targets as one set; confirmation applies to the exact reviewed content and revisions.

## Acceptance Criteria
- [ ] AC1: Users can inspect the exact target file before save completes.
- [ ] AC2: Create and edit flows use distinct write-impact language appropriate to their mutation type.
- [ ] AC3: Unconfirmed writes do not change canonical files.
- [ ] AC4: A reviewer can inspect existing-content changes and newly created nodes before one explicit confirmation; subsequent content/input changes require renewed review.

## Dependencies
- F-0021
- S-0604
- S-0606

## Open Questions
- None

## Notes
This story establishes an explicit confirmation layer around source-of-truth mutations.
Direct single-item preview remains supported. Structured content review or a patch is sufficient initially; a dedicated full git-style diff UI is not required.
