#!/usr/bin/env node
import { constants } from "node:fs";
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";


import * as feedbackFsConstants from "node:fs";
import * as feedbackFs from "node:fs/promises";
import * as feedbackCrypto from "node:crypto";
import feedbackPath from "node:path";
const feedbackStore = (() => {
const { constants } = feedbackFsConstants;
const { access, lstat, mkdir, readFile, readdir, rename, unlink, writeFile, rmdir } = feedbackFs;
const { createHash, randomUUID } = feedbackCrypto;
const path = feedbackPath;
class FeedbackError extends Error {
  code        ;
  constructor(code        , message        ) { super(message); this.code = code; }
}
function fail(code        , message        )        { throw new FeedbackError(code, message); }

const stores = { inbox: "specforge/inbox", observations: "specforge/feedback/observations", followups: "specforge/feedback/follow-ups", proposals: "specforge/proposals" }         ;

function digest(value         )         {
  function sorted(v     )      {
    return Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  }
  return createHash("sha256").update(JSON.stringify(sorted(value))).digest("hex");
}
function recordId(id         )                       {
  if (typeof id !== "string" || !/^(?:inbox|obs|followup|proposal)-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) fail("identity", "Use the stable ID returned by capture/list.");
}
function recordPath(store       , id        )         {
  recordId(id);
  const prefix = { inbox: "inbox-", observations: "obs-", followups: "followup-", proposals: "proposal-" }[store];
  if (!id.startsWith(prefix)) fail("identity", `Select an ID from ${store}, beginning with ${prefix}.`);
  return `${stores[store]}/${id}.json`;
}
/** Guard every ancestor, including the repository itself; metadata never follows junctions. */
async function guardMetadata(root        , relative        , write = false, policy                 = {})                  {
  if (write && policy.writable === false) fail("read-only", "Use a writable local project to record or change feedback.");
  root = path.resolve(root);
  if (!relative.startsWith("specforge/") || relative.includes("\\") || relative.split("/").some(p => !p || p === "." || p === "..")) fail("path", "Choose a metadata path inside specforge.");
  const absolute = path.join(root, relative);
  const parsed = path.parse(absolute); let current = parsed.root; let nearest = current;
  for (const part of absolute.slice(parsed.root.length).split(path.sep)) {
    current = path.join(current, part);
    try { if ((await lstat(current)).isSymbolicLink()) fail("source-capability", "Symlink/junction sources are inspection-only; use a physical writable project."); nearest = current; }
    catch (e) { if ((e                         ).code === "ENOENT") break; throw e; }
  }
  if (write) {
    try { await access(nearest, constants.W_OK); if ((await lstat(nearest)).isFile()) await access(path.dirname(nearest), constants.W_OK); }
    catch { fail("read-only", `Cannot write ${relative}. Use a writable local project or fix permissions.`); }
  }
  return absolute;
}
async function readMetadata(root        , relative        )               {
  try { return JSON.parse(await readFile(await guardMetadata(root, relative), "utf8")); }
  catch (e) {
    if ((e                         ).code === "ENOENT") fail("not-found", `Missing ${relative}; the local record may have been removed. References and other copies remain.`);
    if (e instanceof SyntaxError) fail("invalid-record", `Repair invalid JSON in ${relative} before continuing.`);
    throw e;
  }
}
async function writeMetadata(root        , relative        , value         , policy                 = {})                {
  const target = await guardMetadata(root, relative, true, policy);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  try { await writeFile(temporary, JSON.stringify(value, null, 2) + "\n", { flag: "wx" }); await rename(temporary, target); }
  finally { await unlink(temporary).catch(() => {}); }
}
async function readRecords(root        , store       )                 {
  const dir = await guardMetadata(root, `${stores[store]}/inventory.json`);
  let names          ;
  try { names = await readdir(path.dirname(dir)); } catch (e) { if ((e                         ).code === "ENOENT") return []; throw e; }
  const records = [];
  for (const name of names.sort().filter(n => n.endsWith(".json"))) {
    const record = await readMetadata(root, `${stores[store]}/${name}`);
    if (!record || record.id !== name.slice(0, -5)) fail("invalid-record", `Identity disagrees with filename ${name}; repair the local record.`);
    recordPath(store, record.id); records.push(record);
  }
  return records;
}
/** Exclusive, short-lived cross-process lock. Busy operations fail without changing records. */
async function withMetadataLock   (root        , policy                , action                  )             {
  const lock = await guardMetadata(root, "specforge/.feedback-lock", true, policy);
  await mkdir(path.dirname(lock), { recursive: true });
  try { await mkdir(lock); } catch (e) {
    if ((e                         ).code === "EEXIST") fail("busy", "Another feedback operation is active. Retry after it finishes; remove specforge/.feedback-lock only after verifying no writer remains.");
    throw e;
  }
  try { return await action(); } finally { await rmdir(lock); }
}
async function removeMetadata(root        , relative        , policy                )                {
  await unlink(await guardMetadata(root, relative, true, policy));
}

return { FeedbackError, fail, stores, digest, recordId, recordPath, guardMetadata, readMetadata, writeMetadata, readRecords, withMetadataLock, removeMetadata };
})();
const feedbackService = (() => {
const { randomUUID } = feedbackCrypto;
const { readFile, readdir, writeFile } = feedbackFs;
const path = feedbackPath;
const { digest, fail, FeedbackError, guardMetadata, readMetadata, readRecords, recordId, recordPath, removeMetadata, stores, withMetadataLock, writeMetadata } = feedbackStore;
const now = () => new Date().toISOString();
function object(value     )                                       {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("input", "Supply a JSON object.");
}
function textField(value     , field        )                          {
  if (typeof value !== "string" || !value.trim()) fail("input", `${field} must be a non-empty string.`);
}
function keys(value     , allowed          )       {
  object(value); for (const key of Object.keys(value)) if (!allowed.includes(key)) fail("input", `Unsupported field ${key}. Use the documented version 1 contract.`);
}
function strings(value     , field        )                            {
  if (!Array.isArray(value) || value.some(v => typeof v !== "string" || !v.trim()) || new Set(value).size !== value.length) fail("input", `${field} must be an array of unique non-empty strings.`);
}
function references(value     , prefix        , field        )       {
  strings(value, field); for (const id of value) { recordId(id); if (!id.startsWith(prefix)) fail("identity", `${field} requires ${prefix} IDs.`); }
}
function evidence(value     )       {
  if (!Array.isArray(value)) fail("input", "evidence must be an array of selected excerpts, references, or unavailable notices.");
  for (const e of value) { keys(e, ["kind", "text"]); if (!["excerpt", "reference", "unavailable"].includes(e.kind)) fail("input", "Unknown evidence kind."); textField(e.text, "evidence.text"); }
}
function time(value     , field        )       { if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) fail("input", `${field} must be a known ISO date/time.`); }
const observationFields = ["behavior", "capability", "sourceAlias", "eventTime", "runtimeVersion", "toolingVersion", "environment", "expectedBehavior", "category", "impact", "reproduction", "workaround", "interpretation", "suggestion", "evidence"];
function validateObservation(value     , stored = false)                               {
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
function validateInbox(value     )                               {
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
function validateOutcome(value     , internal = false)       {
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
async function inspectInbox(root        , id        )                       {
  const value = await readMetadata(root, recordPath("inbox", id)); validateInbox(value); if (value.id !== id) fail("identity", "Record filename and identity disagree."); return value;
}
async function inspectObservation(root        , id        )                       {
  const value = await readMetadata(root, recordPath("observations", id)); validateObservation(value, true); if (value.id !== id) fail("identity", "Record filename and identity disagree."); return value;
}
async function listInbox(root        )                         {
  const records = await readRecords(root, "inbox"); records.forEach(validateInbox); return records;
}
async function listObservations(root        )                         {
  const records = await readRecords(root, "observations"); records.forEach(r => validateObservation(r, true)); return records;
}
function revision(item             , expected        )       {
  if (item.revision !== expected) fail("stale-input", `Inbox input changed (current revision ${item.revision}); inspect and review again.`);
}
async function saveInbox(root        , item             , policy                )                       {
  validateInbox(item); await writeMetadata(root, recordPath("inbox", item.id), item, policy); return item;
}
async function captureInbox(root        , input                                                                             , policy                 = {})                       {
  keys(input, ["title", "description", "context", "category"]); textField(input.title, "title"); textField(input.description, "description");
  for (const f of ["context", "category"]) if ((input       )[f] !== undefined) textField((input       )[f], f);
  return withMetadataLock(root, policy, async () => {
    const at = now();
    return saveInbox(root, { ...input, formatVersion: "1", id: `inbox-${randomUUID()}`, createdAt: at, updatedAt: at, revision: 1, disposition: "captured", relatedItems: [], sourceObservations: [], analyses: [], activities: [], outcomes: [], history: [{ disposition: "captured", at }] }, policy);
  });
}
async function updateInbox(root        , id        , expectedRevision        , patch                                                                                                        , policy                 = {})                       {
  keys(patch, ["title", "description", "context", "category", "relatedItems"]);
  for (const [k, v] of Object.entries(patch)) if (k === "relatedItems") strings(v, k); else textField(v, k);
  return withMetadataLock(root, policy, async () => {
    const item = await inspectInbox(root, id); revision(item, expectedRevision);
    if (patch.relatedItems) for (const related of patch.relatedItems) { if (related === id) fail("input", "An item cannot relate to itself."); await inspectInbox(root, related); }
    const next = { ...item, ...patch }; if (digest(item) === digest(next)) return item;
    return saveInbox(root, { ...next, revision: item.revision + 1, updatedAt: now() }, policy);
  });
}
async function dispositionInbox(root        , id        , expectedRevision        , input                                                                                      , policy                 = {})                       {
  keys(input, ["disposition", "reason", "outcome"]);
  if (!["captured", "reviewed", "deferred", "resolved"].includes(input.disposition)) fail("input", "Use captured, reviewed, deferred, or resolved.");
  if (input.reason !== undefined) textField(input.reason, "reason");
  if (input.disposition === "deferred") textField(input.reason, "reason for deferral");
  if (input.disposition === "resolved") validateOutcome(input.outcome); else if (input.outcome !== undefined) fail("input", "Only a resolved disposition accepts an outcome.");
  return withMetadataLock(root, policy, async () => {
    const item = await inspectInbox(root, id); revision(item, expectedRevision);
    if (input.outcome?.specIds || input.outcome?.sliceIds) await validateWorkLinks(root, input.outcome.specIds ?? [], input.outcome.sliceIds ?? []);
    if (input.outcome?.kind === "merged") {
      let next = input.outcome.mergedInto ; const visited = new Set([id]);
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
async function captureObservation(root        , input                  , policy                 = {})                       {
  validateObservation(input);
  return withMetadataLock(root, policy, async () => {
    let alias = input.sourceAlias;
    if (!alias) {
      try { const identity = await readMetadata(root, "specforge/feedback/source.json"); keys(identity, ["formatVersion", "sourceAlias"]); if (identity.formatVersion !== "1") fail("version", "Unsupported source identity version."); alias = identity.sourceAlias; }
      catch (e) { if (!(e instanceof FeedbackError) || e.code !== "not-found") throw e; alias = `source-${randomUUID()}`; await writeMetadata(root, "specforge/feedback/source.json", { formatVersion: "1", sourceAlias: alias }, policy); }
    }
    const record = { ...input, sourceAlias: alias , formatVersion: "1"         , id: `obs-${randomUUID()}`, recordedAt: now() };
    validateObservation(record, true); await writeMetadata(root, recordPath("observations", record.id), record, policy); return record;
  });
}
async function exportObservations(root        , selection                                  )                           {
  if (!Array.isArray(selection) || !selection.length) fail("selection", "Inspect observations first and supply selected IDs with their inspected digests.");
  const records                = []; const ids = new Set        ();
  for (const entry of selection) {
    keys(entry, ["id", "digest"]); if (ids.has(entry.id)) fail("selection", "Select each observation once."); ids.add(entry.id);
    const record = await inspectObservation(root, entry.id);
    if (digest(record) !== entry.digest) fail("stale-input", "Selected observation differs from inspected content; inspect and select again."); records.push(record);
  }
  return { kind: "specforge-observations", formatVersion: "1", observations: records };
}
async function importObservations(root        , input                 , policy                 = {}) {
  keys(input, ["kind", "formatVersion", "observations"]);
  if (input.kind !== "specforge-observations" || input.formatVersion !== "1") fail("version", "Unsupported feedback package. Upgrade tooling or export a version 1 specforge-observations package.");
  if (!Array.isArray(input.observations)) fail("input", "Package observations must be an array.");
  input.observations.forEach(o => validateObservation(o, true));
  if (new Set(input.observations.map(o => o.id)).size !== input.observations.length) fail("identity", "Package repeats an identity; export each observation once.");
  return withMetadataLock(root, policy, async () => {
    const outcomes                                                     = [];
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
async function enrichInbox(root        , id        , expectedRevision        , input                                                 , policy                 = {})                       {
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
async function validateWorkLinks(root        , specIds          , sliceIds          )                {
  strings(specIds, "specIds"); strings(sliceIds, "sliceIds");
  const found = new Set        ();
  async function walk(dir        )                {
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
    for (const id of sliceIds) if (!overlay.executionSlices?.some((s     ) => s.sliceId === id)) fail("reference", `Execution slice ${id} is missing; select existing execution metadata.`);
  }
}
async function recordFollowup(root        , input               , policy                 = {})                    {
  keys(input, ["observationIds", "inboxIds", "specIds", "sliceIds", "result", "description", "runtimeVersion", "toolingVersion", "environment", "evidence"]);
  for (const f of ["observationIds", "inboxIds", "specIds", "sliceIds"]         ) strings(input[f], f);
  if (!input.observationIds.length || !input.specIds.length || !input.sliceIds.length) fail("input", "Follow-up requires original observationIds, related specIds, and implementation sliceIds. Use capture for an unlinked general observation.");
  if (!["resolved", "partially-resolved", "still-present", "not-retested"].includes(input.result)) fail("input", "Unknown later-use result.");
  textField(input.description, "description"); for (const f of ["runtimeVersion", "toolingVersion", "environment"]         ) if (input[f] !== undefined) textField(input[f], f);
  if (input.evidence !== undefined) evidence(input.evidence);
  return withMetadataLock(root, policy, async () => {
    for (const id of input.observationIds) await inspectObservation(root, id);
    for (const id of input.inboxIds) await inspectInbox(root, id);
    await validateWorkLinks(root, input.specIds, input.sliceIds);
    const result           = { ...input, evidence: input.evidence?.length ? input.evidence : [{ kind: "unavailable", text: "No supporting evidence supplied." }], formatVersion: "1", id: `followup-${randomUUID()}`, recordedAt: now() };
    await writeMetadata(root, recordPath("followups", result.id), result, policy); return result;
  });
}
async function inspectLinks(root        , id        ) {
  recordId(id); const references                                  = [];
  for (const store of Object.keys(stores)           ) for (const record of await readRecords(root, store)) {
    if (record.id !== id && JSON.stringify(record).includes(id)) references.push({ store, id: record.id });
  }
  const item = id.startsWith("inbox-") ? await inspectInbox(root, id) : id.startsWith("obs-") ? await inspectObservation(root, id) : await readMetadata(root, recordPath(id.startsWith("followup-") ? "followups" : "proposals", id));
  const unresolved           = [];
  for (const related of [...((item       ).relatedItems ?? []), ...((item       ).sourceObservations ?? []), ...((item       ).observationIds ?? []), ...((item       ).inboxIds ?? [])]) {
    try { if (related.startsWith("inbox-")) await inspectInbox(root, related); else await inspectObservation(root, related); }
    catch (e) { if (e instanceof FeedbackError && e.code === "not-found") unresolved.push(related); else throw e; }
  }
  return { item, references, unresolved, ...(id.startsWith("obs-") ? { digest: digest(item) } : {}) };
}
async function removeRecord(root        , store                                        , id        , policy                 = {}) {
  return withMetadataLock(root, policy, async () => {
    const links = await inspectLinks(root, id);
    await removeMetadata(root, recordPath(store, id), policy);
    return { removed: id, retainedReferences: links.references, message: "Only this local copy was removed. References, exports, and copies in other projects remain; unresolved links remain inspectable." };
  });
}
const feedbackGuidance = `# Optional SpecForge feedback\n\nContinue the assigned task. When a meaningful SpecForge experience arises, optionally record behavior and capability with feedback capture. Separate facts from interpretations; include only known versions and selected evidence. No observation is a valid outcome: no quotas, repetitive reports, fabricated facts, unrelated investigation, or unsolicited SpecForge implementation. Logging failures or unavailable optional commands never fail the primary task; mandatory canonical/overlay checks still apply.\n\nProject ideas belong in inbox capture. General SpecForge lessons belong in local feedback observations. Inspect capabilities first; inspect and select before export. Nothing is transmitted automatically. Search existing inbox items/specs before proposing work; retain positive observations without compulsory proposals.\n`;
async function adoptFeedback(root        , policy                 = {}) {
  return withMetadataLock(root, policy, async () => {
    const relative = "specforge/feedback-guidance.md";
    const target = await guardMetadata(root, relative, true, policy);
    let status        ;
    try { const existing = await readFile(target, "utf8"); status = existing === feedbackGuidance ? "unchanged" : "preserved-customized"; }
    catch (e) {
      if ((e                         ).code !== "ENOENT") throw e;
      await writeFile(target, feedbackGuidance, { flag: "wx" }); status = "created";
    }
    return { status, path: relative, suggestedInstruction: "Optional feedback guidance: read specforge/feedback-guidance.md when recording SpecForge usage experience.", guidance: feedbackGuidance,
      message: "Review and add the reference to your instructions if desired. Root AGENTS.md and existing instructions are preserved. Upgrade old managed tooling explicitly using the current source CLI feedback adopt; customized/unknown/future artifacts require manual review." };
  });
}

return { object, textField, keys, validateObservation, inspectInbox, inspectObservation, listInbox, listObservations, saveInbox, captureInbox, updateInbox, dispositionInbox, captureObservation, exportObservations, importObservations, enrichInbox, validateWorkLinks, recordFollowup, inspectLinks, removeRecord, feedbackGuidance, adoptFeedback };
})();
const feedbackCli = (() => {
const { readFile } = feedbackFs;
const { adoptFeedback, captureInbox, captureObservation, dispositionInbox, enrichInbox, exportObservations, importObservations, inspectLinks, listInbox, listObservations, recordFollowup, removeRecord, updateInbox } = feedbackService;
const { FeedbackError, readRecords } = feedbackStore;
const feedbackToolingVersion = "0.3.0";
const feedbackCommands = ["capabilities", "inbox", "feedback"];
function feedbackCapabilities(channel = "source", version = feedbackToolingVersion) {
  return { formatVersion: "1", channel, toolingVersion: version, recordVersion: "1",
    operations: { inbox: ["capture", "list", "inspect", "update", "disposition", "enrich", "remove"], feedback: ["capture", "list", "inspect", "remove", "export", "import", "followup", "followups", "adopt"] },
    proposal: channel === "source" ? ["prepare", "inspect", "promote", "recover", "reject"] : [],
    proposalGuidance: "Use the source CLI proposal commands or exported shared proposal service for refinement and promotion. Consumer tooling captures/exchanges feedback and inbox items locally; it needs no source checkout.",
    upgrade: "Use current source CLI: feedback adopt <consumerPath>. Customized, unknown and future artifacts are preserved for review.", optionalFeedback: true };
}
/** Shared source/distributed CLI. Input is a JSON file, keeping content out of shell quoting. */
async function runFeedbackCli(args          , write                         , options                                                                                            = {})                  {
  try {
    if (args[0] === "capabilities") { write(JSON.stringify({ ok: true, result: feedbackCapabilities(options.channel, options.version) })); return 0; }
    const [group, action, root, ...flags] = args;
    if (!root || root.startsWith("--")) throw new FeedbackError("usage", "Usage: specforge <inbox|feedback> <operation> <repoPath> [--id ID] [--revision N] [--input JSON-file] [--json]. Run capabilities to inspect availability.");
    const values                         = {};
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] === "--json") continue;
      if (!["--id", "--revision", "--input"].includes(flags[i]) || !flags[i + 1] || flags[i + 1].startsWith("--") || values[flags[i]] !== undefined) throw new FeedbackError("usage", "Unknown, duplicate, or missing CLI option. Use --id, --revision, --input, and --json.");
      values[flags[i]] = flags[++i];
    }
    const input = values["--input"] ? JSON.parse(await readFile(values["--input"], "utf8")) : undefined;
    const id = values["--id"]; const revision = Number(values["--revision"]);
    let result         ;
    if (group === "inbox") {
      if (action === "capture") result = await captureInbox(root, input);
      else if (action === "list") result = await listInbox(root);
      else if (action === "inspect") result = await inspectLinks(root, id );
      else if (action === "update") result = await updateInbox(root, id , revision, input);
      else if (action === "disposition") result = await dispositionInbox(root, id , revision, input);
      else if (action === "enrich") result = await enrichInbox(root, id , revision, input);
      else if (action === "remove") result = await removeRecord(root, "inbox", id );
      else throw new FeedbackError("usage", "Unsupported inbox operation. Run capabilities.");
    } else if (group === "feedback") {
      if (action === "capture") result = await captureObservation(root, input);
      else if (action === "list") result = await listObservations(root);
      else if (action === "inspect") result = await inspectLinks(root, id );
      else if (action === "remove") result = await removeRecord(root, id?.startsWith("followup-") ? "followups" : "observations", id );
      else if (action === "export") result = await exportObservations(root, input);
      else if (action === "import") result = await importObservations(root, input);
      else if (action === "followup") result = await recordFollowup(root, input);
      else if (action === "followups") result = await readRecords(root, "followups");
      else if (action === "adopt") {
        const guidance = await adoptFeedback(root);
        result = { ...guidance, tooling: options.adoptTooling ? await options.adoptTooling(root) : { status: "already-running", version: options.version ?? feedbackToolingVersion }, capabilities: feedbackCapabilities(options.channel, options.version) };
      } else throw new FeedbackError("usage", "Unsupported feedback operation. Run capabilities.");
    } else throw new FeedbackError("usage", "Run capabilities to inspect supported operations.");
    const ok = !(result && typeof result === "object" && "ok" in result && (result       ).ok === false);
    write(JSON.stringify({ ok, result })); return ok ? 0 : 1;
  } catch (e) {
    write(JSON.stringify({ ok: false, code: e instanceof FeedbackError ? e.code : "operation-failed", message: e instanceof Error ? e.message : String(e), optionalFeedback: true, guidance: "Feedback failure does not fail your primary development task. Keep input for retry; use a writable local project and inspect capabilities/upgrade guidance." })); return 1;
  }
}

return { feedbackToolingVersion, feedbackCommands, feedbackCapabilities, runFeedbackCli };
})();

const overlayFilePattern = /\.overlay\.json$/i;
const ignoredDirectoryNames = new Set([".git", "node_modules", "dist"]);
const validCommands = new Set(["parse", "compose", "ingest", "validate"]);
const validAdapters = new Set(["canonical", "bitbetmatic2"]);

function normalizePath(value) {
  return value.replace(/\\/g, "/");
}

async function exists(targetPath) {
  try {
    await access(targetPath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function shouldIgnore(name) {
  return ignoredDirectoryNames.has(name) || name.startsWith(".");
}

function shouldIgnoreOverlay(name) {
  return shouldIgnore(name) || name === "schema";
}

function acceptsSpec(relativePath, adapterProfile) {
  const fileName = path.basename(relativePath);
  if (adapterProfile === "canonical") {
    return fileName.toLowerCase().endsWith(".md");
  }

  if (relativePath.startsWith("specs/templates/")) {
    return false;
  }

  return fileName.toLowerCase().endsWith(".md") ||
    fileName.toLowerCase().endsWith(".markdown") ||
    !fileName.includes(".");
}

async function walkSpecFiles(currentPath, rootPath, adapterProfile, files, adapterIncluded, ignored) {
  const entries = await readdir(currentPath, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of entries) {
    const fullPath = path.join(currentPath, entry.name);
    const relativePath = normalizePath(path.relative(rootPath, fullPath));

    if (shouldIgnore(entry.name)) {
      ignored.push(relativePath);
      continue;
    }

    if (entry.isDirectory()) {
      await walkSpecFiles(fullPath, rootPath, adapterProfile, files, adapterIncluded, ignored);
      continue;
    }

    if (!entry.isFile() || !acceptsSpec(relativePath, adapterProfile)) {
      continue;
    }

    files.push(relativePath);
    if (adapterProfile !== "canonical" && !path.basename(relativePath).toLowerCase().endsWith(".md")) {
      adapterIncluded.push(relativePath);
    }
  }
}

async function walkOverlayFiles(currentPath, rootPath, files, ignored) {
  const entries = await readdir(currentPath, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of entries) {
    const fullPath = path.join(currentPath, entry.name);
    const relativePath = normalizePath(path.relative(rootPath, fullPath));

    if (shouldIgnoreOverlay(entry.name)) {
      ignored.push(relativePath);
      continue;
    }

    if (entry.isDirectory()) {
      await walkOverlayFiles(fullPath, rootPath, files, ignored);
      continue;
    }

    if (entry.isFile() && overlayFilePattern.test(entry.name)) {
      files.push(relativePath);
    }
  }
}

function parseSections(content) {
  const lines = content.split(/\r?\n/);
  const sections = {};
  let title;
  let current;
  let buffer = [];

  for (const line of lines) {
    const titleMatch = line.match(/^#\s+(.+)$/);
    if (!title && titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    const sectionMatch = line.match(/^##\s+(.+)$/);
    if (sectionMatch) {
      if (current) {
        sections[current.toLowerCase()] = buffer.join("\n").trim();
      }
      current = sectionMatch[1].trim();
      buffer = [];
      continue;
    }

    if (current) {
      buffer.push(line);
    }
  }

  if (current) {
    sections[current.toLowerCase()] = buffer.join("\n").trim();
  }

  return { title, sections };
}

function parseList(value) {
  if (!value) {
    return [];
  }

  return value
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*]\s+/, "").replace(/^- \[[ xX]\]\s+/, "").trim())
    .filter(Boolean)
    .filter((line) => line.toLowerCase() !== "none");
}

async function parseSpecFile(filePath, repoRoot) {
  const rawContent = await readFile(filePath, "utf8");
  const sourcePath = normalizePath(path.relative(repoRoot, filePath));
  const { title, sections } = parseSections(rawContent);
  const diagnostics = [];
  const id = sections.id?.trim();
  const type = sections.type?.trim().toLowerCase();

  if (!id) {
    diagnostics.push({ severity: "error", code: "missing-id", message: "Spec is missing an ID section.", sourcePath });
  }

  if (!["epic", "feature", "story", "task"].includes(type)) {
    diagnostics.push({ severity: "error", code: "invalid-type", message: "Spec has an invalid or missing Type section.", sourcePath, specId: id });
  }

  if (!id || !["epic", "feature", "story", "task"].includes(type)) {
    return { diagnostics };
  }

  const parent = sections.parent?.trim();
  const node = {
    id,
    type,
    title: title ?? id,
    summary: sections.summary?.trim() ?? "",
    sourcePath,
    parentId: parent && parent.toLowerCase() !== "none" ? parent : undefined,
    childrenIds: [],
    problemContext: sections["problem / context"]?.trim(),
    goals: parseList(sections.goals),
    nonGoals: parseList(sections["non-goals"]),
    requirements: parseList(sections.requirements),
    acceptanceCriteria: parseList(sections["acceptance criteria"]),
    dependencies: parseList(sections.dependencies),
    openQuestions: parseList(sections["open questions"]),
    notes: sections.notes?.trim(),
  };

  return { node, diagnostics };
}

async function discoverRepository(repoPath, adapterProfile) {
  const repoRoot = path.resolve(repoPath);
  await access(repoRoot, constants.R_OK);
  const specsPath = path.join(repoRoot, "specs");
  const overlayPath = path.join(repoRoot, "specforge", "overlay");
  const missingExpectedDirectories = [];

  if (!await exists(specsPath)) {
    throw new Error("Missing expected directory: specs");
  }

  const hasOverlayDirectory = await exists(overlayPath);
  if (!hasOverlayDirectory) {
    missingExpectedDirectories.push("specforge/overlay");
  }

  const discoveredSpecFiles = [];
  const adapterIncludedSpecFiles = [];
  const discoveredOverlayFiles = [];
  const ignoredEntries = [];
  await walkSpecFiles(specsPath, repoRoot, adapterProfile, discoveredSpecFiles, adapterIncludedSpecFiles, ignoredEntries);

  if (hasOverlayDirectory) {
    await walkOverlayFiles(overlayPath, repoRoot, discoveredOverlayFiles, ignoredEntries);
  }

  discoveredSpecFiles.sort((left, right) => left.localeCompare(right));
  adapterIncludedSpecFiles.sort((left, right) => left.localeCompare(right));
  discoveredOverlayFiles.sort((left, right) => left.localeCompare(right));
  ignoredEntries.sort((left, right) => left.localeCompare(right));

  return {
    repoRoot,
    specsPath: "specs",
    overlayPath: "specforge/overlay",
    cliTooling: {
      status: "available",
      launchers: ["specforge/bin/specforge.ps1", "specforge/bin/specforge.cmd", "specforge/bin/specforge"],
      runtimePath: "specforge/tools/specforge-cli.mjs",
      manifestPath: "specforge/tools/specforge-cli.manifest.json",
      version: "0.3.0",
    },
    specDiscoveryProfile: adapterProfile,
    validationProfile: adapterProfile,
    hasOverlayDirectory,
    discoveredSpecFiles,
    adapterIncludedSpecFiles,
    discoveredOverlayFiles,
    specFileCount: discoveredSpecFiles.length,
    overlayFileCount: discoveredOverlayFiles.length,
    ignoredEntries,
    missingExpectedDirectories,
    bootstrap: { actions: [], createdCount: 0 },
  };
}

async function parseRepository(repoPath, adapterProfile) {
  const discovery = await discoverRepository(repoPath, adapterProfile);
  const parsed = await Promise.all(
    discovery.discoveredSpecFiles.map((relativePath) => parseSpecFile(path.join(discovery.repoRoot, relativePath), discovery.repoRoot)),
  );
  const canonicalNodes = parsed.flatMap((result) => result.node ? [result.node] : []);
  const diagnostics = parsed.flatMap((result) => result.diagnostics);
  const byId = new Map(canonicalNodes.map((node) => [node.id, node]));

  for (const node of canonicalNodes) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId).childrenIds.push(node.id);
    }
  }

  for (const node of canonicalNodes) {
    node.childrenIds.sort((left, right) => left.localeCompare(right));
  }

  return { discovery, canonicalNodes, diagnostics };
}

const { loadOverlayFile } = (() => {
const validPlanningStatuses = new Set                ([
  "backlog",
  "ready",
  "in_progress",
  "blocked",
  "done",
]);
const validWorkTypes = new Set(["research", "design", "implementation", "validation", "documentation"]);
const validEvidenceAssessments = new Set(["passed", "failed"]);
const validSliceResolutions = new Set(["validated", "disproved", "killed"]);
const validBlockerStatuses = new Set(["open", "resolved"]);

const overlayEntryKeys = new Set([
  "specId",
  "planningStatus",
  "rank",
  "blocked",
  "blockedReason",
  "dependencies",
  "notes",
  "tags",
]);

function isRecord(value         )                                   {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toSourcePath(filePath        , repoRoot        )         {
  return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function createDiagnostic(
  diagnostic                                           ,
  sourcePath        ,
)                        {
  return {
    sourcePath,
    ...diagnostic,
  };
}

function isValidSpecId(value        )          {
  return /^[EFST]-\d{4}$/.test(value);
}

function hasUniqueStrings(values          )          {
  return new Set(values).size === values.length;
}

function hasOnlyKeys(value                         , keys          )          {
  const allowed = new Set(keys);
  return Object.keys(value).every((key) => allowed.has(key));
}

function isNonEmptyString(value         )                  {
  return typeof value === "string" && value.trim().length > 0;
}

function isUniqueNonEmptyStringArray(value         )                    {
  return validateStringArray(value, (item) => item.trim().length > 0) && hasUniqueStrings(value);
}

function isIdentifier(value         , pattern        )                  {
  return typeof value === "string" && pattern.test(value);
}

function validateCriterion(value         , prefix             )                          {
  if (!isRecord(value) || !hasOnlyKeys(value, ["criterionId", "description", "met", "evidenceIds"])) {
    return false;
  }

  return isIdentifier(value.criterionId, new RegExp(`^${prefix}-\\d{3}$`))
    && isNonEmptyString(value.description)
    && typeof value.met === "boolean"
    && (value.evidenceIds === undefined
      || (isUniqueNonEmptyStringArray(value.evidenceIds)
        && value.evidenceIds.every((id) => /^OE-\d{3}$/.test(id))));
}

function validateWorkItem(value         )                             {
  if (!isRecord(value) || !hasOnlyKeys(value, ["workId", "specId", "type", "description"])) {
    return false;
  }

  return isIdentifier(value.workId, /^PW-\d{3}$/)
    && isNonEmptyString(value.specId)
    && isValidSpecId(value.specId)
    && typeof value.type === "string"
    && validWorkTypes.has(value.type)
    && isNonEmptyString(value.description);
}

function validateRequiredEvidence(value         )                            {
  return isRecord(value)
    && hasOnlyKeys(value, ["evidenceId", "description"])
    && isIdentifier(value.evidenceId, /^RE-\d{3}$/)
    && isNonEmptyString(value.description);
}

function validateProvenance(value         )                                      {
  return isRecord(value)
    && hasOnlyKeys(value, ["repository", "commit", "branch", "artifactPath", "observedAt", "consumerVerified"])
    && isNonEmptyString(value.repository)
    && isNonEmptyString(value.commit)
    && /^[0-9a-f]{7,64}$/i.test(value.commit)
    && (value.branch === undefined || isNonEmptyString(value.branch))
    && isNonEmptyString(value.artifactPath)
    && isNonEmptyString(value.observedAt)
    && !Number.isNaN(Date.parse(value.observedAt))
    && typeof value.consumerVerified === "boolean";
}

function validateObservedEvidence(value         )                            {
  if (
    !isRecord(value)
    || !hasOnlyKeys(value, [
      "evidenceId",
      "description",
      "satisfies",
      "assessment",
      "artifactPath",
      "command",
      "observedAt",
      "provenance",
    ])
  ) {
    return false;
  }

  return isIdentifier(value.evidenceId, /^OE-\d{3}$/)
    && isNonEmptyString(value.description)
    && isUniqueNonEmptyStringArray(value.satisfies)
    && value.satisfies.every((id) => /^RE-\d{3}$/.test(id))
    && typeof value.assessment === "string"
    && validEvidenceAssessments.has(value.assessment)
    && (value.artifactPath === undefined || isNonEmptyString(value.artifactPath))
    && (value.command === undefined || isNonEmptyString(value.command))
    && (value.observedAt === undefined
      || (isNonEmptyString(value.observedAt) && !Number.isNaN(Date.parse(value.observedAt))))
    && (value.provenance === undefined || validateProvenance(value.provenance));
}

function validateDecision(value         )                         {
  return isRecord(value)
    && hasOnlyKeys(value, ["decisionId", "decision", "reason", "decidedAt"])
    && isIdentifier(value.decisionId, /^D-\d{3}$/)
    && isNonEmptyString(value.decision)
    && (value.reason === undefined || isNonEmptyString(value.reason))
    && (value.decidedAt === undefined
      || (isNonEmptyString(value.decidedAt) && !Number.isNaN(Date.parse(value.decidedAt))));
}

function validateBlocker(value         )                        {
  return isRecord(value)
    && hasOnlyKeys(value, ["blockerId", "description", "status"])
    && isIdentifier(value.blockerId, /^B-\d{3}$/)
    && isNonEmptyString(value.description)
    && typeof value.status === "string"
    && validBlockerStatuses.has(value.status);
}

function hasUniqueIds(values                                , key        )          {
  const identifiers = values.map((value) => value[key]);
  return identifiers.every((identifier) => typeof identifier === "string")
    && new Set(identifiers).size === identifiers.length;
}

function validateExecutionSlice(
  value         ,
  sourcePath        ,
  sliceIndex        ,
)                                                                   {
  const fail = (message        )                                           => ({
    diagnostics: [
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-execution-slice",
          message: `Execution slice at index ${sliceIndex} ${message}`,
          sectionName: "executionSlices",
        },
        sourcePath,
      ),
    ],
  });

  const keys = [
    "sliceId", "title", "planningStatus", "resolution", "linkedSpecIds", "objective", "hypothesis",
    "entryCriteria", "scope", "work", "exitCriteria", "requiredEvidence", "observedEvidence",
    "killCriteria", "dependencySliceIds", "decisions", "blockers", "nextAction",
  ];
  if (!isRecord(value) || !hasOnlyKeys(value, keys)) {
    return fail("must be an object containing only supported properties.");
  }

  if (!isIdentifier(value.sliceId, /^SL-\d{4}$/) || !isNonEmptyString(value.title)) {
    return fail("must have a valid sliceId and non-empty title.");
  }
  if (typeof value.planningStatus !== "string" || !validPlanningStatuses.has(value.planningStatus                  )) {
    return fail("has an invalid planningStatus.");
  }
  if (
    value.resolution !== undefined
    && (typeof value.resolution !== "string" || !validSliceResolutions.has(value.resolution))
  ) {
    return fail("has an invalid resolution.");
  }
  if (
    !validateStringArray(value.linkedSpecIds, isValidSpecId)
    || !hasUniqueStrings(value.linkedSpecIds)
    || !isNonEmptyString(value.objective)
    || (value.hypothesis !== undefined && !isNonEmptyString(value.hypothesis))
  ) {
    return fail("has invalid spec links, objective, or hypothesis.");
  }

  if (
    !Array.isArray(value.entryCriteria)
    || !value.entryCriteria.every((criterion) => validateCriterion(criterion, "EC"))
    || !hasUniqueIds(value.entryCriteria, "criterionId")
    || !isRecord(value.scope)
    || !hasOnlyKeys(value.scope, ["included", "excluded"])
    || !isUniqueNonEmptyStringArray(value.scope.included)
    || !isUniqueNonEmptyStringArray(value.scope.excluded)
  ) {
    return fail("has invalid entry criteria or scope.");
  }

  if (
    !Array.isArray(value.work)
    || !value.work.every(validateWorkItem)
    || !hasUniqueIds(value.work, "workId")
    || !Array.isArray(value.exitCriteria)
    || !value.exitCriteria.every((criterion) => validateCriterion(criterion, "XC"))
    || !hasUniqueIds(value.exitCriteria, "criterionId")
  ) {
    return fail("has invalid work or exit criteria.");
  }

  if (
    !Array.isArray(value.requiredEvidence)
    || !value.requiredEvidence.every(validateRequiredEvidence)
    || !hasUniqueIds(value.requiredEvidence, "evidenceId")
    || !Array.isArray(value.observedEvidence)
    || !value.observedEvidence.every(validateObservedEvidence)
    || !hasUniqueIds(value.observedEvidence, "evidenceId")
  ) {
    return fail("has invalid required or observed evidence.");
  }

  if (
    !isUniqueNonEmptyStringArray(value.killCriteria)
    || !validateStringArray(value.dependencySliceIds, (id) => /^SL-\d{4}$/.test(id))
    || !hasUniqueStrings(value.dependencySliceIds)
    || !Array.isArray(value.decisions)
    || !value.decisions.every(validateDecision)
    || !hasUniqueIds(value.decisions, "decisionId")
    || !Array.isArray(value.blockers)
    || !value.blockers.every(validateBlocker)
    || !hasUniqueIds(value.blockers, "blockerId")
    || typeof value.nextAction !== "string"
  ) {
    return fail("has invalid kill criteria, dependencies, decisions, blockers, or next action.");
  }

  return { slice: value                             , diagnostics: [] };
}

function validateStringArray(
  value         ,
  validator                           ,
)                    {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && validator(item));
}

function validateEntry(
  entry         ,
  sourcePath        ,
  entryIndex        ,
)                                                                 {
  const diagnostics                          = [];

  if (!isRecord(entry)) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry at index ${entryIndex} must be an object.`,
          sectionName: "entries",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const unknownKeys = Object.keys(entry).filter((key) => !overlayEntryKeys.has(key));
  if (unknownKeys.length > 0) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry at index ${entryIndex} has unsupported properties: ${unknownKeys.join(", ")}.`,
          sectionName: "entries",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const specId = entry.specId;
  if (typeof specId !== "string" || !isValidSpecId(specId)) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry at index ${entryIndex} has an invalid specId.`,
          sectionName: "entries",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const planningStatus = entry.planningStatus;
  if (planningStatus !== undefined && (typeof planningStatus !== "string" || !validPlanningStatuses.has(planningStatus                  ))) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has an invalid planningStatus.`,
          specId,
          sectionName: "planningStatus",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const rank = entry.rank;
  if (rank !== undefined && (!Number.isInteger(rank) || rank < 1)) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has an invalid rank.`,
          specId,
          sectionName: "rank",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const blocked = entry.blocked;
  if (blocked !== undefined && typeof blocked !== "boolean") {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has an invalid blocked value.`,
          specId,
          sectionName: "blocked",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  // Empty form/AI output means no reason when the entry is not blocked.
  const blockedReason = typeof entry.blockedReason === "string"
    && entry.blockedReason.trim().length === 0
    && blocked !== true && planningStatus !== "blocked"
    ? undefined
    : entry.blockedReason;
  if (
    blockedReason !== undefined &&
    (typeof blockedReason !== "string" || blockedReason.trim().length === 0)
  ) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has invalid blockedReason.`,
          specId,
          sectionName: "blockedReason",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const dependencies = entry.dependencies;
  if (
    dependencies !== undefined &&
    (!validateStringArray(dependencies, isValidSpecId) || !hasUniqueStrings(dependencies))
  ) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has invalid dependencies.`,
          specId,
          sectionName: "dependencies",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const notes = entry.notes;
  if (notes !== undefined && typeof notes !== "string") {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has invalid notes.`,
          specId,
          sectionName: "notes",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const tags = entry.tags;
  if (
    tags !== undefined &&
    (!validateStringArray(tags, (item) => item.trim().length > 0) || !hasUniqueStrings(tags))
  ) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-entry",
          message: `Overlay entry for ${specId} has invalid tags.`,
          specId,
          sectionName: "tags",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  return {
    entry: {
      specId,
      planningStatus: planningStatus                              ,
      rank,
      blocked,
      blockedReason,
      dependencies: dependencies ? [...dependencies] : undefined,
      notes,
      tags: tags ? [...tags] : undefined,
    },
    diagnostics,
  };
}

async function loadOverlayFile(
  filePath        ,
  repoRoot        ,
)                                                                               {
  const sourcePath = toSourcePath(filePath, repoRoot);
  const diagnostics                          = [];

  let rawContent        ;
  try {
    rawContent = await readFile(filePath, "utf8");
  } catch (error         ) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      diagnostics: [
        createDiagnostic(
          {
            severity: "error",
            code: "overlay-read-failed",
            message: `Failed to read overlay file: ${message}`,
          },
          sourcePath,
        ),
      ],
    };
  }

  let parsed         ;
  try {
    parsed = JSON.parse(rawContent);
  } catch {
    return {
      diagnostics: [
        createDiagnostic(
          {
            severity: "error",
            code: "invalid-overlay-json",
            message: "Overlay file contains invalid JSON.",
          },
          sourcePath,
        ),
      ],
    };
  }

  if (!isRecord(parsed)) {
    return {
      diagnostics: [
        createDiagnostic(
          {
            severity: "error",
            code: "invalid-overlay-file",
            message: "Overlay file must be a JSON object.",
          },
          sourcePath,
        ),
      ],
    };
  }

  const unknownTopLevelKeys = Object.keys(parsed).filter(
    (key) => !["version", "repositoryId", "entries", "executionSlices"].includes(key),
  );
  if (unknownTopLevelKeys.length > 0) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-file",
          message: `Overlay file has unsupported top-level properties: ${unknownTopLevelKeys.join(", ")}.`,
        },
        sourcePath,
      ),
    );
  }

  const version =
    typeof parsed.version === "string" && parsed.version.trim().length > 0 ? parsed.version : "unknown";
  if (version === "unknown") {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-version",
          message: "Overlay file is missing a valid version; using \"unknown\" in the runtime model.",
          sectionName: "version",
        },
        sourcePath,
      ),
    );
  } else if (version !== "0.1" && version !== "0.2") {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-version",
          message: `Overlay file version ${version} is unsupported; attempting to load compatible fields.`,
          sectionName: "version",
        },
        sourcePath,
      ),
    );
  }

  const repositoryId =
    typeof parsed.repositoryId === "string" && parsed.repositoryId.trim().length > 0
      ? parsed.repositoryId
      : "unknown";
  if (repositoryId === "unknown") {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-repository-id",
          message: "Overlay file is missing a valid repositoryId; using \"unknown\" in the runtime model.",
          sectionName: "repositoryId",
        },
        sourcePath,
      ),
    );
  }

  if (!Array.isArray(parsed.entries)) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "error",
          code: "invalid-overlay-file",
          message: "Overlay file must include an entries array.",
          sectionName: "entries",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  const entries                 = [];
  for (const [entryIndex, rawEntry] of parsed.entries.entries()) {
    const validated = validateEntry(rawEntry, sourcePath, entryIndex);
    diagnostics.push(...validated.diagnostics);
    if (validated.entry) {
      entries.push(validated.entry);
    }
  }

  if (parsed.executionSlices !== undefined && !Array.isArray(parsed.executionSlices)) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "error",
          code: "invalid-overlay-file",
          message: "Overlay executionSlices must be an array when present.",
          sectionName: "executionSlices",
        },
        sourcePath,
      ),
    );
    return { diagnostics };
  }

  if (version === "0.1" && parsed.executionSlices !== undefined) {
    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "invalid-overlay-version",
          message: "executionSlices requires overlay version 0.2.",
          sectionName: "version",
        },
        sourcePath,
      ),
    );
  }

  const executionSlices                   = [];
  for (const [sliceIndex, rawSlice] of (parsed.executionSlices ?? []).entries()) {
    const validated = validateExecutionSlice(rawSlice, sourcePath, sliceIndex);
    diagnostics.push(...validated.diagnostics);
    if (validated.slice) {
      executionSlices.push(validated.slice);
    }
  }

  return {
    overlayFile: {
      sourcePath,
      version,
      repositoryId,
      entries,
      executionSlices,
    },
    diagnostics,
  };
}

return { loadOverlayFile };
})();
const { buildOverlayIndex, composeNodes } = (() => {








function createDiagnostic(
  diagnostic                                           ,
  sourcePath        ,
)                        {
  return {
    sourcePath,
    ...diagnostic,
  };
}

function buildOverlayIndex(
  overlayFiles               ,
)                                                                             {
  const index = new Map                      ();
  const diagnostics                          = [];
  const sortedOverlayFiles = [...overlayFiles].sort((left, right) => left.sourcePath.localeCompare(right.sourcePath));

  for (const overlayFile of sortedOverlayFiles) {
    for (const entry of overlayFile.entries) {
      if (index.has(entry.specId)) {
        diagnostics.push(
          createDiagnostic(
            {
              severity: "warning",
              code: "duplicate-overlay-entry",
              message: `Duplicate overlay entry for ${entry.specId} ignored because an earlier overlay file already claimed it.`,
              specId: entry.specId,
            },
            overlayFile.sourcePath,
          ),
        );
        continue;
      }

      index.set(entry.specId, {
        ...entry,
        sourcePath: overlayFile.sourcePath,
        repositoryId: overlayFile.repositoryId,
      });
    }
  }

  return { index, diagnostics };
}

function composeNodes(
  canonicalNodes                 ,
  overlayIndex                           ,
)                                                                          {
  const diagnostics                          = [];
  const canonicalIds = new Set(canonicalNodes.map((node) => node.id));
  const composedNodes = canonicalNodes.map((spec) => ({
    spec,
    overlay: overlayIndex.get(spec.id),
  }));

  for (const [specId, overlay] of overlayIndex.entries()) {
    if (canonicalIds.has(specId)) {
      continue;
    }

    diagnostics.push(
      createDiagnostic(
        {
          severity: "warning",
          code: "unknown-overlay-specid",
          message: `Overlay entry references unknown specId ${specId}.`,
          specId,
        },
        overlay.sourcePath,
      ),
    );
  }

  return { composedNodes, diagnostics };
}

return { buildOverlayIndex, composeNodes };
})();
const { overlayDiagnosticToFinding } = (() => {


function overlayDiagnosticToFinding(diagnostic                       )                                {
  let ruleId        ;
  let severity                                = "error";
  let remediationHint        ;
  if (diagnostic.code === "unknown-overlay-specid") {
    ruleId = "V-101";
    severity = "warning";
    remediationHint = "Update the overlay entry to point at an existing spec ID.";
  } else if (diagnostic.code === "invalid-overlay-entry" && diagnostic.sectionName === "planningStatus") {
    ruleId = "V-102";
    remediationHint = "Use one of the supported planningStatus values.";
  } else if (diagnostic.code === "invalid-overlay-entry" && diagnostic.sectionName === "rank") {
    ruleId = "V-103";
    severity = "warning";
    remediationHint = "Set rank to a positive integer.";
  } else if (diagnostic.code === "invalid-execution-slice") {
    ruleId = "V-200";
    remediationHint = "Repair the execution slice so every field matches the version 0.2 overlay contract.";
  } else if (["invalid-overlay-entry", "invalid-overlay-json", "invalid-overlay-file",
    "invalid-overlay-version", "invalid-overlay-repository-id", "overlay-read-failed"].includes(diagnostic.code)) {
    ruleId = "V-105";
    remediationHint = "Repair the reported overlay field. Omit blockedReason when there is no reason; otherwise use a non-empty string. Rejected entries do not contribute planning metadata.";
  } else {
    return undefined;
  }
  return { ruleId, severity, message: diagnostic.message, specId: diagnostic.specId,
    sourcePaths: [diagnostic.sourcePath], remediationHint };
}

return { overlayDiagnosticToFinding };
})();
async function composeRepository(repoPath, adapterProfile) {
  const parseResult = await parseRepository(repoPath, adapterProfile);
  const loaded = await Promise.all(parseResult.discovery.discoveredOverlayFiles.map(
    (relativePath) => loadOverlayFile(path.join(parseResult.discovery.repoRoot, relativePath), parseResult.discovery.repoRoot)));
  const overlayFiles = loaded.flatMap((result) => result.overlayFile ? [result.overlayFile] : []);
  const index = buildOverlayIndex(overlayFiles);
  const composed = composeNodes(parseResult.canonicalNodes, index.index);
  return { ...parseResult, overlayFiles, composedNodes: composed.composedNodes,
    compositionDiagnostics: loaded.flatMap((result) => result.diagnostics).concat(index.diagnostics, composed.diagnostics) };
}

function validateResult(composeResult) {
  const findings = composeResult.compositionDiagnostics.map(overlayDiagnosticToFinding).filter(Boolean);
  const seenIds = new Set();

  for (const node of composeResult.canonicalNodes) {
    if (seenIds.has(node.id)) {
      findings.push({
        ruleId: "duplicate-spec-id",
        severity: "error",
        message: "Spec ID is duplicated.",
        sourcePaths: [node.sourcePath],
        specId: node.id,
      });
    }
    seenIds.add(node.id);

    if (node.parentId && !composeResult.canonicalNodes.some((candidate) => candidate.id === node.parentId)) {
      findings.push({
        ruleId: "missing-parent",
        severity: "error",
        message: "Spec parent does not resolve to a discovered spec.",
        sourcePaths: [node.sourcePath],
        specId: node.id,
      });
    }
  }

  const slices = composeResult.overlayFiles.flatMap((overlayFile) => overlayFile.executionSlices ?? []);
  const activeSlices = slices.filter((slice) => slice?.planningStatus === "in_progress" || slice?.planningStatus === "blocked");
  if (activeSlices.length > 1) {
    findings.push({
      ruleId: "V-203",
      severity: "error",
      message: "Low-WIP policy allows one active thematic execution slice.",
      sourcePaths: composeResult.overlayFiles.map((overlayFile) => overlayFile.sourcePath),
    });
  }

  const bySeverity = { error: 0, warning: 0, info: 0 };
  const byRuleId = {};
  for (const finding of findings) {
    bySeverity[finding.severity] += 1;
    byRuleId[finding.ruleId] = (byRuleId[finding.ruleId] ?? 0) + 1;
  }

  return {
    findings,
    summary: { total: findings.length, bySeverity, byRuleId },
    bootstrap: composeResult.discovery.bootstrap,
  };
}

function printUsage() {
  console.error("Usage: specforge <parse|compose|ingest|validate> <repoPath> [--json] [--output <path>] [--adapter <canonical|bitbetmatic2>]");
}

function readOptions(args) {
  const command = args[0];
  const outputFlagIndex = args.indexOf("--output");
  const adapterFlagIndex = args.indexOf("--adapter");
  const outputPath = outputFlagIndex >= 0 ? args[outputFlagIndex + 1] : undefined;
  const adapterProfile = adapterFlagIndex >= 0 ? args[adapterFlagIndex + 1] : "canonical";
  const repoPath = args.find((argument, index) =>
    !argument.startsWith("--") &&
    argument !== command &&
    (outputFlagIndex < 0 || index !== outputFlagIndex + 1) &&
    (adapterFlagIndex < 0 || index !== adapterFlagIndex + 1)
  );

  if (!validCommands.has(command) || !repoPath || (outputFlagIndex >= 0 && !outputPath) || !validAdapters.has(adapterProfile)) {
    return;
  }

  return { command, repoPath, outputPath, adapterProfile, emitJson: args.includes("--json") };
}

function diagnosticCounts(diagnostics) {
  return diagnostics.reduce((counts, diagnostic) => {
    counts[diagnostic.severity] = (counts[diagnostic.severity] ?? 0) + 1;
    return counts;
  }, {});
}

function parseSummary(result) {
  const counts = diagnosticCounts(result.diagnostics);
  return [
    `repo root: ${result.discovery.repoRoot}`,
    `spec files: ${result.discovery.specFileCount}`,
    `parsed nodes: ${result.canonicalNodes.length}`,
    `overlay directory detected: ${result.discovery.hasOverlayDirectory ? "yes" : "no"}`,
    `specforge cli tooling: ${result.discovery.cliTooling.status}`,
    `parser diagnostics: errors=${counts.error ?? 0}, warnings=${counts.warning ?? 0}, info=${counts.info ?? 0}`,
  ];
}

function composeSummary(result) {
  const parserCounts = diagnosticCounts(result.diagnostics);
  const compositionCounts = diagnosticCounts(result.compositionDiagnostics);
  return [
    `repo root: ${result.discovery.repoRoot}`,
    `spec files: ${result.discovery.specFileCount}`,
    `overlay files: ${result.discovery.overlayFileCount}`,
    `parsed nodes: ${result.canonicalNodes.length}`,
    `composed nodes: ${result.composedNodes.length}`,
    `overlay directory detected: ${result.discovery.hasOverlayDirectory ? "yes" : "no"}`,
    `specforge cli tooling: ${result.discovery.cliTooling.status}`,
    `parser diagnostics: errors=${parserCounts.error ?? 0}, warnings=${parserCounts.warning ?? 0}, info=${parserCounts.info ?? 0}`,
    `composition diagnostics: errors=${compositionCounts.error ?? 0}, warnings=${compositionCounts.warning ?? 0}, info=${compositionCounts.info ?? 0}`,
  ];
}

function validationSummary(result) {
  const severityCounts = result.summary.bySeverity;
  const lines = [
    `validation findings: total=${result.summary.total}, errors=${severityCounts.error}, warnings=${severityCounts.warning}, info=${severityCounts.info}`,
  ];

  if (result.findings.length === 0) {
    lines.push("No validation findings.");
  }

  for (const finding of result.findings) {
    const specIdPart = finding.specId ? ` ${finding.specId}` : "";
    lines.push(`- [${finding.severity}] ${finding.ruleId}${specIdPart}: ${finding.message} (${finding.sourcePaths.join(", ")})`);
  }

  return lines;
}

async function writeJsonArtifact(outputPath, payload) {
  const resolvedPath = path.resolve(outputPath);
  await mkdir(path.dirname(resolvedPath), { recursive: true });
  await writeFile(resolvedPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function main() {
  if (feedbackCli.feedbackCommands.includes(process.argv[2])) {
    process.exitCode = await feedbackCli.runFeedbackCli(process.argv.slice(2), console.log, { channel: "distributed", version: "0.3.0" });
    return;
  }
  const options = readOptions(process.argv.slice(2));
  if (!options) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const result = options.command === "parse"
    ? await parseRepository(options.repoPath, options.adapterProfile)
    : options.command === "validate"
      ? validateResult(await composeRepository(options.repoPath, options.adapterProfile))
      : await composeRepository(options.repoPath, options.adapterProfile);

  if (options.outputPath) {
    await writeJsonArtifact(options.outputPath, result);
  }

  if (options.emitJson) {
    console.log(JSON.stringify(result, null, 2));
  } else if (options.command === "parse") {
    console.log(parseSummary(result).join("\n"));
  } else if (options.command === "validate") {
    console.log(validationSummary(result).join("\n"));
  } else {
    console.log(composeSummary(result).join("\n"));
  }

  if (options.command === "validate" && result.summary.bySeverity.error > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`specforge command failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
});
