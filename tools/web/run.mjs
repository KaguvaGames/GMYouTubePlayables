// Runs an HTML5 export in headless Edge without any network: DevTools answers every request.
//   node run.mjs <site folder> <out folder> <plan.json>
// plan.json:
//   origin   "https://x.usercontent.goog": the page's pretend address (files come from the site folder)
//   url      "/index.html?a=1#b"
//   csp      "Content-Security-Policy" header for the page (optional)
//   html     [["find", "replace"], ...] changes to index.html as it is served
//   fake     {"https://host/path": "file.js" | {"status":200,"type":"..","body":".."}}   answers for other addresses
//            (paths relative to the plan). Anything else is logged as [net-blocked] and refused.
//   boot     ["file.js" ...] scripts run before the page's own
//   size     [w, h, pixel ratio, mobile]
//   steps    {"wait":ms} {"until":"text","timeout":ms} {"eval":"js"} {"click":[x,y]} {"shot":"name"} {"key":"Enter"}
//            {"size":[..]} {"reload":true} {"mark":"text"}
// Writes <out>/console.txt. Exit code 0 when no step timed out.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import net from "node:net";

const [site, out, planFile] = process.argv.slice(2);
const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
const here = path.dirname(path.resolve(planFile));
fs.mkdirSync(out, { recursive: true });
const port = await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const profile = path.resolve(out, "profile");
fs.rmSync(profile, { recursive: true, force: true });
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--disable-sync",
  "--disable-component-update", "--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND",
  ...(process.env.EDGE_GPU ? [] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--mute-audio", "--window-size=1280,800", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now(), logs = []; let timedOut = false;
const log = (s) => logs.push(`${String(Date.now() - t0).padStart(6)} ${s}`);
const save = () => fs.writeFileSync(path.join(out, "console.txt"), logs.join("\n") + "\n");
// Nothing here may wait for ever: each step has its own limit, and only our own Edge (the one on our port) is ended.
async function closeEdge() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(2000) })).json();
    const b = new WebSocket(v.webSocketDebuggerUrl);
    await Promise.race([sleep(2000), new Promise((r) => { b.onopen = () => b.send('{"id":1,"method":"Browser.close"}'); b.onclose = r; b.onerror = r; })]);
  } catch {}
  await sleep(300);
  const run = (cmd, args) => spawnSync(cmd, args, { encoding: "utf8", timeout: 3000, windowsHide: true });
  const c = (run("netstat", ["-ano", "-p", "tcp"]).stdout || "").split("\n").map((l) => l.trim().split(/\s+/))
    .find((c) => c[1] === `127.0.0.1:${port}` && c[2] === "0.0.0.0:0");
  if (c) run("taskkill", ["/PID", c[4], "/T", "/F"]);
  if (edge.exitCode === null) run("taskkill", ["/PID", String(edge.pid), "/T", "/F"]);
  await Promise.race([sleep(3000), fs.promises.rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})]);
}
let ending = false;
const finish = async (code) => {
  if (ending) return; ending = true; save();
  setTimeout(() => process.exit(code), 15000);
  await closeEdge(); process.exit(code);
};
setTimeout(() => { log("[timeout] whole run"); finish(1); }, Number(process.env.RUN_TIMEOUT) || plan.timeout || 120000);

