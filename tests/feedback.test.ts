import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, mkdir, readFile, writeFile, symlink, chmod, cp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { captureInbox, updateInbox, dispositionInbox, inspectInbox, listInbox, enrichInbox, captureObservation, inspectObservation, listObservations, exportObservations, importObservations, inspectLinks, removeRecord, recordFollowup, createProposalService, loadAuthoringDocument, feedbackDigest, parseRepository, composeRepository, rankRecommendedNextWork, adoptFeedback, inspectProposal } from "../src/index.ts";
import type { ProposalInput } from "../src/index.ts";
import { createCliToolingFileContents } from "../src/core/ingest/cli-tooling.ts";
import { runCli } from "../src/cli.ts";
import { readRecords, withMetadataLock } from "../src/core/feedback/store.ts";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceCli = path.join(repo, "src/cli.ts");
const featurePath = "specs/epic-0001-example/feature-0001-example.md";
function markdown(id: string, type: string, parent: string) {
  return `# Example\n\n## ID\n${id}\n\n## Type\n${type}\n\n## Parent\n${parent}\n\n## Summary\nUseful behavior.\n\n## Problem / Context\nContext.\n\n## Goals\n- Useful\n\n## Non-goals\n- Unrelated\n\n## Requirements\n- [x] R1: Preserve behavior.\n\n## Acceptance Criteria\n- [ ] AC1: Observable.\n\n## Dependencies\n- None\n\n## Open Questions\n- None\n\n## Notes\nKeep prior notes.\n`;
}
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "specforge-feedback-"));
  await mkdir(path.join(root, "specs/epic-0001-example"), { recursive: true });
  await writeFile(path.join(root, "specs/epic-0001-example/epic.md"), markdown("E-0001", "Epic", "None"));
  await writeFile(path.join(root, featurePath), markdown("F-0001", "Feature", "E-0001"));
  await mkdir(path.join(root, "specforge/overlay"), { recursive: true });
  await writeFile(path.join(root, "specforge/overlay/local-dev.overlay.json"), JSON.stringify({ version: "0.2", repositoryId: "fixture", entries: [], executionSlices: [] }));
  return root;
}
const minimal = { title: "A useful idea", description: "Improve handover context." };
const observation = { behavior: "The validation error made recovery clear.", capability: "validate" };
async function proposalInput(root: string, sourceIds: string[] = []): Promise<ProposalInput> {
  const doc = await loadAuthoringDocument(root, "F-0001");
  return { sourceIds, attribution: ["Human reviewer", "External agent assistance"], assumptions: ["Preserve existing behavior"], unresolvedDecisions: [], operations: [
    { mode: "create", type: "task", id: "T-0090", parentId: "S-0090", fields: { title: "Implement recovery", summary: "Support useful recovery." } },
    { mode: "update", id: doc.id, revision: doc.revision, fields: { summary: "Improved handover support." } },
    { mode: "create", type: "story", id: "S-0090", parentId: doc.id, fields: { title: "Recover safely", summary: "Understand recovery.", acceptanceCriteria: "- [ ] AC1: Recovery is clear." } },
  ] };
}
async function cli(args: string[]) {
  const lines: string[] = []; const code = await runCli(args, s => lines.push(s));
  return { code, ...JSON.parse(lines.join("\n")) };
}
async function install(root: string, version: "0.1.0" | "0.2.1" | "0.3.0" = "0.3.0") {
  for (const [relative, content] of createCliToolingFileContents(version)) { await mkdir(path.dirname(path.join(root, relative)), { recursive: true }); await writeFile(path.join(root, relative), content); }
}
function processCli(root: string, distributed: boolean, args: string[], expected = 0) {
  const executable = distributed ? path.join(root, "specforge/tools/specforge-cli.mjs") : sourceCli;
  const result = spawnSync(process.execPath, ["--experimental-strip-types", executable, ...args], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, expected, result.stderr + result.stdout);
  return JSON.parse(result.stdout);
}

