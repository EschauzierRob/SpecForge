import { readFile } from "node:fs/promises";
import { inspectProposal, prepareProposal, promoteProposal, recoverProposal, rejectProposal } from "./proposals.ts";
import { FeedbackError } from "./store.ts";

export async function runProposalCli(args: string[], write: (message: string) => void): Promise<number> {
  try {
    const [, action, root, ...flags] = args;
    if (!root || root.startsWith("--")) throw new FeedbackError("usage", "Usage: specforge proposal <prepare|inspect|promote|recover|reject> <repoPath> [--input file] [--id ID] [--confirmation DIGEST] [--confirm]");
    const values: Record<string, string> = {}; let confirmed = false;
    for (let i = 0; i < flags.length; i++) {
      if (flags[i] === "--json") continue;
      if (flags[i] === "--confirm") { confirmed = true; continue; }
      if (!["--input", "--id", "--confirmation"].includes(flags[i]) || !flags[i + 1] || flags[i + 1].startsWith("--") || values[flags[i]]) throw new FeedbackError("usage", "Unknown, duplicate, or missing proposal option.");
      values[flags[i]] = flags[++i];
    }
    const input = values["--input"] ? JSON.parse(await readFile(values["--input"], "utf8")) : undefined;
    const id = values["--id"]; let result;
    if (action === "prepare") result = await prepareProposal(root, input);
    else if (action === "inspect") result = await inspectProposal(root, id!);
    else if (action === "promote") result = await promoteProposal(root, id!, values["--confirmation"], confirmed);
    else if (action === "recover") result = await recoverProposal(root, id!, values["--confirmation"], confirmed);
    else if (action === "reject") result = await rejectProposal(root, id!, input?.reason);
    else throw new FeedbackError("usage", "Unsupported proposal operation.");
    const ok = !["incomplete", "not-applied", "links-pending"].includes(result.status);
    write(JSON.stringify({ ok, result })); return ok ? 0 : 1;
  } catch (e) { write(JSON.stringify({ ok: false, code: e instanceof FeedbackError ? e.code : "operation-failed", message: e instanceof Error ? e.message : String(e) })); return 1; }
}
