# Implement Consumer Feedback Adoption and CLI Parity

## ID
T-0812

## Type
Task

## Parent
S-0812

## Summary
Implement an explicit feedback-capability upgrade and concise distributed agent guidance.

## Problem / Context
Existing projects are the intended feedback source, so safe adoption is part of delivery rather than a documentation afterthought.

## Goals
- Preserve customizations and repeated-run stability.
- Exercise the distributed consumer path.

## Non-goals
- Automatic replacement of user-managed instructions.

## Requirements
- [ ] R1: Add the explicit managed upgrade/adoption route with supported capability reporting and guidance for preserved artifacts.
- [ ] R2: Distribute optional capture guidance and supported observation/inbox operations consistently with source CLI.
- [ ] R3: Report failures and skipped customizations without making feedback a mandatory development precondition.

## Acceptance Criteria
- [ ] AC1: Consumer fixtures cover missing files, trusted managed artifacts, customized files, unknown/future tooling, read-only sources, and repeated upgrade.
- [ ] AC2: Source/distributed CLI parity checks cover capture, inspect, invalid records, and no fabricated metadata.

## Dependencies
- T-0811
- F-0014
- F-0022

## Open Questions
- None

## Notes
Inbox operation parity is added when T-0609 is available; feedback collection remains independently deliverable.
