# Roadmap

## v0.1 — Spec and Planning Scaffold (Current)

Deliverables:
- repository structure for specs and overlay
- architecture and model documentation
- spec templates and initial epic/feature/story/task decomposition
- example overlay schema and data

Outcome:
- implementation-ready planning baseline

## v0.2 — Local Ingestion Skeleton

Goals:
- implement local repository loader
- implement markdown spec discovery and baseline parser
- output canonical model JSON snapshot for debugging

## v0.3 — Overlay Composition Skeleton

Goals:
- load overlay JSON
- compose canonical + overlay runtime objects
- emit composition diagnostics

## v0.4 — Validation Engine MVP

Goals:
- implement core validation rules V-001..V-007 and V-101..V-104
- provide machine-readable findings output

## v0.5 — CLI + Developer Diagnostics

Goals:
- lightweight CLI commands for parse/compose/validate
- local developer workflow documentation

## v0.6 — MVP UI Foundation

Goals:
- shell UI with navigation and state management
- bind composed model into read-only screens

## v0.7 — MVP Views

Goals:
- hierarchy tree
- planning board grouped by status
- item detail panel

## v0.8 — Insight Panels

Goals:
- validation warnings panel
- recommended next work panel with rationale

## v0.9 — Hardening and Usability

Goals:
- improve error handling
- improve performance for medium repositories
- expand sample data and onboarding docs

## v1.0 — Local-First Read-Only MVP

Scope lock:
- local repository input
- canonical model + overlay composition
- validation and actionable recommendation list
- core UI views (tree, board, detail, warnings, next work)

## v1.1 — External Repository Support

- connect to remote repos (initial read-only connectors)
- local cache and refresh semantics

## v1.2 — Drift Compensation

- deliver epic E-0005: Spec Format Drift Compensation
- resilient matching when IDs/paths shift
- heuristics with explicit confidence and warnings
- canonical projection for non-standard repositories

## v1.3 — Controlled Write Capabilities

- safe overlay editing flows
- optional guided spec update proposals (not direct mutation by default)

## v1.4 — Canonical Spec Authoring

- create Epic/Feature/Story/Task artifacts from the UI using canonical templates
- enforce hierarchy, required fields, and duplicate-safe ID generation
- support lightweight editing of canonical spec sections without overlay metadata changes

## v1.5 — Execution Slices and Evidence

- version 0.2 overlay execution slice contract with version 0.1 read compatibility
- one-active-slice WIP validation across in-progress and blocked states
- required versus observed evidence and positive or negative closure resolution
- read-only execution slice inspection in CLI, API, and UI
- bounded incidental work outside thematic slice WIP

## Planned direction: Idea-to-Spec and Usage Feedback

This direction is specified, not implemented, and does not change the existing release milestones above. See [the workflow contract](idea-to-spec-and-feedback.md) and [the restructuring report](reports/idea-to-spec-restructuring.md).

- E-0006 adds the generic Improvement Inbox (F-0030), author-independent refinement/promotion (F-0031), and the refocused AI-Assisted Specification Expansion (F-0018).
- E-0008 adds local usage observations and safe existing-consumer adoption (F-0032), plus selected transfer, agent-assisted analysis, and later usage confirmation (F-0033).
- Start with independent inbox and observation capture, then explicit transfer and inbox enrichment, shared review/promotion, and manual later-use follow-up. This establishes the first complete loop using external agents and supported local operations.
- Preserve existing direct UI authoring intent; focused context tooling, complete UI coverage, and native LLM expansion are subsequent increments. No native LLM or analysis service gates the initial route.
- Reuse canonical validation, distributed tooling, and execution evidence; canonical creation/editing and proposal safeguards still require implementation. Generating specs does not establish implemented functionality or confirmed benefit.

