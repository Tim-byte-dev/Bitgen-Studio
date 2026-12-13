#!/usr/bin/env node
/* bitGen Studio 3.372.0 against the RUNNING app: the 🔬 self-test's 3.372.0 scripts run and pass - ie-text-edit-seen (st-imageedit.js:
 * the edit model gets a type layer's letters as seen), sk-fillet-face (st-sketcher.js: a filleted box's top scales / twists) and the
 * changed 3.371.0 sk-face-tilt-scale (Alt turns the top on its normal, Ctrl scales a side) - the Sketcher left empty after. routes/selfTest.js is mounted in this process
 * as an admin (a temp logs folder), as test-selftest365-ui does. */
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
  check("the running studio (not signed in as an admin) refuses /api/selftest/results (403)", real === 403, real);   // the real one stays closed
  // routes/selfTest.js in this process: a temp base (with the checklist), admin switchable, the Community call recorded
  const B = fs.mkdtempSync(path.join(os.tmpdir(), "st372ui-")); fs.mkdirSync(path.join(B, "misc")); fs.copyFileSync(path.join(ROOT, "misc", "test-items.json"), path.join(B, "misc", "test-items.json"));
  const ST = require(path.join(ROOT, "lib", "selfTest.js")), sent = [];
  ST.setBase(B); ST.setCall(async (a, b) => { sent.push([a, b]); return { ok: true }; });
  let admin = true;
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
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3SelfTest && window.mountImageEditor, null, { timeout: 60000 });
    await p.waitForTimeout(3500);
    await ev(() => window.H3SelfTest.refresh());
    await p.waitForSelector("#tSelf", { timeout: 10000 });
    await ev(() => { if (window.H3QuickPrompt && H3QuickPrompt.isOpen()) H3QuickPrompt.toggle(false); });
    await p.click("#tSelf"); await p.waitForSelector("#stBox .stRow", { timeout: 30000 });
    const rows = await ev(() => window.H3SelfTest.rows().filter((r) => r.version === "3.372.0").map((r) => ({ id: r.id, scen: !!r.scen, man: !!r.man })));
    check("3.372.0's three items are listed: two with scripts, sk-twist-panel by hand", rows.length === 3 && rows.filter((r) => r.scen).length === 2 && rows.some((r) => r.id === "sk-twist-panel" && r.man), rows);
    const te = await ev(async () => { const x = await window.H3SelfTest.run("3.372.0", "ie-text-edit-seen"); return x && { status: x.status, reason: x.reason, bad: (x.checks || []).filter((c) => !c.ok).map((c) => c.name + " " + JSON.stringify(c.got)), n: (x.checks || []).length }; });
    check(`🔬 ie-text-edit-seen: passes (${te && te.n} checks)`, te && te.status === "pass" && te.n >= 2, te);
    await ev(async () => { const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP"); localStorage.setItem("h3.dockmax.off", "1");
      for (let i = 0; i < 200 && !(H3PushPull.state.booted && H3PushPull.state.T); i++) await new Promise((r) => setTimeout(r, 200));
      if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); await new Promise((r) => setTimeout(r, 2500)); H3PushPull.state.dirty = false; await H3PushPull.newModel(); });
    for (const [ver, id] of [["3.371.0", "sk-face-tilt-scale"], ["3.372.0", "sk-fillet-face"]]) {
      const r = await ev(async ([ver, id]) => { const x = await window.H3SelfTest.run(ver, id); return x && { status: x.status, reason: x.reason, bad: (x.checks || []).filter((c) => !c.ok).map((c) => c.name + " " + JSON.stringify(c.got)), n: (x.checks || []).length }; }, [ver, id]);
      check(`🔬 ${id}: passes (${r && r.n} checks)`, r && r.status === "pass" && r.n >= 2, r);
    }
    const left = await ev(() => { const M = H3PushPull.state.M; return { solids: M.solids ? M.solids.length : 0, faces: M.f.length }; });
    check("the Sketcher left empty after the runs (the test box not kept)", left.solids === 0 && left.faces === 0, left);
    await ev(() => { H3PushPull.state.M.f.push({ id: 999999, loops: [[0, 1, 2]], grp: null }); });
    const sk = await ev(async () => { const x = await window.H3SelfTest.run("3.372.0", "sk-fillet-face"); H3PushPull.state.M.f = H3PushPull.state.M.f.filter((F) => F.id !== 999999); return x && { status: x.status, reason: x.reason }; });
    check("with a model of yours open: skipped and says why (nothing touched)", sk && sk.status === "skip" && /empty/.test(sk.reason), sk);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close(); srv.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
