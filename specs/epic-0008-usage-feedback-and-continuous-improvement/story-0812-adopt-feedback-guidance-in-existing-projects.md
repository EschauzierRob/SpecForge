# Adopt Feedback Guidance in Existing Projects

## ID
S-0812

## Type
Story

## Parent
F-0032

## Summary
As a maintainer, I can explicitly update an existing consumer to feedback-capable tooling and guidance while retaining local customization.

## Problem / Context
Current bootstrap creates missing instruction files but does not refresh existing instructions; changing only its template would miss existing users.

## Goals
- Provide safe explicit adoption.
- Keep source and distributed operations compatible.

## Non-goals
- Overwriting user-managed files or requiring global installations.

## Requirements
- [ ] R1: Expose supported operation/version information and a documented explicit upgrade/adoption route for instructions and local CLI artifacts.
- [ ] R2: Preserve existing root AGENTS.md and customized instructions/tooling; trusted managed artifacts may upgrade, while customized, unknown, or future artifacts receive reviewable guidance.
- [ ] R3: Feedback guidance is short, optional, distinguishes project ideas from SpecForge observations, and prohibits unrelated investigation, fabricated facts, quotas, and repetitive reporting.
- [ ] R4: Repeated adoption is idempotent and distributed operations agree with source CLI for supported inbox and feedback operations.

## Acceptance Criteria
- [ ] AC1: A previously bootstrapped project receives actionable feedback adoption without overwriting root AGENTS.md or a customized instruction file.
- [ ] AC2: A second upgrade makes no further changes and customized/unsupported artifacts remain intact with an explanation.
- [ ] AC3: Source and generated CLI fixtures agree on minimal capture, inspection, invalid input, and optional logging failure behavior.

## Dependencies
- F-0014
- F-0022

## Open Questions
- None

## Notes
Scope is a future explicitly invoked upgrade, not changing current bootstrap behavior during specification development.
