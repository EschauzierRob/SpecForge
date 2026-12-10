# Idea-to-Spec and Usage Feedback

This document defines the intended behavior of F-0030/F-0031/F-0018 and E-0008. It is a specification contract, not a claim that the operations below already exist. Product implementation remains backlog. Current local CLI operations are parse, compose, ingest, and validate; do not invoke invented inbox or feedback command names.

## Ownership and data boundaries

| Record or activity | Owner | Boundary |
| --- | --- | --- |
| Potential project improvement | F-0030 Improvement Inbox | `specforge/inbox/`; not authoritative requirements |
| Proposed canonical change set | F-0031 Refinement and Promotion | Review artifact outside `/specs` until approval |
| AI-assisted content generation | F-0018 Expansion | Uses inbox records and shared proposal review |
| Canonical creation/editing | F-0019/F-0020 | Canonical Markdown under `/specs` |
| Authoring validation/write safeguards | F-0021 | Shared by direct and proposal-driven authoring |
| Raw SpecForge usage observation | F-0032 Collection | `specforge/feedback/observations/`; distinct from interpretation |
| Selected transfer, analysis, follow-up | F-0033 Exchange, Analysis and Follow-up | Local feedback records plus generic inbox links |
| Execution progress and evidence | Existing execution slices | `specforge/overlay/local-dev.overlay.json` |

Only Epic, Feature, Story, and Task are canonical spec types. Inbox, observation, and proposal identifiers must not enter canonical Dependencies or become overlay `specId` values. They are not candidates in the existing next-work engine. Selecting an idea or generating a proposal does not commit implementation work.

## Lightweight record contracts

Use versioned, machine-readable local records compatible with the project's JSON metadata conventions. One logical record has one stable generated identity independent of its title, path, session, or importing project. Identity generation must avoid collisions across projects; the initial implementation uses generated UUID identities, optionally displayed with inbox/observation prefixes. No global sequence or centralized identity service is required. File layout beyond the specified store roots is an implementation choice, not a second conceptual storage model.

The following tables define semantic fields, not final CLI flags or wire schemas. Implementation must expose documented, versioned serialization and compatible source/distributed CLI results before delivering the operations. Do not select a provider or extend canonical Markdown to encode these records.

| Inbox information | Required behavior |
| --- | --- |
| Identity and record format version | Generated and stable; survives edits and transfers of references |
| Title and short description | The only required author-supplied capture input |
| Context and category | Optional, free-form context initially; covers features, bugs, debt, refactoring, docs, developer experience, and questions |
| Creation/update information and input revision | Automatically maintained; an edit preserves identity and changes the revision; a no-op does not create fictitious refinement |
| Disposition and reason | Supports the lightweight lifecycle below |
| Related items and source observations | Optional stable references, including merge redirects |
| Expansion and spec outcomes | Proposal attempt/revision and successfully created/modified spec references; not implementation status |

| Observation information | Required behavior |
| --- | --- |
| Identity, record format version, recording time | Generated locally; recording time is not an invented event time |
| Observed behavior and relevant capability/operation | Minimal meaningful author input |
| Source identity or alias | Portable opaque identity; generated/selected locally without a mandatory project name or local absolute path |
| Actual event time, runtime/tooling version, environment | Optional and only supplied when known; consumer CLI version may differ from application/package version |
| Expected behavior, category, impact, reproduction, workaround | Optional facts/context; do not fabricate measurements or steps |
| Interpretation and improvement suggestion | Optional and distinguishable from observed facts |
| Supporting evidence | Selected excerpts or references only when available; missing/inaccessible evidence remains explicitly unavailable |

Unknown optional values are absent or explicitly unknown. Capture must not require source commits, source repository access, exact token costs, a numerical priority score, or a proposed solution. Both humans and agents can contribute. A short positive observation is valid without a resulting proposal.

## Inbox lifecycle and result links

Use `captured`, `reviewed`, `deferred`, and `resolved` as the initial lifecycle. Capture starts at captured; reviewing or adding context can move it to reviewed. Captured/reviewed items can be deferred and later reconsidered. A resolved item can be reopened for new information without deleting its earlier outcomes.

