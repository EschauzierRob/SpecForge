# Expand Inbox Items into Reviewable Specification Changes

## ID
S-0602

## Type
Story

## Parent
F-0018

## Summary
As an author, I can use an external agent to expand selected inbox items into editable specification changes and repeat refinement without losing prior outcomes.

## Problem / Context
Expansion must generalize beyond one Feature while retaining attribution, editable content, and the existing human confirmation gate.

## Goals
- Produce appropriately scoped proposals.
- Retain source identity and repeat-expansion history.

## Non-goals
- Direct canonical saves from generation or native provider integration in the initial route.

## Requirements
- [ ] R1: An external agent uses selected inbox items, relevant existing specs, and canonical conventions to propose new or changed nodes at appropriate hierarchy levels.
- [ ] R2: The resulting F-0031 proposal identifies AI-generated contributions and assumptions, and remains editable before promotion.
- [ ] R3: Canonical writes require F-0031 review and explicit confirmation; authors can revise or reject generated content.
- [ ] R4: Source IDs and input revisions remain linked to the proposal and resulting specs through shared traceability, without changing an item to implemented merely because expansion succeeded.
- [ ] R5: Refining inputs and re-expanding creates a distinguishable new proposal attempt and retains earlier accepted links.

## Acceptance Criteria
- [ ] AC1: An external agent produces a new Story plus an existing Feature modification from an inbox item without immediately writing canonical files.
- [ ] AC2: Edits made during review appear in confirmed output, with source references discoverable from resulting specs.
- [ ] AC3: Re-expansion after input edits keeps the original item ID and prior promotion links.
- [ ] AC4: Invalid or unconfirmed generated content cannot advance an item to spec-incorporated.

## Dependencies
- F-0030
- F-0031

## Open Questions
- None

## Notes
Retained S-0602; review and save are delegated to the shared workflow rather than duplicated. An attempt reference need not imply a persistent draft revision subsystem.
