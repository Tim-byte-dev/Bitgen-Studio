#!/usr/bin/env node
/* bitGen Studio — 3.192.0 in a REAL browser: the Preview docker retired (never on screen, no status-bar button) and its
 * video tools in the preview dialog (⏫ SeedVR2 opens INSIDE the modal dialog, closing the dialog closes it); the Web
 * editor's ✨ AI panel modes (✎ / ＋ New page / 🌐 New site) and its file list following the www folder by itself.
 * Tim (verbatim): "remove the preview docker from the status bar - it is redundant since we have the dialog and build your
 * suggestion". Against the running app (H3_URL, default :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.192 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "e2e_web3192";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (u, body) => (await fetch(URL_ + u.replace(/^\//, ""), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1800, height: 1100 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const pd = path.join(ROOT, "projects", P);
  try {
    await post("/api/projects/load", { name: P });
    fs.mkdirSync(path.join(pd, "video"), { recursive: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x2050c0:s=320x180:r=24:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(pd, "video", "w_a.mp4")]);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3LbTools && window.H3Web && window.WbAi && typeof lbOpen === "function", null, { timeout: 60000 });
    await p.waitForTimeout(500);
    const a = await ev(() => ({ pv: document.getElementById("previewdock").getBoundingClientRect().height, btn: document.getElementById("tPv").offsetParent === null,
      player: !!document.getElementById("player"), auto: !!document.getElementById("tX_previewdock") }));
    check("the Preview docker is never on screen and has no status-bar button (its player stays in the page)", a.pv === 0 && a.btn && a.player && !a.auto, a);

    await ev(() => lbOpen([{ kind: "video", name: "w_a.mp4", url: "/passets/video/w_a.mp4" }], 0));
    await p.waitForTimeout(500);
    const l1 = await ev(() => ({ g: !!document.getElementById("lb_tgrp") && document.getElementById("lb_tgrp").style.display !== "none",
      n: document.querySelectorAll("#lb_tgrp button").length }));
    check("the preview dialog showing a video: ⏫ SeedVR2 · ⚡ DLSS 5 · ✨ RTX VFX · 🔁 RelayVSR · 🕺 Motion", l1.g && l1.n === 5, l1);
    await p.click("#lb_tSeedvr2");
    await p.waitForTimeout(500);
    const l2 = await ev(() => { const sv = document.getElementById("svPanel"); return { inLb: !!sv && sv.closest("#lb") !== null, shown: !!(window.SeedVR2Panel && SeedVR2Panel.shown()), name: SeedVR2Panel.state().name }; });
    check("⏫ SeedVR2 opens its panel for that video, inside the modal dialog", l2.inLb && l2.shown && l2.name === "w_a.mp4", l2);
    await ev(() => document.getElementById("lb").close());
    await p.waitForTimeout(400);
    check("closing the dialog closes the panel", await ev(() => !SeedVR2Panel.shown()));

    // the Web editor
    await ev(() => H3Web.show());
    await p.waitForTimeout(800);
    await ev(() => { const s = document.getElementById("wbAiMode"); s.value = "page"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    const w1 = await ev(() => ({ name: !document.getElementById("wbAiName").hidden, go: document.getElementById("wbAiGo").textContent, ph: document.getElementById("wbAiAsk").placeholder }));
    check("✨ ＋ New page: a name box, ＋ Make, the words asked for", w1.name && /＋ Make/.test(w1.go) && /new page/.test(w1.ph), w1);
    await ev(() => { const s = document.getElementById("wbAiMode"); s.value = "site"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    const w2 = await ev(() => ({ name: document.getElementById("wbAiName").hidden, go: document.getElementById("wbAiGo").textContent }));
    check("✨ 🌐 New site: 🌐 Make", w2.name && /🌐 Make/.test(w2.go), w2);
    // the file list follows www (a file written outside the editor shows up by itself)
    await post("/api/web/create", {});
    await p.waitForTimeout(6500);
    fs.writeFileSync(path.join(pd, "www", "zz_dropped.html"), "<!DOCTYPE html><html><body>x</body></html>");
    await p.waitForFunction(() => (H3Web.state().files || []).some((f) => f.path === "zz_dropped.html"), null, { timeout: 15000 }).catch(() => {});
    check("the file list shows a file put into www from outside, by itself", await ev(() => (H3Web.state().files || []).some((f) => f.path === "zz_dropped.html")));
    const r = await (await fetch(URL_ + "api/web/ai/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "page", ask: "" }) })).json();
    check("/api/web/ai/create: an empty ask refused in words", /say what/.test(r.error || ""), r);
    await ev(() => { const s = document.getElementById("wbAiMode"); s.value = "edit"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    await b.close();
    try { fs.rmSync(pd, { recursive: true, force: true }); } catch { /* fine */ }
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