Resolved items retain an outcome and relevant reason/references: incorporated into new or existing specs, associated with existing work, merged into another item, rejected, or resolved without development. Merge retains an inspectable redirect and prior source/outcome links; it does not pretend the original idea never existed. Deferral and rejection have recorded reasons but no mandatory scoring taxonomy.

Refinement selection, expansion attempts, and proposals are associated activities rather than new implementation states. A proposal can be rejected without rejecting its source idea. The former seed `not-started`/`expanded` pair is superseded because generation, spec incorporation, implementation, and confirmed benefit are different events.

| Event | What it establishes | What remains to be determined |
| --- | --- | --- |
| Idea captured | Potential improvement is retained | Whether it is useful or should become requirements |
| Proposal expanded | Reviewable content exists | Whether its content is accepted |
| Proposal promoted | Specific canonical changes were accepted and persisted | Whether implementation is selected or delivered |
| Execution slice validated | Agreed execution evidence passed | Whether originating usage friction improved in practice |
| Later usage confirmed | Evidence about actual benefit in the reported context | Applicability to other environments or later versions |

Explicit removal is supported and reports affected links; lifecycle disposition is the normal way to retire an idea. Removing a local record does not imply erasing references, exported copies, or records imported elsewhere. Inspectors identify unresolved references instead of presenting invented source content.

## Author-independent refinement and promotion

A proposal is one coherent set of create/content-update changes, with zero or more source inbox IDs and reviewed input revisions. Zero sources supports direct manual authoring; multiple sources and outputs support consolidation and existing-spec improvements. The initial route does not require spec deletion, relocation, a persistent draft service, or native AI.

A lightweight patch plus source/target metadata is sufficient. It stays outside `/specs` until approved and shows proposed content, target IDs/paths, create versus update, hierarchy impact, contributor/AI attribution, assumptions, and unresolved decisions. A temporary artifact is sufficient; repeated attempts need distinguishable references, not a full revision browser.

The shared process is:

1. Select the input ideas and relevant existing canonical nodes, or start a manual proposal.
2. Record the input revisions and prepare the proposed content outside canonical storage.
3. Review and edit the actual changes, resolve blocking decisions, and validate the combined candidate repository, including existing nodes and proposed relationships.
4. Explicitly confirm that exact content and target set. Unconfirmed or rejected content is not canonical.
5. Before applying, recheck involved input/spec revisions and destination write capability. If reviewed inputs changed, revalidate and obtain renewed review. Do not treat a stale confirmation as approval of new content.
6. Apply through shared canonical creation/editing rules. A native operation should prevent or recover partial application; an external-agent procedure must identify every applied/unapplied target and recover or report incomplete effects. Neither may silently claim full success.
7. Verify actual saved content and record source/outcome links only when canonical completion is established. Distinguish saved-but-refresh-failed from write-failed. Retries must not duplicate nodes or links.

Validation can identify structural conflicts, invalid IDs/paths, broken relationships, and stale inputs. It does not replace human judgment about conflicting product requirements. Unresolved substantive decisions remain visible and block promotion where they prevent an agreed requirement.

Inbox outcomes record the successfully created or modified spec IDs and reviewed source revisions. Canonical `## Notes` contains corresponding source-item references, for example `Source inbox: <stable item ID>, reviewed revision <revision>`. Reverse discovery uses existing Notes content plus inbox inspection; no new canonical section or parser schema is required. Preserve earlier accepted links when an idea is edited, merged, or expanded again. Link updates must be retry-safe, and an incomplete promotion must not mark its sources incorporated.

The documented external-agent path is a required initial workflow, not an exemption from confirmation or write safeguards. Read-only acquired sources cannot be modified; use a writable local project. No new implementation work is automatically selected merely because specs were promoted.

## AI expansion levels