test("inbox lifecycle preserves identity, revisions, outcomes, redirects and no-op edits", async () => {
  const root = await fixture(); const original = await captureInbox(root, minimal);
  assert.equal(original.disposition, "captured"); assert.equal(original.revision, 1);
  assert.equal((await updateInbox(root, original.id, 1, { title: original.title })).revision, 1);
  const edited = await updateInbox(root, original.id, 1, { context: "Known context" });
  assert.equal(edited.id, original.id); assert.equal(edited.revision, 2);
  await assert.rejects(updateInbox(root, edited.id, 1, { description: "stale" }), /changed/);
  await assert.rejects(dispositionInbox(root, edited.id, 2, { disposition: "deferred" }), /reason/);
  const deferred = await dispositionInbox(root, edited.id, 2, { disposition: "deferred", reason: "Later" });
  const reopened = await dispositionInbox(root, edited.id, deferred.revision, { disposition: "reviewed" });
  const rejected = await dispositionInbox(root, edited.id, reopened.revision, { disposition: "resolved", outcome: { kind: "rejected", reason: "Outside product scope" } });
  const renewed = await dispositionInbox(root, edited.id, rejected.revision, { disposition: "captured" });
  assert.equal(renewed.outcomes[0].kind, "rejected");
  const target = await captureInbox(root, { ...minimal, title: "Surviving idea" });
  const merged = await dispositionInbox(root, edited.id, renewed.revision, { disposition: "resolved", outcome: { kind: "merged", reason: "Same intent", mergedInto: target.id } });
  assert.equal(merged.outcomes.length, 2); assert.equal(merged.relatedItems[0], target.id);
  await assert.rejects(dispositionInbox(root, target.id, 1, { disposition: "resolved", outcome: { kind: "merged", reason: "cycle", mergedInto: original.id } }), /cycle/);
  const removed = await removeRecord(root, "inbox", target.id);
  assert.ok(removed.retainedReferences.some(r => r.id === original.id));
  assert.deepEqual((await inspectLinks(root, original.id)).unresolved, [target.id]);
  const associated = await captureInbox(root, minimal);
  const result = await dispositionInbox(root, associated.id, 1, { disposition: "resolved", outcome: { kind: "associated", reason: "Already covered", specIds: ["F-0001"] } });
  assert.equal(result.outcomes[0].kind, "associated");
  await assert.rejects(updateInbox(root, original.id, merged.revision, { outcomes: [] } as any), /Unsupported field/);
});

test("minimal observations retain unknown metadata, positive feedback, explicit local retention and source identity", async () => {
  const root = await fixture(); const before = await readFile(path.join(root, featurePath), "utf8");
  const a = await captureObservation(root, observation); const b = await captureObservation(root, observation);
  assert.notEqual(a.id, b.id); assert.equal(a.sourceAlias, b.sourceAlias);
  assert.equal("runtimeVersion" in a, false); assert.equal("eventTime" in a, false); assert.equal("evidence" in a, false);
  assert.equal((await listInbox(root)).length, 0);
  assert.equal((await inspectObservation(root, a.id)).behavior, observation.behavior);
  await removeRecord(root, "observations", a.id); assert.equal((await listObservations(root)).length, 1);
  assert.equal(await readFile(path.join(root, featurePath), "utf8"), before);
  await assert.rejects(captureObservation(root, { ...observation, sourceAlias: "C:\\private\\project" }), /portable/);
  await assert.rejects(captureObservation(root, { ...observation, eventTime: "unknown" }), /date/);
  await assert.rejects(captureObservation(root, { ...observation, evidence: [{ kind: "fabricated", text: "?" }] } as any), /evidence kind/);
});

