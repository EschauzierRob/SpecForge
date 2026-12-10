import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createAuthoringService } from "../authoring/service.ts";
import type { AuthoringServiceOptions } from "../authoring/service.ts";
import type { AuthoringOperation, AuthoringOutcome, AuthoringReview } from "../authoring/types.ts";
import { digest, fail, readMetadata, recordPath, withMetadataLock, writeMetadata } from "./store.ts";
import type { FeedbackPolicy } from "./store.ts";
import { inspectInbox, keys, saveInbox, textField } from "./service.ts";
import type { InboxRecord } from "./types.ts";

export interface ProposalInput {
  operations: AuthoringOperation[]; sourceIds: string[]; attribution: string[];
  assumptions: string[]; unresolvedDecisions: string[];
}
interface SourceReview { id: string; revision: number; digest: string }
export interface ProposalArtifact {
  formatVersion: "1"; id: string; createdAt: string;
  input: ProposalInput; sources: SourceReview[]; review: AuthoringReview; confirmation: string;
  status: "prepared" | "rejected" | "applying" | "incomplete" | "not-applied" | "links-pending" | "promoted";
  outcome?: Omit<AuthoringOutcome, "workspace">;
  linkageError?: string; rejectionReason?: string;
}
export interface ProposalServiceOptions extends AuthoringServiceOptions {
  /** Host persistence integration / deterministic linkage failure injection. */
  beforeLink?: (sourceId: string, index: number) => void | Promise<void>;
}
function fingerprint(item: InboxRecord): string {
  const { activities, ...content } = item; return digest(content);
}
function confirmationFor(artifact: Pick<ProposalArtifact, "input" | "sources" | "review">): string {
  return digest({ input: artifact.input, sources: artifact.sources, review: artifact.review });
}
export async function inspectProposal(root: string, id: string): Promise<ProposalArtifact> {
  const value = await readMetadata(root, recordPath("proposals", id));
  keys(value, ["formatVersion", "id", "createdAt", "input", "sources", "review", "confirmation", "status", "outcome", "linkageError", "rejectionReason"]);
  if (!["prepared", "rejected", "applying", "incomplete", "not-applied", "links-pending", "promoted"].includes(value.status) || !Array.isArray(value.sources) || !Array.isArray(value.review?.targets) || !value.review.targets.length) fail("invalid-proposal", "Invalid proposal status, sources or targets; inspect the artifact and prepare again.");
  if (["links-pending", "promoted"].includes(value.status) && value.outcome?.canonicalComplete !== true) fail("invalid-proposal", "Proposal claims completion without a canonical persistence outcome. Inspect actual files and recover explicitly.");
  if (value.formatVersion !== "1" || value.id !== id || !id.startsWith("proposal-") || confirmationFor(value) !== value.confirmation) fail("invalid-proposal", "Proposal artifact changed or is unsupported. Prepare a new proposal and review it again.");
  return value;
}
export function createProposalService(host: ProposalServiceOptions = {}) {
  const authoring = createAuthoringService(host);
  async function checkPolicy(root: string, policy: FeedbackPolicy) {
    if (policy.writable === false || host.canWrite && !await host.canWrite(path.resolve(root))) fail("read-only", "Proposal changes require a writable canonical project.");
  }
  async function prepareProposal(root: string, input: ProposalInput, policy: FeedbackPolicy = {}): Promise<ProposalArtifact> {
    keys(input, ["operations", "sourceIds", "attribution", "assumptions", "unresolvedDecisions"]);
    for (const field of ["sourceIds", "attribution", "assumptions", "unresolvedDecisions"] as const) {
      if (!Array.isArray(input[field]) || input[field].some(v => typeof v !== "string" || !v.trim())) fail("input", `${field} must be an array of non-empty strings (or []).`);
    }
    if (new Set(input.sourceIds).size !== input.sourceIds.length) fail("input", "Select each inbox source once.");
    await checkPolicy(root, policy);
    return withMetadataLock(root, policy, async () => {
      const items = await Promise.all(input.sourceIds.map(id => inspectInbox(root, id)));
      const sources = items.map(item => ({ id: item.id, revision: item.revision, digest: fingerprint(item) }));
      const operations = structuredClone(input.operations);
      if (!Array.isArray(operations) || !operations.length) fail("input", "Supply a coherent non-empty authoring operations array.");
      const sourceNotes = sources.map(s => `Source inbox: ${s.id}, reviewed revision ${s.revision}`);
      for (const op of operations) {
        if (!op || !op.fields || typeof op.fields !== "object") fail("input", "Each operation needs authoring fields.");
        if (sourceNotes.length) {
          let notes = op.fields.notes;
          if (notes === undefined && op.mode === "update") notes = (await authoring.loadAuthoringDocument(root, op.id, policy)).fields.notes;
          if (notes !== undefined && typeof notes !== "string") fail("input", "Notes must contain Markdown text.");
          const previous = notes && notes.trim() !== "None" ? notes.trimEnd() : "";
          op.fields.notes = [previous, ...sourceNotes.filter(ref => !previous.split(/\r?\n/).includes(ref))].filter(Boolean).join("\n");
        }
      }
      const prepared = await authoring.prepareAuthoring(root, operations, { ...policy, attribution: input.attribution });
      if (!prepared.ok) fail("authoring-validation", JSON.stringify(prepared.issues));
      const artifact: ProposalArtifact = {
        formatVersion: "1", id: `proposal-${randomUUID()}`, createdAt: new Date().toISOString(), input: { ...structuredClone(input), operations }, sources, review: prepared.review,
        confirmation: "", status: "prepared",
      };
      artifact.confirmation = confirmationFor(artifact);
      await writeMetadata(root, recordPath("proposals", artifact.id), artifact, policy);
      for (const item of items) {
        await saveInbox(root, { ...item, activities: [...item.activities, { proposalId: artifact.id, inputRevision: item.revision, at: artifact.createdAt }] }, policy);
      }
      return artifact;
    });
  }
  async function linkSources(root: string, artifact: ProposalArtifact, policy: FeedbackPolicy): Promise<ProposalArtifact> {
    if (!artifact.outcome?.canonicalComplete) fail("incomplete", "Canonical completion has not been established; incorporation links are withheld.");
    // Verify actual saved content again, including during recovery after a process interruption.
    for (const target of artifact.review.targets) {
      if (await readFile(path.join(path.resolve(root), target.path), "utf8") !== target.after) fail("recovery", `Saved content differs at ${target.path}; inspect all effects before preparing a recovery proposal. Links remain withheld.`);
    }
    try {
      for (const [index, source] of artifact.sources.entries()) {
        const item = await inspectInbox(root, source.id);
        if (item.outcomes.some(o => o.proposalId === artifact.id)) continue;
        await host.beforeLink?.(source.id, index);
        const at = new Date().toISOString();
        const outcome = { kind: "incorporated" as const, reason: "Confirmed canonical changes persisted; implementation and later benefit remain separate.", specIds: artifact.review.targets.map(t => t.id), proposalId: artifact.id, reviewedRevision: source.revision };
        await saveInbox(root, { ...item, outcomes: [...item.outcomes, outcome],
          // A later source edit during linkage recovery must not be resolved as reviewed content.
          disposition: fingerprint(item) === source.digest ? "resolved" : item.disposition,
          reason: fingerprint(item) === source.digest ? outcome.reason : item.reason,
          history: [...item.history, { disposition: fingerprint(item) === source.digest ? "resolved" : item.disposition, reason: outcome.reason, outcome, at }],
          revision: item.revision + 1, updatedAt: at }, policy);
      }
      artifact.status = "promoted"; delete artifact.linkageError;
    } catch (e) { artifact.status = "links-pending"; artifact.linkageError = `Canonical content saved. Retry linkage recovery only; do not reapply. ${String(e)}`; }
    await writeMetadata(root, recordPath("proposals", artifact.id), artifact, policy); return artifact;
  }
  async function promoteProposal(root: string, id: string, confirmation: string, confirmed: boolean, policy: FeedbackPolicy = {}): Promise<ProposalArtifact> {
    await checkPolicy(root, policy);
    return withMetadataLock(root, policy, async () => {
      const artifact = await inspectProposal(root, id);
      if (confirmed !== true || confirmation !== artifact.confirmation) fail("confirmation", "Inspect the full proposal and explicitly confirm its exact confirmation digest.");
      if (artifact.input.unresolvedDecisions.length) fail("unresolved-decisions", "Resolve blocking product decisions in a new reviewed proposal before promotion.");
      if (artifact.status === "promoted") return artifact;
      if (artifact.status === "links-pending") return linkSources(root, artifact, policy);
      if (artifact.status !== "prepared") fail("recovery", "Proposal was consumed or rejected. Inspect applied/unapplied targets; recover linkage or prepare a new proposal excluding already applied changes.");
      if (Date.parse(artifact.review.expiresAt) < Date.now()) fail("stale-review", "Proposal review expired; prepare and review again.");
      for (const source of artifact.sources) {
        const item = await inspectInbox(root, source.id);
        if (item.revision !== source.revision || fingerprint(item) !== source.digest) fail("stale-input", "A reviewed inbox input changed; prepare a new proposal and obtain renewed review.");
      }
      // Reconstruct the ephemeral shared review in this process, binding it to the persisted exact preview.
      const prepared = await authoring.prepareAuthoring(root, artifact.input.operations, { ...policy, attribution: artifact.input.attribution });
      if (!prepared.ok) fail("authoring-validation", JSON.stringify(prepared.issues));
      if (prepared.review.revision !== artifact.review.revision || digest(prepared.review.targets) !== digest(artifact.review.targets) || digest(prepared.review.attribution) !== digest(artifact.review.attribution)) fail("stale-review", "Canonical content or target inventory changed; prepare and inspect a new proposal.");
      artifact.status = "applying"; await writeMetadata(root, recordPath("proposals", id), artifact, policy);
      const { workspace, ...outcome } = await authoring.applyAuthoring(root, prepared.review.reviewId, true, policy);
      artifact.outcome = outcome; artifact.status = outcome.canonicalComplete ? "links-pending" : outcome.status === "incomplete" ? "incomplete" : "not-applied";
      try { await writeMetadata(root, recordPath("proposals", id), artifact, policy); }
      catch (e) { fail("journal-failed", `Application outcome: ${JSON.stringify(outcome)}. Do not reapply. Inspect proposal ${id} and recover exact saved targets after repairing metadata storage. ${String(e)}`); }
      return outcome.canonicalComplete ? linkSources(root, artifact, policy) : artifact;
    });
  }
  async function recoverProposal(root: string, id: string, confirmation: string, confirmed: boolean, policy: FeedbackPolicy = {}) {
    await checkPolicy(root, policy);
    return withMetadataLock(root, policy, async () => {
      const artifact = await inspectProposal(root, id);
      if (confirmed !== true || confirmation !== artifact.confirmation) fail("confirmation", "Recovery requires explicit confirmation of the original reviewed content.");
      if (artifact.status === "promoted") return artifact;
      if (!["applying", "links-pending", "incomplete"].includes(artifact.status)) fail("recovery", "No interrupted application to recover. Prepare/review before promotion.");
      const applied: string[] = []; const unapplied: string[] = [];
      for (const target of artifact.review.targets) {
        try {
          if (await readFile(path.join(path.resolve(root), target.path), "utf8") === target.after) applied.push(target.path); else unapplied.push(target.path);
        } catch { unapplied.push(target.path); }
      }
      if (unapplied.length) fail("incomplete", `Canonical application is incomplete. Applied: ${applied.join(", ") || "none"}. Unapplied or changed: ${unapplied.join(", ")}. Prepare a new explicit recovery proposal; no incorporation links recorded.`);
      artifact.outcome = { status: "saved-not-refreshed", canonicalComplete: true, applied, unapplied: [], issues: [{ code: "recovered", message: "Actual exact saved content verified after interrupted application. Refresh the workspace; do not reapply." }] };
      artifact.status = "links-pending"; await writeMetadata(root, recordPath("proposals", id), artifact, policy);
      return linkSources(root, artifact, policy);
    });
  }
  async function rejectProposal(root: string, id: string, reason: string, policy: FeedbackPolicy = {}) {
    textField(reason, "rejection reason"); await checkPolicy(root, policy);
    return withMetadataLock(root, policy, async () => {
      const artifact = await inspectProposal(root, id);
      if (artifact.status !== "prepared") fail("proposal-state", "Only a prepared proposal can be rejected.");
      artifact.status = "rejected"; artifact.rejectionReason = reason;
      await writeMetadata(root, recordPath("proposals", id), artifact, policy); return artifact;
    });
  }
  return { prepareProposal, promoteProposal, recoverProposal, rejectProposal };
}
export const { prepareProposal, promoteProposal, recoverProposal, rejectProposal } = createProposalService();
