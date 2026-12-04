import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const status = JSON.parse(execSync("corepack pnpm dlx supabase status -o json", { encoding: "utf8" }));
assert.match(status.API_URL, /^http:\/\/(127\.0\.0\.1|localhost):54321$/);
const appUrl = "http://127.0.0.1:8444";
const compiledClient = await (await fetch(`${appUrl}/src/lib/supabase.ts`)).text();
assert.ok(compiledClient.includes(status.API_URL), "the test Vite process must use local Supabase");
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const suffix = randomUUID();
const password = `Local-ui-${randomUUID()}!`;
const draft = await admin.from("case_study_versions").select("created_by").eq("project_id", "project-masar").eq("status", "draft").single();
if (draft.error) throw draft.error;
const account = await admin.auth.admin.getUserById(draft.data.created_by);
if (account.error) throw account.error;
const email = account.data.user.email;
const updated = await admin.auth.admin.updateUserById(draft.data.created_by, { password });
if (updated.error) throw updated.error;

const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=9233", "--remote-allow-origins=*",
  `--user-data-dir=${mkdtempSync(join(tmpdir(), "masar-local-ui-"))}`,
  `${appUrl}/#/admin-v2`,
], { stdio: "ignore", windowsHide: true });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let target;
for (let attempt = 0; attempt < 60; attempt++) {
  try {
    const list = await (await fetch("http://127.0.0.1:9233/json/list")).json();
    target = list.find((item) => item.type === "page" && item.url.includes("admin-v2"));
    if (target) break;
  } catch {}
  await sleep(250);
}
assert.ok(target, "local Chrome target unavailable");
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let id = 0;
const pending = new Map();
const exceptions = [];
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.text);
  if (message.id && pending.has(message.id)) {
    const task = pending.get(message.id);
    pending.delete(message.id);
    message.error ? task.reject(new Error(message.error.message)) : task.resolve(message.result);
  }
};
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const requestId = ++id;
  pending.set(requestId, { resolve, reject });
  socket.send(JSON.stringify({ id: requestId, method, params }));
});
const evaluate = async (expression) => {
  const response = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
  return response.result.value;
};
const waitFor = async (expression, label) => {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate(expression)) return;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${label}: ${await evaluate("document.body.innerText.slice(0,1800)")} | alerts=${await evaluate("[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent).join('; ')")} | canvas=${await evaluate("document.querySelector('.visual-cms-canvas')?.innerHTML.slice(0,450)")} | exceptions=${exceptions.join("; ")}`);
};
const setInput = async (selector, value) => evaluate(`(() => {
  const input = document.querySelector(${JSON.stringify(selector)});
  if (!input) throw Error("Missing field");
  const setter = Object.getOwnPropertyDescriptor(input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
  setter.call(input, ${JSON.stringify(value)});
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
})()`);
try {
  await call("Page.enable");
  await call("Runtime.enable");
  await waitFor("Boolean(document.querySelector('#visual-email'))", "Admin V2 login");
  await setInput("#visual-email", email);
  await setInput("#visual-password", password);
  await evaluate("document.querySelector('form button').click(); true");
  await waitFor("Boolean(document.querySelector('.visual-cms-canvas .masar-preview'))", "authenticated MASAR canvas");
  assert.ok(await evaluate("document.body.innerText.includes('Draft saved')"));
  await evaluate("document.querySelector('.masar-system-rationale .masar-editable').click(); true");
  await waitFor("Boolean(document.querySelector('aside[aria-label=\"Visual editor inspector\"] textarea'))", "selected inspector field");
  const previous = await evaluate("document.querySelector('aside[aria-label=\"Visual editor inspector\"] textarea').value");
  const marker = ` Local UI fixture ${suffix.slice(0,8)}.`;
  await setInput('aside[aria-label="Visual editor inspector"] textarea', previous + marker);
  await waitFor("document.body.innerText.includes('Unsaved changes')", "unsaved state");
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Save Draft').click(); true");
  await waitFor("document.body.innerText.includes('Draft saved. The public page is unchanged.')", "draft save confirmation");
  await call("Page.reload");
  await waitFor("Boolean(document.querySelector('.visual-cms-canvas .masar-preview'))", "session restoration");
  assert.ok(await evaluate(`document.querySelector('.masar-system-rationale').textContent.includes(${JSON.stringify(marker)})`), "saved copy must reload");
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Clean preview').click(); true");
  await waitFor(`Boolean(document.querySelector('iframe')?.contentDocument?.body?.textContent?.includes(${JSON.stringify(marker)}))`, "private draft preview");
  await call("Page.navigate", { url: `${appUrl}/#/work/masar` });
  await waitFor("Boolean(document.querySelector('#overview')) && !document.querySelector('.masar-preview')", "unchanged public route");
  assert.equal(await evaluate("Boolean(document.querySelector('.masar-preview'))"), false, "unpublished custom draft must not replace public MASAR");
  await call("Page.navigate", { url: `${appUrl}/#/admin-v2` });
  await waitFor("document.body.innerText.includes('Visual CMS V2')", "Admin after public navigation");
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Edit').click(); true");
  await waitFor("Boolean(document.querySelector('.visual-cms-canvas .masar-preview'))", "Admin after public navigation");
  assert.equal(await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Publish').disabled"), false, "Publish must be enabled for a saved local draft");
  await evaluate("window.confirm = () => { window.__confirmed = (window.__confirmed || 0) + 1; return true; }; [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Publish').click(); true");
  await sleep(700);
  console.log("local publish click", await evaluate("({confirmed:window.__confirmed||0,notice:[...document.querySelectorAll('[role=status]')].map(x=>x.textContent).slice(0,5),alerts:[...document.querySelectorAll('[role=alert]')].map(x=>x.textContent)})"));
  await waitFor("document.body.innerText.includes('Published as one complete version.')", "visual publication");
  await call("Page.navigate", { url: `${appUrl}/#/work/masar` });
  await waitFor("Boolean(document.querySelector('main .masar-preview'))", "published custom route");
  assert.ok(await evaluate(`document.querySelector('.masar-system-rationale').textContent.includes(${JSON.stringify(marker)})`), "published route must contain saved copy");
  await waitFor("Boolean(document.querySelector('.masar-hero-visual img')?.complete && document.querySelector('.masar-hero-visual img')?.naturalWidth > 0)", "published signed hero media");
  await call("Page.navigate", { url: `${appUrl}/#/admin-v2` });
  await waitFor("document.body.innerText.includes('Visual CMS V2')", "Admin restoration view");
  await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Edit').click(); true");
  await waitFor("Boolean(document.querySelector('.visual-cms-canvas .masar-preview'))", "Admin restoration view");
  await waitFor("Boolean([...document.querySelectorAll('aside div')].find(d => d.textContent.trim().startsWith('Revision 1') && d.querySelector('button')))" , "previous version in history");
  await evaluate("window.confirm = () => true; [...document.querySelectorAll('aside div')].find(d => d.textContent.trim().startsWith('Revision 1') && d.querySelector('button')).querySelector('button').click(); true");
  await waitFor("document.body.innerText.includes('Published as one complete version.')", "restored previous version");
  await call("Page.navigate", { url: `${appUrl}/#/work/masar` });
  await waitFor("Boolean(document.querySelector('#overview')) && !document.querySelector('.masar-preview')", "restored public route");
  assert.equal(await evaluate("Boolean(document.querySelector('.masar-preview'))"), false, "previous version must restore the original presentation");
  assert.deepEqual(exceptions, []);
  console.log("Local Admin V2 PASS: owner login, MASAR edit/save/reload/private preview, unchanged draft-public route, publish to custom public route, and restore previous published version.");
} finally {
  socket.close();
  chrome.kill();
}
