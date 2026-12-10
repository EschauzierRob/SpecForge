# Inbox and feedback workflow

SL-0007 delivers the initial local CLI/agent route. Consumer CLI **0.3.0** supports inbox records, observation collection, selected transfer, and later follow-up without a SpecForge source checkout or AI credentials. Proposal promotion runs through the source CLI or exported shared service in a writable development project. Inbox UI and native AI generation are subsequent work.

## Availability and safe adoption

```powershell
node specforge/tools/specforge-cli.mjs capabilities
node --experimental-strip-types C:/path/to/SpecForge/src/cli.ts feedback adopt C:/path/to/consumer
node specforge/tools/specforge-cli.mjs feedback adopt .
```

Source adoption upgrades recognized managed 0.1.0, 0.2.0, or 0.2.1 artifacts to 0.3.0. Missing artifacts are installed. Customized, corrupt, unknown, and future versions are preserved with a skipped report and manual-review guidance. Adoption writes `specforge/feedback-guidance.md` if absent, preserves customized guidance, and returns a suggested instruction reference for review. Root `AGENTS.md` and existing instructions are preserved. New generated instructions contain concise optional guidance. Repeated adoption is idempotent. Running a current consumer's `feedback adopt` installs guidance; use the current source CLI to upgrade an old executable.

`capabilities` reports the executing tooling's actual version/channel and operation availability. Observation versions are optional user facts, never inferred from this repository's package version or executable. Older consumers lacking these commands should retain their input and use the explicit source upgrade route.

## CLI input and results

Both CLIs use `inbox|feedback <operation> <repoPath>`, with `--input <JSON-file>`, `--id <stable-ID>`, and `--revision <integer>` where applicable. Paths containing spaces must be quoted. Results always use JSON: `{ "ok": true, "result": ... }` or `{ "ok": false, "code": ..., "message": ... }`. Exit 0 means success; rejected operations/conflicting imports exit 1. Optional feedback errors include `optionalFeedback: true`; callers continue their primary task and retain input for retry. Mandatory canonical/overlay checks retain their normal meaning. No command transmits, uploads, or commits feedback.

| Group | Operations | Input |
| --- | --- | --- |
| inbox | capture | `{ "title": "Clearer handover", "description": "Retain recovery context." }`; optional `context`, `category` |
| inbox | list, inspect | List all records; inspect uses `--id` and returns item, incoming references, unresolved local references |
| inbox | update | `--id`, `--revision`, editable title/description/context/category/relatedItems patch |
| inbox | disposition | `--id`, `--revision`, disposition/reason/outcome object |
| inbox | enrich | `--id`, `--revision`, `{ "observationIds": ["obs-UUID"], "rationale": "Evidence and interpretation..." }` |
| inbox | remove | Explicit local deletion by `--id`, reporting retained references |
| feedback | capture | `{ "behavior": "Recovery guidance was clear.", "capability": "validate" }` |
| feedback | list, inspect, remove | Inspect returns the record's `digest`; remove affects only this local copy |
| feedback | export | Array of explicitly selected `{ "id": "obs-UUID", "digest": "inspected-digest" }` |
| feedback | import | Version 1 package returned by export, supplied as the input file |
| feedback | followup, followups | Append a later usage result; list existing follow-up records |
| feedback | adopt | Install optional guidance; source CLI also upgrades recognized managed tooling |

For example, write the minimal observation object above to `observation.json`, then run:

```powershell
node specforge/tools/specforge-cli.mjs feedback capture . --input observation.json
node specforge/tools/specforge-cli.mjs feedback list .
node specforge/tools/specforge-cli.mjs feedback inspect . --id obs-RETURNED-UUID
```

Optional observation fields are `sourceAlias`, `eventTime`, `runtimeVersion`, `toolingVersion`, `environment`, `expectedBehavior`, `category`, `impact`, `reproduction`, `workaround`, `interpretation`, `suggestion`, and `evidence`. Unknown fields are absent. `recordedAt` is system recording time; `eventTime` is supplied only when known. A portable alias is supplied explicitly or generated once per local project in `specforge/feedback/source.json`. It contains no local path. Evidence is an array of `{ "kind": "excerpt|reference|unavailable", "text": "Selected evidence or limitation" }`; reference targets are never automatically read or exported.