1. **External agent assistance:** selected inbox items and relevant canonical context become an editable attributed proposal. Agents use existing repository operations and the shared review procedure without native provider credentials.
2. **Focused context tooling:** package explicit selections, relevant hierarchy/dependencies, conventions, constraints, source revisions, and known omissions for reuse across agent workflows. Parsing/composition are available primitives; a dedicated context package is new work, not an assumed existing service.
3. **Native generation:** preserve UI-initiated expansion as intended future behavior. Provider/model configuration, secrets, transmission consent/privacy, costs, structured output, validation/recovery, cancellation, and retry need their own delivery design. None is required for levels 1 or 2.

Generation can produce new Epics, Features, Stories, or Tasks and changes to existing nodes. It includes appropriate requirements and acceptance criteria rather than forcing one idea to become one Feature. Re-expansion retains item identity, reviewed input revisions, and earlier accepted outcomes. Full draft version comparison remains future work.

## Optional agent observation guidance

Future distributed guidance must be concise: record meaningful SpecForge experiences when they arise, separate observed facts from interpretations, include available evidence without inventing detail, and continue the primary task. No quota, mandatory session report, unrelated investigation, or unsolicited SpecForge implementation is required. No useful observation is a valid outcome.

Record the application's own feature ideas in its Improvement Inbox. Record a possible general SpecForge lesson separately, grounded in the local experience. Useful examples include repeated validation friction, a missing handover aid, or a successful incremental-spec workflow worth preserving. One convincing experience can warrant investigation; recurrence across multiple projects is not an admission requirement.

Capture failures, unavailable optional operations, and missing metadata must not turn a successful primary development task into a failure. Only optional feedback is non-blocking; existing mandatory canonical/overlay checks retain their current meaning.

## Existing-consumer adoption and source parity

Existing bootstrap creates instruction files only when absent. Updating its template alone does not deliver new guidance to existing projects. Specify an explicitly invoked adoption/upgrade procedure and operation availability reporting rather than silently changing custom instructions during normal use.

Preserve root `AGENTS.md` and customized instruction/tool files. Upgrade trusted managed artifacts where their identity is known; for customized, unknown, corrupt, or future artifacts, preserve content and provide reviewable adoption guidance. An optional referenced guidance file or a reviewed instruction addition can supply new guidance without overwriting user-owned content. Repeated adoption must be idempotent and source capability checks must forbid read-only writes.

Test source and distributed local CLI behavior using the same contract scenarios: minimal capture, inspection, invalid updates/records, optional failure behavior, and no fabricated metadata. When inbox functionality is introduced, add its operations to that parity check without making observation collection depend on inbox delivery. Consumers identify their actual installed tooling version/capabilities rather than assuming it matches a package manifest elsewhere.

This specification change does not modify bootstrap, current agent instructions, or distributed runtime artifacts. Adoption work is explicitly tracked by S-0812/T-0812.

## Explicit cross-project transfer and interpretation

Observations remain local by default. Inspect and select them before export. A versioned portable package contains only selected records and necessary provenance. Do not implicitly collect complete logs, complete specs/source, credentials, or confidential project context. Give users a chance to omit sensitive details; no commit, upload, or external transmission occurs merely because capture or export succeeded. Users control any later versioning or transfer of the local artifact.

Import targets a chosen writable development project, usually SpecForge itself. Preserve observation identities and portable source aliases. Identical repeated imports are no-ops; conflicting content under the same identity is reported and cannot silently replace the stored observation. Reject unsupported package versions with actionable guidance and report record outcomes accurately rather than declaring a rejected package successful. Independent similar observations remain independent records.

Analysis can initially be performed by an existing coding agent using supported inspection and generic inbox operations:

1. Inspect facts and accessible evidence, marking unavailable evidence and uncertainty.
2. Search relevant inbox items and specs before creating new work.
3. Group related independent observations and explain the interpretation; do not modify raw facts to fit the proposed pattern.
4. Create or enrich a generic inbox item and preserve references to all supporting observations. Findings already addressed by existing specs can simply be linked.
5. Leave proposals uncommitted until normal refinement and confirmation. Retain positive findings or no-action conclusions without compulsory inbox entries.

