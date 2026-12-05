#!/usr/bin/env node
/* bitGen Studio — 3.188.0 in a REAL browser: the prompt docker's 🌐 360 switch (static/ltx360.js). Tim: "yeh build it but
 * make our own and try to fix the seam". Hidden on a non-LTX style; on the LTX 2.3 style in Auto / Text / Image to video
 * it shows; a click turns it on (🌐 360 ✓, remembered); Generate's request (submitLtx, the server call caught) carries
 * pano360=1; First / last frame hides it and nothing is sent. */
"use strict";
const path = require("path");
const { execSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
let pass = 0, fail = 0;
const check = (n, c, got) => { if (c) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= (t || 40));
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const posts = [];
  try {
    await p.route("**/api/ltx", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      const s = (r.request().postDataBuffer() || Buffer.alloc(0)).toString("latin1");
      const field = (n) => { const m = s.match(new RegExp('name="' + n + '"\\r\\n\\r\\n([^\\r]*)')); return m ? m[1] : null; };
      posts.push({ pano: field("pano360"), mode: field("ltx_mode") });
      r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "caught by the test" }) });
    });
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3Ltx360 && document.getElementById("ltx360Btn") && typeof videoStyles !== "undefined" && videoStyles.length, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    const ids = await ev(() => ({ l23: (videoStyles.find((s) => s.ltx23) || {}).id, other: (videoStyles.find((s) => !s.ltx) || {}).id }));
    const pick = (id) => ev((id) => { const s = document.getElementById("videoStyleSel"); s.value = id; s.dispatchEvent(new Event("change", { bubbles: true })); if (window.ltxModePaint) ltxModePaint(); }, id);
    await pick(ids.other);
    check("a non-LTX style: no 🌐 360 button", await ev(() => document.getElementById("ltx360Btn").hidden), ids);
    await pick(ids.l23);
    await ev(() => { const s = document.getElementById("ltxModeSel"); s.value = "auto"; ltxModePaint(); });
    const b0 = await ev(() => ({ hidden: document.getElementById("ltx360Btn").hidden, txt: document.getElementById("ltx360Btn").textContent, on: H3Ltx360.on() }));
    check("the LTX 2.3 style in Auto: the 🌐 360 button shows, off", !b0.hidden && b0.txt === "🌐 360" && !b0.on, b0);
    await ev(() => document.getElementById("ltx360Btn").click());   // (the docker may sit closed in this test page)
    const b1 = await ev(() => ({ txt: document.getElementById("ltx360Btn").textContent, pressed: document.getElementById("ltx360Btn").getAttribute("aria-pressed"), on: H3Ltx360.on(), kept: localStorage.getItem("h3.ltx360") }));
    check("…a click: 🌐 360 ✓ (pressed), on, remembered", b1.txt === "🌐 360 ✓" && b1.pressed === "true" && b1.on && b1.kept === "1", b1);
    await ev(() => { window.ensureComfyReady = async () => true; window.H3PodRoute = null; window.alert = () => {}; });
    await ev(() => submitLtx("a waterfall in a forest").catch(() => null));
    await p.waitForTimeout(400);
    check("…Generate (submitLtx): the request carries pano360=1", posts.length === 1 && posts[0].pano === "1", posts);
    await ev(() => { const s = document.getElementById("ltxModeSel"); s.value = "flf"; ltxModePaint(); });
    const b2 = await ev(() => ({ hidden: document.getElementById("ltx360Btn").hidden, on: H3Ltx360.on() }));
    await ev(() => submitLtx("x").catch(() => null)); await p.waitForTimeout(400);
    check("First / last frame: the button hides and pano360 is not sent (the switch itself stays on for later)", b2.hidden && !b2.on && posts.length === 2 && posts[1].pano === null, { b2, posts });
    await pick(ids.l23);                                      // (the page can repaint the style list after a request)
    await ev(() => { const s = document.getElementById("ltxModeSel"); s.value = "t2v"; ltxModePaint(); document.getElementById("ltx360Btn").click(); });
    const b3 = await ev(() => ({ hidden: document.getElementById("ltx360Btn").hidden, on: H3Ltx360.on(), kept: localStorage.getItem("h3.ltx360"), mode: document.getElementById("ltxModeSel").value, st: (curLtxStyle() || {}).name, sel: document.getElementById("videoStyleSel").value, modeHidden: document.getElementById("ltxModeSel").hidden }));
    check("Text to video: shows again; a click turns it off (remembered off)", !b3.hidden && !b3.on && b3.kept === "0", b3);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the run threw - " + (e && e.stack || e)); }
  await b.close();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
