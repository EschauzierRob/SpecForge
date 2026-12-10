// Compare the distributed inspection diagnostics with HEAD and preserve historical slice evidence.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baseline = await mkdtemp(path.join(os.tmpdir(), "specforge-feedback-baseline-"));
const headFile = file => execFileSync("git", ["show", `HEAD:${file}`], { cwd: root, encoding: "utf8", windowsHide: true });
await cp(path.join(root, "specs"), path.join(baseline, "specs"), { recursive: true });
await cp(path.join(root, "specforge/overlay"), path.join(baseline, "specforge/overlay"), { recursive: true });
await mkdir(path.join(baseline, "specforge/tools"), { recursive: true });
await writeFile(path.join(baseline, "specforge/overlay/local-dev.overlay.json"), headFile("specforge/overlay/local-dev.overlay.json"));
await writeFile(path.join(baseline, "specforge/tools/specforge-cli.mjs"), headFile("specforge/tools/specforge-cli.mjs"));
const beforeOverlay = JSON.parse(headFile("specforge/overlay/local-dev.overlay.json"));
const afterOverlay = JSON.parse(await readFile(path.join(root, "specforge/overlay/local-dev.overlay.json"), "utf8"));
const historicalSlices = beforeOverlay.executionSlices.filter(s => s.sliceId !== "SL-0007").map(s => {
  assert.deepEqual(afterOverlay.executionSlices.find(x => x.sliceId === s.sliceId), s);
  return s.sliceId;
});
const retainedBaselineIds = ["F-0023", "S-0701", "S-0702", "T-0701", "T-0702"];
for (const id of retainedBaselineIds) assert.deepEqual(afterOverlay.entries.find(e => e.specId === id), beforeOverlay.entries.find(e => e.specId === id));
const normalized = (value, repo) => JSON.parse(JSON.stringify(value).replaceAll(repo.replaceAll("\\", "/"), "<repo>").replaceAll(repo.replaceAll("\\", "\\\\"), "<repo>"));
const ordered = values => values.map(v => JSON.stringify(v)).sort();
const results = [];
for (const command of ["parse", "compose", "validate"]) {
  const run = repo => JSON.parse(execFileSync(process.execPath, [path.join(repo, "specforge/tools/specforge-cli.mjs"), command, repo, "--json"], { encoding: "utf8", windowsHide: true, maxBuffer: 8 * 1024 * 1024 }));
  const oldResult = normalized(run(baseline), baseline);
  const newResult = normalized(run(root), root);
  for (const field of ["diagnostics", "compositionDiagnostics", "findings"]) assert.deepEqual(ordered(newResult[field] ?? []), ordered(oldResult[field] ?? []), `${command} ${field} differs from HEAD baseline`);
  results.push({ command, parserDiagnostics: newResult.diagnostics?.length ?? 0, compositionDiagnostics: newResult.compositionDiagnostics?.length ?? 0, validationFindings: newResult.findings?.length ?? 0, matchesHeadBaseline: true });
}
const report = { observedAt: "2026-12-10", headCommit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(), results, historicalSlicesUnchanged: historicalSlices, baselineEntriesUnchanged: retainedBaselineIds };
const output = path.join(root, "docs/reports/feedback/baseline.json"); await mkdir(path.dirname(output), { recursive: true }); await writeFile(output, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
