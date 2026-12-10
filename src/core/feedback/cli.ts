import { readFile } from "node:fs/promises";
import { adoptFeedback, captureInbox, captureObservation, dispositionInbox, enrichInbox, exportObservations, importObservations, inspectLinks, listInbox, listObservations, recordFollowup, removeRecord, updateInbox } from "./service.ts";
import { FeedbackError, readRecords } from "./store.ts";

export const feedbackToolingVersion = "0.3.0";
export const feedbackCommands = ["capabilities", "inbox", "feedback"];
export function feedbackCapabilities(channel = "source", version = feedbackToolingVersion) {
  return { formatVersion: "1", channel, toolingVersion: version, recordVersion: "1",
    operations: { inbox: ["capture", "list", "inspect", "update", "disposition", "enrich", "remove"], feedback: ["capture", "list", "inspect", "remove", "export", "import", "followup", "followups", "adopt"] },
    proposal: channel === "source" ? ["prepare", "inspect", "promote", "recover", "reject"] : [],
    proposalGuidance: "Use the source CLI proposal commands or exported shared proposal service for refinement and promotion. Consumer tooling captures/exchanges feedback and inbox items locally; it needs no source checkout.",
    upgrade: "Use current source CLI: feedback adopt <consumerPath>. Customized, unknown and future artifacts are preserved for review.", optionalFeedback: true };
}
/** Shared source/distributed CLI. Input is a JSON file, keeping content out of shell quoting. */
export async function runFeedbackCli(args: string[], write: (value: string) => void, options: { channel?: string; version?: string; adoptTooling?: (root: string) => Promise<unknown> } = {}): Promise<number> {
  try {
    if (args[0] === "capabilities") { write(JSON.stringify({ ok: true, result: feedbackCapabilities(options.channel, options.version) })); return 0; }
    const [group, action, root, ...flags] = args;
    if (!root || root.startsWith("--")) throw new FeedbackError("usage", "Usage: specforge <inbox|feedback> <operation> <repoPath> [--id ID] [--revision N] [--input JSON-file] [--json]. Run capabilities to inspect availability.");
    const values: Record<string, string> = {};
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] === "--json") continue;
      if (!["--id", "--revision", "--input"].includes(flags[i]) || !flags[i + 1] || flags[i + 1].startsWith("--") || values[flags[i]] !== undefined) throw new FeedbackError("usage", "Unknown, duplicate, or missing CLI option. Use --id, --revision, --input, and --json.");
      values[flags[i]] = flags[++i];
    }
    const input = values["--input"] ? JSON.parse(await readFile(values["--input"], "utf8")) : undefined;
    const id = values["--id"]; const revision = Number(values["--revision"]);
    let result: unknown;
    if (group === "inbox") {
      if (action === "capture") result = await captureInbox(root, input);
      else if (action === "list") result = await listInbox(root);
      else if (action === "inspect") result = await inspectLinks(root, id!);
      else if (action === "update") result = await updateInbox(root, id!, revision, input);
      else if (action === "disposition") result = await dispositionInbox(root, id!, revision, input);
      else if (action === "enrich") result = await enrichInbox(root, id!, revision, input);
      else if (action === "remove") result = await removeRecord(root, "inbox", id!);
      else throw new FeedbackError("usage", "Unsupported inbox operation. Run capabilities.");
    } else if (group === "feedback") {
      if (action === "capture") result = await captureObservation(root, input);
      else if (action === "list") result = await listObservations(root);
      else if (action === "inspect") result = await inspectLinks(root, id!);
      else if (action === "remove") result = await removeRecord(root, id?.startsWith("followup-") ? "followups" : "observations", id!);
      else if (action === "export") result = await exportObservations(root, input);
      else if (action === "import") result = await importObservations(root, input);
      else if (action === "followup") result = await recordFollowup(root, input);
      else if (action === "followups") result = await readRecords(root, "followups");
      else if (action === "adopt") {
        const guidance = await adoptFeedback(root);
        result = { ...guidance, tooling: options.adoptTooling ? await options.adoptTooling(root) : { status: "already-running", version: options.version ?? feedbackToolingVersion }, capabilities: feedbackCapabilities(options.channel, options.version) };
      } else throw new FeedbackError("usage", "Unsupported feedback operation. Run capabilities.");
    } else throw new FeedbackError("usage", "Run capabilities to inspect supported operations.");
    const ok = !(result && typeof result === "object" && "ok" in result && (result as any).ok === false);
    write(JSON.stringify({ ok, result })); return ok ? 0 : 1;
  } catch (e) {
    write(JSON.stringify({ ok: false, code: e instanceof FeedbackError ? e.code : "operation-failed", message: e instanceof Error ? e.message : String(e), optionalFeedback: true, guidance: "Feedback failure does not fail your primary development task. Keep input for retry; use a writable local project and inspect capabilities/upgrade guidance." })); return 1;
  }
}
