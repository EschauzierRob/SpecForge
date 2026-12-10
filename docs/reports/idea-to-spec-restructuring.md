# Idea-to-Spec and Continuous Improvement: Restructuring Report

Specification-only change for SL-0006. No product operations, consumer upgrades, native AI integration, or product acceptance scenarios have been implemented or executed by this change. Product overlay entries remain backlog.

## Original and revised responsibility

F-0018 formerly owned lightweight Spec Seeds, dedicated seed storage, AI Feature expansion, editable drafts, confirmation, and traceability. It retains its ID as AI-Assisted Specification Expansion. F-0030 owns the generic Improvement Inbox; F-0031 owns author-independent review and promotion; F-0032/F-0033 connect usage observations to improvements and later usage confirmation. S-0601/T-0601 move to F-0030; S-0602/T-0602 retain expansion ownership. No parallel seed store is introduced.

## Resulting hierarchy and changed artifacts

E-0006 owns F-0018, F-0019, F-0020, F-0021, F-0030, and F-0031. E-0008 owns F-0032 and F-0033. Existing authoring stories S-0603 through S-0608 remain under their existing features. The inventory includes separate Story/Task artifacts rather than embedded child specs.

| ID | Change | Canonical file |
| --- | --- | --- |
| E-0006 | Modified | epic-0006-spec-authoring-create-and-edit/epic.md |
| F-0018 | Renamed/restructured; ID retained | epic-0006-spec-authoring-create-and-edit/feature-0018-ai-assisted-specification-expansion.md |
| F-0030 | Created | epic-0006-spec-authoring-create-and-edit/feature-0030-improvement-inbox.md |
| F-0031 | Created | epic-0006-spec-authoring-create-and-edit/feature-0031-specification-refinement-and-promotion.md |
| S-0601 | Renamed/restructured; ID retained | epic-0006-spec-authoring-create-and-edit/story-0601-capture-and-manage-improvement-inbox-items.md |
| T-0601 | Renamed/restructured; ID retained | epic-0006-spec-authoring-create-and-edit/task-0601-specify-inbox-records-and-lifecycle-boundaries.md |
| S-0602 | Renamed/restructured; ID retained | epic-0006-spec-authoring-create-and-edit/story-0602-expand-inbox-items-into-reviewable-specification-changes.md |
| T-0602 | Renamed/restructured; ID retained | epic-0006-spec-authoring-create-and-edit/task-0602-specify-expansion-inputs-and-shared-review-handoff.md |
| S-0609 | Created | epic-0006-spec-authoring-create-and-edit/story-0609-use-the-inbox-through-human-and-agent-surfaces.md |
| T-0609 | Created | epic-0006-spec-authoring-create-and-edit/task-0609-implement-local-inbox-operations-and-integration.md |
| S-0610 | Created | epic-0006-spec-authoring-create-and-edit/story-0610-review-and-promote-a-coherent-specification-proposal.md |
| T-0610 | Created | epic-0006-spec-authoring-create-and-edit/task-0610-implement-shared-proposal-review-and-promotion.md |
| S-0611 | Created | epic-0006-spec-authoring-create-and-edit/story-0611-trace-sources-to-specification-outcomes.md |
| T-0611 | Created | epic-0006-spec-authoring-create-and-edit/task-0611-implement-source-and-outcome-linkage.md |
| S-0612 | Created | epic-0006-spec-authoring-create-and-edit/story-0612-prepare-focused-reusable-expansion-context.md |
| T-0612 | Created | epic-0006-spec-authoring-create-and-edit/task-0612-implement-focused-context-preparation.md |
| E-0008 | Created | epic-0008-usage-feedback-and-continuous-improvement/epic.md |
| F-0032 | Created | epic-0008-usage-feedback-and-continuous-improvement/feature-0032-usage-observation-collection.md |
| F-0033 | Created | epic-0008-usage-feedback-and-continuous-improvement/feature-0033-feedback-exchange-analysis-and-follow-up.md |
| S-0811 | Created | epic-0008-usage-feedback-and-continuous-improvement/story-0811-record-and-inspect-local-usage-observations.md |
| T-0811 | Created | epic-0008-usage-feedback-and-continuous-improvement/task-0811-implement-local-observation-records-and-operations.md |
| S-0812 | Created | epic-0008-usage-feedback-and-continuous-improvement/story-0812-adopt-feedback-guidance-in-existing-projects.md |
| T-0812 | Created | epic-0008-usage-feedback-and-continuous-improvement/task-0812-implement-consumer-feedback-adoption-and-cli-parity.md |
| S-0813 | Created | epic-0008-usage-feedback-and-continuous-improvement/story-0813-exchange-selected-feedback-across-projects.md |
| T-0813 | Created | epic-0008-usage-feedback-and-continuous-improvement/task-0813-implement-selected-feedback-export-and-idempotent-import.md |
| S-0814 | Created | epic-0008-usage-feedback-and-continuous-improvement/story-0814-analyze-observations-into-existing-or-new-inbox-proposals.md |
| T-0814 | Created | epic-0008-usage-feedback-and-continuous-improvement/task-0814-deliver-agent-assisted-feedback-processing-workflow.md |
| S-0815 | Created | epic-0008-usage-feedback-and-continuous-improvement/story-0815-retest-delivered-improvements-in-usage-projects.md |
| T-0815 | Created | epic-0008-usage-feedback-and-continuous-improvement/task-0815-implement-improvement-follow-up-and-verify-the-complete-loop.md |
| F-0019 | Modified | epic-0006-spec-authoring-create-and-edit/feature-0019-canonical-spec-creation-and-placement.md |
| F-0020 | Modified | epic-0006-spec-authoring-create-and-edit/feature-0020-canonical-spec-editing-and-save-refresh.md |
| F-0021 | Modified | epic-0006-spec-authoring-create-and-edit/feature-0021-authoring-validation-and-safe-write-guardrails.md |
| S-0606 | Modified | epic-0006-spec-authoring-create-and-edit/story-0606-refresh-workspace-after-canonical-save.md |
| S-0607 | Modified | epic-0006-spec-authoring-create-and-edit/story-0607-block-invalid-authoring-states-before-save.md |
| S-0608 | Modified | epic-0006-spec-authoring-create-and-edit/story-0608-review-write-impact-before-persisting-spec-changes.md |
| T-0606 | Modified | epic-0006-spec-authoring-create-and-edit/task-0606-specify-save-transaction-and-post-save-refresh-behavior.md |
| T-0607 | Modified | epic-0006-spec-authoring-create-and-edit/task-0607-specify-authoring-validation-rules-and-error-presentation.md |
| T-0608 | Modified | epic-0006-spec-authoring-create-and-edit/task-0608-specify-write-preview-and-parent-reassignment-safeguards.md |

