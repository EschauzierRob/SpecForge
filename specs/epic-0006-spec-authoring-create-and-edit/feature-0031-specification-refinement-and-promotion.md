# Specification Refinement and Promotion

## ID
F-0031

## Type
Feature

## Parent
E-0006

## Summary
Develop potential improvements into reviewable changes and promote confirmed content through shared canonical authoring safeguards regardless of its author.

## Problem / Context
Manual authors, external agents, and native generation need one transition from proposals to canonical requirements, including coherent edits spanning existing and new nodes.

## Goals
- Support many-to-many source-to-spec refinement.
- Make approval and write impact explicit.
- Preserve trustworthy provenance and failure outcomes.

## Non-goals
- A separate persistent draft revision service.
- Automatically committing implementation work or bypassing source write capabilities.

## Requirements
- [ ] R1: A proposal can use zero or more inbox items, including direct manual or external-agent authoring, and groups related new and modified canonical nodes as one reviewable change set.
- [ ] R2: Proposals remain outside /specs before approval and expose proposed content, create/update targets, hierarchy impact, contributor attribution, assumptions, and unresolved decisions for editing, rejection, or revision.
- [ ] R3: Promotion validates the proposed combined repository state using F-0021, not isolated draft files alone, and requires explicit human confirmation of that exact change set.
- [ ] R4: Source revisions are recorded for review; changes to involved source specs or inbox inputs require revalidation and renewed review rather than silently applying a stale approval.
- [ ] R5: F-0019 and F-0020 perform canonical creation/editing; failures cannot be reported as success or leave an unnoticed partially promoted set or falsely completed inbox disposition.
- [ ] R6: Traceability connects source item IDs and revisions to all successfully created or modified spec IDs, with reverse discovery through existing canonical Notes and the inbox linkage records.
- [ ] R7: Source linkage updates only follow confirmed persistence; failures or retries retain a recoverable, accurate outcome and do not duplicate spec links.
- [ ] R8: Repeat refinement preserves earlier accepted links and can enrich existing specs without requiring new nodes or AI.
- [ ] R9: CLI/external-agent preparation and a documented explicit review procedure suffice initially; UI refinement later uses the same contract.

## Acceptance Criteria
- [ ] AC1: A human-authored proposal combining two inbox items, a new Story/Task, and an existing Feature edit can be reviewed and validated as one set.
- [ ] AC2: Unconfirmed, rejected, invalid, or stale proposals leave canonical content and incorporation links unchanged.
- [ ] AC3: A simulated failure after part of a write cannot present successful promotion; partial effects are recovered or explicitly identified with completion links withheld.
- [ ] AC4: After successful promotion, each source item reveals its spec outcomes and each resulting spec reveals the source items through Notes without new canonical sections.
- [ ] AC5: Proposal acceptance does not set implementation status to done.

## Dependencies
- F-0030
- F-0019
- F-0020
- F-0021

## Open Questions
- None

## Notes
Use lightweight review artifacts such as a patch plus source/target metadata; no mandatory persistent draft management subsystem. Initial promotion supports creates and content updates; deletion and relocation are separate authoring concerns. A documented external-agent procedure must honor the same confirmation, validation, failure, and provenance requirements as future native operations.
