#!/usr/bin/env node
/* bitGen Studio 3.365.0 against the RUNNING app: 🔬 SELF-TEST in a real browser. Tim: "get bitgen to do the tests automatically, show me
 * the result of the tests it did and i confirm that it worked?" + "only make visible to user admin".
 *   The page's /api/selftest/* calls go to routes/selfTest.js mounted IN this test (a temp logs folder, admin yes / no, the Community
 *   call recorded) - the running studio is not signed in to the Community, so its own routes answer 403 (checked first).
 *   Not an admin: no 🔬. An admin: 🔬, the list (every 3.355 - 3.364 item - a script or why it is by hand), real runs of the staff
 *   calendar, the QR, the LLM chat and the box scripts in the image editor (their documents closed after, yours back in front), the
 *   results with checks and screenshots, ✓ Confirm -> the testers' log + the website report; ■ Stop throws a run away. */
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const ROOT = path.join(__dirname, ".."), URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 1200))); } };
(async () => {
  if (!chromium) { console.log("FAIL: playwright is not installed here - this test needs it"); console.log("\nRESULT: 0 passed, 1 failed"); process.exit(1); }
  const real = await fetch(URL_ + "api/selftest/results").then((r) => r.status).catch(() => 0);
  check("the running studio (not signed in as an admin) refuses /api/selftest/results (403)", real === 403, real);
  // routes/selfTest.js in this process: a temp base (with the checklist), admin switchable, the Community call recorded
  const B = fs.mkdtempSync(path.join(os.tmpdir(), "st365ui-")); fs.mkdirSync(path.join(B, "misc")); fs.copyFileSync(path.join(ROOT, "misc", "test-items.json"), path.join(B, "misc", "test-items.json"));
  const ST = require(path.join(ROOT, "lib", "selfTest.js")), sent = [];
  ST.setBase(B); ST.setCall(async (a, b) => { sent.push([a, b]); return { ok: true }; });
  let admin = false;
  const express = require(path.join(ROOT, "node_modules", "express")), app = express();
  require(path.join(ROOT, "routes", "selfTest.js")).mount(app, { isAdmin: async () => admin });
  const srv = await new Promise((res) => { const s = app.listen(0, "127.0.0.1", () => res(s)); }), MINE = "http://127.0.0.1:" + srv.address().port;
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  await p.route("**/api/selftest/**", async (route) => {
    const q = route.request(), u = new URL(q.url());
    const r = await fetch(MINE + u.pathname + u.search, { method: q.method(), headers: { "Content-Type": q.headers()["content-type"] || "application/json" }, body: q.method() === "GET" ? undefined : q.postDataBuffer() });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") || "application/json" }, body: Buffer.from(await r.arrayBuffer()) });
  });
  const ev = (fn, a) => p.evaluate(fn, a);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3SelfTest && window.mountImageEditor && window.PCRoster, null, { timeout: 60000 });
    await p.waitForTimeout(3500);
    check("NOT an admin: no 🔬 on the status bar, nothing loaded", await ev(() => !document.getElementById("tSelf") && !window.H3SelfTest.state.loaded && !window.H3SelfTest.state.admin));
    admin = true;
    await ev(() => window.H3SelfTest.refresh());
    await p.waitForSelector("#tSelf", { timeout: 10000 });
    await ev(() => { if (window.H3QuickPrompt && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });   // the server remembers an open chat
    await p.click("#tSelf"); await p.waitForSelector("#stBox .stRow", { timeout: 30000 });
    const list = await ev(() => { const R = window.H3SelfTest.rows().filter((r) => { const m = +r.version.split(".")[1]; return m >= 355 && m <= 364; }); return { n: R.length, scen: R.filter((r) => r.scen).length, man: R.filter((r) => !r.scen).map((r) => r.id + ": " + r.reason), shown: document.querySelectorAll("#stBox .stRow").length, ver: [...document.querySelectorAll("#stVer option")].length }; });
    check("an admin: 🔬 opens the self-test - every 3.355 - 3.364 item listed (" + list.n + "), " + list.scen + " with a script, the rest saying why they are by hand", list.n === 30 && list.scen === 16 && list.shown === 30 && list.man.every((m) => /: \S/.test(m)) && list.ver >= 11, list);
    // a document of "yours" in front first - it must come back after the runs
    const before = await ev(async () => { const d = document.getElementById("imageeditdock"); if (d.classList.contains("dockgone")) toggleDockGone("imageeditdock", "tIE"); mountImageEditor();
      for (let i = 0; i < 100 && !(window.imageEditorInstance && imageEditorInstance.E && imageEditorInstance.E.docs); i++) await new Promise((r) => setTimeout(r, 200));
      const E = imageEditorInstance.E; E.openDoc(640, 480, "mine.png", (g) => { g.fillStyle = "#0a0"; g.fillRect(0, 0, 640, 480); }); return { docs: E.docs.list().length, live: E.docs.list().find((x) => x.live).name }; });
    // the box scripts need an empty Sketcher (with a model of yours they skip - checked below): a fresh model for this test
    const skipped = await ev(async () => { const r = await window.H3SelfTest.run("3.360.0", "box-goal"); return r; });
    const sk0 = await ev(async () => { const P = await window.PCBoxDesign.sketcher(); const n = (P.state.M.solids || []).length; P.state.dirty = false; await P.newModel(); await new Promise((r) => setTimeout(r, 900)); return { had: n, now: (P.state.M.solids || []).length }; });
    check("with a model of yours in the Sketcher the box script is skipped and says why (nothing touched)" + (sk0.had ? "" : " (the Sketcher was empty here - not shown)"), sk0.had ? skipped && skipped.status === "skip" && /needs an empty 📏 Sketcher - your model is open/.test(skipped.reason) : true, { skipped, sk0 });
    const keys = ["3.361.0#roster-month", "3.361.0#qr-vcard", "3.362.0#roster-person", "3.363.0#roster-shifts", "3.364.0#llmchat-edit", "3.364.0#llmchat-follow", "3.360.0#box-goal", "3.358.0#boxgen-make"];
    await ev((k) => { window.__run = window.H3SelfTest.runAll(k); }, keys);
    await p.waitForFunction(() => document.querySelector(".h3busy, #h3BusyPill, [data-busy-pill]") || window.H3SelfTest.state.batch, null, { timeout: 5000 }).catch(() => null);
    const pill = await ev(() => !!window.H3SelfTest.state.batch && /🔬 Self-test/.test(document.body.innerText));
    await ev(() => window.__run); await p.waitForTimeout(500);
    const res = ST.list().results, by = (id) => res.find((r) => r.id === id) || {};
    check("…a busy pill says what runs (🔬 Self-test · item, n of 8)", pill, pill);
    const summary = res.map((r) => r.id + ":" + r.status + (r.reason ? " (" + r.reason + ")" : "") + (r.status === "fail" ? " " + JSON.stringify(r.checks.filter((c) => !c.ok)) : ""));
    check("the staff calendar scripts ran in the image editor and passed (month, per person, shifts)", ["roster-month", "roster-person", "roster-shifts"].every((id) => by(id).status === "pass" && by(id).checks.length >= 2), summary);
    check("…the QR script passed: a contact card fitted into the selection with white behind", by("qr-vcard").status === "pass" && by("qr-vcard").checks.length === 4, summary);
    check("…the LLM chat scripts passed (nothing sent to the LLM)", by("llmchat-edit").status === "pass" && by("llmchat-follow").status === "pass", summary);
    check("…the box scripts ran in an empty Sketcher and passed (editor_box: the blank, 2 pages, the panels; the generator's blank folds to 13 panels)", by("box-goal").status === "pass" && by("boxgen-make").status === "pass", summary);
    check("each run kept its feature, its log, how long it took and screenshots of what it made", res.every((r) => r.feature && r.log.length > 1 && r.ms > 0) && by("roster-month").shots.length === 1 && by("qr-vcard").shots.length === 1 && fs.existsSync(path.join(B, "logs", "selftest-shots", by("roster-month").shots[0].file)), res.map((r) => [r.id, r.shots.length, r.ms]));
    const after = await ev(() => { const E = imageEditorInstance.E; return { docs: E.docs.list().length, live: E.docs.list().find((x) => x.live).name, names: E.docs.list().map((x) => x.name) }; });
    check("every document the runs opened is closed - yours (mine.png) is back in front", after.docs === before.docs && after.live === "mine.png", { before, after });
    const sk = await ev(() => ({ solids: window.H3PushPull && H3PushPull.state.M ? (H3PushPull.state.M.solids || []).length : -1, dirty: window.H3PushPull && H3PushPull.state.dirty }));
    check("…the Sketcher is left empty (the test's box not saved as a model)", sk.solids === 0 && !sk.dirty, sk);
    // the results screen: failures first, the row opened, ✓ Confirm
    await ev(() => { window.H3SelfTest.state.openRow = "3.361.0#roster-month"; window.H3SelfTest.state.filter = ""; });
    await ev(() => window.H3SelfTest.open()); await p.waitForSelector("#stBox .stOpen", { timeout: 10000 });
    const det = await ev(() => { const o = document.querySelector("#stBox .stOpen"); return { checks: o.querySelectorAll(".stChecks li").length, img: o.querySelector(".stShots img") && o.querySelector(".stShots img").complete && o.querySelector(".stShots img").naturalWidth, ok: !!o.querySelector("button.primary"), text: o.textContent.slice(0, 200), btn: document.getElementById("tSelf").textContent }; });
    check("…an opened result shows each check, the screenshot (served from the self-test's folder) and ✓ Confirm / ✗; 🔬 counts what waits for you", det.checks >= 6 && det.img > 100 && det.ok && /to confirm/.test(det.btn), det);
    await p.screenshot({ path: "/tmp/selftest365.png" });
    await p.click("#stBox .stOpen button.primary"); await p.waitForTimeout(800);
    const tcs = JSON.parse(fs.readFileSync(path.join(B, "logs", "tester-checks.json"), "utf8")), log = fs.readFileSync(path.join(B, "logs", "tester-log.txt"), "utf8"), msg = await ev(() => document.getElementById("stMsg").textContent);
    check("✓ Confirm: the testers' checklist says ✓ works, the tester log has the line, the website report sent (feature_report: 📅 Staff calendar from a spreadsheet)", tcs["3.361.0#roster-month"].state === "works" && /roster-month \| ✓ WORKS/.test(log) && sent.some(([a, x]) => a === "feature_report" && x.feature === "📅 Staff calendar from a spreadsheet" && x.works === true) && /✓ Tested/.test(msg), { tcs, msg, sent });
    // ✗ with a note on the LLM chat item
    await ev(() => { window.H3SelfTest.state.openRow = "3.364.0#llmchat-edit"; window.H3SelfTest.open(); });
    await p.waitForSelector("#stBox .stOpen", { timeout: 10000 });
    await ev(() => { const o = document.querySelector("#stBox .stOpen"), bs = [...o.querySelectorAll("button")]; bs.find((x) => /did not/.test(x.textContent)).click(); o.querySelector("textarea").value = "the chat opened behind the editor"; bs.find((x) => /Save ✗/.test(x.textContent)).click(); });
    await p.waitForTimeout(800);
    check("✗ + a note: ✗ broken in the checklist with the note, the website told (works: false)", JSON.parse(fs.readFileSync(path.join(B, "logs", "tester-checks.json"), "utf8"))["3.364.0#llmchat-edit"].state === "broken" && sent.some(([a, x]) => a === "feature_report" && x.works === false && /behind the editor/.test(x.note)), sent.slice(-1));
    // ■ Stop: the run in progress is thrown away
    const nBefore = ST.list().results.length;
    // a script that opens a document and takes 20 s (stands in for roster-week) - stopped after a moment
    await ev(async () => { window.H3SelfTest.register({ version: "3.361.0", id: "roster-week", feature: "📅 Staff calendar from a spreadsheet", async run(t) { const E = await t.editor(); E.openDoc(300, 200, "slow.png", () => {}); t.check("opened", true); await t.sleep(20000); } });
      const pr = window.H3SelfTest.runAll(["3.361.0#roster-week"]); await new Promise((r) => setTimeout(r, 1200)); window.H3SelfTest.stop(); await pr; });
    const stopMsg = await ev(() => window.H3SelfTest.state.msg);
    check("■ Stop: the run in progress is thrown away (not saved), the message says so", ST.list().results.length === nBefore && !ST.get("3.361.0", "roster-week") && /stopped - roster-week was not saved/.test(stopMsg), { stopMsg, n: [nBefore, ST.list().results.length], saved: !!ST.get("3.361.0", "roster-week") });
    const after2 = await ev(() => ({ docs: imageEditorInstance.E.docs.list().length, live: imageEditorInstance.E.docs.list().find((x) => x.live).name }));
    check("…and its documents closed too", after2.docs === before.docs && after2.live === "mine.png", after2);
    admin = false; await ev(() => window.H3SelfTest.refresh());
    const gone = await ev(() => ({ btn: !!document.getElementById("tSelf"), box: !!document.getElementById("stBox"), admin: window.H3SelfTest.state.admin }));
    check("signed out of admin again: 🔬 and its window are gone", !gone.btn && !gone.box && !gone.admin, gone);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run finished", false, String(e.stack || e)); }
  await b.close(); srv.close();
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
