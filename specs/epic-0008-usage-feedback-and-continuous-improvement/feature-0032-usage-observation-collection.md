# Usage Observation Collection

## ID
F-0032

## Type
Feature

## Parent
E-0008

## Summary
Let agents and users record meaningful local SpecForge usage observations, including friction, missing support, and successful practices, with minimal overhead.

## Problem / Context
Usage projects need to retain experience before central analysis exists. Existing generated agent instructions are only created when absent, so consumer adoption requires an explicit upgrade path.

## Goals
- Capture facts and useful evidence without inventing detail.
- Support existing projects and distributed tooling.
- Keep primary development work uninterrupted.

## Non-goals
- Automatic transmission, mandatory reports, or investigating unrelated SpecForge work.
- Requiring source code, precise measurements, or aggregation before collection works.

## Requirements
- [ ] R1: Store versioned machine-readable observations under specforge/feedback/observations outside /specs and the planning overlay, with stable unique IDs, recording time, observed behavior, and relevant SpecForge capability or operation.
- [ ] R2: Optional context includes known runtime/tooling version, environment, category, expected behavior, practical impact, reproduction, selected evidence, workaround, and suggestion; unknown values remain absent or explicitly unknown.
- [ ] R3: Distinguish observed facts from interpretations and suggestions; capture CLI, instructions, validation, context, workflow, performance, missing support, and positive experiences without speculative or repetitive quota reporting.
- [ ] R4: Project-specific improvements belong in that project inbox; a reusable SpecForge lesson is recorded separately as an interpretation grounded in the local experience.
- [ ] R5: Agent guidance makes collection optional and secondary, forbids fabricated evidence, and directs agents to continue their assigned work rather than investigate or implement unrelated SpecForge changes.
- [ ] R6: Observations are inspectable and explicitly removable locally; retention and export selection are user-controlled, and logs, credentials, or proprietary context are not included by default.
- [ ] R7: New and existing consumers receive a documented way to adopt feedback instructions and tooling while preserving root AGENTS.md and customized files; customized or unsupported artifacts receive actionable guidance instead of replacement.
- [ ] R8: Source and distributed CLI expose compatible observation behavior and tooling capability/version information; absent optional tooling or logging failures do not block primary development.
- [ ] R9: Read-only sources refuse mutation and recommend recording through a writable local project; collection requires neither the generic inbox nor an analysis service.

## Acceptance Criteria
- [ ] AC1: An agent records an observation with only meaningful behavior and capability information plus system-generated identity/time, without supplying invented version or reproduction data.
- [ ] AC2: A positive handover practice and a CLI failure can both be inspected without automatically creating proposals.
- [ ] AC3: A previously bootstrapped project adopts new instructions through an explicit upgrade while customized instructions and root AGENTS.md remain preserved.
- [ ] AC4: Repeated upgrades are idempotent and source/distributed CLI agree on capture, inspection, and invalid input handling.
- [ ] AC5: Capture failure, missing optional tooling, and a session with nothing useful to report do not fail the main development workflow.
- [ ] AC6: Selected records can be inspected and removed without secretly transmitting content or requiring original source access.

## Dependencies
- F-0014
- F-0022

## Open Questions
- None

## Notes
The capture record concerns SpecForge usage; humans can contribute too. Retention uses explicit inspect/remove operations initially, without an automatic retention scheduler. Observation time is recording time unless actual event time is known. An unknown runtime version must not be inferred from this repository package version.
