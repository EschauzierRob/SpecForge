# Implement Focused Context Preparation

## ID
T-0612

## Type
Task

## Parent
S-0612

## Summary
Expose reusable context preparation using selected inbox items and existing canonical relationships.

## Problem / Context
Agents currently have parsing/composition primitives but no dedicated expansion context package contract.

## Goals
- Make selected context portable and inspectable.
- Avoid duplicate context infrastructure.

## Non-goals
- Semantic search services or native generation.

## Requirements
- [ ] R1: Build context from existing parse/compose results and explicit selections, retaining IDs, revisions, conventions, relationships, and omissions.
- [ ] R2: Expose an agent-facing result reusable outside expansion and document its supported limits.

## Acceptance Criteria
- [ ] AC1: A relevant existing Feature and its selected child relationships can be packaged with inbox inputs without unrelated project content.
- [ ] AC2: Unknown or omitted context is visible and no credentials or provider are needed.

## Dependencies
- T-0609
- F-0005
- F-0006

## Open Questions
- None

## Notes
Future Level 2 implementation, not a prerequisite for initial external-agent expansion.
