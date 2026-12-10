# SL-0007 validation

Validated on 2026-12-10 with Node 24.19.0. F-0030/F-0031/F-0032/F-0033 and their linked Story/Task pairs deliver the planned initial CLI/agent route. F-0023 is retained as the delivered compatibility baseline. Canonical specifications and historical slice evidence were unchanged.

## Evidence against the unchanged baseline

| Required evidence | Observed result |
| --- | --- |
| RE-001 | `tests/feedback.test.ts` covers minimal capture, stable identity/source alias, content revisions/no-op edits, deferral/reopen/reject/merge cycles, retained outcomes/redirects, malformed records/inputs, actual read-only files, trusted read-only policy, storage failure, junction refusal, and concurrent-writer refusal. Source and generated consumer processes run equivalent capture/inspect/invalid-update/malformed-record/failure scenarios. |
| RE-002 | Explicit inspected-digest selection exports only selected observations. Tests cover unsupported/malformed packages, same-ID conflicts with original retained, repeat-import no-ops, independent similar reports, missing source access, and enrichment of an existing generic inbox item with rationale and both original observation references. Raw facts remain unchanged; positive feedback needs no proposal. |
| RE-003 | [Integration artifact](integration.json) records an existing sample consumer copied to an isolated project, installed with 0.2.1 tooling, explicitly upgraded to 0.3.0, then exercised through actual distributed capture/inspect/export processes. A separate writable development project imports twice, enriches existing work, prepares/promotes an existing Feature update in separate source-CLI processes, records implementation using the existing slice contract, and appends all four later-use results. Follow-up leaves prior evidence byte-identical. This is a local integration fixture, not a claim of a live external consumer retest or verified external execution provenance. |
| RE-004 | Existing overlay/validation/discovery tests pass, including version 0.1/0.2, public slice contracts, references, WIP, provenance, closure, and generated overlay-validator parity. [Baseline comparison](baseline.json) verifies all seven other slices and all five delivered F-0023 entries equal HEAD exactly. No historical evidence was rewritten. |
| RE-005 | Full suite: **173 pass, 1 pre-existing failure, 174 total**, no skips. Source parse/compose/validate: 149 nodes, zero diagnostics/findings. UI typecheck and production build pass. Distributed parse has 2 existing diagnostics; compose has the same 2 parser diagnostics and 29 composition diagnostics; distributed validate has zero findings. Complete diagnostics compare equal to HEAD. [Usage/adoption guide](../../feedback-workflow.md) documents commands, versioned serialization, preserved customizations, optional capture, transfer, review, recovery, and follow-up. |
| RE-006 | Proposal tests cover zero/multiple sources, manual/agent attribution, editable new attempts, rejection, unresolved decisions, combined Story/Task creation plus Feature update, input/spec staleness, exact confirmation, tampered artifacts, actual shared canonical writes, partial application, fresh recovery review, refresh failure, partially failed linkage, interrupted-application journal recovery, repeat promotion, and earlier outcome/Notes preservation. Incorporation is withheld until canonical completion. |

## Commands and retained results

| Command | Result |
| --- | --- |
| `npm run test:feedback` | 13 pass, 0 fail, 0 skip |
| `npm test` | 173 pass; same pre-existing document-title mismatch in `tests/ui-state.test.ts:287`. [Full output](full-suite.txt). |
| `npm --prefix ui exec tsc -- --noEmit -p ui/tsconfig.json` | Exit 0 |
| `npm run ui:build` | Exit 0; generated tracked UI index restored after build because UI code was unchanged |
| `node --experimental-strip-types src/cli.ts parse .` | 149 canonical files/nodes; zero diagnostics |
| `node --experimental-strip-types src/cli.ts compose .` | 149 composed nodes; one overlay; eight slices; zero diagnostics |
| `node --experimental-strip-types src/cli.ts validate .` | Zero findings |
| `node tests/feedback-baseline.mjs` | Distributed parse/compose/validate diagnostics match HEAD; historical slices and delivered baseline entries unchanged |

The full-suite failure expects `SpecForge UI - BitBetMatic_2.0`; the unchanged title helper returns `SpecForge - BitBetMatic_2.0`. This is the same baseline failure recorded by SL-0008. The relevant title helper/test are unchanged in this slice. The full suite is not a clean pass. Distributed discovery/parser limitations also predate this change; record-operation parity does not imply inspection-parser parity.

To regenerate the integration artifact deliberately, set `SPECFORGE_FEEDBACK_REPORT=docs/reports/feedback/integration.json` while running `tests/feedback.test.ts`. Normal test runs leave the retained report unchanged. The baseline script compares diagnostics against the current Git HEAD, so rerun before committing when checking this release baseline.

## Supported boundaries

Consumer tooling 0.3.0 embeds the same record/transfer operations as source. Proposal preparation/promotion uses the source CLI or exported shared service, not the standalone consumer runtime. Full inbox UI, focused expansion context, native generation, and automatic analytics remain subsequent work.

Proposal review artifacts are lightweight local attempt/application journals. Reviews bind exact content and expire after 30 minutes. Canonical multi-file writes retain the shared authoring contract's explicit partial effects; there is no cross-file transaction promise. Metadata mutations use an exclusive per-project lock; after a crash, inspect writers before removing a retained lock. Shared authoring and metadata revision guards are optimistic with respect to external writers, who must coordinate.

Follow-up records distinguish implementation validation from later usage and do not enter execution evidence automatically. Unknown versions stay absent; missing supporting evidence is explicitly unavailable. No native provider, network transfer, commit, full source project acquisition, or external provenance claim was used in these fixtures.
