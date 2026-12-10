import { randomUUID } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { digest, fail, FeedbackError, guardMetadata, readMetadata, readRecords, recordId, recordPath, removeMetadata, stores, withMetadataLock, writeMetadata } from "./store.ts";
import type { FeedbackPolicy, Store } from "./store.ts";
import type { FeedbackPackage, Followup, FollowupInput, InboxOutcome, InboxRecord, Observation, ObservationInput } from "./types.ts";

const now = () => new Date().toISOString();
export function object(value: any): asserts value is Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("input", "Supply a JSON object.");
}
export function textField(value: any, field: string): asserts value is string {
  if (typeof value !== "string" || !value.trim()) fail("input", `${field} must be a non-empty string.`);
}
export function keys(value: any, allowed: string[]): void {
  object(value); for (const key of Object.keys(value)) if (!allowed.includes(key)) fail("input", `Unsupported field ${key}. Use the documented version 1 contract.`);
}
function strings(value: any, field: string): asserts value is string[] {
  if (!Array.isArray(value) || value.some(v => typeof v !== "string" || !v.trim()) || new Set(value).size !== value.length) fail("input", `${field} must be an array of unique non-empty strings.`);
}
function references(value: any, prefix: string, field: string): void {
  strings(value, field); for (const id of value) { recordId(id); if (!id.startsWith(prefix)) fail("identity", `${field} requires ${prefix} IDs.`); }
}
function evidence(value: any): void {
  if (!Array.isArray(value)) fail("input", "evidence must be an array of selected excerpts, references, or unavailable notices.");
  for (const e of value) { keys(e, ["kind", "text"]); if (!["excerpt", "reference", "unavailable"].includes(e.kind)) fail("input", "Unknown evidence kind."); textField(e.text, "evidence.text"); }
}
function time(value: any, field: string): void { if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) fail("input", `${field} must be a known ISO date/time.`); }
const observationFields = ["behavior", "capability", "sourceAlias", "eventTime", "runtimeVersion", "toolingVersion", "environment", "expectedBehavior", "category", "impact", "reproduction", "workaround", "interpretation", "suggestion", "evidence"];
export function validateObservation(value: any, stored = false): asserts value is Observation {
  keys(value, [...observationFields, ...(stored ? ["formatVersion", "id", "recordedAt"] : [])]);
  textField(value.behavior, "behavior"); textField(value.capability, "capability");
  for (const f of observationFields.filter(f => f !== "evidence")) if (value[f] !== undefined) textField(value[f], f);
  if (value.sourceAlias !== undefined && (/[/\\]/.test(value.sourceAlias) || value.sourceAlias.length > 120)) fail("input", "sourceAlias must be a portable opaque alias, without paths or slashes.");
  if (value.eventTime !== undefined) time(value.eventTime, "eventTime");
  if (value.evidence !== undefined) evidence(value.evidence);
  if (stored) {
    if (value.formatVersion !== "1") fail("version", "Unsupported observation version. Upgrade tooling or export a version 1 package.");
    recordId(value.id); if (!value.id.startsWith("obs-")) fail("identity", "Expected an observation ID.");
    textField(value.sourceAlias, "sourceAlias"); time(value.recordedAt, "recordedAt");
  }
}
function validateInbox(value: any): asserts value is InboxRecord {
  keys(value, ["formatVersion", "id", "title", "description", "context", "category", "createdAt", "updatedAt", "revision", "disposition", "reason", "relatedItems", "sourceObservations", "analyses", "activities", "outcomes", "history"]);
  if (value.formatVersion !== "1") fail("version", "Unsupported inbox record version; upgrade tooling.");
  recordId(value.id); if (!value.id.startsWith("inbox-")) fail("identity", "Expected an inbox ID.");
  textField(value.title, "title"); textField(value.description, "description");
  for (const f of ["context", "category", "reason"]) if (value[f] !== undefined) textField(value[f], f);
  time(value.createdAt, "createdAt"); time(value.updatedAt, "updatedAt");
  if (!Number.isInteger(value.revision) || value.revision < 1) fail("invalid-record", "Inbox revision must be a positive integer.");
  if (!["captured", "reviewed", "deferred", "resolved"].includes(value.disposition)) fail("invalid-record", "Unknown inbox disposition.");
  references(value.relatedItems, "inbox-", "relatedItems"); references(value.sourceObservations, "obs-", "sourceObservations");
  if ([value.analyses, value.activities, value.outcomes, value.history].some(v => !Array.isArray(v))) fail("invalid-record", "Inbox history and links must be arrays.");
  for (const outcome of value.outcomes) validateOutcome(outcome, true);
  for (const analysis of value.analyses) {
    keys(analysis, ["rationale", "observationIds", "at"]); textField(analysis.rationale, "rationale"); references(analysis.observationIds, "obs-", "observationIds"); time(analysis.at, "analysis.at");
  }
  for (const activity of value.activities) {
    keys(activity, ["proposalId", "inputRevision", "at"]); recordId(activity.proposalId);
    if (!activity.proposalId.startsWith("proposal-") || !Number.isInteger(activity.inputRevision) || activity.inputRevision < 1) fail("invalid-record", "Invalid proposal activity identity/revision.");
    time(activity.at, "activity.at");
  }
  for (const entry of value.history) {
    keys(entry, ["disposition", "reason", "outcome", "at"]);
    if (!["captured", "reviewed", "deferred", "resolved"].includes(entry.disposition)) fail("invalid-record", "Unknown historical disposition.");
    time(entry.at, "history.at"); if (entry.reason !== undefined) textField(entry.reason, "history.reason"); if (entry.outcome !== undefined) validateOutcome(entry.outcome, true);
  }
  if (value.disposition === "deferred") textField(value.reason, "deferral reason");
  if (value.disposition === "resolved" && !value.outcomes.length) fail("invalid-record", "Resolved inbox items require an outcome.");
}
function validateOutcome(value: any, internal = false): void {
  keys(value, ["kind", "reason", "specIds", "sliceIds", "mergedInto", ...(internal ? ["proposalId", "reviewedRevision"] : [])]);
  if (!(internal ? ["incorporated", "associated", "merged", "rejected", "no-development"] : ["associated", "merged", "rejected", "no-development"]).includes(value.kind)) fail("input", "Use promotion for incorporated outcomes; disposition accepts associated, merged, rejected, or no-development.");
  textField(value.reason, "outcome.reason");
  if (value.specIds !== undefined) strings(value.specIds, "specIds");
  if (value.sliceIds !== undefined) strings(value.sliceIds, "sliceIds");
  if (value.kind === "associated" && !value.specIds?.length) fail("input", "Association requires existing specIds.");
  if (value.kind === "merged") { recordId(value.mergedInto); if (!value.mergedInto.startsWith("inbox-")) fail("input", "Merge into an inbox item."); }
  if (value.kind === "incorporated") {
    recordId(value.proposalId);
    if (!value.proposalId.startsWith("proposal-") || !value.specIds?.length || !Number.isInteger(value.reviewedRevision) || value.reviewedRevision < 1) fail("invalid-record", "Incorporation requires proposal identity, spec outcomes and reviewed revision.");
  }
}
export async function inspectInbox(root: string, id: string): Promise<InboxRecord> {
  const value = await readMetadata(root, recordPath("inbox", id)); validateInbox(value); if (value.id !== id) fail("identity", "Record filename and identity disagree."); return value;
}
export async function inspectObservation(root: string, id: string): Promise<Observation> {
  const value = await readMetadata(root, recordPath("observations", id)); validateObservation(value, true); if (value.id !== id) fail("identity", "Record filename and identity disagree."); return value;
}
export async function listInbox(root: string): Promise<InboxRecord[]> {
  const records = await readRecords(root, "inbox"); records.forEach(validateInbox); return records;
}
export async function listObservations(root: string): Promise<Observation[]> {
  const records = await readRecords(root, "observations"); records.forEach(r => validateObservation(r, true)); return records;
}
function revision(item: InboxRecord, expected: number): void {
  if (item.revision !== expected) fail("stale-input", `Inbox input changed (current revision ${item.revision}); inspect and review again.`);
}
export async function saveInbox(root: string, item: InboxRecord, policy: FeedbackPolicy): Promise<InboxRecord> {
  validateInbox(item); await writeMetadata(root, recordPath("inbox", item.id), item, policy); return item;
}
export async function captureInbox(root: string, input: { title: string; description: string; context?: string; category?: string }, policy: FeedbackPolicy = {}): Promise<InboxRecord> {
  keys(input, ["title", "description", "context", "category"]); textField(input.title, "title"); textField(input.description, "description");
  for (const f of ["context", "category"]) if ((input as any)[f] !== undefined) textField((input as any)[f], f);
  return withMetadataLock(root, policy, async () => {
    const at = now();
    return saveInbox(root, { ...input, formatVersion: "1", id: `inbox-${randomUUID()}`, createdAt: at, updatedAt: at, revision: 1, disposition: "captured", relatedItems: [], sourceObservations: [], analyses: [], activities: [], outcomes: [], history: [{ disposition: "captured", at }] }, policy);
  });
}
export async function updateInbox(root: string, id: string, expectedRevision: number, patch: { title?: string; description?: string; context?: string; category?: string; relatedItems?: string[] }, policy: FeedbackPolicy = {}): Promise<InboxRecord> {
  keys(patch, ["title", "description", "context", "category", "relatedItems"]);
  for (const [k, v] of Object.entries(patch)) if (k === "relatedItems") strings(v, k); else textField(v, k);
  return withMetadataLock(root, policy, async () => {
    const item = await inspectInbox(root, id); revision(item, expectedRevision);
    if (patch.relatedItems) for (const related of patch.relatedItems) { if (related === id) fail("input", "An item cannot relate to itself."); await inspectInbox(root, related); }
    const next = { ...item, ...patch }; if (digest(item) === digest(next)) return item;
    return saveInbox(root, { ...next, revision: item.revision + 1, updatedAt: now() }, policy);
  });
}
export async function dispositionInbox(root: string, id: string, expectedRevision: number, input: { disposition: InboxRecord["disposition"]; reason?: string; outcome?: InboxOutcome }, policy: FeedbackPolicy = {}): Promise<InboxRecord> {
  keys(input, ["disposition", "reason", "outcome"]);
  if (!["captured", "reviewed", "deferred", "resolved"].includes(input.disposition)) fail("input", "Use captured, reviewed, deferred, or resolved.");
  if (input.reason !== undefined) textField(input.reason, "reason");
  if (input.disposition === "deferred") textField(input.reason, "reason for deferral");
  if (input.disposition === "resolved") validateOutcome(input.outcome); else if (input.outcome !== undefined) fail("input", "Only a resolved disposition accepts an outcome.");
  return withMetadataLock(root, policy, async () => {
    const item = await inspectInbox(root, id); revision(item, expectedRevision);
    if (input.outcome?.specIds || input.outcome?.sliceIds) await validateWorkLinks(root, input.outcome.specIds ?? [], input.outcome.sliceIds ?? []);
    if (input.outcome?.kind === "merged") {
      let next = input.outcome.mergedInto!; const visited = new Set([id]);
      while (next) {
        if (visited.has(next)) fail("merge-cycle", "Merge redirects cannot form a cycle."); visited.add(next);
        const target = await inspectInbox(root, next);
        next = target.disposition === "resolved" ? target.outcomes.at(-1)?.mergedInto ?? "" : "";
      }
    }
    if (input.disposition === item.disposition && input.reason === item.reason && digest(input.outcome ?? null) === digest(item.history.at(-1)?.outcome ?? null)) return item;
    const at = now();
    return saveInbox(root, { ...item, disposition: input.disposition, reason: input.reason, revision: item.revision + 1, updatedAt: at,
      outcomes: input.outcome ? [...item.outcomes, input.outcome] : item.outcomes,
      relatedItems: input.outcome?.mergedInto ? [...new Set([...item.relatedItems, input.outcome.mergedInto])] : item.relatedItems,
      history: [...item.history, { ...input, at }] }, policy);
  });
}
export async function captureObservation(root: string, input: ObservationInput, policy: FeedbackPolicy = {}): Promise<Observation> {
  validateObservation(input);
  return withMetadataLock(root, policy, async () => {
    let alias = input.sourceAlias;
    if (!alias) {
      try { const identity = await readMetadata(root, "specforge/feedback/source.json"); keys(identity, ["formatVersion", "sourceAlias"]); if (identity.formatVersion !== "1") fail("version", "Unsupported source identity version."); alias = identity.sourceAlias; }
      catch (e) { if (!(e instanceof FeedbackError) || e.code !== "not-found") throw e; alias = `source-${randomUUID()}`; await writeMetadata(root, "specforge/feedback/source.json", { formatVersion: "1", sourceAlias: alias }, policy); }
    }
    const record = { ...input, sourceAlias: alias!, formatVersion: "1" as const, id: `obs-${randomUUID()}`, recordedAt: now() };
    validateObservation(record, true); await writeMetadata(root, recordPath("observations", record.id), record, policy); return record;
  });
}
export async function exportObservations(root: string, selection: { id: string; digest: string }[]): Promise<FeedbackPackage> {
  if (!Array.isArray(selection) || !selection.length) fail("selection", "Inspect observations first and supply selected IDs with their inspected digests.");
  const records: Observation[] = []; const ids = new Set<string>();
  for (const entry of selection) {
    keys(entry, ["id", "digest"]); if (ids.has(entry.id)) fail("selection", "Select each observation once."); ids.add(entry.id);
    const record = await inspectObservation(root, entry.id);
    if (digest(record) !== entry.digest) fail("stale-input", "Selected observation differs from inspected content; inspect and select again."); records.push(record);
  }
  return { kind: "specforge-observations", formatVersion: "1", observations: records };
}
export async function importObservations(root: string, input: FeedbackPackage, policy: FeedbackPolicy = {}) {
  keys(input, ["kind", "formatVersion", "observations"]);
  if (input.kind !== "specforge-observations" || input.formatVersion !== "1") fail("version", "Unsupported feedback package. Upgrade tooling or export a version 1 specforge-observations package.");
  if (!Array.isArray(input.observations)) fail("input", "Package observations must be an array.");
  input.observations.forEach(o => validateObservation(o, true));
  if (new Set(input.observations.map(o => o.id)).size !== input.observations.length) fail("identity", "Package repeats an identity; export each observation once.");
  return withMetadataLock(root, policy, async () => {
    const outcomes: { id: string; status: string; message?: string }[] = [];
    for (const observation of input.observations) {
      try {
        const existing = await inspectObservation(root, observation.id);
        outcomes.push({ id: observation.id, status: digest(existing) === digest(observation) ? "already-imported" : "conflict" });
      } catch (e) {
        if (!(e instanceof FeedbackError) || e.code !== "not-found") throw e;
        try { await writeMetadata(root, recordPath("observations", observation.id), observation, policy); outcomes.push({ id: observation.id, status: "imported" }); }
        catch (error) { outcomes.push({ id: observation.id, status: "failed", message: String(error) }); break; }
      }
    }
    const attempted = new Set(outcomes.map(o => o.id));
    for (const o of input.observations) if (!attempted.has(o.id)) outcomes.push({ id: o.id, status: "not-attempted" });
    return { ok: outcomes.every(o => ["imported", "already-imported"].includes(o.status)), outcomes };
  });
}
export async function enrichInbox(root: string, id: string, expectedRevision: number, input: { observationIds: string[]; rationale: string }, policy: FeedbackPolicy = {}): Promise<InboxRecord> {
  keys(input, ["observationIds", "rationale"]); strings(input.observationIds, "observationIds"); textField(input.rationale, "rationale");
  if (!input.observationIds.length) fail("input", "Select supporting observations.");
  return withMetadataLock(root, policy, async () => {
    const item = await inspectInbox(root, id); revision(item, expectedRevision);
    for (const observation of input.observationIds) await inspectObservation(root, observation);
    if (item.analyses.some(a => a.rationale === input.rationale && digest(a.observationIds) === digest(input.observationIds))) return item;
    return saveInbox(root, { ...item, sourceObservations: [...new Set([...item.sourceObservations, ...input.observationIds])], analyses: [...item.analyses, { ...input, at: now() }], revision: item.revision + 1, updatedAt: now() }, policy);
  });
}
/** Read canonical IDs and existing slice references without bootstrapping or changing execution metadata. */
export async function validateWorkLinks(root: string, specIds: string[], sliceIds: string[]): Promise<void> {
  strings(specIds, "specIds"); strings(sliceIds, "sliceIds");
  const found = new Set<string>();
  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.name === "templates") continue;
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(target);
      else if (entry.isFile() && entry.name.endsWith(".md")) {
        const raw = await readFile(target, "utf8"); const id = raw.match(/^##\s+ID\s*\r?\n\s*([EFST]-\d{4})\s*$/m)?.[1]; if (id) found.add(id);
      }
    }
  }
  if (specIds.length) await walk(path.join(path.resolve(root), "specs"));
  for (const id of specIds) if (!/^[EFST]-\d{4}$/.test(id) || !found.has(id)) fail("reference", `Canonical spec ${id} is missing; inspect available specs.`);
  if (sliceIds.length) {
    const overlay = await readMetadata(root, "specforge/overlay/local-dev.overlay.json");
    for (const id of sliceIds) if (!overlay.executionSlices?.some((s: any) => s.sliceId === id)) fail("reference", `Execution slice ${id} is missing; select existing execution metadata.`);
  }
}
export async function recordFollowup(root: string, input: FollowupInput, policy: FeedbackPolicy = {}): Promise<Followup> {
  keys(input, ["observationIds", "inboxIds", "specIds", "sliceIds", "result", "description", "runtimeVersion", "toolingVersion", "environment", "evidence"]);
  for (const f of ["observationIds", "inboxIds", "specIds", "sliceIds"] as const) strings(input[f], f);
  if (!input.observationIds.length || !input.specIds.length || !input.sliceIds.length) fail("input", "Follow-up requires original observationIds, related specIds, and implementation sliceIds. Use capture for an unlinked general observation.");
  if (!["resolved", "partially-resolved", "still-present", "not-retested"].includes(input.result)) fail("input", "Unknown later-use result.");
  textField(input.description, "description"); for (const f of ["runtimeVersion", "toolingVersion", "environment"] as const) if (input[f] !== undefined) textField(input[f], f);
  if (input.evidence !== undefined) evidence(input.evidence);
  return withMetadataLock(root, policy, async () => {
    for (const id of input.observationIds) await inspectObservation(root, id);
    for (const id of input.inboxIds) await inspectInbox(root, id);
    await validateWorkLinks(root, input.specIds, input.sliceIds);
    const result: Followup = { ...input, evidence: input.evidence?.length ? input.evidence : [{ kind: "unavailable", text: "No supporting evidence supplied." }], formatVersion: "1", id: `followup-${randomUUID()}`, recordedAt: now() };
    await writeMetadata(root, recordPath("followups", result.id), result, policy); return result;
  });
}
export async function inspectLinks(root: string, id: string) {
  recordId(id); const references: { store: string; id: string }[] = [];
  for (const store of Object.keys(stores) as Store[]) for (const record of await readRecords(root, store)) {
    if (record.id !== id && JSON.stringify(record).includes(id)) references.push({ store, id: record.id });
  }
  const item = id.startsWith("inbox-") ? await inspectInbox(root, id) : id.startsWith("obs-") ? await inspectObservation(root, id) : await readMetadata(root, recordPath(id.startsWith("followup-") ? "followups" : "proposals", id));
  const unresolved: string[] = [];
  for (const related of [...((item as any).relatedItems ?? []), ...((item as any).sourceObservations ?? []), ...((item as any).observationIds ?? []), ...((item as any).inboxIds ?? [])]) {
    try { if (related.startsWith("inbox-")) await inspectInbox(root, related); else await inspectObservation(root, related); }
    catch (e) { if (e instanceof FeedbackError && e.code === "not-found") unresolved.push(related); else throw e; }
  }
  return { item, references, unresolved, ...(id.startsWith("obs-") ? { digest: digest(item) } : {}) };
}
export async function removeRecord(root: string, store: "inbox" | "observations" | "followups", id: string, policy: FeedbackPolicy = {}) {
  return withMetadataLock(root, policy, async () => {
    const links = await inspectLinks(root, id);
    await removeMetadata(root, recordPath(store, id), policy);
    return { removed: id, retainedReferences: links.references, message: "Only this local copy was removed. References, exports, and copies in other projects remain; unresolved links remain inspectable." };
  });
}
export const feedbackGuidance = `# Optional SpecForge feedback\n\nContinue the assigned task. When a meaningful SpecForge experience arises, optionally record behavior and capability with feedback capture. Separate facts from interpretations; include only known versions and selected evidence. No observation is a valid outcome: no quotas, repetitive reports, fabricated facts, unrelated investigation, or unsolicited SpecForge implementation. Logging failures or unavailable optional commands never fail the primary task; mandatory canonical/overlay checks still apply.\n\nProject ideas belong in inbox capture. General SpecForge lessons belong in local feedback observations. Inspect capabilities first; inspect and select before export. Nothing is transmitted automatically. Search existing inbox items/specs before proposing work; retain positive observations without compulsory proposals.\n`;
export async function adoptFeedback(root: string, policy: FeedbackPolicy = {}) {
  return withMetadataLock(root, policy, async () => {
    const relative = "specforge/feedback-guidance.md";
    const target = await guardMetadata(root, relative, true, policy);
    let status: string;
    try { const existing = await readFile(target, "utf8"); status = existing === feedbackGuidance ? "unchanged" : "preserved-customized"; }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      await writeFile(target, feedbackGuidance, { flag: "wx" }); status = "created";
    }
    return { status, path: relative, suggestedInstruction: "Optional feedback guidance: read specforge/feedback-guidance.md when recording SpecForge usage experience.", guidance: feedbackGuidance,
      message: "Review and add the reference to your instructions if desired. Root AGENTS.md and existing instructions are preserved. Upgrade old managed tooling explicitly using the current source CLI feedback adopt; customized/unknown/future artifacts require manual review." };
  });
}
