#!/usr/bin/env node
/* bitGen Studio 3.218.0 against the RUNNING app: 🖼 CANVASES (C1 of claude/PROPOSAL-CANVASES.md; Tim: "can we add reference images to
 * planes and calibrate the images like fusion"). The bar's 🖼 Canvas opens the box; a canvas on the Front plane (a 512 px picture =
 * 5.12 m) = one step, drawn as a picture quad; Width 2 m; 📏 Calibrate: two clicks on it + 1 m typed = scaled about the first
 * point; ⇋ Flip; 🔒 Lock refuses a change; saved and opened again FROM DISK keeps it; 🗑. Screenshot /tmp/pp3218.png.
 * (Built from test-pp321600-ui.js:) ⌒ CURVED EDGES C3 (claude/PROPOSAL-CURVE-EDGES.md). A square on the ground, its back
 * edge curved: a handle dragged with SHIFT = the other one mirrored (a symmetric curve, one step). A ⬚ box: its ▤ Top rim picked
 * (4 edges), right-click one of them = "╱ 4 edges of …" ⌒ Curve 4 edges - flat in the top face = ONE step, 4 ⌒ features, the exact
 * volume; ↶. A curved line + ⊚ Pipe = the pipe's path is ONE Bézier span (2 nodes with handles). Screenshot /tmp/pp3216.png */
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
(async () => {
  if (!chromium) { console.log("SKIP: playwright is not installed here"); console.log("\nRESULT: 0 passed, 0 failed"); return; }
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: 1700, height: 1000 } });
  const errs = []; p.on("pageerror", (e) => errs.push(String(e.stack || e.message).slice(0, 300)));
  const ev = (fn, a) => p.evaluate(fn, a);
  const idle = async () => { await p.waitForTimeout(300); await p.waitForFunction(() => !window.PPSolid.busy() && !window.PPBrep.state.waiting && !window.PPSurf.state.busy, null, { timeout: 180000 }); await p.waitForTimeout(500); };
  const scr = (w) => ev((w) => { const V = H3PushPull.state.V, r = V.canvas.getBoundingClientRect(), s = V.screen(w); return [r.left + s[0], r.top + s[1], s[2]]; }, w);
  const U = () => ev(() => H3PushPull.state.undo.length);
  const rclick = async (w) => { const a = await scr(w); await p.mouse.move(a[0] - 8, a[1]); await p.mouse.move(a[0], a[1], { steps: 3 }); await p.waitForTimeout(150); await p.mouse.down({ button: "right" }); await p.mouse.up({ button: "right" }); await p.waitForTimeout(400); };
  const menu = () => ev(() => { const m = document.getElementById("ppFaceMenu"); return m ? { head: m.querySelector(".h").textContent, items: [...m.querySelectorAll("button")].map((x) => x.textContent) } : null; });
  const item = (re) => ev((s) => { const m = document.getElementById("ppFaceMenu"), x = m && [...m.querySelectorAll("button")].find((b) => new RegExp(s).test(b.textContent)); if (x) x.click(); return !!x; }, re);
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPCurves && window.PPPrim && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await ev(() => {
      const d = document.getElementById("pushpulldock"); if (d.classList.contains("dockgone")) toggleDockGone("pushpulldock", "tX_pushpulldock"); if (d.classList.contains("collapsed")) toggleCollapse("pushpulldock");
      const pd = document.getElementById("promptdock"); if (pd && !pd.classList.contains("dockgone")) toggleDockGone("promptdock", "tP");
      localStorage.setItem("h3.dockmax.off", "1"); document.getElementById("pushpulldock").scrollIntoView({ block: "start" });
    });
    await p.waitForFunction(() => H3PushPull.state.booted && H3PushPull.state.T, null, { timeout: 40000 });
    await ev(() => { if (window.Body3D.setEngine) window.Body3D.setEngine("occ"); document.getElementById("ppMaxBtn").click(); });
    await p.waitForTimeout(3000);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);

    const cv = () => ev(() => { const S = H3PushPull.state; return { L: (S.M.canvases || []).map((c) => ({ id: c.id, w: c.w, h: c.h, cx: c.cx, cy: c.cy, flipH: c.flipH, lock: c.lock, src: c.src })), undo: S.undo.length, quads: (() => { let n = 0; S.V.scene.traverse((o) => { if (o.userData && o.userData.canvas != null) n++; }); return n; })(), box: !!document.getElementById("ppCanvasBox") }; });
    await ev(() => { H3PushPull.state.V.view("front"); });
    const btn = await ev(() => { const b = document.getElementById("ppCanvasBtn"); if (b) b.click(); return !!b; }); await p.waitForTimeout(300);
    const c0 = await cv();
    const id = await ev(() => window.PPCanvas.add("/static/icon.png", "front")); await p.waitForTimeout(800);
    const c1 = await cv();
    check("the bar's 🖼 Canvas opens the box; a canvas on the Front plane = ONE step, 512 px = 5.12 m square, standing on the ground, drawn as a picture quad",
      btn && c0.box && c1.L.length === 1 && c1.undo === c0.undo + 1 && Math.abs(c1.L[0].w - 5.12) < 1e-9 && Math.abs(c1.L[0].cy - 2.56) < 1e-9 && c1.quads === 1 && id != null, { btn, c0, c1 });
    await ev(() => { const i = document.querySelector('#ppCanvasBox input[data-k="w"]'); i.value = "2"; i.dispatchEvent(new Event("change")); }); await p.waitForTimeout(300);
    const c2 = await cv();
    check("Width 2 m: its height follows (2 m), one step", Math.abs(c2.L[0].w - 2) < 1e-9 && Math.abs(c2.L[0].h - 2) < 1e-9 && c2.undo === c1.undo + 1, c2);
    await ev(() => { const i = document.querySelector('#ppCanvasBox input[data-k="cy"]'); i.value = "0.9"; i.dispatchEvent(new Event("change")); H3PushPull.state.V.extents(); }); await p.waitForTimeout(500);
    // 📏 calibrate: two points 0.5 m apart on it (x −0.25 … 0.25 at the height 1 m) said to be 1 m
    await ev(() => { document.querySelector('#ppCanvasBox button[data-act="cal"]').click(); }); await p.waitForTimeout(200);
    const s1 = await scr([-0.25, 0, 1]), s2 = await scr([0.25, 0, 1]);
    await p.mouse.click(s1[0], s1[1]); await p.waitForTimeout(250); await p.mouse.click(s2[0], s2[1]); await p.waitForTimeout(250);
    const u3 = (await cv()).undo;
    await ev(() => { const v = document.getElementById("ppVcb"); v.value = "1"; v.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); }); await p.waitForTimeout(400);
    const c3 = await cv();
    check("📏 Calibrate: two clicks on it 0.5 m apart + 1 m typed = × 2 about the first point (4 m wide, its middle from 0 to +0.25 m), one step",
      Math.abs(c3.L[0].w - 4) < 0.02 && Math.abs(c3.L[0].cx - 0.25) < 0.01 && Math.abs(c3.L[0].cy - 0.8) < 0.01 && c3.undo === u3 + 1, { c3, u3 });
    await p.screenshot({ path: "/tmp/pp3218.png" });
    await ev(() => [...document.querySelectorAll("#ppCanvasBox button")].find((b) => /Flip H/.test(b.textContent)).click()); await p.waitForTimeout(200);
    await ev(() => [...document.querySelectorAll("#ppCanvasBox button")].find((b) => /Lock/.test(b.textContent)).click()); await p.waitForTimeout(200);
    const lockedOk = await ev(() => { const c = H3PushPull.state.M.canvases[0]; return window.PPCanvas.set(c.id, { w: 9 }, "test"); });
    const c4 = await cv();
    check("⇋ Flip H flips it; 🔒 Lock: a change is refused (its width stays)", c4.L[0].flipH && c4.L[0].lock && lockedOk === false && Math.abs(c4.L[0].w - 4) < 0.02, { c4, lockedOk });
    // saved and opened again from disk
    const name = "canvas-test-" + Date.now();
    await ev((n) => { document.getElementById("ppName").value = n; return H3PushPull.save ? H3PushPull.save() : null; }, name); await p.waitForTimeout(1200);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    const opened = await ev((n) => (H3PushPull.open ? Promise.resolve(H3PushPull.open(n)).then(() => true) : false), name); await p.waitForTimeout(1500);
    const c5 = await cv();
    check("saved and opened again FROM DISK: the canvas is there (flipped, locked, 4 m) and drawn", opened && c5.L.length === 1 && c5.L[0].flipH && c5.L[0].lock && Math.abs(c5.L[0].w - 4) < 0.02 && c5.quads === 1, { opened, c5 });
    await ev(() => [...document.querySelectorAll("#ppCanvasBox button")].find((b) => b.textContent === "🗑").click()); await p.waitForTimeout(300);
    const c6 = await cv();
    check("🗑 deletes it (no quad left)", c6.L.length === 0 && c6.quads === 0, c6);
    await ev((n) => fetch("/api/pushpull/models/" + encodeURIComponent(n), { method: "DELETE" }).catch(() => {}), name);
    await ev(() => [...document.querySelectorAll("#ppCanvasBox button")].find((b) => /New/.test(b.textContent)).click()); await p.waitForTimeout(800);
    const nf = await ev(() => { const b = document.getElementById("ppCanvasBox"), s = b && b.querySelector('select[data-k="plane"]'); return { planes: s ? [...s.options].map((o) => o.value).join() : null, tabs: b ? b.querySelectorAll(".ppp-tabs button").length : 0, place: !!(b && b.querySelector('button[data-act="place"]')) }; });
    check("＋ New: the plane (top / front / right) + the picture picker's tabs + ✓ Place", nf.planes && /^top,front,right/.test(nf.planes) && nf.tabs >= 4 && nf.place, nf);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
