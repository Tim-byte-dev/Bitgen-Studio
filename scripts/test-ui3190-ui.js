#!/usr/bin/env node
/* bitGen Studio — 3.189.0 / 3.190.0 in a REAL browser: 🩹 Remove's 🧽 AI plate Way (its row), 🎨 Repaint through the
 * shot (a video clip's Properties), 🌊 Fluid FX (the right-click menu -> the dialog) and the two endpoints' refusals.
 * Tim (verbatim): "please add these * Paint or relight carried through a clip ... * The fluid-effects LoRA add-on."
 * Against the running app (H3_URL, default the e2e server on :8311). No Playwright = SKIP. */
"use strict";
const path = require("path");
const fs = require("fs");
const { execSync, execFileSync } = require("child_process");
let chromium = null;
for (const p of ["playwright", (() => { try { return path.join(execSync("npm root -g", { encoding: "utf8" }).trim(), "playwright"); } catch { return ""; } })()]) {
  if (!p) continue;
  try { ({ chromium } = require(p)); break; } catch { /* next */ }
}
if (!chromium) { console.log("SKIP: playwright is not installed here - the 3.190 browser test did not run"); process.exit(0); }
const URL_ = process.env.H3_URL || "http://127.0.0.1:8311/";
const ROOT = path.join(__dirname, "..");
const P = "e2e_pl3190";
let pass = 0, fail = 0;
const check = (n, cond, got) => { if (cond) { pass++; console.log("PASS: " + n); } else { fail++; console.log("FAIL: " + n + (got === undefined ? "" : "\n      got " + JSON.stringify(got).slice(0, 900))); } };
const post = async (u, body) => { const r = await fetch(URL_ + u.replace(/^\//, ""), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 2000, height: 1200 } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => p.evaluate(f, a);
  const pd = path.join(ROOT, "projects", P);
  try {
    await post("/api/projects/load", { name: P });
    fs.mkdirSync(path.join(pd, "video"), { recursive: true });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=0x2050c0:s=640x360:r=24:d=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(pd, "video", "pl_a.mp4")]);
    const booted = p.waitForResponse((r) => /\/api\/dockers(\?|$)/.test(r.url()) && r.request().method() === "GET", { timeout: 60000 }).catch(() => null);
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await booted;
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.TlCanvas && window.TlVFill && TlVFill.ready && window.TlRepaint && TlRepaint.ready && window.TlFluid && window.TlCtx, null, { timeout: 60000 });
    await ev(() => {
      const d = document.getElementById("timelinedock");
      if (/collapsed|dockgone/.test(d.className) && typeof toggleCollapse === "function") toggleCollapse("timelinedock");
      if (document.getElementById("tlStage").classList.contains("off")) document.getElementById("tlStageTog").click();
      tl.video = []; tl.audio = []; tl.images = [];
      tl.vlayers = [mkLayer("A", [{ name: "pl_a.mp4", src: "video", start: 0, dur: 2, in: 0, out: 2, opacity: 1, uid: "upl1", tf: { x: 0, y: 0, scale: 1, rot: 0 } }])];
      tlSave(); renderTimeline();
      TlCanvas.select(tl.vlayers[0].clips[0], { lk: "vl:0" }); TlCanvas.paintProps();
    });
    await p.waitForTimeout(800);
    const a = await ev(() => ({ rp: !!document.getElementById("tlpRepaint"), go: !!document.getElementById("tlpRpGo"), paint: !!document.getElementById("tlpRpPaint"),
      why: (document.querySelector("#tlpRepaint .tlp-none") || {}).textContent || "", ltx: !!document.querySelector('#tlpVfWay option[value="ltx"]') }));
    check("a video clip's Properties: 🎨 Repaint through the shot (✎ Paint frame 1, ▶ Carry through - frame 1 first) and 🩹 Remove's 🧽 AI plate Way", a.rp && a.go && a.paint && /frame 1/.test(a.why) && a.ltx, a);
    await ev(() => { const s = document.getElementById("tlpVfWay"); s.value = "ltx"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.waitForTimeout(400);
    const a2 = await ev(() => ({ row: !!document.getElementById("tlpVfPrompt") && !!document.getElementById("tlpVfShort"), look: (document.getElementById("tlpVfReach") || {}).disabled, m: tl.vlayers[0].clips[0].vfill.method }));
    check("🧽 AI plate chosen: its row (the clean plate, size, seed), look off, kept on the clip", a2.row && a2.look && a2.m === "ltx", a2);
    await ev(() => { const s = document.getElementById("tlpRpWhere"); s.value = "cut"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.waitForTimeout(300);
    const a3 = await ev(() => ({ grow: !!document.getElementById("tlpRpGrow"), where: tl.vlayers[0].clips[0].repaintSet.where }));
    check("🎨 only the cut-out: grow / feather show, kept on the clip", a3.grow && a3.where === "cut", a3);

    // the right-click menu
    await ev(() => { const cv = document.getElementById("tlCanvas"), r = cv.getBoundingClientRect();
      cv.dispatchEvent(new MouseEvent("contextmenu", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); });
    await p.waitForTimeout(300);
    const m = await ev(() => ({ fl: !!document.getElementById("tlctxFluid") && !document.getElementById("tlctxFluid").disabled, rp: !!document.getElementById("tlctxRepaint") }));
    check("the timeline's right-click menu: 🎨 Repaint through the shot… + 🌊 Fluid FX…", m.fl && m.rp, m);
    await p.click("#tlctxFluid");
    await p.waitForTimeout(400);
    const d1 = await ev(() => ({ dlg: !!document.getElementById("tlFluidDlg"), go: document.getElementById("tlFlGo") && document.getElementById("tlFlGo").disabled, n: document.querySelectorAll("#tlFluidDlg [data-paint]").length }));
    check("🌊 Fluid FX dialog: three keyframe rows with ✎ Paint, ▶ Make off until a keyframe", d1.dlg && d1.go && d1.n === 3, d1);
    await ev(() => { localStorage.removeItem("h3.tlfluid"); TlFluid.open(); const s = document.getElementById("tlFlKind"); s.value = "3"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    await p.waitForTimeout(300);
    const d2 = await ev(() => ({ pr: document.getElementById("tlFlPrompt").value, hint: document.getElementById("tlFluidDlg").textContent }));
    check("the kind fills the words and names the colour (fire: orange + yellow)", d2.pr === "fire, flames" && /orange \+ yellow/.test(d2.hint), d2);
    await ev(() => TlFluid.close());

    // the endpoints refuse
    const r1 = await post("/api/scene/fluid", { keys: [{ name: "nothere.png", at: "start" }] });
    check("/api/scene/fluid: a keyframe not in the project refused (400)", r1.status === 400 && /nothere\.png/.test(r1.j.error), r1);
    const r2 = await post("/api/scene/repaint", { name: "pl_a.mp4", src: "video", from: 0, to: 2 });
    check("/api/scene/repaint: no frame 1 refused (400)", r2.status === 400 && /frame 1/.test(r2.j.error), r2);
    const ad = await (await fetch(URL_ + "api/addons")).json().catch(() => null);
    const ids = JSON.stringify(ad || "");
    check("the add-ons list the three LoRAs", /"plate"/.test(ids) && /"repaint"/.test(ids) && /"fluid"/.test(ids), ids.slice(0, 200));
    check("no page errors", errs.length === 0, errs);
  } catch (e) {
    check("the browser run finished", false, String(e && e.stack || e).slice(0, 900));
  } finally {
    try { await ev(() => { tl.video = []; tl.vlayers = []; tl.images = []; tl.audio = []; tlSave(); renderTimeline(); }); } catch { /* closed */ }
    await b.close();
  }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
