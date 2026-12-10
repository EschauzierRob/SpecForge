# Improvement Inbox

## ID
F-0030

## Type
Feature

## Parent
E-0006

## Summary
Provide a generic project-level inbox for potential improvements before they become authoritative specifications or committed implementation work.

## Problem / Context
Features, bugs, debt, documentation ideas, refactorings, developer-experience improvements, and design questions need a common low-friction capture mechanism.

## Goals
- Capture ideas in seconds with minimal required information.
- Refine and resolve ideas without conflating them with execution.
- Serve humans and coding agents independently of feedback processing.

## Non-goals
- Canonical spec types for inbox items.
- Automatic implementation commitments, compulsory acceptance criteria, or a separate seed system.

## Requirements
- [ ] R1: Capture requires only title and short description; optional context, category, and related references can be added later without a hierarchy assignment.
- [ ] R2: Items have stable unique identities and are stored under specforge/inbox outside /specs and the planning overlay; content edits preserve identity and record the changed input revision.
- [ ] R3: Authors can list, inspect, edit, categorize, relate, defer, reject, merge, select for refinement, and resolve items; merged items retain discoverable redirects and source links.
- [ ] R4: Resolution distinguishes incorporation into new or existing specs, association with existing work, merge, rejection, and resolution without development; deferral is reversible.
- [ ] R5: An expanded or spec-incorporated item is not thereby implemented or verified resolved; execution remains in the overlay and improvement confirmation in feedback follow-up.
- [ ] R6: Supported CLI/agent operations expose capture, list, inspect, update, and disposition; UI capture/list/detail and refinement selection remain intended subsequent surfaces over the same records.
- [ ] R7: Inbox items and raw observations are excluded from canonical discovery and existing next-work recommendations unless selected work has canonical specs and explicit execution metadata.
- [ ] R8: Many items can contribute to one or more new or modified specs through F-0031; provenance does not require AI or feedback collection.

## Acceptance Criteria
- [ ] AC1: Creating an item with just title and description persists it without touching /specs or creating a planning entry for the item.
- [ ] AC2: An agent can capture and inspect an item through local tooling without AI credentials or pausing its main task for additional metadata.
- [ ] AC3: Editing, deferring, rejecting, merging, and resolving preserve identity or discoverable merge redirects and explain the disposition.
- [ ] AC4: Promoting a proposal updates spec links without asserting implementation or verified improvement.
- [ ] AC5: Ordinary canonical parsing and next-work output do not treat inbox records as specs or committed tasks.

## Dependencies
- F-0004

## Open Questions
- None

## Notes
Replaces Spec Seed capture with one generic Improvement Inbox. S-0601 and T-0601 retain their IDs under this owner. Record conventions and lifecycle are described in docs/idea-to-spec-and-feedback.md. Native UI is not required for the initial CLI/agent route.