## Existing seed requirement and acceptance mapping

Every original requirement and acceptance criterion in F-0018, S-0601, S-0602, T-0601, and T-0602 is mapped below. Requirement numbers in the destination refer to the revised specs. The original clause is preserved here for review; this report does not make it an additional canonical requirement.

| Original clause | Original intent | Revised owner/clauses | Disposition and rationale |
| --- | --- | --- | --- |
| F-0018 R1 | Users can create a Spec Seed with required title and short description plus optional context. | F-0030 R1; S-0601 R1 | Retained or generalized; owner clarified. |
| F-0018 R2 | Seeds are stored separately from canonical specs, with unique IDs, in a dedicated seed location that does not pollute `/specs`. | F-0030 R2; T-0601 R1/R3 | Retained or generalized; owner clarified. |
| F-0018 R3 | Users can trigger “Expand seed into feature,” and the system generates a draft containing feature summary, requirements, acceptance criteria, and optional story/task breakdown. | F-0018 R2/R3; S-0602 R1 | Retained or generalized; owner clarified. |
| F-0018 R4 | Generated drafts are clearly marked AI-generated, editable before save, and require explicit user confirmation before writing to `/specs`. | F-0018 R4; F-0031 R2/R3 | Retained or generalized; owner clarified. |
| F-0018 R5 | Traceability is preserved bidirectionally: generated specs reference source seed ID and seed records track expansion status. | F-0031 R6; S-0611 R1/R2 | Bidirectional lineage retained; expanded-on-save becomes spec incorporation, separately from execution and usage verification. |
| F-0018 R6 | Users can iteratively refine seeds and re-run expansion; version comparison is documented as a future extension. | F-0018 R5; S-0602 R5 | Retained or generalized; owner clarified. |
| F-0018 AC1 | A user can create a seed in seconds using only title and short description. | F-0030 AC1/AC2 | Retained or generalized; owner clarified. |
| F-0018 AC2 | A saved seed can be expanded into a complete feature draft in canonical structure. | F-0018 AC1; S-0602 AC1 | Retained or generalized; owner clarified. |
| F-0018 AC3 | The generated draft is editable and visibly AI-generated before save. | F-0018 AC2; S-0602 AC2 | Retained or generalized; owner clarified. |
| F-0018 AC4 | Saving the confirmed draft writes canonical spec files into `/specs` with seed traceability metadata. | F-0031 AC4; S-0611 AC1 | Retained or generalized; owner clarified. |
| F-0018 AC5 | A seed can be refined and re-expanded without losing prior expansion status. | F-0018 AC3; S-0602 AC3 | Retained or generalized; owner clarified. |
| S-0601 R1 | Seed creation requires title and short description, with optional context. | S-0601 R1 | Retained or generalized; owner clarified. |
| S-0601 R2 | Seed IDs are unique and seed records persist in a dedicated seed storage location. | S-0601 R2; T-0601 R1 | Retained or generalized; owner clarified. |
| S-0601 R3 | Seed metadata includes expansion status (`not-started` or `expanded`). | S-0601 R3/R4; F-0030 R5 | Expansion-only status superseded by inbox disposition plus separate expansion history; generation is not implementation. |
| S-0601 R4 | Users can edit seed content and re-save without converting to canonical specs. | S-0601 R2/R4 | Retained or generalized; owner clarified. |
| S-0601 AC1 | Creating a seed does not create files under `/specs`. | S-0601 AC1 | Retained or generalized; owner clarified. |
| S-0601 AC2 | Seed list/detail views can display seed title, ID, and expansion status. | S-0601 AC1; F-0030 R6 | Expansion-only status superseded by inbox disposition plus separate expansion history; generation is not implementation. |
| S-0601 AC3 | Updating seed text keeps the same seed ID and auditably changes the content used for future expansion. | S-0601 AC2 | Retained or generalized; owner clarified. |
| S-0602 R1 | Expansion generates a feature draft with summary, requirements, and acceptance criteria, plus optional stories/tasks. | S-0602 R1; F-0018 R2/R3 | Retained or generalized; owner clarified. |
| S-0602 R2 | Generated draft is visibly labeled AI-generated and remains editable prior to save. | S-0602 R2 | Retained or generalized; owner clarified. |
| S-0602 R3 | Save action requires explicit confirmation and writes only confirmed content to `/specs`. | S-0602 R3; F-0031 R3 | Retained or generalized; owner clarified. |
| S-0602 R4 | Generated canonical artifacts include seed reference metadata, and seed status updates to `expanded` upon successful save. | S-0602 R4; F-0031 R6/R7 | Bidirectional lineage retained; expanded-on-save becomes spec incorporation, separately from execution and usage verification. |
| S-0602 R5 | Users can re-run expansion after editing the seed, producing a new draft iteration. | S-0602 R5 | Retained or generalized; owner clarified. |
| S-0602 AC1 | Triggering expansion from a seed produces a draft without immediately writing canonical files. | S-0602 AC1 | Retained or generalized; owner clarified. |
| S-0602 AC2 | User edits to generated draft are persisted in the final saved spec output. | S-0602 AC2 | Retained or generalized; owner clarified. |
| S-0602 AC3 | Saved feature artifact references originating seed ID. | F-0031 AC4; S-0611 AC1 | Retained or generalized; owner clarified. |
| S-0602 AC4 | Re-expansion after seed refinement produces a new draft while keeping seed identity stable. | S-0602 AC3 | Retained or generalized; owner clarified. |
| T-0601 R1 | Documentation specifies seed schema (`id`, `title`, `description`, optional `context`, `status`, timestamps as needed). | T-0601 R1 | Retained or generalized; owner clarified. |
| T-0601 R2 | Documentation defines allowed status values and transitions. | T-0601 R2 | Retained or generalized; owner clarified. |
| T-0601 R3 | Documentation explicitly forbids seed file placement under `/specs`. | T-0601 R3 | Retained or generalized; owner clarified. |
| T-0601 AC1 | Seed storage contract is unambiguous enough to implement without directory interpretation gaps. | T-0601 AC2 | Retained or generalized; owner clarified. |
| T-0601 AC2 | Status lifecycle includes at minimum `not-started` and `expanded`. | T-0601 AC1; S-0601 R3/R4 | Expansion-only status superseded by inbox disposition plus separate expansion history; generation is not implementation. |
| T-0602 R1 | Flow spec defines trigger action (`Expand seed into feature`) and expected generated sections. | T-0602 R1/R2 | Retained or generalized; owner clarified. |
| T-0602 R2 | Flow spec requires editable draft state and explicit user confirmation gate before write. | T-0602 R3; F-0031 R2/R3 | Retained or generalized; owner clarified. |
| T-0602 R3 | Traceability rules define where originating seed ID is stored in generated canonical artifacts. | T-0602 R3; S-0611 R2 | Retained or generalized; owner clarified. |
| T-0602 R4 | Re-expansion behavior after seed refinement is documented, including status handling. | T-0602 R4 | Retained or generalized; owner clarified. |
| T-0602 AC1 | Review flow prevents unconfirmed generated content from being saved to `/specs`. | T-0602 AC1; F-0031 R3 | Retained or generalized; owner clarified. |
| T-0602 AC2 | Saved generated specs include seed linkage discoverable during ingest. | T-0602 AC2; S-0611 R2 | Canonical source discovery retained through existing Notes and inbox links; no new ingest schema. |
| T-0602 AC3 | Re-expansion behavior is documented clearly enough to guide future comparison support. | T-0602 AC3 | Retained or generalized; owner clarified. |

