# Use the Inbox through Human and Agent Surfaces

## ID
S-0609

## Type
Story

## Parent
F-0030

## Summary
As a user or coding agent, I can use the same project inbox through supported local operations and later UI surfaces.

## Problem / Context
A useful inbox cannot depend on native AI or require agents to interrupt their assigned development work.

## Goals
- Expose a small reusable operation contract.
- Preserve parity across distributed tooling.

## Non-goals
- Requiring complete UI delivery before agents can capture ideas.

## Requirements
- [ ] R1: Provide capture, list, inspect, update, and disposition operations with machine-readable results containing stable item identity and actionable errors.
- [ ] R2: Document project-idea capture separately from SpecForge usage observations and make optional capture non-blocking for the main agent task.
- [ ] R3: CLI and later UI operations address the same records and respect source write capabilities; read-only sources cannot be mutated.
- [ ] R4: Distributed local tooling exposes supported operation availability, with an explicit upgrade path when an older consumer lacks inbox operations.

## Acceptance Criteria
- [ ] AC1: An agent captures and subsequently inspects a minimal idea without specifying acceptance criteria, canonical parents, or an AI provider.
- [ ] AC2: A read-only source refuses inbox writes before changing repository content.
- [ ] AC3: An older consumer gets actionable upgrade guidance rather than silently losing a captured idea.

## Dependencies
- S-0601
- F-0022

## Open Questions
- None

## Notes
UI capture, list/detail, and selection are later increments over the same operation contract.
