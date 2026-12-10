import assert from "node:assert/strict";
import { access, mkdtemp, mkdir, readFile, readdir, writeFile, symlink, chmod } from "node:fs/promises";
import { constants } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createAuthoringService, startSpecForgeApiServer } from "../src/index.ts";
import type { AuthoringOperation, AuthoringReview, PrepareAuthoringResult } from "../src/index.ts";

const epicPath = "specs/epic-0001-example/epic.md";
const featurePath = "specs/epic-0001-example/feature-0001-example.md";
const fields = { title: "Example", summary: "A useful capability.", goals: "- Useful outcomes", nonGoals: "- Unrelated scope", requirements: "- [x] R1: Preserve this checkbox.", acceptanceCriteria: "- [ ] AC1: Observable behavior." };
function markdown(id: string, type: string, parent: string): string {
  return `# Example\n\n## ID\n${id}\n\n## Type\n${type}\n\n## Parent\n${parent}\n\n## Summary\nA useful capability.\n\n## Problem / Context\nContext.\n\n## Goals\n- Useful outcomes\n\n## Non-goals\n- Unrelated scope\n\n## Requirements\n- [x] R1: Preserve this checkbox.\n\n## Acceptance Criteria\n- [ ] AC1: Observable behavior.\n\n## Dependencies\n- None\n\n## Open Questions\n- None\n\n## Notes\nKeep this.\n\n## Custom section\n  Untouched *Markdown* with trailing spaces.  \n`;
}
async function fixture(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "specforge-authoring-"));
  await mkdir(path.join(root, "specs/epic-0001-example"), { recursive: true });
  await writeFile(path.join(root, epicPath), markdown("E-0001", "Epic", "None"));
  await writeFile(path.join(root, featurePath), markdown("F-0001", "Feature", "E-0001"));
  return root;
}
function review(result: PrepareAuthoringResult): AuthoringReview {
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) throw new Error("Review unavailable");
  return result.review;
}
async function tree(root: string): Promise<string[]> {
  return (await readdir(root, { recursive: true })).sort();
}

test("shared authoring creates every canonical type with deterministic placement and refreshed read models", async () => {
  const root = await fixture();
  const service = createAuthoringService();
  for (const [type, parentId, expected] of [
    ["epic", undefined, "specs/epic-0002-example/epic.md"],
    ["feature", "E-0002", "specs/epic-0002-example/feature-0002-example.md"],
    ["story", "F-0002", "specs/epic-0002-example/story-0001-example.md"],
    ["task", "S-0001", "specs/epic-0002-example/task-0001-example.md"],
  ] as const) {
    const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type, parentId, fields }]));
    assert.equal(prepared.targets[0].path, expected);
    const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
    assert.equal(outcome.status, "saved", JSON.stringify(outcome.issues));
    assert.equal(outcome.canonicalComplete, true);
    assert.equal(await readFile(path.join(root, expected), "utf8"), prepared.targets[0].after);
    assert.ok(outcome.workspace?.composeResult.canonicalNodes.some(n => n.id === prepared.targets[0].id));
    assert.equal(outcome.workspace?.validationResult.summary.total, 0);
  }
});

test("simulated proposal consumer reviews a Feature edit plus related Story/Task in reverse order", async () => {
  const root = await fixture(); const service = createAuthoringService();
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const before = await readFile(path.join(root, featurePath), "utf8");
  const prepared = review(await service.prepareAuthoring(root, [
    { mode: "create", id: "T-0020", type: "task", parentId: "S-0020", fields },
    { mode: "update", id: doc.id, revision: doc.revision, fields: { summary: "Reviewed refinement.", dependencies: "- T-0020" } },
    { mode: "create", id: "S-0020", type: "story", parentId: doc.id, fields },
  ], { attribution: ["External agent", "Product reviewer"] }));
  assert.deepEqual(prepared.attribution, ["External agent", "Product reviewer"]);
  assert.equal(prepared.targets[1].before, before);
  assert.ok(prepared.targets[1].after.includes("## Custom section\n  Untouched *Markdown* with trailing spaces.  \n"));
  const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "saved");
  assert.equal(outcome.applied.length, 3);
  assert.equal(outcome.workspace?.validationResult.summary.total, 0);
  assert.deepEqual(outcome.workspace?.composeResult.canonicalNodes.find(n => n.id === "S-0020")?.childrenIds, ["T-0020"]);
});

test("CRLF edits preserve all unchanged bytes, unsupported content, and identity/path", async () => {
  const root = await fixture(); const service = createAuthoringService();
  const before = markdown("F-0001", "Feature", "E-0001").replace(/\n/g, "\r\n");
  await writeFile(path.join(root, featurePath), before);
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const noOp = review(await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, fields: doc.fields }]));
  assert.equal(noOp.targets[0].after, before);
  const changed = review(await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, fields: { title: "New title", summary: "New summary." } }]));
  assert.equal(changed.targets[0].after, before.replace("# Example", "# New title").replace("A useful capability.", "New summary."));
  assert.equal(changed.targets[0].path, featurePath);
  assert.equal((await service.applyAuthoring(root, changed.reviewId, true)).status, "saved");
});

