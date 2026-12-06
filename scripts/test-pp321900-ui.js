#!/usr/bin/env node
/* bitGen Studio 3.219.0 against the RUNNING app: 🧊 A MODEL FROM CANVASES (C2). Two canvases of a black square on white (a 40 px
 * picture, the square 20 px = 2 m when the canvas is 4 m) on the Front and Right planes, standing on the ground: 🧊 Model from
 * canvases = ONE solid "From canvases" = the 2 m cube (8 m³) - an extrude + a combine Intersect in its timeline. One canvas only
 * (the other hidden) + Depth 0.5 m = 2 m³. Screenshot /tmp/pp3219.png. (Built from test-pp321800-ui.js:)
 * 🖼 CANVASES (C1 of claude/PROPOSAL-CANVASES.md; Tim: "can we add reference images to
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

    const SQ = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAQ0lEQVR42u3XMQoAIAwDQCP+/8v1Bw4uRbyshd4QKDRVNToyR1PAYPD78DqPk1yvPt9EHYPBYDAYDP4Ijm8RDAY/B28vYQlL6sJ9bAAAAABJRU5ErkJggg==";
    const vol = () => ev(() => { const st = H3PushPull.state, so = (st.M.solids || [])[0]; if (!so) return null; let v = 0; st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const [a, b, c] = F.loops[0].map((i) => st.M.v[i]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return { v: +v.toFixed(5), name: so.name, feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "")), err: window.PPSolid.state.err }; });
    await ev(() => { document.getElementById("ppCanvasBtn").click(); });
    const ids = await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"), b = await window.PPCanvas.add(src, "right"); [a, b].forEach((id) => window.PPCanvas.set(id, { w: 4, h: 4, cy: 2 }, "test size")); return [a, b]; }, SQ);
    await p.waitForTimeout(600);
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); document.querySelector('#ppCanvasBox button[data-act="model"]').click(); });
    await p.waitForTimeout(1500); await idle();
    const v1 = await vol();
    await p.screenshot({ path: "/tmp/pp3219.png" });
    check("two square silhouettes (Front + Right, 2 m squares standing on the ground) + 🧊 Model from canvases = the 2 m cube: 8 m³, an extrude + a combine Intersect", ids.length === 2 && v1 && Math.abs(v1.v - 8) < 0.02 && v1.feats.join() === "extrude:new,combine:intersect" && /^From canvases/.test(v1.name), { ids, v1 });
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "t"); window.PPCanvas.open(); const d = document.querySelector('#ppCanvasBox input[data-k="depth"]'); d.value = "0.5"; d.dispatchEvent(new Event("change")); document.querySelector('#ppCanvasBox button[data-act="model"]').click(); }, SQ);
    await p.waitForTimeout(1500); await idle();
    const v2 = await vol();
    check("one canvas + Depth 0.5 m = the square extruded 0.5 m: 2 m³", v2 && Math.abs(v2.v - 2) < 0.01 && v2.feats.join() === "extrude:new", v2);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
