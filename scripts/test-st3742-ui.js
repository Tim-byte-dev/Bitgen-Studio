#!/usr/bin/env node
/* bitGen Studio 3.374.2 against the RUNNING app: the 🔬 self-test's 3.374.2 script (ie-pick-move) and 3.374.1's (ie-vp-picture-live, ie-vp-undo-place, ie-vp-ai-lines)
 * and 3.374.0's run and pass - ie-vp-pick (picking the text on a
 * ⊞ plane = the grid; another layer = gone, kept, no undo step), ie-vp-other-tool (another tool keeps the words on the plane), ie-vp-ai-grid
 * (✏ Edit with the grid open goes to the plane edit) - and 3.373.0's three again (the grid now opens when the text is picked). routes/selfTest.js is mounted in this process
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
  const B = fs.mkdtempSync(path.join(os.tmpdir(), "st3742ui-")); fs.mkdirSync(path.join(B, "misc")); fs.copyFileSync(path.join(ROOT, "misc", "test-items.json"), path.join(B, "misc", "test-items.json"));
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
    const rows = await ev(() => window.H3SelfTest.rows().filter((r) => r.version === "3.374.2").map((r) => ({ id: r.id, scen: !!r.scen, man: !!r.man })));
    check("3.374.2's item is listed, with a script", rows.length === 1 && rows.every((r) => r.scen), rows);
    for (const [ver, id] of [["3.374.2", "ie-pick-move"], ["3.374.1", "ie-vp-picture-live"], ["3.374.1", "ie-vp-undo-place"], ["3.374.1", "ie-vp-ai-lines"], ["3.374.0", "ie-vp-pick"], ["3.374.0", "ie-vp-other-tool"], ["3.374.0", "ie-vp-ai-grid"], ["3.373.0", "ie-vp-type"], ["3.373.0", "ie-vp-grid-type"], ["3.373.0", "ie-vp-ai"], ["3.370.0", "ie-vp-live"]]) {
      const r = await ev(async ([ver, id]) => { const x = await window.H3SelfTest.run(ver, id); return x && { status: x.status, reason: x.reason, bad: (x.checks || []).filter((c) => !c.ok).map((c) => c.name + " " + JSON.stringify(c.got || "").slice(0, 300)), n: (x.checks || []).length }; }, [ver, id]);
      check(`🔬 ${id}: passes (${r && r.n} checks)`, r && r.status === "pass" && r.n >= 2, r);
    }
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: crashed - " + (e.stack || e.message)); }
  await b.close(); srv.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