test("authoring rejects invalid fields, hierarchy, references, identities, and operation overrides without mutation", async t => {
  const root = await fixture(); const service = createAuthoringService();
  const before = await tree(root);
  const cases: [string, AuthoringOperation[], string][] = [
    ["missing summary", [{ mode: "create", type: "task", parentId: "S-0001", fields: { title: "Missing" } }], "required-field"],
    ["parser-empty list", [{ mode: "create", type: "feature", parentId: "E-0001", fields: { ...fields, requirements: "1. None" } }], "required-field"],
    ["wrong parent", [{ mode: "create", type: "story", parentId: "E-0001", fields }], "hierarchy"],
    ["missing dependency", [{ mode: "create", type: "feature", parentId: "E-0001", fields: { ...fields, dependencies: "- T-9999" } }], "reference"],
    ["malformed dependencies", [{ mode: "create", type: "feature", parentId: "E-0001", fields: { ...fields, dependencies: "maybe F-0001" } }], "dependency-format"],
    ["duplicate ID", [{ mode: "create", id: "F-0001", type: "feature", parentId: "E-0001", fields }], "duplicate-id"],
    ["bad ID", [{ mode: "create", id: "S-01234", type: "feature", parentId: "E-0001", fields }], "id-format"],
    ["structural injection", [{ mode: "create", type: "feature", parentId: "E-0001", fields: { ...fields, summary: "Text\n## ID\nF-9999" } }], "field-structure"],
    ["duplicate operations", [{ mode: "create", id: "S-0002", type: "story", parentId: "F-0001", fields }, { mode: "create", id: "S-0002", type: "story", parentId: "F-0001", fields }], "duplicate-id"],
    ["epic parent", [{ mode: "create", type: "epic", parentId: "E-0001", fields }], "hierarchy"],
  ];
  for (const [name, ops, code] of cases) await t.test(name, async () => {
    const result = await service.prepareAuthoring(root, ops);
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.issues.some(i => i.code === code), JSON.stringify(result));
    assert.deepEqual(await tree(root), before);
  });
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const unsupported = await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, parentId: "E-0002", fields } as AuthoringOperation]);
  assert.equal(unsupported.ok, false);
});

test("combined candidate hierarchy is validated before any related changes can apply", async () => {
  const root = await fixture(); const service = createAuthoringService();
  const result = await service.prepareAuthoring(root, [
    { mode: "create", id: "S-0020", type: "story", parentId: "T-0020", fields },
    { mode: "create", id: "T-0020", type: "task", parentId: "S-0020", fields },
  ]);
  assert.equal(result.ok, false);
  assert.equal((await tree(root)).filter(p => /0020/.test(p)).length, 0);
});

test("unparseable IDs and conventional filenames reserve identity; exhaustion and occupied directories block review", async () => {
  const root = await fixture(); const service = createAuthoringService();
  await writeFile(path.join(root, "specs/broken.md"), "## ID\nF-0010\n\n## Notes\nNo type or summary.\n");
  await writeFile(path.join(root, "specs/epic-0001-example/feature-0020-broken.md"), "Malformed source");
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type: "feature", parentId: "E-0001", fields }]));
  assert.equal(prepared.targets[0].id, "F-0021");
  assert.equal((await service.prepareAuthoring(root, [{ mode: "create", id: "F-0010", type: "feature", parentId: "E-0001", fields }])).ok, false);
  await mkdir(path.join(root, "specs/epic-0002-example"));
  assert.equal((await service.prepareAuthoring(root, [{ mode: "create", id: "E-0002", type: "epic", fields }])).ok, false);
  await writeFile(path.join(root, "specs/broken.md"), "## ID\nF-9999\n");
  const exhausted = await service.prepareAuthoring(root, [{ mode: "create", type: "feature", parentId: "E-0001", fields }]);
  assert.equal(exhausted.ok, false);
  if (!exhausted.ok) assert.equal(exhausted.issues[0].code, "id-exhausted");
});

test("unsafe duplicate/missing sections and fenced headings refuse editing instead of losing content", async () => {
  const root = await fixture(); const service = createAuthoringService();
  for (const raw of [markdown("F-0001", "Feature", "E-0001") + "\n## Summary\nDuplicate", markdown("F-0001", "Feature", "E-0001").replace("## Notes", "### Notes"), markdown("F-0001", "Feature", "E-0001") + "\n```md\n## Heading in code\n```\n"]) {
    await writeFile(path.join(root, featurePath), raw);
    await assert.rejects(service.loadAuthoringDocument(root, "F-0001"), /manual|canonical Notes/);
    assert.equal(await readFile(path.join(root, featurePath), "utf8"), raw);
  }
});

