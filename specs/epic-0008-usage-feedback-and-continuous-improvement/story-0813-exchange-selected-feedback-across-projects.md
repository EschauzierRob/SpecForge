# Exchange Selected Feedback across Projects

## ID
S-0813

## Type
Story

## Parent
F-0033

## Summary
As a maintainer, I can transfer inspected observations into the SpecForge development project without exposing a complete source project.

## Problem / Context
Portable, explicit transfer makes existing projects a practical source of evidence while avoiding implicit telemetry.

## Goals
- Retain source identity across copies.
- Handle duplicates and conflicts predictably.

## Non-goals
- Source repository access requirements or background synchronization.

## Requirements
- [ ] R1: Export explicitly selected and inspected observations in a versioned package with portable provenance and no implicit source/log collection.
- [ ] R2: Import into a selected writable project preserves identity and treats repeated identical records as already imported.
- [ ] R3: Same-ID conflicting content and unsupported versions are reported without silent overwrite or a success claim for rejected records.
- [ ] R4: Inspection/removal explains that local deletion does not delete already exported/imported copies and retains understandable unresolved references.

## Acceptance Criteria
- [ ] AC1: Two imports of one selected package produce one observation, while distinct similar observations remain distinct.
- [ ] AC2: Import succeeds without access to the originating project and never uses an absolute local path as its durable source identity.
- [ ] AC3: Conflicts, unsupported packages, and read-only destinations produce actionable outcomes without silent data loss.

## Dependencies
- F-0032

## Open Questions
- None

## Notes
Use a local export artifact and explicit import; source aliases may conceal proprietary project names.
