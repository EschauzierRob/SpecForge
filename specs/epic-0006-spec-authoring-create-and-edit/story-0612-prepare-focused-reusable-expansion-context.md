# Prepare Focused Reusable Expansion Context

## ID
S-0612

## Type
Story

## Parent
F-0018

## Summary
As an agent, I can obtain relevant source items and canonical context without loading the complete project indiscriminately.

## Problem / Context
Context preparation should reduce recurring effort and help other agent workflows as well as expansion.

## Goals
- Reuse canonical parsing and composition.
- Make context selection and gaps explainable.

## Non-goals
- A separate context engineering service or mandatory token measurements.

## Requirements
- [ ] R1: Select inbox items and relevant canonical nodes, hierarchy, dependencies, conventions, constraints, and related requirements for a focused context package.
- [ ] R2: Expose what was selected, its source revisions, and known gaps without claiming complete architecture understanding.
- [ ] R3: Reuse available repository operations; identify new extraction tooling as separately delivered support rather than assuming it already exists.

## Acceptance Criteria
- [ ] AC1: A focused context package contains the selected idea and relevant existing nodes without requiring every source file.
- [ ] AC2: A reviewer can identify selected revisions and missing information, and another agent workflow can reuse the context interface.

## Dependencies
- F-0005
- F-0006
- F-0030

## Open Questions
- None

## Notes
Level 2 increment after basic external-agent expansion. Context selection starts with explicit selection and relationships, not mandatory semantic retrieval.