## Other modified intent

- E-0006 retains create/edit/UI requirements and adds idea capture, proposal review, and state separation. Its previous filename-shaped ID wording is corrected to E/F/S/T-####.
- F-0019/F-0020 retain canonical persistence ownership and add reuse by proposal and external-agent paths. F-0021 and its affected child specs add combined-state validation, stale-review checks, source capability checks, and visible multi-file failure outcomes.
- S-0606/T-0606 distinguish persistence failure from refresh failure; S-0607/T-0607 cover combined-state checks; S-0608/T-0608 extend review from target metadata to actual proposal content without mandating a new diff UI.
- Existing seed child IDs are retained despite title/path changes. The seed-specific storage path and binary status model are explicitly superseded; source identity, iterative refinement, human confirmation, editable generation, optional decomposition, and reverse discovery are retained.

## Composition and dependency boundaries

F-0030 can deliver without feedback or AI. F-0032 can collect without inbox, aggregation, or promotion. F-0033 transfer can deliver before its inbox analysis and follow-up increments. F-0018 composes with F-0030/F-0031; F-0031 reuses F-0019/F-0020/F-0021. Existing parsing/composition supply context primitives; a dedicated context package is new work. Execution slices supply implementation evidence, while later usage confirmation is separate. Conditional relationships and staged delivery are detailed in docs/idea-to-spec-and-feedback.md.