test("confirmation binds exact immutable reviewed content, repository, and one application", async () => {
  const root = await fixture(); const service = createAuthoringService();
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }]));
  const actual = prepared.targets[0].after;
  prepared.targets[0].after = "Tampered client content";
  assert.equal((await service.applyAuthoring(root, prepared.reviewId, false)).status, "not-applied");
  assert.equal((await service.applyAuthoring(await fixture(), prepared.reviewId, true)).status, "not-applied");
  const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "saved");
  assert.equal(await readFile(path.join(root, prepared.targets[0].path), "utf8"), actual);
  assert.equal((await service.applyAuthoring(root, prepared.reviewId, true)).status, "not-applied");
});

test("changed draft, changed unrelated source, and added source invalidate review without canonical writes", async () => {
  const root = await fixture(); const service = createAuthoringService();
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }]));
  await writeFile(path.join(root, featurePath), markdown("F-0001", "Feature", "E-0001").replace("A useful", "A changed"));
  assert.equal((await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, fields: { summary: "Overwrite" } }])).ok, false);
  const stale = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(stale.status, "not-applied"); assert.equal(stale.issues[0].code, "stale-review");
  const next = review(await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }]));
  await writeFile(path.join(root, "specs/new.md"), "An external source appeared.");
  assert.equal((await service.applyAuthoring(root, next.reviewId, true)).issues[0].code, "stale-review");
});

test("source policy and adapter capability are checked again at application", async () => {
  const root = await fixture(); let writable = true;
  const service = createAuthoringService({ canWrite: () => writable });
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }]));
  writable = false;
  assert.equal((await service.applyAuthoring(root, prepared.reviewId, true)).issues[0].code, "read-only");
  writable = true;
  assert.equal((await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }], { adapterProfile: "bitbetmatic2" })).ok, false);
  assert.equal((await service.applyAuthoring(root, prepared.reviewId, true, { writable: false })).issues[0].code, "read-only");
  assert.equal((await tree(root)).some(p => /story-/.test(p)), false);
});

test("partial failure reports exact files, withholds completion, and cannot blindly retry", async () => {
  const root = await fixture(); let fail = true;
  const service = createAuthoringService({ beforeWrite: (_target, index) => { if (index === 1 && fail) throw new Error("Injected disk failure"); } });
  const prepared = review(await service.prepareAuthoring(root, [
    { mode: "create", id: "S-0020", type: "story", parentId: "F-0001", fields },
    { mode: "create", id: "T-0020", type: "task", parentId: "S-0020", fields },
  ]));
  const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "incomplete"); assert.equal(outcome.canonicalComplete, false);
  assert.deepEqual(outcome.applied, [prepared.targets[0].path]); assert.deepEqual(outcome.unapplied, [prepared.targets[1].path]);
  assert.equal((await service.applyAuthoring(root, prepared.reviewId, true)).status, "not-applied");
  fail = false;
  const repair = review(await service.prepareAuthoring(root, [{ mode: "create", id: "T-0020", type: "task", parentId: "S-0020", fields }]));
  assert.equal((await service.applyAuthoring(root, repair.reviewId, true)).status, "saved");
});

test("first-write failure is unapplied; refresh failure is complete and retry-safe", async () => {
  const root = await fixture();
  const broken = createAuthoringService({ beforeWrite: () => { throw new Error("Disk unavailable"); } });
  const draft: AuthoringOperation[] = [{ mode: "create", type: "story", parentId: "F-0001", fields }];
  let prepared = review(await broken.prepareAuthoring(root, draft));
  let outcome = await broken.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "not-applied"); assert.equal(outcome.applied.length, 0); assert.equal(outcome.unapplied.length, 1);
  const refreshFailure = createAuthoringService({ refresh: async () => { throw new Error("Read model unavailable"); } });
  prepared = review(await refreshFailure.prepareAuthoring(root, draft));
  outcome = await refreshFailure.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "saved-not-refreshed"); assert.equal(outcome.canonicalComplete, true);
  assert.equal(await readFile(path.join(root, prepared.targets[0].path), "utf8"), prepared.targets[0].after);
  assert.equal((await refreshFailure.applyAuthoring(root, prepared.reviewId, true)).status, "not-applied");
});

