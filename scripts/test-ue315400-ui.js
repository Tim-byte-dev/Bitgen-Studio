#!/usr/bin/env node
/* bitGen Studio 3.154.0 in a REAL browser, against the running app (H3_URL) + a stand-in Unreal Editor started here
 * (scripts/ue-stub.js - bitGen Bridge 1.6.0): 💻 THE CODE DOCKER + 🎮 UNREAL FOR THE CHAT.
 *   the prompt docker's 💻 / 🎮 on -> a chat turn sends context.code / context.ue (/api/chat answered here with a reply holding a
 *   web app, Unreal Python and a Blueprint graph) -> the 💻 Code docker opens with the answer's files: the app RUNS in its
 *   sandboxed frame (a click on its button counts), the graph is drawn and 🧩 gives Unreal's paste text, ▶ Run in Unreal runs the
 *   Python in the (stand-in) editor, 💾 Save writes the files into the 🧰 folder; a ue_python ask shows its code to say yes to.
 * Tim: "add a collapsible docker to prompt chat for code. i would like the llm to be able to write apps, and show blueprints for
 * unreal engine …". Settings put back. No Playwright = SKIP. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.154.0 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (p, b) => (await fetch(URL_ + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b || {}) })).json();
const BLUEPRINT = require(path.join(__dirname, "..", "lib", "codeNote.js")).BLUEPRINT_EXAMPLE;
const REPLY = "A click counter, a crate in Unreal and its BeginPlay graph.\n```html index.html\n<!doctype html><html><head><link rel=\"stylesheet\" href=\"style.css\"></head><body><button id=\"b\">0</button><script src=\"app.js\"></script></body></html>\n```\n"
  + "```css style.css\nbutton { font-size: 30px; color: rgb(200, 0, 0); }\n```\n```js app.js\nlet n = 0; document.getElementById('b').onclick = () => { document.getElementById('b').textContent = String(++n); };\n```\n"
  + "```python unreal\nimport unreal\nprint(\"crate placed\")\nresult = 1\n```\n```blueprint\n" + BLUEPRINT + "\n```";

(async () => {
  const UE0 = await (await fetch(URL_ + "api/unreal/settings")).json(), AG0 = await (await fetch(URL_ + "api/agent/settings")).json();
  const stub = await require("./ue-stub").start(39700 + Math.floor(Math.random() * 200));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bg-codedock-"));
  await post("api/unreal/settings", { port: stub.port });
  const ag = await post("api/agent/settings", { folder: dir });
  const BGC = require("./fixtures/bgcClean.js"), bgc0 = await BGC.before(URL_);   // 3.499.0: the Code docker keeps answers as .bgc - ours go after
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  let sent = null;
  await p.route("**/api/chat", async (route) => { try { sent = JSON.parse(route.request().postData() || "{}"); } catch (e) { sent = { raw: route.request().postData() }; } await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: REPLY, session: "t" }) }); });
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3CodeDock && window.H3UeTools && window.H3CodeMode && typeof window.chatSend === "function", null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => { localStorage.removeItem("h3.codedock"); for (const id of ["ptCode", "ptUe"]) { localStorage.setItem(id === "ptCode" ? "h3.chat.code" : "h3.chat.ue", "0"); } window.H3CodeDock.render(); const d = document.getElementById("codedock"); if (d && !d.classList.contains("collapsed")) toggleCollapse("codedock"); });
    check("the agent folder for the test was taken", ag && ag.folder && ag.folder.includes("bg-codedock-"), ag);
    const pd = await ev(() => { const d = document.getElementById("promptdock"); if (d && d.classList.contains("dockgone")) toggleDockGone("promptdock"); if (d && d.classList.contains("collapsed")) toggleCollapse("promptdock"); return [!!document.getElementById("ptCode"), !!document.getElementById("ptUe"), !!document.getElementById("codedock")]; });
    const shut = () => ev(() => { const d = document.getElementById("notedlg"); if (d && d.open) d.close(); });   // the toggles' note (appNote)
    await ev(() => H3PtRing.open()); await p.click("#ptCode"); await p.waitForTimeout(150); await shut(); await ev(() => H3PtRing.open()); await p.click("#ptUe"); await p.waitForTimeout(150); await shut(); await ev(() => H3PtRing.close());
    const on = await ev(() => [H3CodeMode.on(), H3UeTools.on(), document.getElementById("ptCode").getAttribute("aria-pressed"), document.getElementById("ptUe").getAttribute("aria-pressed")]);
    check("the prompt docker has 💻 and 🎮 (and the 💻 Code docker is on the page); clicked = both on", JSON.stringify(pd) === "[true,true,true]" && JSON.stringify(on) === '[true,true,"true","true"]', { pd, on });
    await ev(() => window.chatSend("make me a click counter and a crate in Unreal"));
    await p.waitForFunction(() => window.H3CodeDock.state().answers > 0, null, { timeout: 20000 }); await p.waitForTimeout(500);
    // 3.160.0: a multipart turn (the reference dock / prompt chips hold pictures) carries the context as a form field
    const mp = sent && sent.raw ? /name="context"\r\n\r\n([\s\S]*?)\r\n--/.exec(sent.raw) : null;
    const ctx = sent && (sent.context || (mp ? JSON.parse(mp[1]) : null));
    check("the chat turn sent context.code + context.ue", !!(ctx && ctx.code === true && ctx.ue === true), sent && sent.context);
    const st = await ev(() => Object.assign(window.H3CodeDock.state(), { open: !document.getElementById("codedock").classList.contains("collapsed"), tabs: [...document.querySelectorAll("#cdTabs .cdtab")].map((x) => x.textContent), frame: !!document.getElementById("cdFrame") }));
    check("the reply's code -> the 💻 Code docker OPENED by itself with the answer's 5 files (index.html, style.css, app.js, 🎮 unreal_script.py, 🧩 BP_Lamp graph); the web app shown running first",
      st.open && st.answers === Math.min(12, bgc0.size + 1) /* 3.499.0: + the project's kept .bgc answers */ && JSON.stringify(st.files) === '["index.html","style.css","app.js","unreal_script.py","BP_Lamp.blueprint.json"]' && st.mode === "preview" && st.frame && st.tabs.some((t) => /🧩/.test(t)) && st.tabs.some((t) => /🎮/.test(t)), st);
    const btn = p.frameLocator("#cdFrame").locator("#b");
    await btn.dispatchEvent("click"); await btn.dispatchEvent("click");   // the floating Prompt docker may sit over the docker
    const clicked = await btn.textContent(), red = await btn.evaluate((el) => getComputedStyle(el).color);
    const sb = await ev(() => document.getElementById("cdFrame").getAttribute("sandbox"));
    check("▶ the app RUNS in the frame: its style.css applied (red), app.js wired (two clicks = 2); sandboxed (scripts, no same-origin)", clicked === "2" && red === "rgb(200, 0, 0)" && sb === "allow-scripts allow-forms allow-modals", { clicked, red, sb });
    await ev(() => [...document.querySelectorAll("#cdTabs .cdtab")].find((x) => /🧩/.test(x.textContent)).click()); await p.waitForTimeout(200);
    const gr = await ev(() => ({ nodes: document.querySelectorAll("#cdGraph .bpnode").length, wires: document.querySelectorAll("#cdGraph .bpwire").length, copyBtn: getComputedStyle(document.getElementById("cdCopyT3d")).display !== "none" }));
    await ev(() => document.getElementById("cdCopyT3d").click()); await p.waitForTimeout(200);
    const t3 = await ev(() => window.__cdT3d || "");
    check("🧩 the graph tab: the Blueprint DRAWN (2 nodes, 1 wire); 🧩 Copy for Unreal = Unreal's node text (K2Node_Event + K2Node_CallFunction PrintString, linked)", gr.nodes === 2 && gr.wires === 1 && gr.copyBtn && /K2Node_Event_0/.test(t3) && /MemberName="PrintString"/.test(t3) && /LinkedTo=\(K2Node_CallFunction_0 /.test(t3), { gr, t3: t3.slice(0, 200) });
    await ev(() => [...document.querySelectorAll("#cdTabs .cdtab")].find((x) => /🎮/.test(x.textContent)).click()); await p.waitForTimeout(200);
    const code = await ev(() => document.getElementById("cdCode") ? document.getElementById("cdCode").textContent : "");
    await ev(() => document.getElementById("cdRunUe").click()); await p.waitForFunction(() => /done in Unreal|🎮 /.test(document.getElementById("cdOut").textContent) && !/running/.test(document.getElementById("cdOut").textContent), null, { timeout: 15000 });
    const outT = await ev(() => document.getElementById("cdOut").textContent);
    check("🎮 the Unreal Python tab shows the code (numbered); ▶ Run in Unreal ran it in the (stand-in) editor - its print back, result shown", /import unreal/.test(code) && /^1import unreal/.test(code) && /done in Unreal - result = 'ok'/.test(outT) && /crate placed/.test(outT) && (stub.state.python || []).some((c) => /crate placed/.test(c)), { code: code.slice(0, 80), outT, py: stub.state.python });
    await ev(() => document.getElementById("cdSave").click()); await p.fill("#ask_input", "counter"); await p.click("#ask_ok"); /* 3.410.0: the folder typed in the app's own box (H3Ask) */ await p.waitForFunction(() => /💾/.test(document.getElementById("cdOut").textContent), null, { timeout: 15000 });
    const sv = await ev(() => document.getElementById("cdOut").textContent);
    const disk = ["index.html", "style.css", "app.js", "unreal_script.py", "BP_Lamp.blueprint.json"].map((f) => fs.existsSync(path.join(dir, "counter", f)));
    check("💾 Save… (folder name 'counter'): the 5 files written into the 🧰 folder's counter/ (the page says where)", disk.every(Boolean) && /saved in .*counter/.test(sv) && /button \{ font-size: 30px/.test(fs.readFileSync(path.join(dir, "counter", "style.css"), "utf8")), { disk, sv });
    // a ue_python ask during a turn: the card with its code (the server's ask, the page's 🎮 poll)
    const A = require(path.join(__dirname, "..", "lib", "agentTools.js"));
    const shown = await ev(() => { window.H3UeTools.show({ id: "x1", kind: "ue_python", code: "import unreal\nprint('hi')" }); const d = document.getElementById("ueAskDlg"); const r = [d.open, document.getElementById("ueAskCode").textContent, document.activeElement && document.activeElement.id]; document.getElementById("ueAskNo").click(); return r.concat([d.open]); });
    check("a ue_python ask: a card with the code, ✕ Refuse focused (never yes by an Enter), closes when answered", shown[0] === true && /print\('hi'\)/.test(shown[1]) && shown[2] === "ueAskNo" && shown[3] === false, shown);
    void A;
    await ev(() => { const d = document.getElementById("codedock"); if (d && d.classList.contains("collapsed")) toggleCollapse("codedock"); [...document.querySelectorAll("#cdTabs .cdtab")][0].click(); document.getElementById("cdPreview").click(); });
    await p.waitForTimeout(600); await p.screenshot({ path: "/tmp/ue3154.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e.stack || e.message)); }
  finally {
    await b.close(); stub.close(); await BGC.after(URL_, bgc0);
    try { await post("api/unreal/settings", { port: UE0.port }); } catch { /* fine */ }
    try { await post("api/agent/settings", { folder: AG0.folder || "" }); } catch { /* fine */ }
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