## Reuse and current implementation state

| Capability | State before this change | Reuse or remaining work |
| --- | --- | --- |
| Canonical parse/compose/validate | Implemented; baseline 126 nodes, zero diagnostics/findings | Reuse validation and relationships; do not assume semantic conflict detection is automatic |
| Distributed CLI and bootstrap | Implemented for existing operations | Add future inbox/observation operations and explicit instruction adoption; existing instruction files are currently created only when absent |
| Execution slices and evidence | Implemented | Reference existing evidence and provenance; keep usage follow-up separate |
| F-0019/F-0020/F-0021 authoring | Specified, backlog | Shared future authoring contracts, not an already implemented proposal engine |
| F-0018 Spec Seeds | Specified; no seed implementation found | Restructure specs; no runtime seed migration is claimed or invented |
| F-0027 Git sources | Specified, backlog | Respect intended read-only source boundary without making Git acquisition a dependency |
| Focused expansion context, inbox, feedback, promotion | New or restructured specs | Future work; documented external-agent route precedes complete UI/native AI |

## Delivery and future direction

Deliver inbox and observation capture/adoption early, then explicit transfer and agent-assisted enrichment, shared refinement/promotion, and manual later-use confirmation. These together establish the first complete loop. Focused reusable context tooling and richer UI follow; native UI-triggered LLM expansion remains intended later work. No separate LLM or semantic analysis service is required initially.

Future opportunities retained: semantic deduplication, automated cross-project patterns, impact/frequency analysis, version-aware regression detection, automated enrichment, draft comparison, native expansion, and improvement analytics. Manual verification of original friction is part of the first loop rather than postponed to analytics.

