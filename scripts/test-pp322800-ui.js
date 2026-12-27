#!/usr/bin/env node
/* bitGen Studio 3.228.0 against the RUNNING app: 🧵 every solid has a spine (Tim, 7 Dec: "yes everything should get a spine"). A ⧖ loft
 * between two squares: 👁 Spine = 2 nodes, the top one dragged = the loft's top section moved (one step); a ↻ revolve of 90°: its
 * spine's far end moved half way round = 180°. Screenshot /tmp/pp3228-loft.png. */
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
    const mk = (spec) => ev((spec) => { const S = window.PPSolid, sq = (x0, y0, w) => ({ outer: S.loopSegs([[x0, y0], [x0 + w, y0], [x0 + w, y0 + w], [x0, y0 + w]]), holes: [], area: w * w });
      const sk = spec === "loft" ? { a: { shapeProfiles: [sq(0, 0, 20)] }, b: { shapeProfiles: [sq(0, 0, 20)] } } : { r: { shapeProfiles: [sq(20, 0, 10)], shapeAxes: { ax: { o: [0, 0], d: [0, 1] } } } };
      const feat = spec === "loft" ? { type: "loft", sketches: ["a", "b"], zs: ["0", "50"], ruled: true, mode: "new" } : { type: "revolve", sketch: "r", axis: "ax", angle: "90", mode: "new" };
      return S.create({ name: spec, sk, fr: S.frameOf([0, 0, 1], [0, 0, 0]), feat }); }, spec);
    // ⧖ a loft between two 20 × 20 squares 50 apart: its top node dragged = the loft's top section moved
    await mk("loft"); await idle();
    const i0 = await info();
    check("a ⧖ loft (two squares 50 apart): 20 000 mm³", i0 && i0.feats.join() === "loft" && Math.abs(i0.mm3 - 20000) < 30, i0);
    await pickSolid(); await ev(() => window.PPSpine.toggle(H3PushPull.state.M.solids[0].id, true));
    const row = await ev(() => document.querySelector('#ppSolid [data-k="spine"]').textContent);
    check("3.228.0: a loft has a spine too (2 nodes)", /2 nodes/.test(row), row);
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    const u0 = await U();
    await dragNode("L".length && (await ev(() => H3PushPull.state.M.solids[0].body.features[0].id)) + ":1", 24, 0);
    const i1 = await info();
    check("its top node dragged sideways = the loft's top section moved (ONE step, its offs; the same volume - sheared; wider)", i1.feats.join() === "loft" && (await ev(() => JSON.stringify(H3PushPull.state.M.solids[0].body.features[0].offs || null))) !== "null" && Math.abs(i1.mm3 - 20000) < 60 && i1.bb[1][0] - i1.bb[0][0] > 21 && (await U()) === u0 + 1, i1);
    await p.screenshot({ path: "/tmp/pp3228-loft.png" });
    // ↻ a revolve of 90°: its far end moved round to half way = 180°
    await ev(() => H3PushPull.newModel()); await p.waitForTimeout(900);
    await mk("rev"); await idle();
    const r0 = await info();
    await pickSolid(); await ev(() => window.PPSpine.toggle(H3PushPull.state.M.solids[0].id, true));
    const ok = await ev(() => { const so = H3PushPull.state.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk), P = sp.paths[0], k = P[P.length - 1], p0 = sp.nodes[k].p; return window.PPSpine.commit(so.id, k, [-25 - p0[0], 0, 0 - p0[2]], false, true); }); await idle();
    const r1 = await info(), ang = await ev(() => H3PushPull.state.M.solids[0].body.features[0].angle);
    check("a ↻ revolve (90°): its spine's far end moved half way round = the angle 180°, twice the volume", ok && Math.abs(+ang - 180) < 0.01 && Math.abs(r1.mm3 - 2 * r0.mm3) < r0.mm3 * 0.03, [ang, r0.mm3, r1.mm3]);
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
