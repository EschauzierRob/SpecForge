# SL-0008 validation and handoff

Validated on 2026-12-10 with Node 24.19.0 and installed headless Chrome. Canonical product specs were unchanged. F-0019/F-0020/F-0021, S-0603–S-0608, and T-0603–T-0608 are delivered through shared operations, API routes, direct UI flows, and [the contract](../../canonical-authoring.md).

## Evidence

| Baseline | Actual evidence |
| --- | --- |
| RE-001 | Contract maps every canonical template section, required/optional content, ID allocation and placement, unchanged-content preservation, refusal boundaries, confirmation, write outcomes, and refresh. The implementation uses raw section bodies and byte-preserving replacements. |
| RE-002 | `npm run test:authoring`: 28/28 pass, no skips. All four canonical types create with expected paths and refreshed nodes; CRLF edits preserve unchanged bytes and custom sections. A simulated downstream consumer updates a Feature while creating a related Story/Task in reverse input order, including a reference to a newly created node. |
| RE-003 | The same tests cover missing content, parser-empty lists, invalid combined hierarchy/references, duplicate/malformed/reserved IDs, unsafe structures, stale drafts/reviews, source inventory changes, literal confirmation, client tampering, replay, competing service instances, actual filesystem read-only files, junction/symlink sources, externally occupied targets, source changes immediately before replacement, first/mid-write failures, repair by fresh review, and saved-but-not-refreshed results. Partial application has exact applied/unapplied file lists and `canonicalComplete: false`; no lineage is authored here. |
| RE-004 | `npm run test:authoring:browser`: actual UI creates and edits Epic/Feature/Story/Task, checks files do not exist before confirmation, sees immediate selection/detail/tree updates, verifies changed fields invalidate review, rejects an externally stale review, then saves a renewed review while retaining the external custom section. Tree/Board navigation passes; mobile has no horizontal overflow and browser has no uncaught exceptions. Screenshots: [desktop](desktop.png), [mobile](mobile.png). |
| RE-005 | UI TypeScript check and production build pass. Source parse/compose/validate pass with zero diagnostics/findings. Full suite: 160 pass, one pre-existing failure (161 total). Distributed parse/compose retain their baseline diagnostics exactly; distributed validate reports zero findings. Details below. |

## Baseline and final checks

Before implementation, `npm test` produced 132 passes and one failure: `tests/ui-state.test.ts:287` expects `SpecForge UI - BitBetMatic_2.0`, while the existing title helper returns `SpecForge - BitBetMatic_2.0`. Final full-suite results are 160 passes and the same failure. This unrelated title mismatch was preserved; the full suite is not reported as clean.

| Command | Result |
| --- | --- |
| `npm run test:authoring` | 28 pass, 0 fail, 0 skip |
| `npm run test:authoring:browser` | All four create/edit/refresh flows, stale-review recovery, unsupported-content preservation, navigation, mobile, and exception checks pass |
| `npm --prefix ui exec tsc -- --noEmit -p ui/tsconfig.json` | Exit 0 |
| `npm run ui:build` | Exit 0 |
| `node --experimental-strip-types src/cli.ts parse .` | 149 files/nodes; 0 parser diagnostics |
| `node --experimental-strip-types src/cli.ts compose .` | 149 nodes; 1 overlay; 8 slices; 0 parser/composition diagnostics |
| `node --experimental-strip-types src/cli.ts validate .` | 0 findings |
| `node specforge/tools/specforge-cli.mjs parse .` | Exit 0; 154 files / 153 nodes; 2 existing parser errors |
| `node specforge/tools/specforge-cli.mjs compose .` | Exit 0; 153 nodes / 2 overlays; 2 existing parser errors / 29 existing composition warnings |
| `node specforge/tools/specforge-cli.mjs validate .` | Exit 0; 0 findings; does not establish parity with source parsing/composition |

Distributed diagnostics were compared as complete sorted JSON objects against a temporary copy of unchanged `/specs`, the original HEAD local overlay, and the unchanged example overlays. Parse and compose each retain the same two parser diagnostics; compose retains the same 29 composition diagnostics. There are no added or removed diagnostics. The distributed inspection runtime's broader discovery behavior predates SL-0008 and is not repaired by this slice.

## SL-0007 consumer readiness

The shared exported contract and HTTP endpoints support explicit IDs for new related nodes, before/after content for all targets, contributor attribution, repository revision binding, explicit confirmation, and exact persistence/refresh outcomes. The simulated consumer test establishes the prerequisite without implementing F-0031 proposal lifecycle. SL-0007 can use these operations for its promotion coordinator and withhold source incorporation links until `canonicalComplete` is true. Its authoring blocker can be resolved and its execution slice marked ready; its product work remains unstarted.

Parent reassignment and relocation remain outside the editable boundary, as documented by T-0608's design decision. Noncanonical adapters and symlink sources remain inspection-only. Reviews live in process memory for 30 minutes and are invalid after host restart; external writers must coordinate around optimistic revision checks. Multi-file application is explicitly recoverable through exact partial results, rather than a cross-file atomic transaction. These are supported contract boundaries, not claims of additional delivered capabilities.

## Running-development-server follow-up

The user's existing Vite session picked up the new authoring UI while its older API process on port 4311 retained the previous route table. A live POST for F-0031 returned the reported `404` and `No API route matches /api/authoring/document`. Restarting that stale API with current source restored `200` and `Specification Refinement and Promotion`, verified both directly on port 4311 and through the user's `http://localhost:4173` proxy. No canonical files were changed by this check.

`npm run ui:server` now enables Node's source watch mode; the running watcher was observed restarting and successfully serving the document route. The client gives an actionable API restart message for this specific stale-route response. The development workflow documents adoption for already-running nonwatch processes. Targeted authoring tests and UI typecheck/build pass after the follow-up.