## Serialization and lifecycle (T-0601)

Records use `formatVersion: "1"` and UUID identities (`inbox-`, `obs-`, `proposal-`, `followup-`). One JSON record lives at `<store>/<ID>.json`: inbox under `specforge/inbox`, observations under `specforge/feedback/observations`, follow-ups under `specforge/feedback/follow-ups`, proposal review/application artifacts under `specforge/proposals`. These stores stay outside canonical discovery, next-work candidates, and overlay spec IDs. Public TypeScript contracts are exported from `src/index.ts`.

Inbox records automatically maintain `createdAt`, `updatedAt`, positive integer `revision`, `disposition`, `relatedItems`, `sourceObservations`, `analyses`, `activities`, `outcomes`, and `history`. Only title and description are required capture inputs. Updates require the current revision; unchanged content is a no-op. Observation facts are immutable; analysis appends rationale and references to the inbox instead of rewriting facts. Proposal attempt activities retain proposal IDs and reviewed input revisions without pretending that bookkeeping refined the input content.

Disposition is `captured`, `reviewed`, `deferred`, or `resolved`. Deferral requires a reason. Reopen using `captured` or `reviewed`; prior history/outcomes survive. Resolve with an outcome containing `kind` and `reason`: `associated` requires existing `specIds` (optional existing `sliceIds`); `merged` requires `mergedInto`; `rejected` and `no-development` retain their reasons. Merge checks redirect cycles and preserves the original item and all prior outcomes; inspect the surviving item's incoming references to discover merged sources. Only successful promotion can add `incorporated`, with proposal ID, reviewed input revision, and all resulting spec IDs. None of these states assigns implementation completion or verified benefit.

Metadata writers use a short exclusive per-project `specforge/.feedback-lock` across processes and atomic individual JSON replacements. Busy writers return actionable errors. A crashed writer can leave the lock; remove it only after verifying no writer remains. Multi-record imports and linkage report partial effects/recovery instead of promising cross-file transactions. Filesystem/source policy, junctions/symlinks, invalid records, and unsupported versions produce errors. A trusted API caller passes `{ writable: false }` for acquired read-only sources. Direct CLI use requires a physical writable local project. External writers must coordinate around these optimistic revision checks.

## Selected exchange and agent interpretation

Inspect observations, omit sensitive context before recording/exporting, and select IDs with the digest returned by inspection. Export returns only `{ "kind": "specforge-observations", "formatVersion": "1", "observations": [...] }`; save the **result** object as a local package file. Import that package explicitly into the chosen development project. No source project access is required. Identical imports are no-ops; conflicting same-ID contents report `conflict` and preserve the original. Invalid/unsupported packages are rejected before writes; import IO failures report imported/failed/not-attempted IDs. Similar independent observations retain separate IDs.

Agents first inspect relevant inbox items (`inbox list` and `inspect`) and specs (`parse`, `compose`, canonical files). Group selected independent observations with a written rationale, preserving uncertainty and unavailable evidence. Enrich existing work using `inbox enrich`, or capture a generic inbox item if no suitable work exists. Consider frequency, impact, severity, confidence, reproducibility, and breadth separately. A single high-impact report can justify investigation; repetition is no required threshold or priority score. Positive findings and no-action conclusions need no proposal. Association with existing specs uses normal inbox disposition. Removing a record reports retained references and leaves exports, imports elsewhere, and history untouched; inspection explicitly identifies missing local source references.

## Review and promotion

Create an editable JSON input outside `/specs`, using `ProposalInput` from `src/index.ts`:

```json
{
  "sourceIds": [],
  "attribution": ["Manual author", "External agent assistance when applicable"],
  "assumptions": [],
  "unresolvedDecisions": [],
  "operations": [
    {
      "mode": "create", "type": "story", "id": "S-0090", "parentId": "F-0001",
      "fields": { "title": "Useful recovery", "summary": "Explain recovery.", "acceptanceCriteria": "- [ ] AC1: Recovery is clear." }
    }
  ]
}
```

