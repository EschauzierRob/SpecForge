import { constants, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { createHash } from "node:crypto";
import { access, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type {
  SpecForgeCliToolingStatus,
  WorkspaceBootstrapAction,
} from "../model/types.ts";

const cliToolingVersion = "0.3.0";
const legacyCliToolingVersion = "0.1.0";

const requiredLauncherPaths = [
  "specforge/bin/specforge.ps1",
  "specforge/bin/specforge.cmd",
  "specforge/bin/specforge",
];

const requiredRuntimePaths = [
  "specforge/tools/specforge-cli.mjs",
  "specforge/tools/specforge-cli.manifest.json",
  "specforge/tools/README.md",
];

function normalizePath(value: string): string {
  return value.replace(/\\/g, "/");
}

async function exists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function createAction(
  relativePath: string,
  operation?: WorkspaceBootstrapAction["operation"],
  reason?: string,
): WorkspaceBootstrapAction {
  return {
    kind: "file",
    path: normalizePath(relativePath),
    ...(operation ? { operation } : {}),
    ...(reason ? { reason } : {}),
  };
}

function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

function createPowerShellLauncher(): string {
  return `$ErrorActionPreference = "Stop"
$ScriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$RuntimePath = Join-Path $ScriptPath "..\\tools\\specforge-cli.mjs"
node $RuntimePath @args
exit $LASTEXITCODE
`;
}

function createCmdLauncher(): string {
  return `@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
node "%SCRIPT_DIR%..\\tools\\specforge-cli.mjs" %*
exit /b %ERRORLEVEL%
`;
}

function createShellLauncher(): string {
  return `#!/usr/bin/env sh
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
exec node "$SCRIPT_DIR/../tools/specforge-cli.mjs" "$@"
`;
}

function createManifest(
  managedFiles: Record<string, string> | undefined,
  version = cliToolingVersion,
): string {
  return `${JSON.stringify(
    {
      name: "specforge-local-cli",
      version,
      runtime: "specforge/tools/specforge-cli.mjs",
      launchers: requiredLauncherPaths,
      commands: ["parse", "compose", "ingest", "validate", ...(version === cliToolingVersion ? ["capabilities", "inbox", "feedback"] : [])],
      node: ">=22.0.0",
      ...(managedFiles ? { managedFiles } : {}),
    },
    null,
    2,
  )}\n`;
}

function createToolsReadme(version = cliToolingVersion): string {
  const managementNote = version === legacyCliToolingVersion
    ? ""
    : "\nThe manifest records hashes for managed artifacts. SpecForge upgrades recognized generated versions automatically, repairs missing trusted files, and preserves customized files with a skipped-upgrade report.\n";
  return `# SpecForge Local CLI

This directory contains the vendored SpecForge CLI runtime for this repository.

Use the launchers in \`specforge/bin/\`:

- \`specforge/bin/specforge parse .\`
- \`specforge/bin/specforge compose .\`
- \`specforge/bin/specforge validate .\`

The runtime is bootstrapped by SpecForge and should not be edited by hand.
${managementNote}${version === cliToolingVersion ? '\nRun `specforge/bin/specforge capabilities` to inspect installed version and operations. CLI 0.3.0 adds local `inbox` and `feedback` operations (JSON input via `--input <file>`). Run `feedback adopt .` for optional guidance; existing instructions are preserved. Upgrade old consumers explicitly with the current source CLI: `feedback adopt <consumerPath>`. Customized, unknown and future artifacts require review. Proposal review/promotion uses the source CLI or exported shared service; it is not included in this standalone consumer runtime.\n' : ""}`;
}

function createLegacyRuntime(version = cliToolingVersion): string {
  return `#!/usr/bin/env node
import { constants } from "node:fs";
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const overlayFilePattern = /\\.overlay\\.json$/i;
const ignoredDirectoryNames = new Set([".git", "node_modules", "dist"]);
const validCommands = new Set(["parse", "compose", "ingest", "validate"]);
const validAdapters = new Set(["canonical", "bitbetmatic2"]);

function normalizePath(value) {
  return value.replace(/\\\\/g, "/");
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
  const lines = content.split(/\\r?\\n/);
  const sections = {};
  let title;
  let current;
  let buffer = [];

  for (const line of lines) {
    const titleMatch = line.match(/^#\\s+(.+)$/);
    if (!title && titleMatch) {
      title = titleMatch[1].trim();
      continue;
    }

    const sectionMatch = line.match(/^##\\s+(.+)$/);
    if (sectionMatch) {
      if (current) {
        sections[current.toLowerCase()] = buffer.join("\\n").trim();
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
    sections[current.toLowerCase()] = buffer.join("\\n").trim();
  }

  return { title, sections };
}

function parseList(value) {
  if (!value) {
    return [];
  }

  return value
    .split(/\\r?\\n/)
    .map((line) => line.replace(/^[-*]\\s+/, "").replace(/^- \\[[ xX]\\]\\s+/, "").trim())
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
      version: "${version}",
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

async function loadOverlayFile(filePath, repoRoot) {
  const payload = JSON.parse(await readFile(filePath, "utf8"));
  return {
    sourcePath: normalizePath(path.relative(repoRoot, filePath)),
    version: String(payload.version ?? ""),
    repositoryId: String(payload.repositoryId ?? ""),
    entries: Array.isArray(payload.entries) ? payload.entries : [],
    executionSlices: Array.isArray(payload.executionSlices) ? payload.executionSlices : [],
  };
}

async function composeRepository(repoPath, adapterProfile) {
  const parseResult = await parseRepository(repoPath, adapterProfile);
  const overlayFiles = await Promise.all(
    parseResult.discovery.discoveredOverlayFiles.map((relativePath) => loadOverlayFile(path.join(parseResult.discovery.repoRoot, relativePath), parseResult.discovery.repoRoot)),
  );
  const overlayIndex = new Map();

  for (const overlayFile of overlayFiles) {
    for (const entry of overlayFile.entries) {
      if (entry?.specId) {
        overlayIndex.set(entry.specId, { ...entry, sourcePath: overlayFile.sourcePath, repositoryId: overlayFile.repositoryId });
      }
    }
  }

  return {
    ...parseResult,
    overlayFiles,
    composedNodes: parseResult.canonicalNodes.map((spec) => ({ spec, overlay: overlayIndex.get(spec.id) })),
    compositionDiagnostics: [],
  };
}

function validateResult(composeResult) {
  const findings = [];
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
    \`repo root: \${result.discovery.repoRoot}\`,
    \`spec files: \${result.discovery.specFileCount}\`,
    \`parsed nodes: \${result.canonicalNodes.length}\`,
    \`overlay directory detected: \${result.discovery.hasOverlayDirectory ? "yes" : "no"}\`,
    \`specforge cli tooling: \${result.discovery.cliTooling.status}\`,
    \`parser diagnostics: errors=\${counts.error ?? 0}, warnings=\${counts.warning ?? 0}, info=\${counts.info ?? 0}\`,
  ];
}

function composeSummary(result) {
  const parserCounts = diagnosticCounts(result.diagnostics);
  const compositionCounts = diagnosticCounts(result.compositionDiagnostics);
  return [
    \`repo root: \${result.discovery.repoRoot}\`,
    \`spec files: \${result.discovery.specFileCount}\`,
    \`overlay files: \${result.discovery.overlayFileCount}\`,
    \`parsed nodes: \${result.canonicalNodes.length}\`,
    \`composed nodes: \${result.composedNodes.length}\`,
    \`overlay directory detected: \${result.discovery.hasOverlayDirectory ? "yes" : "no"}\`,
    \`specforge cli tooling: \${result.discovery.cliTooling.status}\`,
    \`parser diagnostics: errors=\${parserCounts.error ?? 0}, warnings=\${parserCounts.warning ?? 0}, info=\${parserCounts.info ?? 0}\`,
    \`composition diagnostics: errors=\${compositionCounts.error ?? 0}, warnings=\${compositionCounts.warning ?? 0}, info=\${compositionCounts.info ?? 0}\`,
  ];
}

function validationSummary(result) {
  const severityCounts = result.summary.bySeverity;
  const lines = [
    \`validation findings: total=\${result.summary.total}, errors=\${severityCounts.error}, warnings=\${severityCounts.warning}, info=\${severityCounts.info}\`,
  ];

  if (result.findings.length === 0) {
    lines.push("No validation findings.");
  }

  for (const finding of result.findings) {
    const specIdPart = finding.specId ? \` \${finding.specId}\` : "";
    lines.push(\`- [\${finding.severity}] \${finding.ruleId}\${specIdPart}: \${finding.message} (\${finding.sourcePaths.join(", ")})\`);
  }

  return lines;
}

async function writeJsonArtifact(outputPath, payload) {
  const resolvedPath = path.resolve(outputPath);
  await mkdir(path.dirname(resolvedPath), { recursive: true });
  await writeFile(resolvedPath, \`\${JSON.stringify(payload, null, 2)}\\n\`, "utf8");
}

async function main() {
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
    console.log(parseSummary(result).join("\\n"));
  } else if (options.command === "validate") {
    console.log(validationSummary(result).join("\\n"));
  } else {
    console.log(composeSummary(result).join("\\n"));
  }

  if (options.command === "validate" && result.summary.bySeverity.error > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(\`specforge command failed: \${error instanceof Error ? error.message : String(error)}\`);
  process.exitCode = 2;
});
`;
}

// Embed the source implementation so the standalone CLI uses the API overlay contract.
function inlineOverlayModule(file: string, exports: string[]): string {
  const source = readFileSync(new URL("../overlay/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const javascript = stripTypeScriptTypes(source, { mode: "strip" })
    .replace(/^import .*?;\s*/gms, "").replace(/^export /gm, "").replace(/[ \t]+$/gm, "");
  return '(() => {\n' + javascript + '\nreturn { ' + exports.join(', ') + ' };\n})()';
}

// Compile the exact local record operations into the dependency-free consumer runtime.
// Keep each module scoped so its helpers cannot collide with the legacy inspection CLI.
function inlineFeedbackModule(file: string): string {
  const source = readFileSync(new URL("../feedback/" + file, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  let javascript = stripTypeScriptTypes(source, { mode: "strip" });
  const exported = [...javascript.matchAll(/^export (?:async )?(?:function|class|const) (\w+)/gm)].map(m => m[1]);
  const namespaces: Record<string, string> = {
    "node:fs": "feedbackFsConstants", "node:fs/promises": "feedbackFs", "node:crypto": "feedbackCrypto", "node:path": "feedbackPath",
    "./store.ts": "feedbackStore", "./service.ts": "feedbackService",
  };
  javascript = javascript.replace(/^import\s+([\s\S]*?)\s+from\s+"([^"]+)";\s*/gm, (_match, bindings: string, module: string) => {
    if (!namespaces[module]) throw new Error(`Unsupported feedback runtime dependency: ${module}`);
    return `const ${bindings.trim()} = ${namespaces[module]};\n`;
  }).replace(/^export /gm, "").replace(/[ \t]+$/gm, "");
  return `(() => {\n${javascript}\nreturn { ${exported.join(", ")} };\n})()`;
}

function createRuntime(version = cliToolingVersion): string {
  const legacy = createLegacyRuntime(version);
  if (version !== cliToolingVersion) return legacy;
  const start = legacy.indexOf('async function loadOverlayFile(');
  const end = legacy.indexOf('function validateResult(', start);
  const shared = 'const { loadOverlayFile } = ' + inlineOverlayModule('loader.ts', ['loadOverlayFile']) + ';\n'
    + 'const { buildOverlayIndex, composeNodes } = ' + inlineOverlayModule('compose.ts', ['buildOverlayIndex', 'composeNodes']) + ';\n'
    + 'const { overlayDiagnosticToFinding } = ' + inlineOverlayModule('diagnostics.ts', ['overlayDiagnosticToFinding']) + ';\n';
  const compose = `async function composeRepository(repoPath, adapterProfile) {
  const parseResult = await parseRepository(repoPath, adapterProfile);
  const loaded = await Promise.all(parseResult.discovery.discoveredOverlayFiles.map(
    (relativePath) => loadOverlayFile(path.join(parseResult.discovery.repoRoot, relativePath), parseResult.discovery.repoRoot)));
  const overlayFiles = loaded.flatMap((result) => result.overlayFile ? [result.overlayFile] : []);
  const index = buildOverlayIndex(overlayFiles);
  const composed = composeNodes(parseResult.canonicalNodes, index.index);
  return { ...parseResult, overlayFiles, composedNodes: composed.composedNodes,
    compositionDiagnostics: loaded.flatMap((result) => result.diagnostics).concat(index.diagnostics, composed.diagnostics) };
}

`;
  const runtime = (legacy.slice(0, start) + shared + compose + legacy.slice(end)).replace(
    '  const findings = [];',
    '  const findings = composeResult.compositionDiagnostics.map(overlayDiagnosticToFinding).filter(Boolean);');
  const feedback = `\nimport * as feedbackFsConstants from "node:fs";\nimport * as feedbackFs from "node:fs/promises";\nimport * as feedbackCrypto from "node:crypto";\nimport feedbackPath from "node:path";\nconst feedbackStore = ${inlineFeedbackModule("store.ts")};\nconst feedbackService = ${inlineFeedbackModule("service.ts")};\nconst feedbackCli = ${inlineFeedbackModule("cli.ts")};\n`;
  return runtime.replace('const overlayFilePattern =', feedback + '\nconst overlayFilePattern =').replace(
    'async function main() {',
    `async function main() {\n  if (feedbackCli.feedbackCommands.includes(process.argv[2])) {\n    process.exitCode = await feedbackCli.runFeedbackCli(process.argv.slice(2), console.log, { channel: "distributed", version: "${version}" });\n    return;\n  }`);
}

interface CliToolingManifest {
  name?: string;
  version?: string;
  managedFiles?: Record<string, string>;
}

function createManagedFileContents(version: string): Map<string, string> {
  return new Map<string, string>([
    ["specforge/bin/specforge.ps1", createPowerShellLauncher()],
    ["specforge/bin/specforge.cmd", createCmdLauncher()],
    ["specforge/bin/specforge", createShellLauncher()],
    ["specforge/tools/specforge-cli.mjs", createRuntime(version)],
    ["specforge/tools/README.md", createToolsReadme(version)],
  ]);
}

function toManagedHashes(fileContents: Map<string, string>): Record<string, string> {
  return Object.fromEntries(
    Array.from(fileContents.entries())
      .map(([relativePath, content]) => [relativePath, hashContent(content)])
      .sort(([left], [right]) => left.localeCompare(right)),
  );
}

function hasExpectedManagedPaths(managedFiles: Record<string, string> | undefined): boolean {
  if (!managedFiles) {
    return false;
  }
  const expectedPaths = Array.from(createManagedFileContents(cliToolingVersion).keys()).sort();
  return JSON.stringify(Object.keys(managedFiles).sort()) === JSON.stringify(expectedPaths);
}

export function createCliToolingFileContents(
  version: typeof cliToolingVersion | typeof legacyCliToolingVersion | "0.2.0" | "0.2.1",
): Map<string, string> {
  const managedFiles = createManagedFileContents(version);
  const toolsReadme = managedFiles.get("specforge/tools/README.md") ?? "";
  return new Map([
    ...Array.from(managedFiles.entries()).filter(([relativePath]) => relativePath !== "specforge/tools/README.md"),
    [
      "specforge/tools/specforge-cli.manifest.json",
      createManifest(version === legacyCliToolingVersion ? undefined : toManagedHashes(managedFiles), version),
    ],
    ["specforge/tools/README.md", toolsReadme],
  ]);
}

function createCurrentFileContents(): Map<string, string> {
  return createCliToolingFileContents(cliToolingVersion);
}

async function readManifest(repoRoot: string): Promise<CliToolingManifest | undefined> {
  const manifestPath = path.join(repoRoot, "specforge", "tools", "specforge-cli.manifest.json");
  try {
    const payload = JSON.parse(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
    const managedFiles = payload.managedFiles;
    return {
      name: typeof payload.name === "string" ? payload.name : undefined,
      version: typeof payload.version === "string" ? payload.version : undefined,
      managedFiles:
        managedFiles && typeof managedFiles === "object" && !Array.isArray(managedFiles)
          ? Object.fromEntries(
              Object.entries(managedFiles).filter(
                (entry): entry is [string, string] => typeof entry[1] === "string",
              ),
            )
          : undefined,
    };
  } catch {
    return undefined;
  }
}

async function hasKnownLegacyManifestIdentity(repoRoot: string): Promise<boolean> {
  const manifestPath = path.join(repoRoot, "specforge", "tools", "specforge-cli.manifest.json");
  try {
    return hashContent(await readFile(manifestPath, "utf8"))
      === hashContent(createManifest(undefined, legacyCliToolingVersion));
  } catch {
    return false;
  }
}

async function verifyPresentManagedFiles(
  repoRoot: string,
  expectedHashes: Record<string, string>,
): Promise<boolean> {
  for (const [relativePath, expectedHash] of Object.entries(expectedHashes)) {
    const fullPath = path.join(repoRoot, relativePath);
    if (!await exists(fullPath)) {
      continue;
    }
    if (hashContent(await readFile(fullPath, "utf8")) !== expectedHash) {
      return false;
    }
  }
  return true;
}

function isFutureVersion(version: string): boolean {
  const parse = (value: string): number[] | undefined => {
    const match = value.match(/^(\d+)\.(\d+)\.(\d+)$/);
    return match ? match.slice(1).map(Number) : undefined;
  };
  const candidate = parse(version);
  const current = parse(cliToolingVersion);
  if (!candidate || !current) {
    return false;
  }
  for (let index = 0; index < current.length; index += 1) {
    if (candidate[index] !== current[index]) {
      return candidate[index] > current[index];
    }
  }
  return false;
}

export async function detectSpecForgeCliTooling(repoRoot: string): Promise<SpecForgeCliToolingStatus> {
  const presentLaunchers: string[] = [];

  for (const relativePath of requiredLauncherPaths) {
    if (await exists(path.join(repoRoot, relativePath))) {
      presentLaunchers.push(relativePath);
    }
  }

  const runtimePath = requiredRuntimePaths[0];
  const manifestPath = requiredRuntimePaths[1];
  const hasRuntime = await exists(path.join(repoRoot, runtimePath));
  const hasManifest = await exists(path.join(repoRoot, manifestPath));
  const presentCount = presentLaunchers.length + Number(hasRuntime) + Number(hasManifest);
  const requiredCount = requiredLauncherPaths.length + 2;

  const manifest = hasManifest ? await readManifest(repoRoot) : undefined;
  let status: SpecForgeCliToolingStatus["status"] =
    presentCount === 0 ? "missing" : presentCount === requiredCount ? "available" : "partial";

  if (hasManifest && manifest?.version === cliToolingVersion) {
    const hasManagedIdentity =
      manifest.name === "specforge-local-cli"
      && hasExpectedManagedPaths(manifest.managedFiles);
    if (!hasManagedIdentity || !await verifyPresentManagedFiles(repoRoot, manifest.managedFiles ?? {})) {
      status = "customized";
    } else if (presentCount === requiredCount) {
      status = "available";
    }
  } else if (hasManifest && manifest?.version) {
    const expectedHashes = manifest.version === legacyCliToolingVersion
      ? toManagedHashes(createManagedFileContents(legacyCliToolingVersion))
      : manifest.managedFiles;
    const hasTrustedManifest = manifest.name === "specforge-local-cli" && (
      manifest.version === legacyCliToolingVersion
        ? await hasKnownLegacyManifestIdentity(repoRoot)
        : ["0.2.0", "0.2.1"].includes(manifest.version) && hasExpectedManagedPaths(manifest.managedFiles));
    status = hasTrustedManifest
      && expectedHashes
      && await verifyPresentManagedFiles(repoRoot, expectedHashes)
      ? "outdated"
      : "customized";
  }

  return {
    status,
    launchers: presentLaunchers,
    runtimePath: hasRuntime ? runtimePath : undefined,
    manifestPath: hasManifest ? manifestPath : undefined,
    version: manifest?.version,
  };
}

async function addPackageScriptsIfSafe(repoRoot: string): Promise<WorkspaceBootstrapAction[]> {
  const packageJsonPath = path.join(repoRoot, "package.json");
  if (!await exists(packageJsonPath)) {
    return [];
  }

  const rawPackageJson = await readFile(packageJsonPath, "utf8");
  const packageJson = JSON.parse(rawPackageJson) as {
    scripts?: Record<string, string>;
  };
  const scripts = packageJson.scripts ?? {};
  const desiredScripts = {
    "specforge:parse": "node ./specforge/tools/specforge-cli.mjs parse .",
    "specforge:compose": "node ./specforge/tools/specforge-cli.mjs compose .",
    "specforge:validate": "node ./specforge/tools/specforge-cli.mjs validate .",
  };
  let changed = false;

  for (const [name, command] of Object.entries(desiredScripts)) {
    if (scripts[name] === undefined) {
      scripts[name] = command;
      changed = true;
    }
  }

  if (!changed) {
    return [];
  }

  packageJson.scripts = scripts;
  await writeFile(packageJsonPath, `${JSON.stringify(packageJson, null, 2)}\n`, "utf8");
  return [createAction("package.json")];
}

export async function bootstrapSpecForgeCliTooling(repoRoot: string): Promise<WorkspaceBootstrapAction[]> {
  const fileContents = createCurrentFileContents();
  const managedFileContents = createManagedFileContents(cliToolingVersion);
  const desiredHashes = toManagedHashes(managedFileContents);
  const legacyHashes = toManagedHashes(createManagedFileContents(legacyCliToolingVersion));
  const manifest = await readManifest(repoRoot);
  const manifestPath = "specforge/tools/specforge-cli.manifest.json";
  const actions: WorkspaceBootstrapAction[] = [];

  const presentManagedPaths: string[] = [];
  for (const relativePath of managedFileContents.keys()) {
    if (await exists(path.join(repoRoot, relativePath))) {
      presentManagedPaths.push(relativePath);
    }
  }

  let expectedExistingHashes: Record<string, string> | undefined;
  if (manifest?.version === cliToolingVersion) {
    const manifestIsCurrent =
      manifest.name === "specforge-local-cli"
      && hasExpectedManagedPaths(manifest.managedFiles);
    expectedExistingHashes = manifestIsCurrent ? manifest.managedFiles : undefined;
  } else if (manifest?.version === legacyCliToolingVersion) {
    expectedExistingHashes = await hasKnownLegacyManifestIdentity(repoRoot)
      ? legacyHashes
      : undefined;
  } else if (manifest?.name === "specforge-local-cli" && ["0.2.0", "0.2.1"].includes(manifest.version ?? "") && hasExpectedManagedPaths(manifest.managedFiles)) {
    expectedExistingHashes = manifest.managedFiles;
  } else if (!manifest) {
    const presentMatchesCurrent = await verifyPresentManagedFiles(repoRoot, desiredHashes);
    const presentMatchesLegacy = await verifyPresentManagedFiles(repoRoot, legacyHashes);
    expectedExistingHashes = presentMatchesCurrent
      ? desiredHashes
      : presentMatchesLegacy
        ? legacyHashes
        : undefined;
  }

  const existingFilesAreManaged =
    expectedExistingHashes !== undefined
    && await verifyPresentManagedFiles(repoRoot, expectedExistingHashes);
  const hasExistingTooling = presentManagedPaths.length > 0
    || await exists(path.join(repoRoot, manifestPath));

  if (hasExistingTooling && !existingFilesAreManaged) {
    actions.push(
      createAction(
        manifestPath,
        "skipped",
        "existing CLI artifacts are customized, corrupt, or from an unsupported version",
      ),
    );
    actions.push(...await addPackageScriptsIfSafe(repoRoot));
    return actions;
  }

  if (manifest?.version === cliToolingVersion) {
    for (const [relativePath, content] of fileContents) {
      const fullPath = path.join(repoRoot, relativePath);
      if (await exists(fullPath)) {
        continue;
      }
      if (
        relativePath !== manifestPath
        && manifest.managedFiles?.[relativePath] !== hashContent(content)
      ) {
        actions.push(
          createAction(relativePath, "skipped", "current manifest describes a customized missing artifact"),
        );
        continue;
      }
      await writeFile(fullPath, content, "utf8");
      actions.push(createAction(relativePath));
    }
    actions.push(...await addPackageScriptsIfSafe(repoRoot));
    return actions;
  }

  for (const [relativePath, content] of fileContents) {
    const fullPath = path.join(repoRoot, relativePath);
    if (!await exists(fullPath)) {
      await writeFile(fullPath, content, "utf8");
      actions.push(createAction(relativePath));
      continue;
    }

    const existingContent = await readFile(fullPath, "utf8");
    if (existingContent !== content) {
      await writeFile(fullPath, content, "utf8");
      actions.push(createAction(relativePath, "updated"));
    }
  }

  actions.push(...await addPackageScriptsIfSafe(repoRoot));
  return actions;
}
