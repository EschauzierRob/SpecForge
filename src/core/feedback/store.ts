import { constants } from "node:fs";
import { access, lstat, mkdir, readFile, readdir, rename, unlink, writeFile, rmdir } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

export class FeedbackError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}
export function fail(code: string, message: string): never { throw new FeedbackError(code, message); }
export interface FeedbackPolicy { writable?: boolean }
export const stores = { inbox: "specforge/inbox", observations: "specforge/feedback/observations", followups: "specforge/feedback/follow-ups", proposals: "specforge/proposals" } as const;
export type Store = keyof typeof stores;
export function digest(value: unknown): string {
  function sorted(v: any): any {
    return Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  }
  return createHash("sha256").update(JSON.stringify(sorted(value))).digest("hex");
}
export function recordId(id: unknown): asserts id is string {
  if (typeof id !== "string" || !/^(?:inbox|obs|followup|proposal)-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) fail("identity", "Use the stable ID returned by capture/list.");
}
export function recordPath(store: Store, id: string): string {
  recordId(id);
  const prefix = { inbox: "inbox-", observations: "obs-", followups: "followup-", proposals: "proposal-" }[store];
  if (!id.startsWith(prefix)) fail("identity", `Select an ID from ${store}, beginning with ${prefix}.`);
  return `${stores[store]}/${id}.json`;
}
/** Guard every ancestor, including the repository itself; metadata never follows junctions. */
export async function guardMetadata(root: string, relative: string, write = false, policy: FeedbackPolicy = {}): Promise<string> {
  if (write && policy.writable === false) fail("read-only", "Use a writable local project to record or change feedback.");
  root = path.resolve(root);
  if (!relative.startsWith("specforge/") || relative.includes("\\") || relative.split("/").some(p => !p || p === "." || p === "..")) fail("path", "Choose a metadata path inside specforge.");
  const absolute = path.join(root, relative);
  const parsed = path.parse(absolute); let current = parsed.root; let nearest = current;
  for (const part of absolute.slice(parsed.root.length).split(path.sep)) {
    current = path.join(current, part);
    try { if ((await lstat(current)).isSymbolicLink()) fail("source-capability", "Symlink/junction sources are inspection-only; use a physical writable project."); nearest = current; }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") break; throw e; }
  }
  if (write) {
    try { await access(nearest, constants.W_OK); if ((await lstat(nearest)).isFile()) await access(path.dirname(nearest), constants.W_OK); }
    catch { fail("read-only", `Cannot write ${relative}. Use a writable local project or fix permissions.`); }
  }
  return absolute;
}
export async function readMetadata(root: string, relative: string): Promise<any> {
  try { return JSON.parse(await readFile(await guardMetadata(root, relative), "utf8")); }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") fail("not-found", `Missing ${relative}; the local record may have been removed. References and other copies remain.`);
    if (e instanceof SyntaxError) fail("invalid-record", `Repair invalid JSON in ${relative} before continuing.`);
    throw e;
  }
}
export async function writeMetadata(root: string, relative: string, value: unknown, policy: FeedbackPolicy = {}): Promise<void> {
  const target = await guardMetadata(root, relative, true, policy);
  await mkdir(path.dirname(target), { recursive: true });
  const temporary = `${target}.${randomUUID()}.tmp`;
  try { await writeFile(temporary, JSON.stringify(value, null, 2) + "\n", { flag: "wx" }); await rename(temporary, target); }
  finally { await unlink(temporary).catch(() => {}); }
}
export async function readRecords(root: string, store: Store): Promise<any[]> {
  const dir = await guardMetadata(root, `${stores[store]}/inventory.json`);
  let names: string[];
  try { names = await readdir(path.dirname(dir)); } catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return []; throw e; }
  const records = [];
  for (const name of names.sort().filter(n => n.endsWith(".json"))) {
    const record = await readMetadata(root, `${stores[store]}/${name}`);
    if (!record || record.id !== name.slice(0, -5)) fail("invalid-record", `Identity disagrees with filename ${name}; repair the local record.`);
    recordPath(store, record.id); records.push(record);
  }
  return records;
}
/** Exclusive, short-lived cross-process lock. Busy operations fail without changing records. */
export async function withMetadataLock<T>(root: string, policy: FeedbackPolicy, action: () => Promise<T>): Promise<T> {
  const lock = await guardMetadata(root, "specforge/.feedback-lock", true, policy);
  await mkdir(path.dirname(lock), { recursive: true });
  try { await mkdir(lock); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") fail("busy", "Another feedback operation is active. Retry after it finishes; remove specforge/.feedback-lock only after verifying no writer remains.");
    throw e;
  }
  try { return await action(); } finally { await rmdir(lock); }
}
export async function removeMetadata(root: string, relative: string, policy: FeedbackPolicy): Promise<void> {
  await unlink(await guardMetadata(root, relative, true, policy));
}
