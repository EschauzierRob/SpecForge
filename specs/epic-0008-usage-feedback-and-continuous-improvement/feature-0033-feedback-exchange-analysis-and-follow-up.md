# Feedback Exchange Analysis and Follow-up

## ID
F-0033

## Type
Feature

## Parent
E-0008

## Summary
Transfer selected observations, interpret them into generic inbox proposals, and reconnect delivered improvements to later usage evidence.

## Problem / Context
A local log alone does not connect usage projects to SpecForge development, and implemented work alone does not prove that the original friction disappeared.

## Goals
- Provide explicit portable transfer and idempotent import.
- Turn evidence into proportionate proposals.
- Support qualitative verification after delivery.

## Non-goals
- Automatic telemetry, mandatory cross-project recurrence, or a separate proposal backlog.
- Automated semantic clustering services, scoring models, or comprehensive analytics.

## Requirements
- [ ] R1: Users select and inspect records for export; a versioned portable package contains only selected observations and necessary provenance, with no implicit export of repository content, credentials, or complete logs.
- [ ] R2: Import into a chosen writable development project preserves observation identity and source provenance; repeated import of the same record adds no duplicate and same-ID conflicting content is reported without silent overwrite.
- [ ] R3: Provenance uses a portable source identity or alias rather than a local absolute path; source access is optional and unavailable evidence is reported as unavailable.
- [ ] R4: Existing agents can inspect and group observations, distinguish facts from inferred patterns, and create or enrich F-0030 inbox items; related existing specs can be referenced without forcing new work.
- [ ] R5: Technical import deduplication remains distinct from separate similar experiences and semantic clustering; frequency, impact, severity, confidence, reproducibility, and breadth are separate considerations without required scoring.
- [ ] R6: Keep raw observations distinguishable from proposals, retain their references and analysis rationale, and allow positive findings to inform decisions without generating new work.
- [ ] R7: Trace selected observations through inbox disposition, F-0031 specification outcomes, and existing execution slices without converting raw feedback into canonical work automatically.
- [ ] R8: Follow-up identifies the original issue, related change, and delivered SpecForge/tooling version when known; later usage records resolved, partially resolved, still present, or not retested, with actual evidence or an explicit absence of evidence.
- [ ] R9: Reuse requiredEvidence/observedEvidence and existing provenance conventions for execution validation while keeping later usage confirmation separate from slice closure; absent commit/report provenance cannot be represented as verified external execution evidence.
- [ ] R10: Inspect/remove and retention behavior distinguishes source records from exported/imported copies and reports retained references without implying remote deletion.

## Acceptance Criteria
- [ ] AC1: A selected package from a usage project imports twice into SpecForge with one stored observation and stable provenance, without access to the source repository.
- [ ] AC2: Two distinct observations of similar behavior remain separately identifiable even when an agent groups them into one existing inbox item.
- [ ] AC3: A conflicting same-ID import is reported and preserves the previously inspected record.
- [ ] AC4: An agent enriches an existing proposal with evidence and reasoning while raw observations remain inspectable; a positive observation can be retained without a proposal.
- [ ] AC5: The full route supports an existing-spec change and records later usage confirmation independently of a validated implementation slice.
- [ ] AC6: A record can remain not retested, and renewed friction can be captured without rewriting historical evidence or requiring quantitative measurement.

## Dependencies
- F-0032
- F-0030
- F-0023

## Open Questions
- None

## Notes
Transfer and agent-assisted aggregation deliver value before promotion UI exists. Follow-up to canonical changes composes with F-0031 and does not make collection depend on it. Export/import is manual and local-first; autonomous collection across projects is future work.
