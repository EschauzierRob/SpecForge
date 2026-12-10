import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { AuthoringDocument, AuthoringFields, AuthoringIssue, AuthoringOutcome, AuthoringReview, AuthoringWorkspace } from "../../src/core/authoring/types";
import type { ComposeRepositoryResult, SpecNodeType } from "./lib/contracts";
import { applyAuthoringReview, fetchAuthoringDocument, previewAuthoring } from "./lib/api";

const sections: Record<keyof AuthoringFields, string> = {
  title: "Title", summary: "Summary", problemContext: "Problem / Context", goals: "Goals", nonGoals: "Non-goals",
  requirements: "Requirements", acceptanceCriteria: "Acceptance Criteria", dependencies: "Dependencies", openQuestions: "Open Questions", notes: "Notes",
};
const parentType = { epic: undefined, feature: "epic", story: "feature", task: "story" } as const;

export function Authoring(props: {
  repoPath: string; editId?: string; composeResult: ComposeRepositoryResult;
  onClose(): void; onSaved(workspace: AuthoringWorkspace, selectedId: string): void; onReload(): Promise<void>;
}): JSX.Element {
  const [type, setType] = useState<SpecNodeType>("feature");
  const [parentId, setParentId] = useState("");
  const [fields, setFields] = useState<AuthoringFields>({});
  const [document, setDocument] = useState<AuthoringDocument>();
  const [review, setReview] = useState<AuthoringReview>();
  const [issues, setIssues] = useState<AuthoringIssue[]>([]);
  const [busy, setBusy] = useState(!!props.editId);
  const [outcome, setOutcome] = useState<AuthoringOutcome>();
  const [uncertain, setUncertain] = useState(false);

  useEffect(() => {
    let active = true;
    if (props.editId) {
      fetchAuthoringDocument(props.repoPath, props.editId).then(doc => {
        if (!active) return;
        setDocument(doc); setType(doc.type); setParentId(doc.parentId ?? ""); setFields(doc.fields);
      }).catch(error => { if (active) setIssues([{ code: "load", message: String(error.message) }]); })
        .finally(() => { if (active) setBusy(false); });
    }
    return () => { active = false; };
  }, [props.repoPath, props.editId]);

  function changeField(field: keyof AuthoringFields, value: string): void {
    setFields(current => ({ ...current, [field]: value })); setReview(undefined); setIssues([]);
  }
  async function preview(event: FormEvent): Promise<void> {
    event.preventDefault(); setBusy(true); setReview(undefined); setIssues([]);
    try {
      const result = await previewAuthoring(props.repoPath, document
        ? [{ mode: "update", id: document.id, revision: document.revision, fields }]
        : [{ mode: "create", type, parentId: type === "epic" ? undefined : parentId, fields }]);
      if (result.ok) setReview(result.review); else setIssues(result.issues);
    } catch (error) { setIssues([{ code: "preview", message: error instanceof Error ? error.message : String(error) }]); }
    finally { setBusy(false); }
  }
  async function confirm(): Promise<void> {
    if (!review) return;
    setBusy(true); setIssues([]);
    try {
      const result = await applyAuthoringReview(props.repoPath, review.reviewId);
      setOutcome(result); setReview(undefined); setIssues(result.issues);
      if (result.workspace) props.onSaved(result.workspace, review.targets[0].id);
    } catch (error) {
      setUncertain(true); setReview(undefined);
      setIssues([{ code: "unknown-outcome", message: `Application response unavailable. Reload and inspect current files before preparing a new review. ${error instanceof Error ? error.message : String(error)}` }]);
    } finally { setBusy(false); }
  }
  const locked = busy || !!outcome || uncertain;
  const parents = props.composeResult.composedNodes.filter(node => node.spec.type === parentType[type]);
  return <section className="panel authoring" aria-label="Canonical authoring">
    <div className="panel-header"><h2>{props.editId ? `Edit ${props.editId}` : "Create canonical spec"}</h2>
      <button type="button" disabled={busy} onClick={props.onClose}>Close authoring</button></div>
    <p>Review the content and destination before confirming a write. List fields accept Markdown list entries and checkboxes.</p>
    {issues.length > 0 && <div role="alert" className="error-banner"><ul>{issues.map((item, index) => <li key={index}>{item.message}</li>)}</ul></div>}
    {outcome && <div role="status">
      <strong>{outcome.status === "saved" ? "Saved and workspace refreshed." : outcome.status === "saved-not-refreshed" ? "Files saved; workspace refresh failed." : outcome.status === "incomplete" ? "Application incomplete. Inspect applied files before a new review." : "No canonical files applied. Prepare a new review after resolving the error."}</strong>
      <p>Applied: {outcome.applied.join(", ") || "None"}. Unapplied: {outcome.unapplied.join(", ") || "None"}.</p>
    </div>}
    {(outcome || uncertain) && <button type="button" disabled={busy} onClick={() => void props.onReload()}>Reload workspace</button>}
    <form onSubmit={preview}>
      <fieldset disabled={locked || (!!props.editId && !document)}>
        <div className="authoring-grid">
          <label className="field"><span>Type</span><select value={type} disabled={!!props.editId} onChange={event => {
            setType(event.target.value as SpecNodeType); setParentId(""); setReview(undefined);
          }}>{(["epic", "feature", "story", "task"] as const).map(item => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select></label>
          <label className="field"><span>Parent</span><select value={parentId} disabled={!!props.editId || type === "epic"} onChange={event => { setParentId(event.target.value); setReview(undefined); }}>
            {props.editId ? <option value={parentId}>{parentId || "None"}</option> : <><option value="">{type === "epic" ? "None" : `Choose a ${parentType[type]}`}</option>{parents.map(node => <option key={node.spec.id} value={node.spec.id}>{node.spec.id} — {node.spec.title}</option>)}</>}
          </select></label>
        </div>
        {props.editId && <p>ID, type, parent, and path are preserved. Unsupported sections stay unchanged on disk.</p>}
        {(Object.entries(sections) as [keyof AuthoringFields, string][]).map(([field, label]) => {
          const required = field === "title" || field === "summary" || (type === "epic" && ["goals", "nonGoals"].includes(field)) || (type === "feature" && field === "requirements") || (type === "story" && field === "acceptanceCriteria");
          return <label className="field" key={field}><span>{label}{required ? " (required)" : ""}</span>
            {field === "title" ? <input value={fields[field] ?? ""} onChange={event => changeField(field, event.target.value)} /> : <textarea rows={field === "requirements" || field === "acceptanceCriteria" ? 4 : 2} value={fields[field] ?? ""} onChange={event => changeField(field, event.target.value)} />}</label>;
        })}
        <button type="submit">Review changes</button>
      </fieldset>
    </form>
    {review && <section className="authoring-review" aria-label="Write review">
      <h3>Review exact write content</h3>
      {review.targets.map(target => <div key={target.id}>
        <p><strong>{target.mode === "create" ? "Create new file" : "Update existing file"}: {target.id} ({target.type})</strong><br />{target.path}<br />Parent: {target.parentId ?? "None"}</p>
        {target.before !== null && <details><summary>Existing content</summary><pre>{target.before}</pre></details>}
        <h4>Content to save</h4><pre>{target.after}</pre>
      </div>)}
      <button type="button" disabled={busy} onClick={() => void confirm()}>Confirm and write reviewed changes</button>
      <button type="button" disabled={busy} onClick={() => setReview(undefined)}>Cancel review</button>
    </section>}
  </section>;
}
