# Idea-to-Spec and Canonical Authoring

## ID
E-0006

## Type
Epic

## Parent
None

## Summary
Capture potential improvements and develop them into reviewed canonical specifications through manual, external-agent, or native AI authoring paths.

## Problem / Context
Ideas need a lightweight home before requirements are authoritative. Canonical create/edit and proposal review must share the same hierarchy and write safeguards without mixing product intent with execution state.

## Goals
- Preserve ideas without prematurely committing implementation work.
- Support reusable review and safe canonical creation and editing.
- Keep AI assistance optional and retain human control.

## Non-goals
- Editing planning overlays through authoring forms.
- A full WYSIWYG editor or mandatory LLM integration.

## Requirements
- [ ] R1: Users can create Epic, Feature, Story, and Task artifacts with canonical structure, unique IDs, and correct placement.
- [ ] R2: Users can edit supported canonical content, including title, summary/description, requirements, acceptance criteria, and semantic dependencies, without silently losing unsupported content.
- [ ] R3: Canonical IDs use E/F/S/T-####; filenames and epic folders follow repository conventions and duplicates are prevented.
- [ ] R4: Parent assignments are confirmed and enforce Epic -> Feature -> Story -> Task, with no skipped hierarchy levels.
- [ ] R5: Canonical saves use templates and refresh available UI views after successful persistence.
- [ ] R6: Missing required content or invalid hierarchy blocks canonical persistence.
- [ ] R7: Potential improvements are captured outside canonical specs and remain useful without feedback collection or AI.
- [ ] R8: Manual and agent-generated proposals share review, validation, explicit confirmation, and many-to-many traceability.
- [ ] R9: Inbox disposition, proposal generation, spec incorporation, execution progress, and verified improvement remain distinct.

## Acceptance Criteria
- [ ] AC1: A user can create a Feature through the UI and inspect its valid canonical file and refreshed tree entry.
- [ ] AC2: A title and description can be captured without creating a canonical file or assigning an implementation status.
- [ ] AC3: A reviewed proposal can create and modify several hierarchy-valid specs while preserving source links.
- [ ] AC4: External-agent authoring works without native LLM credentials and cannot skip the confirmation gate.

## Dependencies
- E-0001
- E-0002
- E-0003
- E-0004

## Open Questions
- None

## Notes
F-0030 owns the Improvement Inbox, F-0031 the proposal lifecycle, F-0018 AI expansion, F-0019 canonical creation, F-0020 canonical editing, and F-0021 shared guardrails. CLI/external-agent delivery precedes complete UI coverage; existing direct-authoring UI intent is retained. The former filename-shaped ID wording is corrected to the established canonical ID convention.