test("concurrent applications of competing reviews serialize and the later review becomes stale", async () => {
  const root = await fixture(); const service = createAuthoringService(); const anotherService = createAuthoringService();
  const draft: AuthoringOperation[] = [{ mode: "create", type: "story", parentId: "F-0001", fields }];
  const a = review(await service.prepareAuthoring(root, draft)); const b = review(await anotherService.prepareAuthoring(root, draft));
  const results = await Promise.all([service.applyAuthoring(root, a.reviewId, true), anotherService.applyAuthoring(root, b.reviewId, true)]);
  assert.deepEqual(results.map(r => r.status), ["saved", "not-applied"]);
  assert.equal(results[1].issues[0].code, "stale-review");
});

test("filesystem read-only files block persistence before mutation", async t => {
  const root = await fixture(); const service = createAuthoringService();
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, fields: { summary: "Must not be written" } }]));
  await chmod(path.join(root, featurePath), 0o444);
  try {
    try { await access(path.join(root, featurePath), constants.W_OK); t.skip("Filesystem does not enforce write permission for this user."); return; } catch {}
    const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
    assert.equal(outcome.status, "not-applied"); assert.equal(outcome.issues[0].code, "read-only");
    assert.equal(await readFile(path.join(root, featurePath), "utf8"), prepared.targets[0].before);
  } finally { await chmod(path.join(root, featurePath), 0o666); }
});

test("symlink and junction sources are read-only and cannot escape specs", async () => {
  const root = await fixture(); const outside = await mkdtemp(path.join(os.tmpdir(), "specforge-authoring-outside-"));
  await writeFile(path.join(outside, "sentinel.md"), "Unchanged external source");
  await symlink(outside, path.join(root, "specs/linked-source"), process.platform === "win32" ? "junction" : "dir");
  const service = createAuthoringService();
  const result = await service.prepareAuthoring(root, [{ mode: "create", type: "epic", fields }]);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.issues[0].code, "source-capability");
  assert.deepEqual(await readdir(outside), ["sentinel.md"]);
  assert.equal(await readFile(path.join(outside, "sentinel.md"), "utf8"), "Unchanged external source");
});

test("updates recheck source bytes immediately before replacement and clean staging files", async () => {
  const root = await fixture();
  const service = createAuthoringService({ beforeWrite: async target => { await writeFile(path.join(root, target.path), target.before + "\nExternal writer\n"); } });
  const doc = await service.loadAuthoringDocument(root, "F-0001");
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "update", id: doc.id, revision: doc.revision, fields: { summary: "Must not overwrite external writer" } }]));
  const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "not-applied"); assert.equal(outcome.issues[0].code, "stale-review");
  assert.equal(await readFile(path.join(root, featurePath), "utf8"), prepared.targets[0].before + "\nExternal writer\n");
  assert.equal((await tree(root)).some(p => p.endsWith(".tmp")), false);
});

test("application refuses an externally occupied target rather than overwriting it", async () => {
  const root = await fixture();
  const service = createAuthoringService({ beforeWrite: async target => { await writeFile(path.join(root, target.path), "External writer"); } });
  const prepared = review(await service.prepareAuthoring(root, [{ mode: "create", type: "story", parentId: "F-0001", fields }]));
  const outcome = await service.applyAuthoring(root, prepared.reviewId, true);
  assert.equal(outcome.status, "not-applied"); assert.equal(await readFile(path.join(root, prepared.targets[0].path), "utf8"), "External writer");
  assert.equal((await tree(root)).some(p => p.endsWith(".tmp")), false);
});

test("API uses shared preview/confirmation/application and cannot override host read-only policy", async t => {
  const root = await fixture();
  const server = await startSpecForgeApiServer({ port: 0 }); t.after(() => server.close());
  const post = async (endpoint: string, body: unknown) => {
    const response = await fetch(`${server.url}/api/authoring/${endpoint}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    assert.equal(response.status, 200); return response.json();
  };
  const document = await post("document", { repoPath: root, id: "F-0001" });
  const preview = await post("preview", { repoPath: root, operations: [{ mode: "update", id: document.id, revision: document.revision, fields: { title: "API title" } }] });
  assert.equal((await post("apply", { repoPath: root, reviewId: preview.review.reviewId, confirmed: "true" })).status, "not-applied");
  assert.equal((await post("apply", { repoPath: root, reviewId: preview.review.reviewId, confirmed: true, after: "Injected" })).status, "saved");
  assert.ok((await readFile(path.join(root, featurePath), "utf8")).startsWith("# API title"));
  const readOnly = await startSpecForgeApiServer({ port: 0, authoringWritable: false }); t.after(() => readOnly.close());
  const denied = await fetch(`${readOnly.url}/api/authoring/preview`, { method: "POST", body: JSON.stringify({ repoPath: root, writable: true, operations: [{ mode: "create", type: "epic", fields }] }) });
  assert.equal((await denied.json()).issues[0].code, "read-only");
  const crossSite = await fetch(`${server.url}/api/authoring/apply`, { method: "POST", headers: { Origin: "https://unrelated.example" }, body: "{}" });
  assert.equal(crossSite.status, 403);
});
