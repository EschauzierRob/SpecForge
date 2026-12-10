# Canonical authoring contract

SL-0008 implements F-0019/F-0020/F-0021 and defines T-0603–T-0608. Direct UI authors and future F-0031 consumers use the same exported operations in `src/core/authoring/service.ts`.

## Fields and templates (T-0603, T-0605)

All four types share the section order in `specs/templates`: ID, Type, Parent, Summary, Problem / Context, Goals, Non-goals, Requirements, Acceptance Criteria, Dependencies, Open Questions, Notes. The title is the single H1. Fields contain section-body Markdown, including list markers and checkboxes, rather than a lossy list projection.

| Field | Section | Required content |
| --- | --- | --- |
| title | H1 | All types, one line |
| summary | Summary | All types |
| problemContext | Problem / Context | Optional |
| goals / nonGoals | Goals / Non-goals | Epic |
| requirements | Requirements | Feature |
| acceptanceCriteria | Acceptance Criteria | Story |
| dependencies | Dependencies | Optional, `- E/F/S/T-####` entries |
| openQuestions / notes | Open Questions / Notes | Optional |

Optional empty sections remain present with `None`; empty lists use `- None`. Required content cannot be `None`. Edits support the same fields for every type. ID, Type, and Parent are read-only during editing. Titles may change without renaming files. Parent reassignment and relocation are explicitly unsupported: move a spec separately with repository tools, reload, and review again. No silent relocation occurs.

Edits replace only changed section bodies and the changed title; untouched bytes, newline style, checkbox state, unknown sections, preamble, and unsupported content remain intact. Missing canonical sections, duplicate sections/titles, or headings inside fenced blocks make an existing file unsafe for structured editing and require manual repair. Section-breaking H1/H2 headings in supplied field bodies are rejected. Unsupported content is never regenerated from the ingestion projection.

## Identity and placement (T-0604)

Creation accepts an explicit correctly prefixed E/F/S/T-#### or allocates one above the highest observed number for that type. IDs seen in ID sections (including malformed/unparseable specs) and conventional filenames reserve identity. IDs are not reserved across reviews; a changed repository invalidates review. Exhaustion at 9999 blocks allocation.

Epic creation always makes a fresh `specs/epic-####-slug/epic.md`; existing epic directories cannot be reused. Lower types use `<type>-####-slug.md` in their ancestor Epic's directory. Slugs are lowercase ASCII letters/digits separated by hyphens (fallback `untitled`). Explicit IDs allow related creations to reference one another in a batch regardless of operation order. No arbitrary path overrides are accepted.

## Validation and review (T-0607, T-0608)

`loadAuthoringDocument` returns raw supported fields for editing. `prepareAuthoring` accepts a coherent array of create/update operations and optional contributor attribution. It validates required content, exact type/ID shape, unique identities and destinations, canonical placement, Epic → Feature → Story → Task parents, and semantic dependency existence against the combined candidate state. Existing unrelated repository defects do not block unrelated work; changed nodes and newly introduced relationship defects do. Semantic dependency cycles remain repository-validation concerns; hierarchy cycles cannot pass the strict parent-type rules.

Blocking errors carry a code, field/identity where applicable, and remediation text. Examples: `required-field` asks for a summary; `hierarchy` requires a Feature parent for a Story; `stale-review` asks for a new preview; `read-only` asks for a writable canonical source. Review shows every ID/type/mode/path, before and after content, parent impact, attribution, and a repository source revision. The returned opaque review ID binds the exact content and revisions in process memory for 30 minutes. Editing a form invalidates its preview. Clients cannot replace reviewed content when applying.

`applyAuthoring(repo, reviewId, confirmed, options)` requires literal `true`, rechecks the full canonical source inventory and bytes, and rechecks capability and filesystem targets. Missing/expired/wrong-repository tokens, changed source files, unsupported adapters, read-only policy, symlink paths, occupied create paths, or denied filesystem permissions cause no application. Preview/read operations never bootstrap or mutate the repository. Applications in one process serialize per repository. External writers must coordinate; filesystem revision checks are optimistic, not a distributed lock.

## Persistence, recovery, refresh (T-0606)

Creates run in hierarchy order before updates, stage content in the same directory, and publish with an exclusive hard link; updates stage content and rename after rechecking the original. Epic directories are created exclusively; an empty new directory may remain after an IO failure. Each applied file target is recorded. A failure stops the set and returns exact `applied` and `unapplied` paths (`not-applied` or `incomplete`), plus the error and recovery guidance. Partial effects are retained for explicit review and recovery; they are never called complete. The consumed review cannot be retried, including after partial failure. Prepare a new set against current disk state, excluding already applied changes. Consumers must withhold incorporation/source-outcome links unless `canonicalComplete` is true. This layer never writes inbox/proposal lineage or planning overlays.

Once all writes complete, a full compose/validate/recommend refresh produces `saved` or `saved-not-refreshed`. Refresh failure preserves `canonicalComplete: true` and every applied target; retry only the read-model refresh, not application. The UI updates the selected artifact, hierarchy, detail, warnings, and Board data together and makes newly created items selectable. If the network loses an application response, the UI forbids blind retry and instructs the author to inspect/reload disk state and prepare a fresh review.

## Downstream SL-0007 handoff

The refresh phase uses the existing workspace bootstrap, which may seed or upgrade managed files. Authoring does not assign planning statuses or add planning entries.

F-0031 prepares its reviewed related creates/updates through these operations; explicit IDs express new-node references. Supply contributor attribution at preparation, display the returned complete content/targets, then apply that review ID after explicit confirmation. A trusted host supplies writable-source policy; request bodies cannot override it. Noncanonical adapters are inspection-only for this contract. Do not fork the validator, write files directly, or record incorporation after incomplete application. The fixture tests exercise a Feature update plus new Story/Task without implementing proposal lifecycle.