let target;
for (let i = 0; i < 400 && !target; i++) { await sleep(150); try { target = (await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(3000) })).json()).find((t) => t.type === "page"); } catch {} }
if (!target) { log("[timeout] Edge did not start"); await finish(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
ws.addEventListener("close", () => { if (!ending) { log("[timeout] Edge is gone"); finish(1); } });
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".png": "image/png",
  ".webp": "image/webp", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".ico": "image/x-icon", ".css": "text/css" };
function fulfil(rid, status, type, body, extra = {}) {
  const h = { "Content-Type": type, "Cache-Control": "no-store", ...extra };
  send("Fetch.fulfillRequest", { requestId: rid, responseCode: status, responseHeaders: Object.entries(h).map(([name, value]) => ({ name, value })), body: Buffer.from(body).toString("base64") });
}
let bytes = 0;
function onRequest(p) {
  const { url, method, headers } = p.request, rid = p.requestId;
  if (/^(data|blob|about|chrome|edge|devtools)/.test(url)) return send("Fetch.continueRequest", { requestId: rid });
  const u = new URL(url);
  if (u.origin === plan.origin) {
    let f = path.join(site, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname));
    if (!path.resolve(f).startsWith(path.resolve(site)) || !fs.existsSync(f)) { log(`[404] ${u.pathname}`); return fulfil(rid, 404, "text/plain", "not found"); }
    let b = fs.readFileSync(f); const ext = path.extname(f).toLowerCase(), extra = {};
    if (p.resourceType === "Document") {
      let s = b.toString("utf8");
      for (const [a, c] of plan.html || []) { if (!s.includes(a)) log(`[html] not found: ${a}`); s = s.replace(a, () => c); }
      b = Buffer.from(s); if (plan.csp) extra["Content-Security-Policy"] = plan.csp;
    }
    bytes += b.length;
    return fulfil(rid, 200, TYPES[ext] || "application/octet-stream", b, extra);
  }
  const key = Object.keys(plan.fake || {}).sort((a, b) => b.length - a.length).find((k) => url.startsWith(k));
  let body = p.request.postDataEntries ? Buffer.concat(p.request.postDataEntries.filter((e) => e.bytes).map((e) => Buffer.from(e.bytes, "base64"))) : Buffer.from(p.request.postData || "");
  if (body[0] === 0x1f && body[1] === 0x8b) body = zlib.gunzipSync(body);
  log(`[net-${key ? "faked" : "blocked"}] ${method} ${url}${body.length ? " BODY " + body.toString("utf8").slice(0, 6000) : ""}`);
  if (!key) return send("Fetch.failRequest", { requestId: rid, errorReason: "InternetDisconnected" });
  const f = plan.fake[key], cors = { "Access-Control-Allow-Origin": headers.Origin || "*", "Access-Control-Allow-Headers": "*,content-type,content-encoding,x-player-id,x-platform-id,x-public-token", "Access-Control-Allow-Credentials": "true" };
  if (typeof f === "string") return fulfil(rid, 200, TYPES[path.extname(f)] || "text/plain", fs.readFileSync(path.resolve(here, f)), cors);
  fulfil(rid, f.status || 200, f.type || "application/json", f.body ?? "{}", cors);
}
ws.addEventListener("message", (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  const p = msg.params;
  if (msg.method === "Fetch.requestPaused") onRequest(p);
  if (msg.method === "Runtime.consoleAPICalled") log(`[${p.type}] ` + p.args.map((a) => a.value ?? a.unserializableValue ?? (a.preview ? JSON.stringify(Object.fromEntries(a.preview.properties.map((x) => [x.name, x.value]))) : a.description) ?? "").join(" "));
  if (msg.method === "Runtime.exceptionThrown") log("[exception] " + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  if (msg.method === "Log.entryAdded") log(`[browser-${p.entry.level}] ${p.entry.text}`);
  if (msg.method === "Page.javascriptDialogOpening") { log(`[dialog] ${p.type}: ${p.message}`); send("Page.handleJavaScriptDialog", { accept: true }); }
});
const size = ([w, h, r = 1, mobile = false]) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: r, mobile });
const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
await Promise.all([send("Runtime.enable"), send("Page.enable"), send("Log.enable"), send("Fetch.enable", { patterns: [{ urlPattern: "*" }] }), size(plan.size || [1280, 720])]);
for (const f of plan.boot || []) await send("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync(path.resolve(here, f), "utf8") });
const full = () => plan.origin + (plan.url || "/index.html");
await send("Page.navigate", { url: full() });
let seen = 0;   // "until" looks only at lines after the last match
for (const s of plan.steps || []) {
  if (s.mark) log(`[mark] ${s.mark}`);
  if (s.size) await size(s.size);
  if (s.wait) await sleep(s.wait);
  if (s.until) {
    const start = Date.now(); let i = -1;
    while (Date.now() - start < (s.timeout || 40000)) { i = logs.findIndex((l, n) => n >= seen && l.includes(s.until)); if (i >= 0) break; await sleep(40); }
    if (i < 0) { timedOut = true; log(`[timeout] waiting for "${s.until}"`); if (s.must !== false && plan.stopOnTimeout) break; } else seen = i + 1;
  }
  if (s.eval) { const r = await send("Runtime.evaluate", { expression: s.eval, awaitPromise: true, returnByValue: true }); log("[eval] " + JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? null)); }
  if (s.click) { await mouse("mouseMoved", ...s.click); await sleep(60); await mouse("mousePressed", ...s.click); await sleep(s.hold || 250); await mouse("mouseReleased", ...s.click); }
  if (s.key) { const k = { key: s.key, code: s.code || s.key, windowsVirtualKeyCode: s.vk || 13 }; await send("Input.dispatchKeyEvent", { type: "keyDown", ...k }); await sleep(150); await send("Input.dispatchKeyEvent", { type: "keyUp", ...k }); }
  if (s.reload) await send("Page.reload");
  if (s.shot) { const r = await send("Page.captureScreenshot", { format: "png" }); if (r.result?.data) fs.writeFileSync(path.join(out, s.shot + ".png"), Buffer.from(r.result.data, "base64")); }
}
log(`[info] ${bytes} bytes served from the game folder`);
await finish(timedOut ? 1 : 0);
