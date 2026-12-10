# AI-Assisted Specification Expansion

## ID
F-0018

## Type
Feature

## Parent
E-0006

## Summary
Use one or more Improvement Inbox items to produce editable, attributable proposals for new or existing specifications without maintaining a separate Spec Seed entity.

## Problem / Context
The former Spec Seeds feature mixed capture, generation, and canonical promotion. Separating these responsibilities allows expansion to reuse the generic inbox and review process.

## Goals
- Assist specification development at appropriate hierarchy granularity.
- Support iterative refinement with focused existing-project context.
- Preserve a path to native expansion without making it an initial prerequisite.

## Non-goals
- A separate seed store or lifecycle.
- Unconfirmed canonical writes, mandatory provider integration, or a full draft comparison system.

## Requirements
- [ ] R1: Expansion accepts one or more F-0030 inbox items and their available context; it does not allocate parallel seed identities or storage.
- [ ] R2: Generated changes may create Epics, Features, Stories, or Tasks, update existing specs, or combine both, using valid parents and product dependencies.
- [ ] R3: Generated content includes relevant summaries, goals, requirements, acceptance criteria, hierarchy, optional decomposition, assumptions, and unresolved decisions; agents do not silently invent decisions or existing architecture.
- [ ] R4: AI-generated contributions are visibly attributable and editable in an F-0031 proposal; canonical promotion uses its shared review and confirmation process.
- [ ] R5: Authors can refine source items and repeat expansion while preserving item identity, previous promotion links, and the source revision used for each proposal.
- [ ] R6: Initial expansion is performed by an external coding agent through supported SpecForge operations and guidance, without an LLM API account.
- [ ] R7: Focused expansion context reuses existing parsing, composition, dependencies, and conventions; any missing context tooling is identified as new work reusable by other agent workflows.
- [ ] R8: Native UI-initiated expansion through a configured provider remains intended future functionality, with separate provider, credential, privacy, structured-output, cost, cancellation, retry, and recovery requirements before delivery.

## Acceptance Criteria
- [ ] AC1: An external agent expands two inbox items into an editable proposal combining a new Story and an existing Feature change without native credentials.
- [ ] AC2: Generated content is identifiable as AI-assisted, can be edited, and creates no canonical files before confirmed promotion.
- [ ] AC3: Refining an input and re-expanding preserves its ID and previously accepted links while exposing assumptions and unresolved questions.
- [ ] AC4: Expansion context contains selected source items and relevant canonical relationships, and identifies missing context instead of fabricating it.

## Dependencies
- F-0005
- F-0030
- F-0031

## Open Questions
- None

## Notes
Retains F-0018 identity and history. Capture/storage move to F-0030; review/promotion and canonical source-link discovery move to F-0031. Initial external expansion, later focused tooling, and future native expansion are separate delivery levels. Native delivery and draft version comparison do not gate initial acceptance.