test("read-only policy, actual storage failures, malformed records, busy writers and junctions are explicit", async () => {
  const root = await fixture();
  await assert.rejects(captureInbox(root, minimal, { writable: false }), /writable/);
  await assert.rejects(captureObservation(root, observation, { writable: false }), /writable/);
  await assert.rejects(adoptFeedback(root, { writable: false }), /writable/);
  const item = await captureInbox(root, minimal);
  const readonlyPath = path.join(root, `specforge/inbox/${item.id}.json`);
  await chmod(readonlyPath, 0o444);
  try { await assert.rejects(updateInbox(root, item.id, 1, { title: "Cannot write" }), /Cannot write/); }
  finally { await chmod(readonlyPath, 0o666); }
  await withMetadataLock(root, {}, () => assert.rejects(updateInbox(root, item.id, 1, { title: "New" }), /active/));
  await writeFile(path.join(root, `specforge/inbox/${item.id}.json`), "{broken");
  await assert.rejects(listInbox(root), /invalid JSON/);
  const blocked = await fixture(); await writeFile(path.join(blocked, "specforge/feedback"), "not a directory");
  await assert.rejects(captureObservation(blocked, observation));
  const target = await fixture(); const linked = await fixture();
  await symlink(path.join(target, "specforge"), path.join(linked, "specforge/feedback"), process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(captureObservation(linked, observation), /junction/);
  assert.equal((await listObservations(target)).length, 0);
});

test("selected transfer validates inspected digests, preserves independent reports and refuses conflicts or unsupported packages", async () => {
  const consumer = await fixture(); const dev = await fixture();
  const a = await captureObservation(consumer, observation); const b = await captureObservation(consumer, observation);
  await assert.rejects(exportObservations(consumer, []), /Inspect/);
  await assert.rejects(exportObservations(consumer, [{ id: a.id, digest: "stale" }]), /differs/);
  const selected = await exportObservations(consumer, [{ id: a.id, digest: feedbackDigest(a) }]);
  assert.equal(selected.observations.length, 1); assert.equal(JSON.stringify(selected).includes(consumer), false);
  assert.equal((await importObservations(dev, selected)).outcomes[0].status, "imported");
  assert.equal((await importObservations(dev, selected)).outcomes[0].status, "already-imported");
  const changed = structuredClone(selected); changed.observations[0].behavior = "conflicting";
  assert.equal((await importObservations(dev, changed)).ok, false);
  assert.deepEqual(await inspectObservation(dev, a.id), a);
  const both = { ...selected, observations: [a, b] }; await importObservations(dev, both);
  assert.equal((await listObservations(dev)).length, 2);
  await assert.rejects(importObservations(dev, { ...selected, formatVersion: "99" } as any), /Unsupported feedback package/);
  await assert.rejects(importObservations(dev, { ...selected, observations: [{ ...a, runtimeVersion: 7 }] } as any), /non-empty string/);
  await assert.rejects(importObservations(dev, selected, { writable: false }), /writable/);
});

test("agent enrichment retains raw facts and rationale, and never contaminates canonical discovery or recommendations", async () => {
  const root = await fixture(); const before = await composeRepository(root);
  const a = await captureObservation(root, observation); const b = await captureObservation(root, { ...observation, interpretation: "A possible general practice." });
  const item = await captureInbox(root, minimal);
  const input = { observationIds: [a.id, b.id], rationale: "Two independent positive reports; preserve the useful practice. Impact and confidence considered separately; no required score." };
  const enriched = await enrichInbox(root, item.id, 1, input);
  assert.equal(enriched.sourceObservations.length, 2);
  assert.equal((await enrichInbox(root, item.id, enriched.revision, input)).revision, enriched.revision);
  assert.deepEqual(await inspectObservation(root, a.id), a);
  const parsed = await parseRepository(root); assert.deepEqual(parsed.canonicalNodes.map(n => n.id), before.canonicalNodes.map(n => n.id));
  assert.equal(parsed.canonicalNodes.some(n => n.id.startsWith("obs-") || n.id.startsWith("inbox-")), false);
  const after = await composeRepository(root); assert.deepEqual(rankRecommendedNextWork(after.composedNodes), rankRecommendedNextWork(before.composedNodes));
});

test("manual and agent proposal review supports coherent creates/updates, many-to-many lineage and retry-safe incorporation", async () => {
  const root = await fixture(); const a = await captureInbox(root, minimal); const b = await captureInbox(root, minimal);
  const overlay = await readFile(path.join(root, "specforge/overlay/local-dev.overlay.json"), "utf8");
  const service = createProposalService(); const input = await proposalInput(root, [a.id, b.id]);
  const draft = await service.prepareProposal(root, input);
  assert.equal(draft.review.targets.length, 3); assert.ok(draft.review.targets.every(t => t.after.includes(`Source inbox: ${a.id}, reviewed revision 1`)));
  await assert.rejects(service.promoteProposal(root, draft.id, draft.confirmation, false), /explicitly confirm/);
  await assert.rejects(service.promoteProposal(root, draft.id, "different-content", true), /exact/);
  assert.equal((await inspectInbox(root, a.id)).outcomes.length, 0);
  const promoted = await service.promoteProposal(root, draft.id, draft.confirmation, true);
  assert.equal(promoted.status, "promoted"); assert.equal(promoted.outcome?.canonicalComplete, true);
  const result = await inspectInbox(root, a.id); assert.equal(result.disposition, "resolved"); assert.equal(result.outcomes[0].specIds?.length, 3);
  assert.equal(await readFile(path.join(root, "specforge/overlay/local-dev.overlay.json"), "utf8"), overlay);
  await service.promoteProposal(root, draft.id, draft.confirmation, true); assert.equal((await inspectInbox(root, a.id)).outcomes.length, 1);
  const edited = await updateInbox(root, a.id, result.revision, { description: "A later refinement" });
  const manual = await proposalInput(root, [a.id]); manual.operations = [manual.operations[1]];
  const next = await service.prepareProposal(root, manual); await service.promoteProposal(root, next.id, next.confirmation, true);
  assert.equal((await inspectInbox(root, a.id)).outcomes.length, 2);
  const saved = await readFile(path.join(root, featurePath), "utf8"); assert.ok(saved.includes("Keep prior notes.")); assert.ok(saved.includes(`reviewed revision ${edited.revision}`)); assert.ok(saved.includes("reviewed revision 1"));
  const zeroSource = await proposalInput(root); zeroSource.operations = [zeroSource.operations[1]]; zeroSource.attribution = ["Manual author"];
  const direct = await service.prepareProposal(root, zeroSource); assert.equal((await service.promoteProposal(root, direct.id, direct.confirmation, true)).status, "promoted");
});

test("rejected, invalid, stale-input, stale-spec, read-only and unresolved proposals never claim incorporation", async () => {
  const root = await fixture(); const source = await captureInbox(root, minimal); const service = createProposalService();
  const input = await proposalInput(root, [source.id]); const raw = await readFile(path.join(root, featurePath), "utf8");
  const rejected = await service.prepareProposal(root, input); await service.rejectProposal(root, rejected.id, "Needs revision");
  await assert.rejects(service.promoteProposal(root, rejected.id, rejected.confirmation, true), /consumed or rejected/);
  const staleInput = await service.prepareProposal(root, input); await updateInbox(root, source.id, 1, { context: "Changed" });
  await assert.rejects(service.promoteProposal(root, staleInput.id, staleInput.confirmation, true), /input changed/);
  const staleSpec = await service.prepareProposal(root, input); await writeFile(path.join(root, featurePath), raw.replace("Useful behavior.", "A changed source."));
  await assert.rejects(service.promoteProposal(root, staleSpec.id, staleSpec.confirmation, true), /authoring|changed|revision/i);
  const unresolved = await service.prepareProposal(root, { ...await proposalInput(root), unresolvedDecisions: ["Which behavior?"] });
  assert.deepEqual(unresolved.input.unresolvedDecisions, ["Which behavior?"]);
  await assert.rejects(service.promoteProposal(root, unresolved.id, unresolved.confirmation, true), /Resolve/);
  const invalid = await proposalInput(root); (invalid.operations[0] as any).parentId = "F-0001";
  await assert.rejects(service.prepareProposal(root, invalid), /hierarchy/i);
  await assert.rejects(service.prepareProposal(root, await proposalInput(root), { writable: false }), /writable/);
  assert.equal((await inspectInbox(root, source.id)).outcomes.length, 0);
});

test("partial application withholds completion and requires explicit new review for remaining targets", async () => {
  const root = await fixture(); const source = await captureInbox(root, minimal);
  const service = createProposalService({ beforeWrite: (_target, index) => { if (index === 1) throw new Error("injected disk failure"); } });
  const draft = await service.prepareProposal(root, await proposalInput(root, [source.id]));
  const result = await service.promoteProposal(root, draft.id, draft.confirmation, true);
  assert.equal(result.status, "incomplete"); assert.equal(result.outcome?.applied.length, 1); assert.equal(result.outcome?.unapplied.length, 2);
  assert.equal((await inspectInbox(root, source.id)).outcomes.length, 0);
  await assert.rejects(service.promoteProposal(root, draft.id, draft.confirmation, true), /consumed/);
  await assert.rejects(service.recoverProposal(root, draft.id, draft.confirmation, true), /Unapplied/);
  const retryInput = await proposalInput(root, [source.id]); retryInput.operations = retryInput.operations.filter(op => op.id !== "S-0090");
  const retry = createProposalService(); const prepared = await retry.prepareProposal(root, retryInput);
  assert.equal((await retry.promoteProposal(root, prepared.id, prepared.confirmation, true)).status, "promoted");
  assert.equal((await inspectInbox(root, source.id)).outcomes.length, 1);
});

test("refresh and linkage failures preserve canonical success and recover without duplicate nodes or links", async () => {
  const root = await fixture(); const a = await captureInbox(root, minimal); const b = await captureInbox(root, minimal); let shouldFail = true;
  const service = createProposalService({ refresh: async () => { throw new Error("injected refresh failure"); }, beforeLink: (_id, index) => { if (index === 1 && shouldFail) throw new Error("injected link storage failure"); } });
  const draft = await service.prepareProposal(root, await proposalInput(root, [a.id, b.id]));
  const pending = await service.promoteProposal(root, draft.id, draft.confirmation, true);
  assert.equal(pending.status, "links-pending"); assert.equal(pending.outcome?.status, "saved-not-refreshed");
  assert.equal((await inspectInbox(root, a.id)).outcomes.length, 1); assert.equal((await inspectInbox(root, b.id)).outcomes.length, 0);
  shouldFail = false; const recovered = await service.recoverProposal(root, draft.id, draft.confirmation, true);
  assert.equal(recovered.status, "promoted"); assert.equal((await inspectInbox(root, a.id)).outcomes.length, 1); assert.equal((await inspectInbox(root, b.id)).outcomes.length, 1);
  assert.equal((await parseRepository(root)).canonicalNodes.length, 4);
});

test("interrupted application journal recovers only exact saved targets and rejects changed review artifacts", async () => {
  const root = await fixture(); const source = await captureInbox(root, minimal);
  const writer = createProposalService({ beforeLink: () => { throw new Error("interrupted before source linkage"); } });
  const prepared = await writer.prepareProposal(root, await proposalInput(root, [source.id]));
  const result = await writer.promoteProposal(root, prepared.id, prepared.confirmation, true);
  assert.equal(result.status, "links-pending");
  const journal = path.join(root, `specforge/proposals/${prepared.id}.json`);
  result.status = "applying"; delete result.outcome; await writeFile(journal, JSON.stringify(result));
  const recovered = await createProposalService().recoverProposal(root, prepared.id, prepared.confirmation, true);
  assert.equal(recovered.status, "promoted"); assert.equal((await inspectInbox(root, source.id)).outcomes.length, 1);
  recovered.review.targets[0].after += "Unreviewed change"; await writeFile(journal, JSON.stringify(recovered));
  await assert.rejects(inspectProposal(root, prepared.id), /changed or is unsupported/);
});

test("source and generated consumer CLI share capture, inspect, invalid update, malformed record and storage-failure behavior", async () => {
  for (const distributed of [false, true]) {
    const root = await fixture(); await install(root);
    const input = path.join(root, "input.json"); await writeFile(input, JSON.stringify(minimal));
    const item = processCli(root, distributed, ["inbox", "capture", root, "--input", input]).result;
    assert.equal(processCli(root, distributed, ["inbox", "inspect", root, "--id", item.id]).result.item.id, item.id);
    await writeFile(input, JSON.stringify({ title: 42 }));
    assert.equal(processCli(root, distributed, ["inbox", "update", root, "--id", item.id, "--revision", "1", "--input", input], 1).ok, false);
    await writeFile(input, JSON.stringify(observation));
    const obs = processCli(root, distributed, ["feedback", "capture", root, "--input", input]).result;
    assert.equal("runtimeVersion" in obs, false); assert.equal("toolingVersion" in obs, false);
    assert.equal(processCli(root, distributed, ["feedback", "inspect", root, "--id", obs.id]).result.digest, feedbackDigest(obs));
    await writeFile(path.join(root, `specforge/feedback/observations/${obs.id}.json`), "{broken");
    assert.equal(processCli(root, distributed, ["feedback", "list", root], 1).code, "invalid-record");
    const blocked = await fixture(); await writeFile(path.join(blocked, "specforge/feedback"), "file");
    const failure = processCli(root, distributed, ["feedback", "capture", blocked, "--input", input], 1);
    assert.equal(failure.optionalFeedback, true);
    assert.equal(processCli(root, distributed, ["capabilities"]).result.toolingVersion, "0.3.0");
  }
});

test("explicit adoption upgrades managed consumers and preserves customized instructions, unknown/future tooling and read-only sources", async () => {
  for (const state of ["old", "missing", "customized", "unknown", "future"]) {
    const root = await fixture(); if (state !== "missing") await install(root, "0.2.1");
    await writeFile(path.join(root, "AGENTS.md"), "My custom root instructions\n");
    await writeFile(path.join(root, "specforge/ai-coder-instructions.md"), "My customized instructions\n");
    const runtime = path.join(root, "specforge/tools/specforge-cli.mjs");
    if (state === "customized") await writeFile(runtime, "// My customized runtime\n");
    if (["unknown", "future"].includes(state)) {
      const target = path.join(root, "specforge/tools/specforge-cli.manifest.json"); const manifest = JSON.parse(await readFile(target, "utf8"));
      manifest.version = state === "unknown" ? "0.1.9" : "99.0.0"; await writeFile(target, JSON.stringify(manifest));
    }
    const originalRuntime = state !== "missing" ? await readFile(runtime, "utf8") : "";
    const first = await cli(["feedback", "adopt", root]); assert.equal(first.code, 0);
    const second = await cli(["feedback", "adopt", root]); assert.equal(second.result.status, "unchanged");
    assert.equal(await readFile(path.join(root, "AGENTS.md"), "utf8"), "My custom root instructions\n");
    assert.equal(await readFile(path.join(root, "specforge/ai-coder-instructions.md"), "utf8"), "My customized instructions\n");
    if (["old", "missing"].includes(state)) assert.equal(processCli(root, true, ["capabilities"]).result.toolingVersion, "0.3.0");
    else { assert.equal(await readFile(runtime, "utf8"), originalRuntime); assert.ok(first.result.tooling.some((a: any) => a.operation === "skipped")); }
    assert.ok(second.result.tooling.every((a: any) => a.operation === "skipped"));
  }
});

test("existing sample consumer to development project completes transfer, existing-spec promotion and append-only later follow-up", async () => {
  const consumer = await mkdtemp(path.join(os.tmpdir(), "specforge-existing-consumer-"));
  await cp(path.join(repo, "examples/sample-spec-repo"), consumer, { recursive: true });
  await install(consumer, "0.2.1");
  assert.equal((await cli(["feedback", "adopt", consumer])).code, 0);
  const input = path.join(consumer, "selected-input.json"); await writeFile(input, JSON.stringify(observation));
  const a = processCli(consumer, true, ["feedback", "capture", consumer, "--input", input]).result;
  const b = processCli(consumer, true, ["feedback", "capture", consumer, "--input", input]).result;
  const inspected = [a, b].map(o => processCli(consumer, true, ["feedback", "inspect", consumer, "--id", o.id]).result);
  await writeFile(input, JSON.stringify(inspected.map(r => ({ id: r.item.id, digest: r.digest }))));
  const pack = processCli(consumer, true, ["feedback", "export", consumer, "--input", input]).result;
  const dev = await fixture(); const transfer = path.join(dev, "selected-package.json"); await writeFile(transfer, JSON.stringify(pack));
  const first = processCli(dev, false, ["feedback", "import", dev, "--input", transfer]);
  const repeat = processCli(dev, false, ["feedback", "import", dev, "--input", transfer]);
  assert.ok(repeat.result.outcomes.every((r: any) => r.status === "already-imported"));
  const item = await captureInbox(dev, minimal);
  const enriched = await enrichInbox(dev, item.id, 1, { observationIds: [a.id, b.id], rationale: "Retain useful recovery guidance; selected evidence supports enriching existing work." });
  const proposal = await proposalInput(dev, [item.id]); proposal.operations = [proposal.operations[1]];
  const proposalFile = path.join(dev, "proposal-input.json"); await writeFile(proposalFile, JSON.stringify(proposal));
  const prepared = processCli(dev, false, ["proposal", "prepare", dev, "--input", proposalFile]).result;
  assert.equal((await inspectInbox(dev, item.id)).revision, enriched.revision);
  const promoted = processCli(dev, false, ["proposal", "promote", dev, "--id", prepared.id, "--confirmation", prepared.confirmation, "--confirm"]).result;
  assert.equal(promoted.status, "promoted");
  // Record this fixture's actual implementation check using the existing slice contract.
  const historical = { sliceId: "SL-0001", title: "Fixture recovery improvement", planningStatus: "done", linkedSpecIds: ["F-0001"], objective: "Verify saved recovery requirements", hypothesis: "Reviewed content can be saved safely", scope: { included: ["F-0001"], excluded: ["Live external retest"] }, work: [{ workId: "PW-001", specId: "F-0001", type: "validation", description: "Verify saved content" }], entryCriteria: [], exitCriteria: [{ criterionId: "XC-001", description: "Exact saved content verified", met: true, evidenceIds: ["OE-001"] }], requiredEvidence: [{ evidenceId: "RE-001", description: "Saved Feature matches reviewed content" }], observedEvidence: [{ evidenceId: "OE-001", description: "Shared authoring verified exact saved Feature content and lineage", satisfies: ["RE-001"], assessment: "passed", artifactPath: featurePath, observedAt: "2026-12-10" }], decisions: [], blockers: [], resolution: "validated" };
  const overlayPath = path.join(dev, "specforge/overlay/local-dev.overlay.json");
  await writeFile(overlayPath, JSON.stringify({ version: "0.2", repositoryId: "fixture", entries: [], executionSlices: [historical] }));
  const historyBytes = await readFile(overlayPath, "utf8"); const followups = [];
  for (const result of ["not-retested", "partially-resolved", "resolved", "still-present"] as const) {
    followups.push(await recordFollowup(dev, { observationIds: [a.id], inboxIds: [item.id], specIds: ["F-0001"], sliceIds: [historical.sliceId], result, description: `Later usage: ${result}. Unknown runtime version; qualitative fixture evidence only.` }));
  }
  assert.equal((await readRecords(dev, "followups")).length, 4);
  assert.equal(await readFile(overlayPath, "utf8"), historyBytes);
  assert.equal("runtimeVersion" in followups[0], false); assert.equal(followups[0].evidence[0].kind, "unavailable");
  const removal = await removeRecord(dev, "observations", a.id); assert.ok(removal.retainedReferences.some(r => r.id === item.id));
  assert.ok((await inspectLinks(dev, item.id)).unresolved.includes(a.id));
  assert.equal((await inspectObservation(consumer, a.id)).id, a.id);
  if (process.env.SPECFORGE_FEEDBACK_REPORT) {
    const report = { observedAt: "2026-12-10", scenario: "Existing sample consumer upgraded from 0.2.1 to 0.3.0; distributed capture/inspect/export to separate writable development fixture", sourceAccess: "Import, enrichment and promotion use only the selected package; no consumer path or source required", observations: pack.observations, firstImport: first.result, repeatImport: repeat.result, inbox: await inspectInbox(dev, item.id), promotion: promoted, implementationSlice: historical, followups, historicalEvidenceUnchanged: true, limitation: "Uses local consumer/development fixtures, not a live external consumer retest or new verified external execution evidence." };
    await mkdir(path.dirname(process.env.SPECFORGE_FEEDBACK_REPORT), { recursive: true }); await writeFile(process.env.SPECFORGE_FEEDBACK_REPORT, JSON.stringify(report, null, 2) + "\n");
  }
});
