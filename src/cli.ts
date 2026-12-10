#!/usr/bin/env node

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  composeRepository,
  ingestRepository,
  parseRepository,
  validateRepository,
} from "./index.ts";
import type { RepositoryAdapterOptions, WorkspaceBootstrapSummary } from "./core/model/types.ts";
import { feedbackCommands, runFeedbackCli } from "./core/feedback/cli.ts";
import { runProposalCli } from "./core/feedback/proposal-cli.ts";
import { guardMetadata } from "./core/feedback/store.ts";
import { bootstrapSpecForgeCliTooling } from "./core/ingest/cli-tooling.ts";

type Writer = (message: string) => void;

function printUsage(writeError: Writer): void {
  writeError("Usage: specforge <parse|compose|ingest|validate> <repoPath> [--json] [--output <path>] [--adapter <canonical|bitbetmatic2>]");
}

function countDiagnostics(
  diagnostics: Array<{ severity: "error" | "warning" | "info" }>,
): Record<string, number> {
  return diagnostics.reduce<Record<string, number>>((counts, diagnostic) => {
    counts[diagnostic.severity] = (counts[diagnostic.severity] ?? 0) + 1;
    return counts;
  }, {});
}

function formatBootstrapSummary(bootstrap: WorkspaceBootstrapSummary): string[] {
  if (bootstrap.actions.length === 0) {
    return [];
  }

  return [
    `bootstrap artifacts: created=${bootstrap.createdCount}, updated=${bootstrap.updatedCount ?? 0}, skipped=${bootstrap.skippedCount ?? 0}`,
    ...bootstrap.actions.map((action) =>
      `bootstrap ${action.operation ?? "created"} ${action.kind}: ${action.path}${action.reason ? ` (${action.reason})` : ""}`
    ),
  ];
}

function countExecutionSlices(result: { overlayFiles: Array<{ executionSlices?: unknown[] }> }): number {
  return result.overlayFiles.reduce((count, overlayFile) => count + (overlayFile.executionSlices?.length ?? 0), 0);
}

export function formatIngestSummary(result: Awaited<ReturnType<typeof ingestRepository>>): string[] {
  const parserDiagnosticCounts = countDiagnostics(result.diagnostics);
  const compositionDiagnosticCounts = countDiagnostics(result.compositionDiagnostics);

  return [
    `repo root: ${result.discovery.repoRoot}`,
    ...formatBootstrapSummary(result.discovery.bootstrap),
    `spec files: ${result.discovery.specFileCount}`,
    `overlay files: ${result.discovery.overlayFileCount}`,
    `execution slices: ${countExecutionSlices(result)}`,
    `parsed nodes: ${result.canonicalNodes.length}`,
    `composed nodes: ${result.composedNodes.length}`,
    `overlay directory detected: ${result.discovery.hasOverlayDirectory ? "yes" : "no"}`,
    `specforge cli tooling: ${result.discovery.cliTooling.status}`,
    `parser diagnostics: errors=${parserDiagnosticCounts.error ?? 0}, warnings=${parserDiagnosticCounts.warning ?? 0}, info=${parserDiagnosticCounts.info ?? 0}`,
    `composition diagnostics: errors=${compositionDiagnosticCounts.error ?? 0}, warnings=${compositionDiagnosticCounts.warning ?? 0}, info=${compositionDiagnosticCounts.info ?? 0}`,
  ];
}

export function formatParseSummary(result: Awaited<ReturnType<typeof parseRepository>>): string[] {
  const parserDiagnosticCounts = countDiagnostics(result.diagnostics);

  return [
    `repo root: ${result.discovery.repoRoot}`,
    ...formatBootstrapSummary(result.discovery.bootstrap),
    `spec files: ${result.discovery.specFileCount}`,
    `parsed nodes: ${result.canonicalNodes.length}`,
    `overlay directory detected: ${result.discovery.hasOverlayDirectory ? "yes" : "no"}`,
    `specforge cli tooling: ${result.discovery.cliTooling.status}`,
    `parser diagnostics: errors=${parserDiagnosticCounts.error ?? 0}, warnings=${parserDiagnosticCounts.warning ?? 0}, info=${parserDiagnosticCounts.info ?? 0}`,
  ];
}

export function formatComposeSummary(result: Awaited<ReturnType<typeof composeRepository>>): string[] {
  const parserDiagnosticCounts = countDiagnostics(result.diagnostics);
  const compositionDiagnosticCounts = countDiagnostics(result.compositionDiagnostics);

  return [
    `repo root: ${result.discovery.repoRoot}`,
    ...formatBootstrapSummary(result.discovery.bootstrap),
    `spec files: ${result.discovery.specFileCount}`,
    `overlay files: ${result.discovery.overlayFileCount}`,
    `execution slices: ${countExecutionSlices(result)}`,
    `parsed nodes: ${result.canonicalNodes.length}`,
    `composed nodes: ${result.composedNodes.length}`,
    `overlay directory detected: ${result.discovery.hasOverlayDirectory ? "yes" : "no"}`,
    `specforge cli tooling: ${result.discovery.cliTooling.status}`,
    `parser diagnostics: errors=${parserDiagnosticCounts.error ?? 0}, warnings=${parserDiagnosticCounts.warning ?? 0}, info=${parserDiagnosticCounts.info ?? 0}`,
    `composition diagnostics: errors=${compositionDiagnosticCounts.error ?? 0}, warnings=${compositionDiagnosticCounts.warning ?? 0}, info=${compositionDiagnosticCounts.info ?? 0}`,
  ];
}

