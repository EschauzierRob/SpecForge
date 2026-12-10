import { constants } from "node:fs";
import { access, link, lstat, mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { composeRepository } from "../ingest/compose.ts";
import { mapSectionsToCanonical } from "../parser/map.ts";
import { tokenizeSections } from "../parser/sections.ts";
import { validateRepository } from "../validation/engine.ts";
import { rankRecommendedNextWork } from "../recommendation/engine.ts";
import type { CanonicalNode, RepositoryAdapterOptions, SpecNodeType } from "../model/types.ts";
import { authoringSections } from "./types.ts";
import type {
  AuthoringDocument, AuthoringFields, AuthoringIssue, AuthoringOperation, AuthoringOutcome,
  AuthoringReview, AuthoringTarget, AuthoringWorkspace, PrepareAuthoringResult,
} from "./types.ts";

const prefixes = { epic: "E", feature: "F", story: "S", task: "T" } as const;
const parentTypes = { epic: undefined, feature: "epic", story: "feature", task: "story" } as const;
const sectionNames = ["ID", "Type", "Parent", ...Object.values(authoringSections)];
const listFields = new Set(["goals", "nonGoals", "requirements", "acceptanceCriteria", "dependencies", "openQuestions"]);
const hash = (value: string): string => createHash("sha256").update(value).digest("hex");
const issue = (code: string, message: string, specId?: string, field?: string): AuthoringIssue => ({ code, message, specId, field });
const errorText = (error: unknown): string => error instanceof Error ? error.message : String(error);

export class AuthoringError extends Error {
  issues: AuthoringIssue[];
  constructor(issues: AuthoringIssue[]) { super(issues.map(i => i.message).join(" ")); this.issues = issues; }
}
function reject(code: string, message: string, specId?: string, field?: string): never {
  throw new AuthoringError([issue(code, message, specId, field)]);
}
function issuesFrom(error: unknown): AuthoringIssue[] {
  return error instanceof AuthoringError ? error.issues : [issue("source-error", errorText(error))];
}

export interface AuthoringOptions extends RepositoryAdapterOptions { writable?: boolean; attribution?: string[] }
export interface AuthoringServiceOptions {
  /** Trusted source policy, re-evaluated at review and application. Never supplied by an HTTP client. */
  canWrite?: (repoRoot: string) => boolean | Promise<boolean>;
  /** Host integration / deterministic failure injection; runs before each individual write. */
  beforeWrite?: (target: AuthoringTarget, index: number) => void | Promise<void>;
  refresh?: (repoRoot: string) => Promise<AuthoringWorkspace>;
}
interface Snapshot { files: Map<string, string>; nodes: CanonicalNode[]; revision: string; reserved: Set<string> }
interface StoredReview { root: string; review: AuthoringReview; options: AuthoringOptions; used: boolean }
// Services created by API hosts and direct consumers must coordinate in the same process.
const applicationLocks = new Map<string, Promise<void>>();

/** Refuse symlinks and path traversal, including existing ancestors of new destinations. */
async function guardPath(root: string, relative: string, writable = false): Promise<void> {
  if (!relative.startsWith("specs/") || relative.includes("\\") || relative.split("/").some(s => !s || s === "." || s === "..")) {
    reject("path", "Choose a canonical destination inside specs.");
  }
  let current = root;
  let nearest = root;
  for (const segment of ["", ...relative.split("/")]) {
    if (segment) current = path.join(current, segment);
    try {
      const stat = await lstat(current);
      if (stat.isSymbolicLink()) reject("source-capability", `Symlink sources are read-only: ${current}. Use a physical canonical source.`);
      nearest = current;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") break;
      throw error;
    }
  }
  if (writable) {
    try {
      await access(nearest, constants.W_OK);
      // Replacement requires writable containing directories as well as a writable file.
      if ((await lstat(nearest)).isFile()) await access(path.dirname(nearest), constants.W_OK);
    } catch { reject("read-only", `Cannot write ${relative}. Use a writable canonical source or fix filesystem permissions.`); }
  }
}

async function snapshot(root: string): Promise<Snapshot> {
  await guardPath(root, "specs/inventory.md");
  const files = new Map<string, string>();
  async function walk(relative: string): Promise<void> {
    const entries = await readdir(path.join(root, relative), { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (entry.name.startsWith(".") || ["templates", "node_modules", "dist"].includes(entry.name)) continue;
      const next = `${relative}/${entry.name}`;
      if (entry.isSymbolicLink()) reject("source-capability", `Symlink sources are read-only: ${next}.`);
      if (entry.isDirectory()) await walk(next);
      else if (entry.isFile() && entry.name.endsWith(".md") && entry.name.toLowerCase() !== "readme.md") {
        files.set(next, await readFile(path.join(root, next), "utf8"));
      }
    }
  }
  await walk("specs");
  const nodes: CanonicalNode[] = [];
  const reserved = new Set<string>();
  for (const [sourcePath, rawContent] of files) {
    const sectionMap = tokenizeSections(rawContent);
    const ids = [...rawContent.matchAll(/^##\s+ID\s*\r?\n([\s\S]*?)(?=^##\s|$(?![\s\S]))/gmi)].flatMap(match => match[1].match(/[EFST]-\d{4}/g) ?? []);
    ids.forEach(id => reserved.add(id));
    const filename = path.basename(sourcePath).match(/^(feature|story|task)-(\d{4})-/);
    if (filename) reserved.add(`${prefixes[filename[1] as SpecNodeType]}-${filename[2]}`);
    const epicFolder = sourcePath.match(/^specs\/epic-(\d{4})-/);
    if (epicFolder) reserved.add(`E-${epicFolder[1]}`);
    const result = mapSectionsToCanonical({ sourcePath, rawContent, sectionMap, title: rawContent.match(/^#\s+(.+?)\s*$/m)?.[1] });
    if (result.node) nodes.push(result.node);
  }
  return { files, nodes, reserved, revision: hash(JSON.stringify([...files])) };
}

interface Segment { name: string; start: number; body: number; end: number }
function segments(raw: string): Segment[] {
  // The ingestion tokenizer also treats headings inside fences as structure. Refuse ambiguous files.
  let fence: string | undefined;
  for (const line of raw.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (marker) { if (!fence) fence = marker[1][0]; else if (marker[1][0] === fence) fence = undefined; }
    else if (fence && /^#{1,2}\s/.test(line)) reject("unsafe-edit", "Headings inside fenced blocks require manual editing.");
  }
  const headings = [...raw.matchAll(/^##[ \t]+([^\r\n]+)\r?\n/gm)];
  const result = headings.map((match, index) => ({
    name: match[1].trim().toLowerCase(), start: match.index!, body: match.index! + match[0].length,
    end: headings[index + 1]?.index ?? raw.length,
  }));
  if (new Set(result.map(s => s.name)).size !== result.length || [...raw.matchAll(/^#[ \t]+.+$/gm)].length !== 1) {
    reject("unsafe-edit", "Duplicate section headings or titles require manual repair before structured editing.");
  }
  for (const name of sectionNames) if (!result.some(s => s.name === name.toLowerCase())) {
    reject("unsafe-edit", `Add the canonical ${name} section before structured editing.`);
  }
  return result;
}
function fieldsFrom(raw: string): AuthoringFields {
  const parts = segments(raw);
  return Object.fromEntries([
    ["title", raw.match(/^#[ \t]+([^\r\n]+)/m)![1].trim()],
    ...Object.entries(authoringSections).map(([field, section]) => {
      const part = parts.find(p => p.name === section.toLowerCase())!;
      return [field, raw.slice(part.body, part.end).trim()];
    }),
  ]);
}
function documentFrom(node: CanonicalNode, raw: string): AuthoringDocument {
  const sections = tokenizeSections(raw).sections;
  if (sections.id?.trim() !== node.id || sections.type?.trim().toLowerCase() !== node.type ||
      sections.parent?.trim() !== (node.parentId ?? "None")) reject("unsafe-edit", "Repair noncanonical identity and parent sections before editing.", node.id);
  return { id: node.id, type: node.type, parentId: node.parentId, path: node.sourcePath, fields: fieldsFrom(raw), revision: hash(raw) };
}
function validateFields(fields: AuthoringFields, type: SpecNodeType, id: string): AuthoringIssue[] {
  const errors: AuthoringIssue[] = [];
  const required = ["title", "summary", ...(type === "epic" ? ["goals", "nonGoals"] : type === "feature" ? ["requirements"] : type === "story" ? ["acceptanceCriteria"] : [])];
  for (const field of required) {
    const raw = fields[field as keyof AuthoringFields];
    const value = typeof raw === "string" ? raw.replace(/^[-*]\s+(?:\[[ xX]\]\s*)?/gm, "").trim() : "";
    const lines = value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.some(line => line.toLowerCase() !== "none") || (field === "summary" && lines[0]?.toLowerCase() === "none")) errors.push(issue("required-field", `Enter ${field} content for ${id}.`, id, field));
  }
  for (const [field, value] of Object.entries(fields)) {
    if (!(field === "title" || Object.hasOwn(authoringSections, field)) || typeof value !== "string") {
      errors.push(issue("unsupported-field", `Use only supported text fields; ${field} is not editable.`, id, field)); continue;
    }
    if (/^#{1,2}\s/m.test(value) || (field === "title" && /[\r\n]/.test(value)) || value.includes("\0")) {
      errors.push(issue("field-structure", `Remove section headings, title line breaks, or NUL characters from ${field}.`, id, field));
    }
  }
  const deps = fields.dependencies?.trim();
  if (deps && !/^(?:-\s+)?none$/i.test(deps)) {
    if (!deps.split(/\r?\n/).every(line => /^\s*[-*]\s+[EFST]-\d{4}\s*$/.test(line))) {
      errors.push(issue("dependency-format", "Use one semantic dependency per line, such as '- F-0001', or '- None'.", id, "dependencies"));
    }
  }
  return errors;
}
function renderCreate(id: string, type: SpecNodeType, parentId: string | undefined, fields: AuthoringFields): string {
  const values = { ID: id, Type: type[0].toUpperCase() + type.slice(1), Parent: parentId ?? "None" };
  return `# ${fields.title!.trim()}\n\n` + sectionNames.map(name => {
    const field = Object.keys(authoringSections).find(k => authoringSections[k as keyof typeof authoringSections] === name);
    const value = field ? fields[field as keyof AuthoringFields]?.trim() || (listFields.has(field) ? "- None" : "None") : values[name as keyof typeof values];
    return `## ${name}\n${value}\n`;
  }).join("\n");
}
function renderUpdate(raw: string, fields: AuthoringFields): string {
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const replacements: { start: number; end: number; value: string }[] = [];
  for (const part of segments(raw)) {
    const field = Object.keys(authoringSections).find(k => authoringSections[k as keyof typeof authoringSections].toLowerCase() === part.name);
    if (!field || fields[field as keyof AuthoringFields] === undefined) continue;
    const before = raw.slice(part.body, part.end);
    const value = fields[field as keyof AuthoringFields]!.trim();
    if (value === before.trim()) continue;
    const suffix = before.match(/\s*$/)![0] || eol + eol;
    replacements.push({ start: part.body, end: part.end, value: (value || (listFields.has(field) ? "- None" : "None")).replace(/\r?\n/g, eol) + suffix });
  }
  const title = raw.match(/^#[ \t]+([^\r\n]+)/m)!;
  if (fields.title !== undefined && fields.title.trim() !== title[1].trim()) {
    replacements.push({ start: title.index!, end: title.index! + title[0].length, value: `# ${fields.title.trim()}` });
  }
  for (const replacement of replacements.sort((a, b) => b.start - a.start)) raw = raw.slice(0, replacement.start) + replacement.value + raw.slice(replacement.end);
  return raw;
}
function graphIssues(nodes: CanonicalNode[]): AuthoringIssue[] {
  const errors: AuthoringIssue[] = [];
  const byId = new Map(nodes.map(node => [node.id, node]));
  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node.id)) errors.push(issue("duplicate-id", `Resolve duplicate ID ${node.id}.`, node.id));
    seen.add(node.id);
    const expected = parentTypes[node.type];
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (expected ? parent?.type !== expected : !!node.parentId) errors.push(issue("hierarchy", `${node.id} requires ${expected ? `a ${expected} parent` : "no parent"}.`, node.id, "parentId"));
    if (!new RegExp(`^${prefixes[node.type]}-\\d{4}$`).test(node.id)) errors.push(issue("id-format", `Use ${prefixes[node.type]}-#### for ${node.id}.`, node.id));
    const number = node.id.slice(2);
    const pattern = node.type === "epic" ? `^specs/epic-${number}-[^/]+/epic\\.md$` : `^specs/epic-\\d{4}-[^/]+/${node.type}-${number}-[^/]+\\.md$`;
    if (!new RegExp(pattern).test(node.sourcePath) || (parent && path.dirname(parent.sourcePath) !== path.dirname(node.sourcePath))) errors.push(issue("placement", `Place ${node.id} in its canonical ancestor Epic directory.`, node.id));
    for (const dependency of node.dependencies ?? []) if (!byId.has(dependency)) errors.push(issue("reference", `${node.id} references missing ${dependency}; include it in this set or select an existing spec.`, node.id, "dependencies"));
  }
  return errors;
}

async function defaultRefresh(root: string): Promise<AuthoringWorkspace> {
  const composeResult = await composeRepository(root);
  const validationResult = await validateRepository(root);
  return { composeResult, validationResult, recommendationResult: rankRecommendedNextWork(composeResult.composedNodes, validationResult.findings) };
}

export function createAuthoringService(host: AuthoringServiceOptions = {}) {
  const reviews = new Map<string, StoredReview>();
  async function capability(root: string, options: AuthoringOptions): Promise<void> {
    if (options.writable === false || (options.adapterProfile && options.adapterProfile !== "canonical") || (host.canWrite && !await host.canWrite(root))) {
      reject("read-only", "This source is read-only. Select a writable local canonical source.");
    }
  }
  async function loadAuthoringDocument(repoPath: string, id: string, options: AuthoringOptions = {}): Promise<AuthoringDocument> {
    const root = path.resolve(repoPath);
    await capability(root, options);
    const state = await snapshot(root);
    const matches = state.nodes.filter(node => node.id === id);
    if (matches.length !== 1) reject("identity", `Select exactly one existing canonical spec for ${id}.`, id);
    return documentFrom(matches[0], state.files.get(matches[0].sourcePath)!);
  }
  async function prepareAuthoring(repoPath: string, operations: AuthoringOperation[], options: AuthoringOptions = {}): Promise<PrepareAuthoringResult> {
    try {
      const root = path.resolve(repoPath);
      await capability(root, options);
      if (!Array.isArray(operations) || operations.length === 0 || operations.length > 100) reject("operations", "Supply between 1 and 100 related canonical operations.");
      for (const op of operations) {
        if (!op || typeof op !== "object" || !["create", "update"].includes(op.mode) || !op.fields || typeof op.fields !== "object" || Array.isArray(op.fields)) reject("operations", "Supply structured create/update operations and fields.");
      }
      const state = await snapshot(root);
      const reserved = new Set(state.reserved);
      // Explicit identities must reserve their numbers before automatic allocation.
      operations.filter(op => op.mode === "create" && op.id).forEach(op => reserved.add(op.id!));
      const assigned = operations.map(op => {
        if (!op || typeof op !== "object" || !["create", "update"].includes(op.mode) || !op.fields || typeof op.fields !== "object" || Array.isArray(op.fields)) reject("operations", "Supply structured create/update operations and fields.");
        if (op.mode === "update") {
          if (Object.keys(op).some(key => !["mode", "id", "revision", "fields"].includes(key))) reject("unsupported-operation", "ID, type, parent, and path changes are not supported during editing.");
          return op;
        }
        if (!Object.hasOwn(prefixes, op.type)) reject("type", "Choose Epic, Feature, Story, or Task.");
        if (Object.keys(op).some(key => !["mode", "type", "id", "parentId", "fields"].includes(key))) reject("unsupported-operation", "Use computed canonical placement; arbitrary destinations are not supported.");
        if (op.id) return op;
        const prefix = prefixes[op.type];
        const maximum = Math.max(0, ...[...reserved].filter(id => id.startsWith(`${prefix}-`)).map(id => Number(id.slice(2))));
        if (maximum >= 9999) reject("id-exhausted", `No ${prefix}-#### identities remain; resolve repository identity allocation.`);
        const id = `${prefix}-${String(maximum + 1).padStart(4, "0")}`;
        reserved.add(id);
        return { ...op, id };
      });
      const targets: AuthoringTarget[] = [];
      const pendingNodes = new Map(state.nodes.map(node => [node.id, node]));
      const rawTargets = new Map<string, { raw: string; before: string | null; type: SpecNodeType; parentId?: string; fields: AuthoringFields; mode: "create" | "update"; sourcePath?: string }>();
      for (const op of assigned) {
        const id = op.id!;
        if (typeof id !== "string" || rawTargets.has(id)) reject("duplicate-id", `Use one operation per distinct canonical identity: ${id}.`, id);
        let type: SpecNodeType, parentId: string | undefined, before: string | null = null, fields: AuthoringFields, sourcePath: string | undefined;
        if (op.mode === "update") {
          const matches = state.nodes.filter(n => n.id === id);
          if (matches.length !== 1) reject("identity", `Select exactly one existing canonical spec for ${id}.`, id);
          const node = matches[0];
          type = node.type; parentId = node.parentId; sourcePath = node.sourcePath; before = state.files.get(sourcePath)!;
          if (op.revision !== hash(before)) reject("stale-draft", `Reload ${id}; its content changed since the edit form was loaded.`, id);
          fields = { ...documentFrom(node, before).fields, ...op.fields };
        } else {
          type = op.type; parentId = op.parentId; fields = op.fields;
          if (state.reserved.has(id)) reject("duplicate-id", `Choose an unused ID; ${id} is already reserved by source content or placement.`, id);
        }
        if (!new RegExp(`^${prefixes[type]}-\\d{4}$`).test(id)) reject("id-format", `Use ${prefixes[type]}-#### for ${type}.`, id);
        const errors = validateFields(fields, type, id);
        if (errors.length) throw new AuthoringError(errors);
        const raw = before === null ? renderCreate(id, type, parentId, fields) : renderUpdate(before, op.fields);
        rawTargets.set(id, { raw, before, type, parentId, fields, mode: op.mode, sourcePath });
        const parsed = mapSectionsToCanonical({ sourcePath: sourcePath ?? "", rawContent: raw, title: raw.match(/^#\s+(.+?)\s*$/m)?.[1], sectionMap: tokenizeSections(raw) }).node;
        if (!parsed || (type === "epic" && (!parsed.goals?.length || !parsed.nonGoals?.length)) || (type === "feature" && !parsed.requirements?.length) || (type === "story" && !parsed.acceptanceCriteria?.length)) {
          reject("required-field", `Enter meaningful canonical content for the required sections of ${id}; placeholder-only lists cannot be saved.`, id);
        }
        pendingNodes.set(id, parsed);
      }
      function destination(id: string, visiting = new Set<string>()): string {
        const node = pendingNodes.get(id);
        if (!node) reject("hierarchy", `Select an existing parent or include ${id} in this set.`, id);
        if (node.sourcePath) return node.sourcePath;
        if (visiting.has(id)) reject("hierarchy", "Remove the parent cycle before review.", id);
        visiting.add(id);
        const slug = node.title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "") || "untitled";
        if (node.type === "epic") node.sourcePath = `specs/epic-${id.slice(2)}-${slug}/epic.md`;
        else {
          if (!node.parentId || pendingNodes.get(node.parentId)?.type !== parentTypes[node.type]) reject("hierarchy", `${id} requires a ${parentTypes[node.type]} parent.`, id, "parentId");
          node.sourcePath = `${path.posix.dirname(destination(node.parentId, visiting))}/${node.type}-${id.slice(2)}-${slug}.md`;
        }
        return node.sourcePath;
      }
      for (const [id, target] of rawTargets) {
        const targetPath = destination(id);
        await guardPath(root, targetPath, true);
        if (target.mode === "create") {
          try { await lstat(path.join(root, target.type === "epic" ? path.posix.dirname(targetPath) : targetPath)); reject("occupied-path", `The destination for ${id} already exists. Choose a new identity/title and review again.`, id); }
          catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
        }
        targets.push({ id, type: target.type, parentId: target.parentId, path: targetPath, fields: fieldsFrom(target.raw), revision: hash(target.raw), mode: target.mode, before: target.before, after: target.raw });
      }
      const baseline = new Set(graphIssues(state.nodes).map(e => JSON.stringify(e)));
      const graphErrors = graphIssues([...pendingNodes.values()]).filter(e => rawTargets.has(e.specId!) || !baseline.has(JSON.stringify(e)));
      if (graphErrors.length) throw new AuthoringError(graphErrors);
      if (new Set(targets.map(t => t.path.toLowerCase())).size !== targets.length) reject("duplicate-path", "Choose distinct canonical destinations for each operation.");
      const review: AuthoringReview = { reviewId: randomUUID(), revision: state.revision, expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(), attribution: options.attribution ?? [], targets };
      for (const [id, stored] of reviews) if (Date.parse(stored.review.expiresAt) < Date.now()) reviews.delete(id);
      if (reviews.size >= 1000) reject("review-capacity", "Too many pending reviews; retry after existing reviews expire.");
      reviews.set(review.reviewId, { root, review: structuredClone(review), options: structuredClone(options), used: false });
      return { ok: true, review };
    } catch (error) { return { ok: false, issues: issuesFrom(error) }; }
  }
  async function applyAuthoring(repoPath: string, reviewId: string, confirmed: boolean, options: AuthoringOptions = {}): Promise<AuthoringOutcome> {
    const root = path.resolve(repoPath);
    const previous = applicationLocks.get(root) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    applicationLocks.set(root, gate);
    await previous;
    let stored: StoredReview | undefined;
    const applied: string[] = [];
    let started = false;
    try {
      stored = reviews.get(reviewId);
      if (!stored || stored.root !== root || stored.used || Date.parse(stored.review.expiresAt) < Date.now()) reject("invalid-review", "This review is unavailable, expired, or already applied. Inspect current state and prepare a fresh review.");
      if (confirmed !== true) reject("confirmation", "Review the exact content and explicitly confirm before writing.");
      await capability(root, stored.options);
      await capability(root, options);
      if ((await snapshot(root)).revision !== stored.review.revision) reject("stale-review", "Repository sources changed after review. Reload, validate, and review the current changes again.");
      for (const target of stored.review.targets) {
        await guardPath(root, target.path, true);
        if (target.mode === "create") {
          try { await lstat(path.join(root, target.type === "epic" ? path.posix.dirname(target.path) : target.path)); reject("occupied-path", `Destination occupied: ${target.path}. Review current state again.`); }
          catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
        }
      }
      stored.used = true; started = true;
      const depth = { epic: 0, feature: 1, story: 2, task: 3 };
      const orderedTargets = [...stored.review.targets].sort((a, b) =>
        (a.mode === "update" ? 4 : depth[a.type]) - (b.mode === "update" ? 4 : depth[b.type]));
      for (const [index, target] of orderedTargets.entries()) {
        await host.beforeWrite?.(structuredClone(target), index);
        await capability(root, stored.options);
        await guardPath(root, target.path, true);
        const absolute = path.join(root, target.path);
        if (target.mode === "create") {
          // A new Epic always owns a fresh directory, even if an external writer races preflight.
          if (target.type === "epic") await mkdir(path.dirname(absolute));
          const temporary = `${absolute}.${randomUUID()}.tmp`;
          try {
            await writeFile(temporary, target.after, { flag: "wx" });
            await guardPath(root, target.path, true);
            // Same-directory hard-link publication is atomic and refuses an occupied target.
            await link(temporary, absolute);
          } finally { await unlink(temporary).catch(() => undefined); }
        } else {
          const temporary = `${absolute}.${randomUUID()}.tmp`;
          try {
            const stat = await lstat(absolute);
            await writeFile(temporary, target.after, { flag: "wx", mode: stat.mode });
            await guardPath(root, target.path, true);
            if (await readFile(absolute, "utf8") !== target.before) reject("stale-review", `Source changed during application: ${target.path}. Review current state before continuing.`);
            await rename(temporary, absolute);
          } finally { await unlink(temporary).catch(() => undefined); }
        }
        applied.push(target.path);
      }
      try {
        const workspace = await (host.refresh ?? defaultRefresh)(root);
        return { status: "saved", canonicalComplete: true, applied, unapplied: [], issues: [], workspace };
      } catch (error) {
        return { status: "saved-not-refreshed", canonicalComplete: true, applied, unapplied: [], issues: [issue("refresh-failed", `Files saved. Reload the workspace; do not apply again. ${errorText(error)}`)] };
      }
    } catch (error) {
      if (started && stored) stored.used = true;
      const unapplied = stored?.root === root ? stored.review.targets.map(t => t.path).filter(p => !applied.includes(p)) : [];
      const issues = issuesFrom(error);
      if (applied.length) issues.push(issue("recovery-required", "Inspect applied targets, reload, and prepare a fresh review for remaining changes. This review cannot be retried."));
      return { status: applied.length ? "incomplete" : "not-applied", canonicalComplete: false, applied, unapplied, issues };
    } finally { release(); if (applicationLocks.get(root) === gate) applicationLocks.delete(root); }
  }
  return { loadAuthoringDocument, prepareAuthoring, applyAuthoring };
}

const service = createAuthoringService();
export const { loadAuthoringDocument, prepareAuthoring, applyAuthoring } = service;
