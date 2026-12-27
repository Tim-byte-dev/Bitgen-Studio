#!/usr/bin/env node
/* bitGen Studio 3.229.0 against the RUNNING app: 🧵 the spine (Tim, 7 Dec: "1. move the whole solid, add a node, yes add in the typing
 * x y z"): a node drag then "0mm, 8mm, 0mm" + Enter in the Measurements box = that exact move (still one step), a plain number = that
 * far the same way; a ⬚ sphere's ring node dragged = the whole solid moved. */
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
  try {
    await p.goto(URL_, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof dsReady !== "undefined" && dsReady && window.H3PushPull && window.PPSolid && window.PPSurf && window.PPBrep && window.PPWeld && window.PPPrim && window.PPSpine && document.getElementById("tX_pushpulldock"), null, { timeout: 60000 });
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

    const info = () => ev(() => {
      const st = H3PushPull.state, so = (st.M.solids || [])[0]; if (!so) return null;
      let v = 0; const bb = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      st.M.f.forEach((F) => { if (F.grp !== so.gid) return; const P = F.loops[0].map((i) => st.M.v[i]), [a, b2, c] = P; v += (a[0] * (b2[1] * c[2] - b2[2] * c[1]) - a[1] * (b2[0] * c[2] - b2[2] * c[0]) + a[2] * (b2[0] * c[1] - b2[1] * c[0])) / 6;
        P.forEach((q) => { for (let k = 0; k < 3; k++) { bb[0][k] = Math.min(bb[0][k], q[k] * 1000); bb[1][k] = Math.max(bb[1][k], q[k] * 1000); } }); });
      const last = so.body.features[so.body.features.length - 1];
      return { mm3: Math.round(v * 1e9), feats: so.body.features.map((x) => x.type), bb: bb.map((a) => a.map((x) => Math.round(x * 100) / 100)), last: last && { type: last.type, node: last.node, d: last.d, carry: last.carry, follow: last.follow, slide: last.slide }, lab: last ? window.PPSolid.labelOf(last) : "", off: so.spineOff || [] };
    });
    const pickSolid = () => ev(() => { const st = H3PushPull.state, so = st.M.solids[0]; H3PushPull.setSel({ f: st.M.f.filter((F) => F.grp === so.gid).map((F) => F.id) }); window.PPSolid.paint(); });
    const nodeW = (key) => ev((key) => { const st = H3PushPull.state, so = st.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk); return sp.nodes[key] ? window.PPSolid.toWorld(so.fr, sp.nodes[key].p) : null; }, key);
    async function dragNode(key, dx, dy, shift) {
      const a = await scr(await nodeW(key)); if (shift) await p.keyboard.down("Shift");
      await p.mouse.move(a[0], a[1]); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(a[0] + dx * k / 8, a[1] + dy * k / 8);
      const mid = await ev(() => ({ drag: !!window.PPSpine.state.drag, d: window.PPSpine.state.drag && window.PPSpine.state.drag.d }));
      await p.mouse.up(); if (shift) await p.keyboard.up("Shift"); await idle(); return mid;
    }
    await ev(() => window.PPSolid.create(window.PPPrim.specOf("box", { w: 20, d: 20, h: 40 }, [0, 0, 0]))); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 40], n: [0, 0, 1] }, 30)); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 70], n: [0, 0, 1] }, 30)); await idle();
    await pickSolid(); await ev(() => window.PPSpine.toggle(H3PushPull.state.M.solids[0].id, true));
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    const k1 = await ev(() => H3PushPull.state.M.solids[0].body.features[0].id + ":1");
    await dragNode(k1, 16, 0);
    const u1 = await U(), i1 = await info();
    await ev(() => { const v = document.getElementById("ppVcb"); v.focus(); v.value = "0mm, 8mm, 0mm"; }); await p.keyboard.press("Enter"); await idle();
    const i2 = await info();
    check("3.229.0: a node drag, then 0mm, 8mm, 0mm + Enter in the Measurements box = that move exactly (d 0, 8, 0), still ONE step", i1.last.type === "spine" && i2.last.type === "spine" && i2.feats.length === 4 && Math.abs(i2.last.d[0]) < 1e-6 && Math.abs(i2.last.d[1] - 8) < 1e-6 && Math.abs(i2.last.d[2]) < 1e-6 && (await U()) === u1 && Math.abs(i2.mm3 - 40000) < 80 && Math.abs(i2.bb[1][1] - 18) < 0.05, [i1.last, i2]);
    await ev(() => { const v = document.getElementById("ppVcb"); v.focus(); v.value = "4mm"; }); await p.keyboard.press("Enter"); await idle();
    const i3 = await info();
    check("a plain number = that far the way it went (4 mm along y)", Math.abs(i3.last.d[1] - 4) < 1e-6 && Math.abs(i3.last.d[0]) < 1e-6 && i3.feats.length === 4, i3.last);
    // a ⬚ sphere (a full turn): its ring's node dragged = the whole solid moved
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await ev(() => window.PPSolid.create(window.PPPrim.specOf("sphere", { r: 20 }, [0, 0, 0]))); await idle();
    await pickSolid(); await ev(() => window.PPSpine.toggle(H3PushPull.state.M.solids[0].id, true));
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    const s0 = await info(), u4 = await U(), rk = await ev(() => { const so = H3PushPull.state.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk); return sp.paths[0][2]; });
    await dragNode(rk, 24, 0);
    const s1 = await info();
    check("a ⬚ sphere's ring node dragged = the WHOLE solid moved (the same volume and size, its box shifted), ONE step", Math.abs(s1.mm3 - s0.mm3) < 5 && Math.abs((s1.bb[1][0] - s1.bb[0][0]) - (s0.bb[1][0] - s0.bb[0][0])) < 0.01 && Math.abs(s1.bb[0][0] - s0.bb[0][0]) > 1 && (await U()) === u4 + 1, [s0.bb, s1.bb]);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
