// Real Chromium integration without an additional browser automation dependency.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "../ui/node_modules/vite/dist/node/index.js";
import { startSpecForgeApiServer } from "../src/server.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const temporary = await mkdtemp(path.join(os.tmpdir(), "specforge-authoring-browser-"));
const repo = path.join(temporary, "repository");
await mkdir(path.join(repo, "specs"), { recursive: true });
const report = path.join(root, "docs/reports/canonical-authoring");
await mkdir(report, { recursive: true });
const api = await startSpecForgeApiServer({ port: 0, defaultRepoPath: repo });
const vite = await createServer({ root: path.join(root, "ui"), server: { host: "127.0.0.1", port: 0, proxy: { "/api": { target: api.url, changeOrigin: true } } } });
let chrome, socket;
const pending = new Map(); let sequence = 0;
const errors = [];
console.log(`Browser integration process ${process.pid}`);
try {
  await vite.listen();
  const browserCandidates = [process.env.SPECFORGE_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium", "/usr/bin/google-chrome"].filter(Boolean);
  let executable;
  for (const candidate of browserCandidates) { try { await access(candidate); executable = candidate; break; } catch {} }
  assert.ok(executable, "Set SPECFORGE_BROWSER to an installed Chromium executable.");
  chrome = spawn(executable, ["--headless=new", "--no-sandbox", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${path.join(temporary, "chrome")}`, "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  const endpoint = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`Chrome startup timed out: ${output}`)), 15000);
    chrome.once("error", reject);
    chrome.stderr.on("data", data => { output += data; const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
  });
  socket = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id); pending.delete(message.id);
      if (message.error) request.reject(new Error(JSON.stringify(message.error))); else request.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.text);
  });
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve: result => { clearTimeout(timer); resolve(result); }, reject: error => { clearTimeout(timer); reject(error); } });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => call(method, params, sessionId);
  await cdp("Runtime.enable"); await cdp("Page.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  const evaluate = async expression => {
    const result = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const wait = async (expression, description = expression) => {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) { if (await evaluate(expression)) return; await new Promise(resolve => setTimeout(resolve, 40)); }
    throw new Error(`Timed out: ${description}\n${await evaluate("document.body.innerText")}`);
  };
  const click = async text => {
    const clicked = await evaluate(`(() => { const button = [...document.querySelectorAll('button')].find(el => el.textContent.trim() === ${JSON.stringify(text)}); if (!button || button.disabled) return false; button.click(); return true; })()`);
    assert.ok(clicked, `Enabled button: ${text}`);
  };
  const fill = async (label, value) => {
    await evaluate(`(() => { const label = [...document.querySelectorAll('.authoring label')].find(el => el.querySelector('span')?.textContent.replace(' (required)', '') === ${JSON.stringify(label)}); const input = label?.querySelector('input,textarea,select'); if (!input) throw new Error('Missing field'); const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(input,${JSON.stringify(value)}); input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input',{bubbles:true})); })()`);
  };
  const port = vite.httpServer.address().port;
  console.log("Chromium connected; loading fixture workspace");
  await cdp("Page.navigate", { url: `http://127.0.0.1:${port}/?repo=${encodeURIComponent(repo)}&tab=tree` });
  await wait("[...document.querySelectorAll('button')].some(b=>b.textContent === 'Create spec' && !b.disabled)");

  for (const [type, parent, id, file] of [
    ["epic", "", "E-0001", "epic.md"],
    ["feature", "E-0001", "F-0001", "feature-0001-browser-feature.md"],
    ["story", "F-0001", "S-0001", "story-0001-browser-story.md"],
    ["task", "S-0001", "T-0001", "task-0001-browser-task.md"],
  ]) {
    await click("Create spec");
    await fill("Type", type); if (parent) await fill("Parent", parent);
    // Missing content must remain a review-time validation error.
    await click("Review changes"); await wait("document.querySelector('.authoring [role=alert]')?.textContent.includes('Enter title')");
    await fill("Title", `Browser ${type}`); await fill("Summary", `Created ${type} through the browser.`);
    await fill("Goals", "- Useful authoring"); await fill("Non-goals", "- Unrelated scope");
    await fill("Requirements", "- [ ] R1: Review before save."); await fill("Acceptance Criteria", "- [ ] AC1: Appears immediately.");
    await click("Review changes"); await wait("!!document.querySelector('[aria-label=\"Write review\"]')");
    const target = `specs/epic-0001-browser-epic/${file}`;
    await assert.rejects(readFile(path.join(repo, target)), { code: "ENOENT" });
    assert.ok((await evaluate("document.querySelector('[aria-label=\"Write review\"]').innerText")).includes(target));
    // Changes after a review invalidate confirmation in the actual form.
    await fill("Notes", "Reviewed browser content.");
    assert.equal(await evaluate("!!document.querySelector('[aria-label=\"Write review\"]')"), false);
    await click("Review changes"); await wait("!!document.querySelector('[aria-label=\"Write review\"]')");
    await click("Confirm and write reviewed changes");
    await wait("document.querySelector('.authoring [role=status]')?.textContent.includes('Saved and workspace refreshed')");
    assert.ok((await readFile(path.join(repo, target), "utf8")).includes(`## ID\n${id}`));
    await click("Close authoring");
    await wait(`document.body.innerText.includes(${JSON.stringify(`Created ${type} through the browser.`)})`);
    assert.ok((await evaluate("location.search")).includes(id));
    await click("Tree"); await wait(`!!document.querySelector('.tree-item-id') && [...document.querySelectorAll('.tree-item-id')].some(el=>el.textContent === ${JSON.stringify(id)})`);
    await click("Edit selected spec"); await wait("!!document.querySelector('.authoring textarea') && !document.querySelector('.authoring fieldset').disabled");
    await fill("Summary", `Edited ${type} through the browser.`); await click("Review changes");
    await wait("!!document.querySelector('[aria-label=\"Write review\"]')");
    await click("Confirm and write reviewed changes");
    await wait("document.querySelector('.authoring [role=status]')?.textContent.includes('Saved and workspace refreshed')");
    await click("Close authoring");
    await wait(`document.body.innerText.includes(${JSON.stringify(`Edited ${type} through the browser.`)})`);
    console.log(`PASS browser create/edit/refresh ${type} (${id})`);
  }
  await click("Edit selected spec");
  await wait("!!document.querySelector('.authoring textarea') && !document.querySelector('.authoring fieldset').disabled");
  await fill("Summary", "Must not overwrite external changes."); await click("Review changes");
  await wait("!!document.querySelector('[aria-label=\"Write review\"]')");
  const taskPath = path.join(repo, "specs/epic-0001-browser-epic/task-0001-browser-task.md");
  const external = await readFile(taskPath, "utf8") + "\n## External context\nRetain this exact section.\n";
  await writeFile(taskPath, external);
  await click("Confirm and write reviewed changes");
  await wait("document.querySelector('.authoring [role=alert]')?.textContent.includes('Repository sources changed')");
  assert.equal(await readFile(taskPath, "utf8"), external);
  await click("Close authoring"); await click("Edit selected spec");
  await wait("!!document.querySelector('.authoring textarea') && !document.querySelector('.authoring fieldset').disabled");
  await fill("Summary", "Recovered with a fresh review."); await click("Review changes");
  await wait("!!document.querySelector('[aria-label=\"Write review\"]')"); await click("Confirm and write reviewed changes");
  await wait("document.querySelector('.authoring [role=status]')?.textContent.includes('Saved and workspace refreshed')");
  assert.ok((await readFile(taskPath, "utf8")).includes("\n## External context\nRetain this exact section.\n"));
  await click("Close authoring");
  console.log("PASS browser stale-review rejection, renewed review, and unsupported-content preservation");
  await click("Board"); await wait("!!document.querySelector('.board') || document.body.innerText.includes('Browser feature')");
  await click("Tree"); await wait("document.querySelectorAll('.tree-item-id').length === 4");
  await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }).then(result => writeFile(path.join(report, "desktop.png"), Buffer.from(result.data, "base64")));
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await click("Create spec"); await fill("Type", "story"); await fill("Parent", "F-0001");
  assert.ok(await evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "No horizontal overflow on mobile");
  await evaluate("document.querySelector('.authoring').scrollIntoView()");
  await cdp("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }).then(result => writeFile(path.join(report, "mobile.png"), Buffer.from(result.data, "base64")));
  assert.deepEqual(errors, [], "No uncaught browser exceptions");
  console.log("PASS browser navigation, mobile layout, and no uncaught exceptions");
} finally {
  console.log("Closing browser integration resources");
  socket?.close(); chrome?.kill(); api.server.closeAllConnections();
  await Promise.all([vite.close(), api.close()]);
}