Use zero sources for manual authoring or several inbox IDs for consolidation. Related creates use explicit IDs to reference each other. Content updates use `{ "mode": "update", "id": "F-0001", "revision": "document-content-hash", "fields": { ... } }`; obtain the document revision from `loadAuthoringDocument` in the source exports or the existing `/api/authoring/document` route. Fields and safe placement rules are the [shared authoring contract](canonical-authoring.md). Content is section-body Markdown. Identity/type/parent are read-only for updates; no deletion or relocation support is implied.

```powershell
node --experimental-strip-types src/cli.ts proposal prepare . --input proposal-input.json
node --experimental-strip-types src/cli.ts proposal inspect . --id proposal-RETURNED-UUID
node --experimental-strip-types src/cli.ts proposal promote . --id proposal-RETURNED-UUID --confirmation RETURNED-DIGEST --confirm
```

Preparation saves a lightweight review artifact outside `/specs`, including input revisions, complete before/after content for every target, IDs/paths/modes/hierarchy impact, attribution, assumptions, and unresolved decisions. Review the full artifact with the user. Rejection uses `proposal reject --id ... --input reason.json` containing `{ "reason": "..." }`; it does not reject the source idea. Edit the input and prepare a new attempt to revise it. Unresolved substantive decisions remain visible and block promotion. Reviews expire after 30 minutes.

Only after explicit human approval run `promote` with the exact returned digest and `--confirm`. The service rechecks inbox revisions/content, reconstructs the shared authoring review in the new CLI process, compares exact content and repository inventory, and applies through shared guards. Changed inputs/specs require a new review. Contributors cannot replace reviewed content at application. Canonical Notes append `Source inbox: <ID>, reviewed revision <N>` without erasing prior Notes or lineage. Each source records all resulting spec IDs only after `canonicalComplete` is established. Source revisions/earlier outcomes survive later refinement, merging, and repeat promotion.

Inspect the final actual files, proposal outcome, and every source's outcomes before declaring success. `not-applied` and `incomplete` expose exact applied/unapplied targets and withhold incorporation. Prepare a new explicitly reviewed recovery proposal excluding already applied changes; consumed proposals cannot be blindly reapplied. `saved-not-refreshed` means files persisted: retry workspace refresh, not application. `links-pending` means canonical content saved but source linkage needs recovery:

```powershell
node --experimental-strip-types src/cli.ts proposal recover . --id proposal-RETURNED-UUID --confirmation RETURNED-DIGEST --confirm
```

Recovery verifies every saved file exactly, adds missing links once, and preserves accepted links. If a process stops after publishing files, the persisted `applying` journal lets recovery verify actual disk effects. Incomplete/different content requires explicit repair/review. If a source changed during linkage recovery, historical incorporation records the reviewed revision while preserving the source's later disposition. Proposal acceptance never writes planning statuses. The source service exports the same operations for other producers; no native provider integration is needed.

## Later usage follow-up

After selecting implementation, link work to an existing execution slice through ordinary canonical planning metadata; reuse its required/observed evidence. `feedback followup` appends a separate record:

```json
{
  "observationIds": ["obs-UUID"], "inboxIds": ["inbox-UUID"],
  "specIds": ["F-0001"], "sliceIds": ["SL-0001"],
  "result": "not-retested", "description": "Implementation validated; no later consumer retest yet."
}
```

Required original observations, related specs, and implementation slices must exist locally; inbox IDs can be empty for directly associated work. Results are `resolved`, `partially-resolved`, `still-present`, and `not-retested`. Optional runtime/tooling version, environment, and evidence are recorded only when known. Absent evidence becomes an explicit unavailable notice. `feedback followups` lists all results; contradictory later reports append new records. A validated slice may coexist with `still-present` or `not-retested`; follow-up never rewrites slice evidence or closure. Follow-up records are **not verified external execution evidence**. Such a claim still requires the existing slice provenance: repository, immutable commit, report path, observed time, and consuming-repository verification; missing provenance remains unavailable.

Validation and the fixture integration report are linked from [the SL-0007 report](reports/feedback/validation.md).
