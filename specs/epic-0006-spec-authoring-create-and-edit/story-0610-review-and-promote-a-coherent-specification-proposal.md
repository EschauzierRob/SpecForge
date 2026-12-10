# Review and Promote a Coherent Specification Proposal

## ID
S-0610

## Type
Story

## Parent
F-0031

## Summary
As a reviewer, I can inspect, edit, validate, and explicitly approve a coherent set of new and modified specifications.

## Problem / Context
The transition to canonical content must be equally safe for manual, external-agent, and native-generated proposals.

## Goals
- Review exact content and target impact.
- Detect stale inputs and expose failure accurately.

## Non-goals
- A persistent draft service, automatic approval, deletion, or relocation support.

## Requirements
- [ ] R1: Present proposed content and create/update targets with hierarchy impact, attribution, assumptions, and unresolved decisions before confirmation.
- [ ] R2: Validate the combined proposed repository and check reviewed input revisions again before applying the confirmed set.
- [ ] R3: Reject, revise, or re-review stale proposals without mutating canonical files or completing source dispositions.
- [ ] R4: Use shared authoring safeguards and report the exact applied, unapplied, or recovered outcome of a failed multi-file operation.
- [ ] R5: The initial documented external-agent procedure requires a final inspection of actual files and links before declaring success.

## Acceptance Criteria
- [ ] AC1: A coherent proposal creating a Story and its Task and updating their Feature passes combined hierarchy validation.
- [ ] AC2: An existing-spec or source-item change after review invalidates stale approval until renewed review.
- [ ] AC3: An injected intermediate failure is visibly incomplete or recovered and does not mark its sources incorporated.
- [ ] AC4: A manually authored proposal uses the same confirmation and validation gate as an AI-assisted proposal.

## Dependencies
- F-0019
- F-0020
- F-0021

## Open Questions
- None

## Notes
The initial review artifact can be a patch with source/target metadata outside /specs. No unapproved placeholders are canonical.
