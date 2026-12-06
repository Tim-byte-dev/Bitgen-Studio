#!/usr/bin/env node
/* bitGen Studio 3.220.0 against the RUNNING app: ↻ REVOLVE A HALF PROFILE FROM A CANVAS + 👁 THE TRACED OUTLINE (the canvases'
 * leftovers of claude/PROPOSAL-CANVASES.md). A canvas of a black square on white (a 40 px picture, the square 2 m on a 4 m canvas) on
 * the Front plane: the box's Way = ↻ Revolve shows the Axis choice (no Depth); 👁 Outline draws the kept half (orange) + the axis
 * (dashed) on the canvas and says "the half - 4 corners"; 🧊 Model from canvases = ONE ↻ step, a solid "From … (turned)" = the
 * cylinder r 1 × 2 m (2π m³), the preview off after. ▏ Left edge = r 2 m (8π m³, from x −3 to 1). ⬆ the Way back = the 3.219
 * extrude still. Screenshots /tmp/pp3220a.png (the preview), /tmp/pp3220.png. (Built from test-pp321900-ui.js.) */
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
    const vol = () => ev(() => { const st = H3PushPull.state, so = (st.M.solids || [])[0]; if (!so) return null; let v = 0; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const P = F.loops[0].map((i) => st.M.v[i]); const [a, b, c] = P; P.forEach((q) => q.forEach((x, i) => { lo[i] = Math.min(lo[i], x); hi[i] = Math.max(hi[i], x); })); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; }); return { v: +v.toFixed(5), lo: lo.map((x) => +x.toFixed(3)), hi: hi.map((x) => +x.toFixed(3)), name: so.name, feats: so.body.features.map((f) => f.type + (f.mode ? ":" + f.mode : "")), err: window.PPSolid.state.err }; });
    const pick = (k, v) => ev(([k, v]) => { const s = document.querySelector('#ppCanvasBox select[data-k="' + k + '"]'); if (!s) return false; s.value = v; s.dispatchEvent(new Event("change")); return true; }, [k, v]);
    const lines = () => ev(() => { const g = H3PushPull.state.V.scene.getObjectByName("pp-canvas"); if (!g) return null; return { fill: g.children.filter((o) => o.userData.fill).length, prev: g.children.filter((o) => o.userData.prev).length, axis: g.children.filter((o) => o.userData.axis).length, dashed: g.children.filter((o) => o.userData.axis && o.material && o.material.isLineDashedMaterial).length }; });
    const info = () => ev(() => { const d = document.querySelector('#ppCanvasBox [data-k="previnfo"]'); return d ? d.textContent : null; });
    await ev(() => { document.getElementById("ppCanvasBtn").click(); });
    const id = await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "test size"); window.PPCanvas.open(); return a; }, SQ);
    await p.waitForTimeout(500);
    const w0 = await ev(() => ({ way: !!document.querySelector('#ppCanvasBox select[data-k="way"]'), depth: !!document.querySelector('#ppCanvasBox input[data-k="depth"]'), axis: !!document.querySelector('#ppCanvasBox select[data-k="axis"]') }));
    await pick("way", "rev"); await p.waitForTimeout(300);
    const w1 = await ev(() => ({ depth: !!document.querySelector('#ppCanvasBox input[data-k="depth"]'), axis: [...document.querySelectorAll('#ppCanvasBox select[data-k="axis"] option')].map((o) => o.value) }));
    check("the box's Way: ⬆ Extrude shows the Depth; ↻ Revolve shows the Axis (│ middle / ▏ left edge / ─ across) instead", w0.way && w0.depth && !w0.axis && !w1.depth && w1.axis.join() === "mid,left,across", { w0, w1 });
    await ev(() => { H3PushPull.state.V.view("front"); H3PushPull.state.V.extents(); document.querySelector('#ppCanvasBox button[data-act="prev"]').click(); });
    await p.waitForFunction(() => { const d = document.querySelector('#ppCanvasBox [data-k="previnfo"]'); return d && !/tracing/.test(d.textContent); }, null, { timeout: 20000 }); await p.waitForTimeout(400);
    const l1 = await lines(), i1 = await info();
    await p.screenshot({ path: "/tmp/pp3220a.png" });
    check("👁 Outline on ↻: the kept half drawn on the canvas (filled see-through orange, its edge) + the axis dashed, and the box says 'the half - 4 corners'", l1 && l1.fill === 1 && l1.prev >= 3 && l1.axis === 1 && l1.dashed === 1 && /the half - 4 corners/.test(i1 || ""), { l1, i1 });
    const u0 = await U();
    await ev(() => { H3PushPull.state.V.view("iso"); H3PushPull.state.V.extents(); document.querySelector('#ppCanvasBox button[data-act="model"]').click(); });
    await p.waitForTimeout(1500); await idle();
    const v1 = await vol(), u1 = await U(), l2 = await lines(), lab = await ev(() => document.getElementById("ppTimeline") ? document.getElementById("ppTimeline").textContent + " | " + [...document.querySelectorAll("#ppSolid *")].map((e) => e.title || "").join(" ") + document.getElementById("ppSolid").textContent : "");
    await p.screenshot({ path: "/tmp/pp3220.png" });
    check("🧊 Model from canvases with ↻ │ = ONE step: a solid 'From Canvas 1 (turned)' = the cylinder r 1 × 2 m (2π m³ within 2 % - its facets) round the canvas's middle, one ↻ revolve feature, listed '360° round its axis'", v1 && Math.abs(v1.v - 2 * Math.PI) < 2 * Math.PI * 0.02 && v1.feats.join() === "revolve:new" && /^From Canvas 1 \(turned\)/.test(v1.name) && u1 === u0 + 1 && /round its axis/.test(lab) && !/ax edge/.test(lab) && Math.abs(v1.lo[0] + 1) < 0.02 && Math.abs(v1.hi[0] - 1) < 0.02 && Math.abs(v1.lo[2] - 1) < 0.02 && Math.abs(v1.hi[2] - 3) < 0.02, { v1, u0, u1, lab: lab.slice(0, 300) });
    check("… the 👁 preview is switched off once it is built", l2 && l2.prev === 0 && (await ev(() => window.PPCanvas.state.prev)) === false, l2);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "t"); window.PPCanvas.open(); }, SQ);
    await p.waitForTimeout(400); await pick("axis", "left"); await p.waitForTimeout(200);
    await ev(() => document.querySelector('#ppCanvasBox button[data-act="model"]').click());
    await p.waitForTimeout(1500); await idle();
    const v2 = await vol();
    check("▏ the left edge as the axis = the whole square turned round it: r 2 × 2 m, 8π m³ (within 2 %), from x −3 to 1", v2 && Math.abs(v2.v - 8 * Math.PI) < 8 * Math.PI * 0.02 && Math.abs(v2.lo[0] + 3) < 0.03 && Math.abs(v2.hi[0] - 1) < 0.03, v2);
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(async (src) => { const a = await window.PPCanvas.add(src, "front"); window.PPCanvas.set(a, { w: 4, h: 4, cy: 2 }, "t"); window.PPCanvas.open(); }, SQ);
    await p.waitForTimeout(400); await pick("way", "ext"); await p.waitForTimeout(200);
    await ev(() => { const d = document.querySelector('#ppCanvasBox input[data-k="depth"]'); d.value = "0.5"; d.dispatchEvent(new Event("change")); document.querySelector('#ppCanvasBox button[data-act="prev"]').click(); });
    await p.waitForFunction(() => { const d = document.querySelector('#ppCanvasBox [data-k="previnfo"]'); return d && !/tracing/.test(d.textContent); }, null, { timeout: 20000 }); await p.waitForTimeout(300);
    const l3 = await lines(), i3 = await info();
    await ev(() => document.querySelector('#ppCanvasBox button[data-act="model"]').click());
    await p.waitForTimeout(1500); await idle();
    const v3 = await vol();
    check("⬆ the Way back: 👁 shows the whole outline (no axis, '4 corners'), the build = the 3.219 extrude 0.5 m: 2 m³", l3 && l3.prev >= 1 && l3.axis === 0 && /Canvas 1: 4 corners/.test(i3 || "") && v3 && Math.abs(v3.v - 2) < 0.01 && v3.feats.join() === "extrude:new", { l3, i3, v3 });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { check("the run (" + (e.message || e).slice(0, 300) + ")", false); }
  finally { try { await ev(() => { if (window.H3PushPull && H3PushPull.state.max && document.getElementById("ppMaxBtn")) document.getElementById("ppMaxBtn").click(); }); } catch (e) { /* fine */ } await b.close(); }
  console.log("\nRESULT: " + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