Import duplication, similar recurring experiences, and semantic grouping are three distinct concepts. Consider frequency, impact, severity, confidence, reproducibility, and breadth separately. No weighted score, minimum report count, or separate AI analysis service is required. Retention/removal applies to the explicitly selected local copy, not unseen copies in other projects.

## Implementation evidence and later usage follow-up

Link original observations through inbox/spec outcomes to execution slices when implementation is selected. Reuse slice required/observed evidence for implementation validation. Do not duplicate acceptance criteria into slices or introduce a second evidence framework.

After delivery, a later usage session can record the original issue, related change, known delivered application/local-tooling version, observed environment, and one result: resolved, partially resolved, still present, or not retested. Retain actual supporting evidence when available; qualitative evidence is acceptable. Unknown version, missing source access, and absence of retest evidence remain explicit and must not be manufactured.

General usage reports do not automatically qualify as verified external execution evidence. Where a slice claims such evidence, apply its existing immutable provenance requirements: repository, commit, report path, observation time, and whether the consuming repository verified it. Missing provenance is a limitation rather than an invented commit or a new weak evidence type.

Later contradictory feedback is appended as new information or renewed work. It does not rewrite an earlier test result or reopen historical slices merely to change their original conclusion. A validated slice may legitimately coexist with a not-retested or still-present usage result.

## Delivery order and acceptance scenarios

| Increment | Independently useful result | Required composition |
| --- | --- | --- |
| Inbox fundamentals | Local project ideas can be retained and managed | F-0030; existing loading/tooling |
| Observation collection/adoption | Existing projects can retain meaningful usage experience | F-0032; no inbox or aggregation prerequisite |
| Selected transfer | Maintainers can inspect feedback across projects | S-0813; local collection |
| Agent-assisted interpretation | Evidence enriches generic project proposals | S-0814; transfer and inbox |
| Shared refinement/promotion | Manual/agent proposals become reviewed canonical changes | F-0031; shared create/edit/guardrail contracts |
| Usage follow-up | Delivered changes can be checked against original friction | S-0815; prior evidence/outcome links |
| Focused context and fuller UI | Less manual context work and more accessible surfaces | S-0612 and the same underlying records/contracts |
| Native generation | UI-triggered LLM-assisted proposals | Separate later provider/integration design |

Collection and inbox can be delivered in either order. The first complete loop includes transfer, agent-assisted processing, review/promotion, and manual later-use confirmation; complete UI coverage and native AI do not gate it. Existing authoring specs are backlog work, not a delivered proposal engine. No hard feature dependency should hide these independently useful increments.

The future product acceptance suite must cover:

- Minimal inbox and observation capture without mandatory hierarchy, measurements, or invented metadata; no canonical discovery/recommendation contamination.
- Inbox edits, merge redirects, deferral/reopening, rejection, and resolution without development; expansion/incorporation never imply implementation or verified benefit.
- Existing-consumer adoption preserving custom instructions/root AGENTS, trusted upgrade behavior, idempotency, and source/distributed CLI parity.
- Selected export/import without source access, identical repeated import, independent similar reports, conflicting identities, unsupported packages, and copy-aware removal.
- Human and AI-assisted proposals with many-to-many links, existing-spec changes, combined hierarchy validation, exact-content confirmation, stale inputs, read-only destinations, intermediate failures, and saved-but-not-refreshed outcomes.
- Positive/no-action analysis, uncertainty, missing evidence/version, partial benefit, not retested, and later contradictory usage reports.

The complete route uses an existing consumer project: record a meaningful SpecForge issue locally; inspect/select/export it; import it twice into SpecForge with one retained observation; enrich an existing inbox item; prepare a proposal that changes an existing Feature and creates a related Story/Task; review, validate, and explicitly confirm; preserve bidirectional source links; later link an implementation slice and known delivered version; record a subsequent usage result. It must work without native AI, a semantic analysis service, or full access to the originating project. This scenario is specified here; it has not been executed by this documentation change.

Future opportunities include semantic deduplication, automated cross-project patterns, impact/frequency analysis, version-aware regression detection, automated enrichment, draft comparisons, native generation, and analytics. Manual checking of original friction is already part of the initial complete loop.