## Assumptions and deliberate trade-offs

- Use Improvement Inbox rather than Feature Inbox to cover bugs, debt, documentation, questions, and positive-derived ideas.
- Human confirmation concerns the exact reviewed canonical proposal; capturing observations or inbox proposals is not an implementation commitment.
- Use local versioned machine-readable records and explicit selected export/import. No central telemetry, complete-source access, or mandatory scoring.
- Inbox lifecycle and input/proposal history replace not-started/expanded; executed, incorporated, and verified are separate concepts.
- Initial creates/content updates do not add spec deletion or relocation. Existing direct UI authoring intent remains, while complete UI coverage is not an initial-route gate.
- Full native provider design and advanced draft comparison remain later design work; they do not block current contracts.
- Existing consumer instructions need an explicit adoption route; this change specifies it and does not silently upgrade any consumer.
- No runtime migration is required for an unimplemented seed store. If downstream seed data is discovered, migration must be reviewed before replacing it.
- Feedback Stories and Tasks use S/T-0811 through S/T-0815 because S-0801 through S-0803 already belong to Git-backed access. Those existing IDs and their overlay metadata are preserved.
- S-0608's former preview-content question is resolved in favor of reviewing actual proposed changes; no dedicated diff-rendering subsystem is required. E-0006's multi-file question is resolved for coherent reviewed proposals, while existing detailed ID-allocation questions remain with their authoring owners.

## Validation results

Baseline commit: `f4dfb8ca5a5c6e6631a1347622e3beb88d5792f3`. Its source CLI parsed/composed 126 canonical nodes and five slices with zero diagnostics/findings. The revised hierarchy has 149 unique canonical nodes: 23 new nodes and 15 revised existing nodes, for 38 changed target IDs. Five renamed artifacts retain their canonical IDs.

| Check | Result |
| --- | --- |
| Source CLI `node --experimental-strip-types ./src/cli.ts parse .` | Pass: 149 nodes; zero parser diagnostics |
| Source CLI `node --experimental-strip-types ./src/cli.ts compose .` | Pass: 149 nodes, six slices; zero parser/composition diagnostics |
| Source CLI `node --experimental-strip-types ./src/cli.ts validate .` | Pass: zero findings |
| Distributed CLI `node ./specforge/tools/specforge-cli.mjs parse .` | Exit 0; 153 nodes; two pre-existing parser errors on `specs/README.md` |
| Distributed CLI `node ./specforge/tools/specforge-cli.mjs compose .` | Exit 0; same two parser errors and 29 pre-existing `duplicate-overlay-entry` warnings |
| Distributed CLI `node ./specforge/tools/specforge-cli.mjs validate .` | Exit 0; zero findings; this does not establish a clean distributed parse |
| Original-clause and reference audit | Pass: all 39 original seed requirements/acceptance criteria have exactly one mapping row and their destination clauses exist |
| Structure and metadata audit | Pass: 38 target IDs have canonical sections, valid references, child decomposition, synchronized dependencies, and backlog metadata |
| Preservation and change-boundary audit | Pass: unrelated overlay entries and the five historical slices match HEAD; only specs, documentation, and the development overlay changed |
| Whitespace check | `git -c core.autocrlf=false diff --check` passes |

The distributed CLI was also executed against an isolated copy of the HEAD specs and metadata. It parsed/composed 130 nodes before this change and 153 after it; all parser and composition diagnostic objects match the baseline exactly. Its broad discovery includes templates and `specs/README.md`; the source CLI excludes those from canonical discovery. There is no new distributed diagnostic, and source/distributed parser parity is not claimed. Current distributed diagnostics are recorded as pre-existing toolchain limitations rather than repaired through an unrelated runtime change.

SL-0006 records an explicit evidence-threshold decision: replace the initial assumption of clean distributed parsing with clean source checks plus an isolated-HEAD comparison proving no introduced distributed diagnostics. The original intent to record both toolchains and preserve a specification-only change is retained.

The one-off Node audit also verified original clause text against HEAD, actual destination clause existence, unchanged unrelated overlay entries, unique IDs, canonical section completeness, hierarchy decomposition, and allowed changed-file locations. Its temporary script and isolated baseline copy were removed after use. Runtime tests and UI builds were not run because runtime/UI code is unchanged. The future product acceptance scenarios in the workflow contract are specified, not executed or reported as implemented.
