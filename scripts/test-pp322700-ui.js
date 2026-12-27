#!/usr/bin/env node
/* bitGen Studio 3.227.0 against the RUNNING app: 🧵 the spine, Tim's answers (7 Dec: "round sections and irregular shapes should bend
 * too, yes everything should get a spine,double click to add a node, yes the branch should bend along"). A ⌭ cylinder pushed up twice
 * (a round bar): its middle node dragged = a step that BUILDS (re-lofted), the volume kept; a double-click on the spine's line = a node
 * added there (one step), then dragged = the bar bends there. Screenshots /tmp/pp3227-round.png, /tmp/pp3227-added.png. */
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
    // a ⌭ cylinder ⌀ 20 × 40 mm, its top pushed up 30 twice = a round bar, 100 long
    await ev(() => window.PPSolid.create(window.PPPrim.specOf("cylinder", { r: 10, h: 40 }, [0, 0, 0]))); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 40], n: [0, 0, 1] }, 30)); await idle();
    await ev(() => window.PPSolid.pushFace(H3PushPull.state.M.solids[0].id, { p: [0, 0, 70], n: [0, 0, 1] }, 30)); await idle();
    const i0 = await info();
    check("a round bar (⌀ 20, 100 long): about π·100·100 mm³ (the mesh a bit less)", i0 && i0.feats.join() === "extrude,pushface,pushface" && Math.abs(i0.mm3 - 31416) < 31416 * 0.03 && i0.bb[1][2] === 100, i0);
    await pickSolid(); await ev(() => window.PPSpine.toggle(H3PushPull.state.M.solids[0].id, true));
    await ev(() => { const V = H3PushPull.state.V; V.view("front"); V.extents(); H3PushPull.tool("select"); }); await p.waitForTimeout(700);
    const f0 = await ev(() => H3PushPull.state.M.solids[0].body.features[0].id);
    const u0 = await U();
    await dragNode(f0 + ":1", 32, 0);   // (px: the view is bigger than it was)
    const i1 = await info();
    check("3.227.0: its middle node dragged sideways = ONE 🧵 step, BUILT (a round section bends - re-lofted), the volume kept, the ends kept",
      i1.feats.join() === "extrude,pushface,pushface,spine" && Math.abs(i1.mm3 - i0.mm3) < i0.mm3 * 0.02 && i1.bb[0][2] === 0 && i1.bb[1][2] === 100 && i1.bb[1][0] - i1.bb[0][0] > 22 && (await U()) === u0 + 1, i1);
    await p.screenshot({ path: "/tmp/pp3227-round.png" });
    await ev(() => H3PushPull.undo()); await idle();
    // a double-click on the line between the bottom node (z 0) and the next (z 40): a node added at about z 20
    // closer (the dots are 10 px targets): zoomed in round the bar's lower half
    await ev(() => { const V = H3PushPull.state.V, so = H3PushPull.state.M.solids[0], r = V.canvas.getBoundingClientRect(), s = V.screen(window.PPSolid.toWorld(so.fr, [0, 0, 20])); for (let k = 0; k < 6; k++) V.zoomAt(1.6, s[0], s[1]); V.draw(); }); await p.waitForTimeout(500);
    const mid = await ev((k) => { const so = H3PushPull.state.M.solids[0]; return window.PPSolid.toWorld(so.fr, [0, 0, 20]); }, f0);
    const a = await scr(mid), u2 = await U();
    await p.mouse.click(a[0], a[1]); await p.waitForTimeout(120); await p.mouse.click(a[0], a[1]); await idle();
    const i2 = await info(), sp2 = await ev(() => { const so = H3PushPull.state.M.solids[0], sp = window.PPSpine.spineOf(so.body, so.sk); return { n: sp.paths[0].length, k: sp.paths[0][1], z: sp.nodes[sp.paths[0][1]].p[2] }; });
    check("a double-click on the spine's line = a node added there (ONE step '🧵 … a node added', nothing rebuilt: the same volume), 5 nodes now",
      i2.last.type === "spine" && /a node added$/.test(i2.lab) && sp2.n === 5 && Math.abs(sp2.z - 20) < 6 && Math.abs(i2.mm3 - i0.mm3) < 5 && (await U()) === u2 + 1, [i2, sp2]);
    await dragNode(sp2.k, -70, 0);
    const i3 = await info();
    check("the new node dragged = the round bar bends THERE (built, the volume kept, the top end not moved)", i3.feats.length === 5 && i3.last.type === "spine" && !i3.last.carry && Math.abs(i3.mm3 - i0.mm3) < i0.mm3 * 0.02 && i3.bb[1][2] === 100 && i3.bb[1][0] - i3.bb[0][0] > 22, i3);
    await p.screenshot({ path: "/tmp/pp3227-added.png" });
    check("no page errors", errs.length === 0, errs);
  } catch (e) { fail++; console.log("FAIL: the test crashed - " + e.stack); }
  finally { await b.close(); }
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