export function formatValidationSummary(result: Awaited<ReturnType<typeof validateRepository>>): string[] {
  const severityCounts = result.summary.bySeverity;
  const lines = [
    ...formatBootstrapSummary(result.bootstrap),
    `validation findings: total=${result.summary.total}, errors=${severityCounts.error}, warnings=${severityCounts.warning}, info=${severityCounts.info}`,
  ];

  if (result.findings.length === 0) {
    lines.push("No validation findings.");
    return lines;
  }

  for (const finding of result.findings) {
    const specIdPart = finding.specId ? ` ${finding.specId}` : "";
    lines.push(
      `- [${finding.severity}] ${finding.ruleId}${specIdPart}: ${finding.message} (${finding.sourcePaths.join(", ")})`,
    );
  }

  return lines;
}


function readAdapterOptions(args: string[]): RepositoryAdapterOptions | undefined {
  const adapterFlagIndex = args.indexOf("--adapter");
  if (adapterFlagIndex < 0) {
    return undefined;
  }

  const adapterProfile = args[adapterFlagIndex + 1];
  if (!adapterProfile || adapterProfile.startsWith("--")) {
    return undefined;
  }

  if (adapterProfile !== "canonical" && adapterProfile !== "bitbetmatic2") {
    return undefined;
  }

  return { adapterProfile };
}

async function writeJsonArtifact(outputPath: string, payload: unknown): Promise<void> {
  const resolvedPath = path.resolve(outputPath);
  await mkdir(path.dirname(resolvedPath), { recursive: true });
  await writeFile(resolvedPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

export async function runCli(
  args: string[],
  writeOutput: Writer = console.log,
  writeError: Writer = console.error,
): Promise<number> {
  if (feedbackCommands.includes(args[0])) return runFeedbackCli(args, writeOutput, { adoptTooling: async root => {
    for (const relative of ["specforge/bin/specforge", "specforge/bin/specforge.ps1", "specforge/bin/specforge.cmd", "specforge/tools/specforge-cli.mjs", "specforge/tools/specforge-cli.manifest.json", "specforge/tools/README.md"]) {
      const target = await guardMetadata(root, relative, true); await mkdir(path.dirname(target), { recursive: true });
    }
    return bootstrapSpecForgeCliTooling(root);
  } });
  if (args[0] === "proposal") return runProposalCli(args, writeOutput);
  if (args.length === 0 || !["parse", "compose", "ingest", "validate"].includes(args[0])) {
    printUsage(writeError);
    return 1;
  }

  const command = args[0];
  const outputFlagIndex = args.indexOf("--output");
  const outputPathArg = outputFlagIndex >= 0 ? args[outputFlagIndex + 1] : undefined;
  const adapterFlagIndex = args.indexOf("--adapter");
  const adapterProfileArg = adapterFlagIndex >= 0 ? args[adapterFlagIndex + 1] : undefined;
  if (outputFlagIndex >= 0 && (!outputPathArg || outputPathArg.startsWith("--"))) {
    printUsage(writeError);
    return 1;
  }

  const repoPathArg = args.find(
    (argument, index) =>
      !argument.startsWith("--") &&
      argument !== "parse" &&
      argument !== "compose" &&
      argument !== "ingest" &&
      argument !== "validate" &&
      (outputFlagIndex < 0 || index !== outputFlagIndex + 1) &&
      (adapterFlagIndex < 0 || index !== adapterFlagIndex + 1),
  );
  const emitJson = args.includes("--json");
  const adapterOptions = readAdapterOptions(args);

  if (adapterFlagIndex >= 0 && (!adapterProfileArg || adapterProfileArg.startsWith("--") || !adapterOptions)) {
    printUsage(writeError);
    return 1;
  }

  if (!repoPathArg) {
    printUsage(writeError);
    return 1;
  }

  if (command === "parse") {
    const result = await parseRepository(path.resolve(repoPathArg), adapterOptions ?? {});

    if (outputPathArg) {
      await writeJsonArtifact(outputPathArg, result);
    }

    if (emitJson) {
      writeOutput(JSON.stringify(result, null, 2));
      return 0;
    }

    for (const line of formatParseSummary(result)) {
      writeOutput(line);
    }

    return 0;
  }

  if (command === "compose" || command === "ingest") {
    const result = command === "compose"
      ? await composeRepository(path.resolve(repoPathArg), adapterOptions ?? {})
      : await ingestRepository(path.resolve(repoPathArg), adapterOptions ?? {});

    if (outputPathArg) {
      await writeJsonArtifact(outputPathArg, result);
    }

    if (emitJson) {
      writeOutput(JSON.stringify(result, null, 2));
      return 0;
    }

    const summaryLines = command === "compose" ? formatComposeSummary(result) : formatIngestSummary(result);
    for (const line of summaryLines) {
      writeOutput(line);
    }

    return 0;
  }

  const result = await validateRepository(path.resolve(repoPathArg), adapterOptions ?? {});

  if (outputPathArg) {
    await writeJsonArtifact(outputPathArg, result);
  }

  if (emitJson) {
    writeOutput(JSON.stringify(result, null, 2));
  } else {
    for (const line of formatValidationSummary(result)) {
      writeOutput(line);
    }
  }

  return result.summary.bySeverity.error > 0 ? 1 : 0;
}

const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runCli(process.argv.slice(2)).then(
    (exitCode) => {
      process.exitCode = exitCode;
    },
    (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`specforge command failed: ${message}`);
      process.exitCode = 2;
    },
  );
}
